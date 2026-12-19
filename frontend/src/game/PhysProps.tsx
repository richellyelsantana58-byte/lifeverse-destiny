import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useQ } from '../store';
import { debris } from './fx';
import { GROUND_SURFACES, makeSurface } from './textures';

/** Caixotes e barris de verdade: o jogador empurra, eles caem, rolam e se empilham (Rapier dinâmico). */
const CRATES: [number, number, number][] = [[6, 0.5, 4], [6, 1.5, 4.1], [8, 0.5, 4.4], [-4, 0.5, 12], [-4.1, 1.5, 12.1], [-2.8, 0.5, 12], [12, 0.5, -6], [13.2, 0.5, -6.2]];
const BARRELS: [number, number, number][] = [[3, 0.6, 14], [4.1, 0.6, 14.4], [3.5, 1.7, 14.2], [-8, 0.6, 3], [-9.1, 0.6, 3.3]];

export const propBodies: RapierRigidBody[] = [];

export function PhysProps() {
  const q = useQ();
  const wood = useMemo(() => { const s = makeSurface({ ...GROUND_SURFACES.madeira }); return new THREE.MeshStandardMaterial({ map: s.map, normalMap: q.normalMaps ? s.normal : null, roughness: 0.85, color: '#c9a070' }); }, [q.normalMaps]);
  const barrelMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.7, metalness: 0.1 }), []);
  return (
    <>
      {CRATES.map((p, i) => (
        <RigidBody key={`c${i}`} ref={(r) => { if (r) propBodies[i] = r; }} position={p} colliders={false} mass={14} linearDamping={0.3} angularDamping={0.5}>
          <CuboidCollider args={[0.5, 0.5, 0.5]} friction={0.8} restitution={0.05} />
          <mesh castShadow receiveShadow material={wood}><boxGeometry args={[1, 1, 1]} /></mesh>
        </RigidBody>
      ))}
      {BARRELS.map((p, i) => (
        <RigidBody key={`b${i}`} ref={(r) => { if (r) propBodies[CRATES.length + i] = r; }} position={p} colliders={false} mass={9} linearDamping={0.25} angularDamping={0.3}>
          <CylinderCollider args={[0.6, 0.45]} friction={0.6} restitution={0.15} />
          <mesh castShadow receiveShadow material={barrelMat}><cylinderGeometry args={[0.45, 0.45, 1.2, 12]} /></mesh>
          {[-0.35, 0.35].map((y) => <mesh key={y} position-y={y}><torusGeometry args={[0.455, 0.035, 6, 16]} /><meshStandardMaterial color="#2b2b2b" metalness={0.7} roughness={0.4} /></mesh>)}
        </RigidBody>
      ))}
      <Debris />
    </>
  );
}

/** Pedaços de pedra/gosma lançados quando um inimigo morre. Reaproveita um grupo fixo de corpos rígidos. */
function Debris() {
  const q = useQ(), N = 32;
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const life = useRef<number[]>([]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const next = useRef(0);
  const geo = useMemo(() => new THREE.DodecahedronGeometry(0.22, 0), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.8 }), []);
  const park = (b: RapierRigidBody | null | undefined) => { if (!b) return; b.setGravityScale(0, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.setTranslation({ x: 0, y: -50, z: 0 }, true); };
  useFrame((_, dt) => {
    while (debris.length) {
      const d = debris.pop()!;
      for (let k = 0; k < Math.min(d.count, q.debris); k++) {
        const i = next.current = (next.current + 1) % N, b = bodies.current[i], m = meshes.current[i]; if (!b || !m) continue;
        b.setGravityScale(1, true); b.setTranslation({ x: d.x + (Math.random() - 0.5), y: d.y, z: d.z + (Math.random() - 0.5) }, true);
        const a = Math.random() * 6.28, s = 2 + Math.random() * 4;
        b.setLinvel({ x: Math.cos(a) * s, y: 4 + Math.random() * 4, z: Math.sin(a) * s }, true); b.setAngvel({ x: Math.random() * 8, y: Math.random() * 8, z: Math.random() * 8 }, true);
        (m.material as THREE.MeshStandardMaterial).color.set(d.color); m.visible = true; life.current[i] = 5 + Math.random() * 2;
      }
    }
    for (let i = 0; i < N; i++) { if (life.current[i] > 0 && (life.current[i] -= dt) <= 0) { park(bodies.current[i]); const m = meshes.current[i]; if (m) m.visible = false; } }
  });
  return <>{Array.from({ length: N }, (_, i) => (
    <RigidBody key={`${N}-${i}`} gravityScale={0} ref={(r) => { bodies.current[i] = r; }} position={[0, -50, 0]} colliders={false} mass={1} restitution={0.3}>
      <CuboidCollider args={[0.15, 0.15, 0.15]} friction={0.7} />
      <mesh ref={(r) => { meshes.current[i] = r; }} geometry={geo} material={mat.clone()} castShadow visible={false} />
    </RigidBody>
  ))}</>;
}
