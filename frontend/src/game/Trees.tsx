import { useEffect, useMemo, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLANDS } from '@engine/islands';
import { trees } from '@engine/world';
import { player } from '../store';
import { windify } from './shaders';

const rnd = (n: number) => { const v = Math.sin(n * 91.345 + 17.1) * 43758.5453; return v - Math.floor(v); };
function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number, i: number) => THREE.Color) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const col = f(p.getX(i), p.getY(i), p.getZ(i), i); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const C = (h: string) => new THREE.Color(h);
/** Ruído nos vértices: contorno orgânico, nada de sólidos geométricos perfeitos. */
function lumpy(g: THREE.BufferGeometry, amt: number, seed: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = rnd(Math.round(x * 53 + y * 71 + z * 97) + seed) - 0.5; p.setXYZ(i, x + k * amt, y + k * amt * 0.7, z + (rnd(Math.round(x * 31 + z * 17) + seed * 3) - 0.5) * amt); }
  g.computeVertexNormals(); return g;
}
const bark = (lo: string, hi: string) => (_x: number, y: number, _z: number, i: number) => C(lo).lerp(C(hi), Math.min(1, y / 6)).multiplyScalar(0.85 + rnd(i) * 0.3);
function trunk(h: number, r0: number, r1: number, seg: number, lo: string, hi: string, lean = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 4, true); g.translate(0, h / 2, 0);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const root = Math.max(0, 1 - y / 0.7); const a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + root * 0.9 * Math.abs(Math.sin(a * 3)); p.setX(i, p.getX(i) * f + lean * y * y * 0.05); p.setZ(i, p.getZ(i) * f); }
  g.computeVertexNormals(); return paint(g, bark(lo, hi));
}
const blob = (r: number, x: number, y: number, z: number, detail: number, seed: number, dark: string, light: string, sy = 0.8) => {
  const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, sy, 1); lumpy(g, r * 0.45, seed); g.translate(x, y, z);
  return paint(g, (_x, yy, _z, i) => C(dark).lerp(C(light), Math.max(0, Math.min(1, (yy - y) / r * 0.5 + 0.5))).multiplyScalar(0.9 + rnd(i + seed) * 0.2));
};
const branch = (x: number, y: number, z: number, len: number, rx: number, rz: number, r: number, col: string) => {
  const g = new THREE.CylinderGeometry(r * 0.5, r, len, 5, 1, true); g.translate(0, len / 2, 0); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z); return paint(g, () => C(col));
};

function pine(detail: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [trunk(7.5, 0.34, 0.1, 7, '#4a3324', '#6b4a32')];
  const tiers = 6;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), r = 2.5 * (1 - t * 0.78), h = 2.4 - t * 0.5, y = 1.6 + k * 1.05;
    const g = new THREE.ConeGeometry(r, h, detail ? 11 : 8, 2, true); g.translate(0, y + h / 2, 0); lumpy(g, 0.45 * (1 - t * 0.5), k + 3);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const ang = Math.atan2(p.getZ(i), p.getX(i)); const sag = Math.sin(ang * 5 + k) * 0.12 * (1 - (p.getY(i) - y) / h); p.setY(i, p.getY(i) - Math.max(0, sag)); }
    parts.push(paint(g, (_x, yy, _z, i) => C('#16432b').lerp(C('#3f8a4a'), Math.max(0, Math.min(1, (yy - y) / h))).multiplyScalar(0.88 + rnd(i + k) * 0.24)));
  }
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
}
function oak(detail: number): THREE.BufferGeometry {
  const d = detail ? 1 : 0, dk = '#2a6a32', lt = '#6aaa3e';
  const parts = [trunk(4.2, 0.5, 0.26, 8, '#4d382a', '#6e5238', 0.2), branch(0, 3.2, 0, 2.4, 0.5, -0.8, 0.2, '#5a4331'), branch(0, 3.6, 0, 2.2, -0.6, 0.7, 0.18, '#5a4331'),
    blob(2.1, 0, 5.7, 0, d, 1, dk, lt), blob(1.6, 1.7, 4.8, 0.3, d, 2, dk, lt), blob(1.7, -1.6, 4.9, -0.4, d, 3, dk, lt), blob(1.5, 0.3, 4.7, 1.7, d, 4, dk, lt), blob(1.5, -0.2, 5.0, -1.7, d, 5, dk, lt), blob(1.3, 0.2, 7.0, 0.2, d, 6, dk, '#7fbd45')];
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
}
function birch(detail: number): THREE.BufferGeometry {
  const d = detail ? 1 : 0, dk = '#4b8a3a', lt = '#9bd05a';
  const t = trunk(5.8, 0.2, 0.09, 6, '#e6e2d6', '#d8d3c4', 0.3);
  paint(t, (_x, y, _z, i) => (rnd(Math.floor(y * 3.1) + 5) > 0.7 ? C('#2b2622') : C('#e9e5d9')).multiplyScalar(0.9 + rnd(i) * 0.15));
  const parts = [t, blob(1.4, 0.2, 5.4, 0, d, 11, dk, lt, 1.2), blob(1.1, -0.9, 4.4, 0.4, d, 12, dk, lt, 1.1), blob(1.0, 0.9, 4.2, -0.5, d, 13, dk, lt, 1.1), blob(0.9, 0.1, 6.5, 0.2, d, 14, dk, lt, 1.1)];
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
}
function dead(): THREE.BufferGeometry {
  const b = '#3b3029', parts = [trunk(5, 0.38, 0.08, 6, '#2c2420', '#4a3d34', 0.5)];
  [[1.8, 0.9, 0.2], [2.6, -0.8, 0.9], [3.4, 0.7, -1], [4.1, -0.9, -0.4]].forEach(([y, a, o], k) => parts.push(branch(0, y, 0, 1.8 - k * 0.2, a * 0.5, o, 0.1, b)));
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
}

