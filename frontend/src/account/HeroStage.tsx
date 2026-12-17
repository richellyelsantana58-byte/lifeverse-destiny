import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { defaultLook, type Appearance } from '@engine/appearance';
import { Avatar } from '../game/Avatar';

const HEROES: [Appearance, number, number][] = [
  [{ ...defaultLook('knight'), color: 'oceano' }, 0, 0.5],
  [{ ...defaultLook('mage'), hat: 'none', hair: 'longo', hairColor: 'prateado', accessory: 'asas' }, -1.7, -0.3],
  [{ ...defaultLook('rogue'), hat: 'coroa', color: 'rubi', hair: 'rabo', hairColor: 'ruivo' }, 1.7, -0.3],
];

function World({ looks, spin, shift }: { looks: [Appearance, number, number][]; spin: boolean; shift: number }) {
  const group = useRef<THREE.Group>(null);
  const stars = useMemo(() => new THREE.BufferGeometry().setFromPoints(Array.from({ length: 450 }, () =>
    new THREE.Vector3((Math.random() - 0.5) * 30, Math.random() * 16 - 3, -4 - Math.random() * 14))), []);
  const points = useRef<THREE.Points>(null);
  useFrame(({ camera, clock, size }) => {
    const t = clock.elapsedTime;
    const wide = size.width > size.height;
    camera.position.set(Math.sin(t * 0.2) * 0.3, 1.7, wide ? 6 : 9);
    camera.lookAt(0, 1, 0);
    if (group.current) { group.current.position.x = wide ? shift : 0; group.current.rotation.y = spin ? t * 0.5 : 0; }
    if (points.current) points.current.position.y = Math.sin(t * 0.4) * 0.15;
  });
  return (
    <>
      <hemisphereLight args={['#c9c2ff', '#20183f', 1.4]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#fff1d6" />
      <pointLight position={[-3, 2, -2]} intensity={30} color="#8f5bff" />
      <points ref={points} geometry={stars}><pointsMaterial color="#cfd6ff" size={0.05} /></points>
      <group ref={group}>
        <mesh position-y={-0.2}><cylinderGeometry args={[looks.length > 1 ? 2.8 : 1.2, looks.length > 1 ? 1.6 : 0.8, 0.4, 9]} /><meshStandardMaterial color="#4a3a86" flatShading /></mesh>
        <mesh position-y={0.01} rotation-x={-Math.PI / 2}><ringGeometry args={looks.length > 1 ? [2.4, 2.55, 48] : [0.95, 1.05, 48]} /><meshBasicMaterial color="#ffd35c" /></mesh>
        <Suspense fallback={null}>
          {looks.map(([look, x, z], i) => <group key={i} position={[x, 0, z]}><Avatar look={look} getAnim={() => (looks.length > 1 && i === 1 ? 'Cheer' : 'Idle')} /></group>)}
        </Suspense>
      </group>
    </>
  );
}

/** Cenário 3D das telas de entrada e do editor. */
export function HeroStage({ look, shift = -1.6 }: { look?: Appearance; shift?: number }) {
  const looks = useMemo<[Appearance, number, number][]>(() => (look ? [[look, 0, 0]] : HEROES), [look]);
  return <div className="stage"><Canvas dpr={[1, 1.5]} camera={{ fov: 45 }}><World looks={looks} spin={!!look} shift={shift} /></Canvas></div>;
}
