import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ISLANDS, onBridge } from '@engine/islands';
import { player, useQ } from '../store';
import { windify } from './shaders';

const R = 36;
function hash(a: number, b: number) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const blade = (() => {
  const g = new THREE.PlaneGeometry(0.1, 1, 1, 3); g.translate(0, 0.5, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 0.85)); col.setRGB(0.22 + y * 0.3, 0.42 + y * 0.28, 0.15 + y * 0.06); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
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
      if (!isl || isl.theme === 'cidade' || isl.theme === 'neve' || isl.theme === 'deserto' || isl.theme === 'vulcao' || onBridge(x, z)) continue;
      const s = 0.35 + hash(gx + 7, gz) * 0.55;
      tint.set(isl.theme === 'mistica' ? '#a98cff' : '#ffffff');
      o.position.set(x, 0, z); o.rotation.set(0, hash(gz, gx) * 6.28, 0); o.scale.set(1, s, 1); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, tint); n++;
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere();
  });
  if (!count) return null;
  return <instancedMesh key={count} ref={ref} args={[blade, mat, count]} frustumCulled={false} />;
}
