import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { boats, stepBoats } from './boats';
import { detailify } from './detail';

const hullShape = (() => {
  const s = new THREE.Shape(); // vista de cima: x = boca, y = comprimento (proa em +y)
  s.moveTo(0, 3.6); s.bezierCurveTo(0.9, 2.6, 1.3, 1.2, 1.25, -0.6); s.lineTo(1.0, -2.9); s.quadraticCurveTo(0, -3.2, -1.0, -2.9); s.lineTo(-1.25, -0.6); s.bezierCurveTo(-1.3, 1.2, -0.9, 2.6, 0, 3.6);
  return s;
})();
const hullGeo = (() => { const g = new THREE.ExtrudeGeometry(hullShape, { depth: 1.15, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 14 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.45, 0); return g; })();
const deckGeo = (() => { const g = new THREE.ShapeGeometry(hullShape, 14); g.scale(0.88, 0.9, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0.52, 0); return g; })();
const wood = detailify(new THREE.MeshStandardMaterial({ color: '#7a4f2e', roughness: 0.85 }), 'prop');
const deckMat = detailify(new THREE.MeshStandardMaterial({ color: '#b98a54', roughness: 0.9 }), 'prop');
const sailMat = new THREE.MeshLambertMaterial({ color: '#f1e6cf', side: THREE.DoubleSide });
const sailGeo = (() => { const g = new THREE.PlaneGeometry(3.2, 4.2, 10, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 3.2 + 0.5) * Math.PI) * 0.55); g.translate(0, 3.6, 0); return g; })();

export function Boats({ low }: { low: boolean }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const sails = useRef<(THREE.Object3D | null)[]>([]);
  useMemo(() => 0, []);
  useFrame(({ clock }, dt) => {
    stepBoats(Math.min(dt, 0.05));
    const t = clock.elapsedTime;
    boats.forEach((b, i) => {
      const g = refs.current[i]; if (!g) return;
      const bob = Math.sin(t * 1.3 + i) * 0.07, pitch = Math.sin(t * 0.9 + i * 2) * 0.025 - b.speed * 0.004;
      g.position.set(b.x, -1.45 + bob, b.z);
      g.rotation.set(pitch, b.heading, b.roll + Math.sin(t * 1.1 + i) * 0.03, 'YXZ');
      const s = sails.current[i]; if (s) s.rotation.y = Math.sin(t * 0.8 + i) * 0.06 - b.roll * 0.8;
    });
  });
  return (
    <>
      {boats.map((b, i) => (
        <group key={b.id} ref={(el) => { refs.current[i] = el; }}>
          <mesh geometry={hullGeo} material={wood} castShadow={!low} receiveShadow />
          <mesh geometry={deckGeo} material={deckMat} receiveShadow />
          <mesh position={[0, 2.4, 0.6]} castShadow={!low}><cylinderGeometry args={[0.09, 0.12, 5, 8]} /><primitive object={wood} attach="material" /></mesh>
          <mesh position={[0, 4.6, 0.6]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.06, 0.06, 3.4, 6]} /><primitive object={wood} attach="material" /></mesh>
          <group position={[0, 0, 0.6]} ref={(el) => { sails.current[i] = el; }}><mesh geometry={sailGeo} material={sailMat} castShadow={!low} /></group>
          <mesh position={[0, 0.9, -2.9]}><boxGeometry args={[1.5, 0.12, 0.5]} /><primitive object={wood} attach="material" /></mesh>
          <mesh position={[0, 0.55, 3.55]}><sphereGeometry args={[0.12, 8, 6]} /><meshBasicMaterial color="#ffcf6a" /></mesh>
        </group>
      ))}
    </>
  );
}
