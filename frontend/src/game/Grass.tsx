import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ISLANDS, onBridge } from '@engine/islands';
import { player, useQ } from '../store';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { windify } from './shaders';

const R = 42;
function hash(a: number, b: number) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Tufo: 6 folhas curvas de larguras e alturas diferentes, escuras na raiz e claras na ponta. */
const blade = (() => {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 1.047 + hash(k, 3) * 0.6, h = 0.7 + hash(k, 9) * 0.6, w = 0.07 + hash(k, 5) * 0.05, bend = 0.25 + hash(k, 2) * 0.35;
    const g = new THREE.PlaneGeometry(w, 1, 1, 4), p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i); p.setX(i, p.getX(i) * (1 - t * 0.92)); p.setZ(i, t * t * bend * h); p.setY(i, t * h);
      col.setRGB(0.1 + t * 0.34, 0.26 + t * 0.42, 0.07 + t * 0.1); c.set([col.r, col.g, col.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.rotateY(a); g.translate(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); parts.push(g);
  }
  const m = mergeGeometries(parts.map((g) => g.toNonIndexed()))!; return m;
})();

/** Grama instanciada ao redor do jogador, só nas ilhas gramadas, com vento no vertex shader. */
export function Grass() {
  const q = useQ(), count = q.grass;
  const ref = useRef<THREE.InstancedMesh>(null);
  const last = useRef({ x: 1e9, z: 1e9 });
  const mat = useMemo(() => windify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#ffffff' }), 1.6, 1), []);
  const o = useMemo(() => new THREE.Object3D(), []), tint = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    if (Math.hypot(player.x - last.current.x, player.z - last.current.z) < 5) return;
    last.current = { x: player.x, z: player.z };
    // grade de células ancorada no mundo: a grama não "nada" quando o jogador anda
    const step = Math.sqrt((Math.PI * R * R) / count), gx0 = Math.floor((player.x - R) / step), gz0 = Math.floor((player.z - R) / step);
    let n = 0;
    for (let gx = gx0; gx <= gx0 + Math.ceil((R * 2) / step); gx++) for (let gz = gz0; gz <= gz0 + Math.ceil((R * 2) / step); gz++) {
      if (n >= count) break;
      const x = (gx + hash(gx, gz)) * step, z = (gz + hash(gz, gx + 91)) * step;
      if (Math.hypot(x - player.x, z - player.z) > R) continue;
      const isl = ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) < i.r - 7);
      if (!isl || isl.theme === 'neve' || isl.theme === 'vulcao' || onBridge(x, z)) continue;
      // na ilha da cidade, grama só fora das ruas/praça (a vila tem a sua própria vegetação)
      if (isl.theme === 'cidade' && ((Math.abs(x) < 58 && Math.abs(z) < 58) || (Math.abs(x) < 24 && z < -55 && z > -90))) continue;
      if (isl.theme === 'deserto' && hash(gx, gz + 5) > 0.18) continue;
      const s = 0.55 + hash(gx + 7, gz) * 0.9;
      tint.set(isl.theme === 'mistica' ? '#b9a0ff' : isl.theme === 'deserto' ? '#d8c27a' : isl.theme === 'floresta' ? '#9fd17a' : '#ffffff').multiplyScalar(0.8 + hash(gx * 3, gz) * 0.4);
      o.position.set(x, 0, z); o.rotation.set(0, hash(gz, gx) * 6.28, 0); o.scale.set(s, s * (0.8 + hash(gz, gx + 3) * 0.5), s); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, tint); n++;
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere();
  });
  if (!count) return null;
  return <instancedMesh key={count} ref={ref} args={[blade, mat, count]} frustumCulled={false} />;
}
