import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CRATER } from '@engine/events';
import { worldClock } from '../store';
import { fx } from './fx';

/** Evento do meteoro: cometa vermelho no aviso, queda ao meio-dia do dia 100 e cratera em brasa onde o Colosso desperta. */
export function Meteor() {
  const rock = useRef<THREE.Group>(null), trail = useRef<THREE.Mesh>(null), crater = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null), omen = useRef<THREE.Mesh>(null);
  const hit = useRef(false);
  useFrame(({ clock }) => {
    const m = worldClock.meteor, t = clock.elapsedTime;
    const phase = m?.phase ?? 'none', fall = phase === 'falling', after = phase === 'boss' || (fall && hit.current);
    if (omen.current) { omen.current.visible = phase === 'warning'; omen.current.position.set(CRATER.x - 260, 190 + Math.sin(t * 0.2) * 6, CRATER.z - 300); omen.current.scale.setScalar(1 + Math.sin(t * 2) * 0.08); }
    let p = 0;
    if (fall && m) p = Math.min(1, (m.hour - 12) / 0.6);
    if (rock.current) {
      rock.current.visible = fall && p < 1;
      const k = 1 - p, ex = 380 * k, ey = 520 * k, ez = -300 * k;
      rock.current.position.set(CRATER.x + ex, ey, CRATER.z + ez);
      if (trail.current) { trail.current.lookAt(CRATER.x, 0, CRATER.z); }
    }
    if (fall && p >= 1 && !hit.current) { hit.current = true; fx.shake = 1.2; }
    if (!fall && phase !== 'boss') hit.current = false;
    if (crater.current) crater.current.visible = after;
    if (light.current) light.current.intensity = (after ? 60 : 0) * (0.8 + 0.2 * Math.sin(t * 7));
  });
  return (
    <>
      <mesh ref={omen}><sphereGeometry args={[7, 12, 12]} /><meshBasicMaterial color="#ff5a2a" fog={false} /></mesh>
      <group ref={rock}>
        <mesh><icosahedronGeometry args={[7, 1]} /><meshBasicMaterial color="#ffb060" fog={false} /></mesh>
        <mesh ref={trail} position={[0, 0, 0]}><coneGeometry args={[7, 140, 10, 1, true]} /><meshBasicMaterial color="#ff6a2a" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} side={THREE.DoubleSide} /></mesh>
      </group>
      <group ref={crater} position={[CRATER.x, 0, CRATER.z]} visible={false}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.08}><circleGeometry args={[CRATER.radius, 28]} /><meshStandardMaterial color="#1a0f0a" roughness={1} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.12}><ringGeometry args={[CRATER.radius * 0.55, CRATER.radius * 0.8, 28]} /><meshBasicMaterial color="#ff5a1a" transparent opacity={0.7} /></mesh>
        <mesh position-y={1.2}><icosahedronGeometry args={[3.2, 0]} /><meshStandardMaterial color="#3a2a22" emissive="#ff4a10" emissiveIntensity={0.9} flatShading /></mesh>
        {Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return <mesh key={i} position={[Math.cos(a) * CRATER.radius * 0.95, 0.6, Math.sin(a) * CRATER.radius * 0.95]} rotation={[a, a * 2, 0]}><dodecahedronGeometry args={[1.1 + (i % 3) * 0.4, 0]} /><meshStandardMaterial color="#2c2320" emissive="#ff3a08" emissiveIntensity={0.12} flatShading /></mesh>; })}
        <pointLight ref={light} color="#ff6a1a" position-y={4} distance={70} />
      </group>
    </>
  );
}