const SNOW = new THREE.Color('#e4ecff');
function Variant({ v, list, geo, shadow, sway }: { v: number; list: typeof trees; geo: THREE.BufferGeometry; shadow: boolean; sway: boolean }) {
  const mat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false }); return sway && v !== 3 ? windify(m, 0.9, 7) : m; }, [sway, v]);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => {
      o.position.set(t.x, -0.05, t.z); o.rotation.set((rnd(i + 3) - 0.5) * 0.06, rnd(i * 7 + 1) * 6.28, (rnd(i * 5 + 2) - 0.5) * 0.06); const s = t.s * (0.85 + rnd(i + 9) * 0.5); o.scale.set(s, s * (0.9 + rnd(i + 4) * 0.3), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      c.setRGB(1, 1, 1); if (ISLANDS[t.isl].theme === 'neve') c.copy(SNOW).multiplyScalar(0.95); else c.multiplyScalar(0.85 + rnd(i * 3) * 0.3);
      if (ISLANDS[t.isl].theme === 'mistica') c.lerp(new THREE.Color('#b9a0ff'), 0.4);
      m.setColorAt(i, c);
    });
    m.count = list.length; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m;
  }, [geo, mat, list, shadow]);
  return <primitive object={mesh} />;
}

/** Colisão só dos troncos perto do jogador (milhares de colisores ao mesmo tempo seriam caros). */
function NearColliders() {
  const [near, setNear] = useState<typeof trees>([]);
  const last = useMemo(() => ({ x: 1e9, z: 1e9 }), []);
  useFrame(() => {
    if (Math.hypot(player.x - last.x, player.z - last.z) < 12) return;
    last.x = player.x; last.z = player.z;
    setNear(trees.filter((t) => Math.hypot(t.x - player.x, t.z - player.z) < 55));
  });
  return <RigidBody type="fixed" colliders={false}>{near.map((t) => <CylinderCollider key={`${t.x}${t.z}`} args={[2, 0.45 * t.s]} position={[t.x, 2, t.z]} />)}</RigidBody>;
}

export function Trees({ low, sway }: { low: boolean; sway: boolean }) {
  const geos = useMemo(() => [pine(low ? 0 : 1), oak(low ? 0 : 1), birch(low ? 0 : 1), dead()], [low]);
  const lists = useMemo(() => [0, 1, 2, 3].map((v) => trees.filter((t) => t.v === v)), []);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return <>{lists.map((l, v) => l.length > 0 && <Variant key={v} v={v} list={l} geo={geos[v]} shadow={!low} sway={sway} />)}<NearColliders /></>;
}
