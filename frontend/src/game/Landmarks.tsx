import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { daylight } from '@engine/daynight';
import { PLAZA } from '@engine/world';
import { detailify } from './detail';
import { windify } from './shaders';
import { useUi } from '../store';

const stone = detailify(new THREE.MeshStandardMaterial({ color: '#b7b2a6', roughness: 0.85 }), 'wall');
const darkStone = detailify(new THREE.MeshStandardMaterial({ color: '#8d897f', roughness: 0.9 }), 'wall');
const iron = new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.45, metalness: 0.8 });
const gold = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.35, metalness: 0.9 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb347', emissiveIntensity: 1, roughness: 0.2 });
const bannerMats = ['#1f4f9c', '#7a1f2a'].map((c) => windify(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }), 0.35, 1.2));
const hedge = detailify(new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 1 }), 'prop');

/** Estátua de pedra de uma figura encapuzada com cajado, sobre um pedestal em degraus. */
function Statue({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[1.2, 2.2]} position={[0, 1.2, 0]} /></RigidBody>
      <mesh position-y={0.2} castShadow receiveShadow material={darkStone}><boxGeometry args={[4.6, 0.4, 4.6]} /></mesh>
      <mesh position-y={0.65} castShadow receiveShadow material={stone}><boxGeometry args={[3.6, 0.5, 3.6]} /></mesh>
      <mesh position-y={1.9} castShadow receiveShadow material={stone}><boxGeometry args={[2.2, 2, 2.2]} /></mesh>
      <mesh position-y={3.05} material={darkStone}><boxGeometry args={[2.6, 0.3, 2.6]} /></mesh>
      <group position-y={3.2}>
        <mesh position-y={1.8} castShadow material={stone}><coneGeometry args={[1.05, 3.6, 12]} /></mesh>
        <mesh position-y={3.85} castShadow material={stone}><sphereGeometry args={[0.38, 14, 12]} /></mesh>
        <mesh position-y={3.95} castShadow material={stone}><coneGeometry args={[0.55, 0.9, 10]} /></mesh>
        <mesh position={[0.95, 2.6, 0.2]} rotation-z={-0.5} castShadow material={stone}><cylinderGeometry args={[0.16, 0.2, 1.6, 8]} /></mesh>
        <mesh position={[-0.9, 2.5, 0.4]} rotation={[-0.8, 0, 0.4]} castShadow material={stone}><cylinderGeometry args={[0.15, 0.2, 1.5, 8]} /></mesh>
        <mesh position={[1.25, 2.6, 0.5]} castShadow material={iron}><cylinderGeometry args={[0.06, 0.06, 5, 6]} /></mesh>
        <mesh position={[1.25, 5.2, 0.5]} material={gold}><octahedronGeometry args={[0.28]} /></mesh>
      </group>
    </group>
  );
}

/** Poste de iluminação com lanterna; acende ao entardecer. */
function Lamp({ x, z, glow }: { x: number; z: number; glow: React.MutableRefObject<number> }) {
  const lantern = useRef<THREE.Mesh>(null);
  useFrame(() => { if (lantern.current) (lantern.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + glow.current * 5; });
  const mat = useMemo(() => glassMat.clone(), []);
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[2.4, 0.18]} position={[0, 2.4, 0]} /></RigidBody>
      <mesh position-y={0.25} castShadow material={iron}><cylinderGeometry args={[0.28, 0.34, 0.5, 8]} /></mesh>
      <mesh position-y={2.4} castShadow material={iron}><cylinderGeometry args={[0.07, 0.11, 4.4, 8]} /></mesh>
      <mesh position-y={4.4} material={iron}><cylinderGeometry args={[0.32, 0.2, 0.18, 8]} /></mesh>
      <mesh ref={lantern} position-y={4.75} material={mat}><boxGeometry args={[0.38, 0.56, 0.38]} /></mesh>
      <mesh position-y={5.15} material={iron}><coneGeometry args={[0.38, 0.32, 4]} /></mesh>
    </group>
  );
}

function Banner({ x, z, color }: { x: number; z: number; color: number }) {
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[3, 0.12]} position={[0, 3, 0]} /></RigidBody>
      <mesh position-y={3} castShadow material={iron}><cylinderGeometry args={[0.07, 0.09, 6, 6]} /></mesh>
      <mesh position={[0, 5.8, 0]} rotation-z={Math.PI / 2} material={iron}><cylinderGeometry args={[0.05, 0.05, 1.5, 6]} /></mesh>
      <mesh position={[0, 4.55, 0]} material={bannerMats[color]}><planeGeometry args={[1.2, 2.5, 4, 8]} /></mesh>
      <mesh position={[0, 4.55, 0.01]} material={gold}><circleGeometry args={[0.28, 6]} /></mesh>
    </group>
  );
}

/** Canteiro com sebe e flores. */
function Bed({ x, z, w, d, flower }: { x: number; z: number; w: number; d: number; flower: string }) {
  const flowers = useMemo(() => Array.from({ length: Math.round(w * d * 2.2) }, () => [(Math.random() - 0.5) * (w - 0.3), (Math.random() - 0.5) * (d - 0.3)] as const), [w, d]);
  const fm = useMemo(() => new THREE.MeshStandardMaterial({ color: flower, roughness: 0.7, emissive: flower, emissiveIntensity: 0.15 }), [flower]);
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CuboidCollider args={[w / 2, 0.3, d / 2]} position={[0, 0.3, 0]} /></RigidBody>
      <mesh position-y={0.25} receiveShadow castShadow material={hedge}><boxGeometry args={[w, 0.5, d]} /></mesh>
      {flowers.map(([fx, fz], i) => <mesh key={i} position={[fx, 0.55, fz]} material={fm}><sphereGeometry args={[0.1, 6, 5]} /></mesh>)}
    </group>
  );
}

export function Landmarks() {
  const hour = useUi((s) => s.hour), glow = useRef(0);
  glow.current = 1 - daylight(hour);
  const { x, z } = PLAZA;
  const lamps: [number, number][] = [[x - 9, z - 5], [x - 9, z + 5], [x + 9, z - 5], [x + 9, z + 5], [x - 5, z + 9], [x + 5, z + 9], [x - 5, z - 9], [x + 5, z - 9]];
  return (
    <>
      <Statue x={x} z={z - 6.5} />
      {lamps.map(([lx, lz], i) => <Lamp key={i} x={lx} z={lz} glow={glow} />)}
      {[[x - 9.5, z], [x + 9.5, z]].map(([bx, bz], i) => <Banner key={i} x={bx} z={bz} color={i} />)}
      <Bed x={x - 6.5} z={z + 6} w={3.6} d={1.4} flower="#ff7ab0" /><Bed x={x + 6.5} z={z + 6} w={3.6} d={1.4} flower="#ffd35c" />
      <Bed x={x - 6.5} z={z - 2.5} w={1.4} d={3.6} flower="#c28bff" /><Bed x={x + 6.5} z={z - 2.5} w={1.4} d={3.6} flower="#ff7a5a" />
    </>
  );
}
