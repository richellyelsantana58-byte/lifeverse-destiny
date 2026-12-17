import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { BRIDGES, BRIDGE_HALF_WIDTH, ISLANDS, scatter, type Island, type Theme } from '@engine/islands';
import { player } from '../store';

const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
interface Layer { geo: THREE.BufferGeometry; mat: THREE.Material; y: number; scale?: number }
interface Style { count: number; radius: number; layers: Layer[]; landmark: 'arvore' | 'piramide' | 'montanha' | 'vulcao' | 'cristal' }
const cone = (r: number, h: number, n = 7) => new THREE.ConeGeometry(r, h, n), cyl = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 7);

const STYLES: Record<Exclude<Theme, 'cidade'>, Style> = {
  floresta: { count: 260, radius: 0.4, landmark: 'arvore', layers: [{ geo: cyl(0.25, 0.4, 3), mat: lambert('#5d3f2b'), y: 1.5 }, { geo: new THREE.IcosahedronGeometry(2.1, 0), mat: lambert('#2e8b45'), y: 4 }] },
  deserto: { count: 90, radius: 0.5, landmark: 'piramide', layers: [{ geo: cyl(0.45, 0.45, 3.2), mat: lambert('#3f8f55'), y: 1.6 }, { geo: new THREE.BoxGeometry(1.8, 0.35, 0.35), mat: lambert('#3f8f55'), y: 2 }] },
  neve: { count: 180, radius: 0.4, landmark: 'montanha', layers: [{ geo: cyl(0.2, 0.3, 1.6), mat: lambert('#5d3f2b'), y: 0.8 }, { geo: cone(1.6, 4), mat: lambert('#4d7d78'), y: 3.4 }, { geo: cone(0.8, 1.6), mat: lambert('#ffffff'), y: 5 }] },
  vulcao: { count: 110, radius: 1, landmark: 'vulcao', layers: [{ geo: new THREE.DodecahedronGeometry(1.3, 0), mat: lambert('#2d2628'), y: 0.7 }] },
  mistica: { count: 100, radius: 0.6, landmark: 'cristal', layers: [{ geo: new THREE.OctahedronGeometry(0.8, 0), mat: new THREE.MeshStandardMaterial({ color: '#9ff0ff', emissive: '#4a2fd0', roughness: 0.2 }), y: 1.6, scale: 2 }] },
};

function Field({ items, layer }: { items: { x: number; z: number; s: number }[]; layer: Layer }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!, o = new THREE.Object3D();
    items.forEach((t, i) => { o.position.set(t.x, layer.y * t.s, t.z); o.scale.set(t.s, t.s * (layer.scale ?? 1), t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  }, [items, layer]);
  return <instancedMesh ref={ref} args={[layer.geo, layer.mat, items.length]} receiveShadow />;
}

/** Marco visível de longe no lado oposto à ponte: [posição, raio de colisão, altura]. */
function landmark(i: Island) {
  const d = Math.hypot(i.x, i.z);
  return { x: i.x + (i.x / d) * i.r * 0.5, z: i.z + (i.z / d) * i.r * 0.5 };
}
function Landmark({ island, style }: { island: Island; style: Style }) {
  const { x, z } = landmark(island);
  return (
    <group position={[x, 0, z]}>
      {style.landmark === 'arvore' && <><mesh position-y={9} geometry={cyl(2, 3.5, 18)} material={lambert('#5d3f2b')} /><mesh position-y={22}><icosahedronGeometry args={[11, 1]} /><meshLambertMaterial color="#1f7a3a" /></mesh></>}
      {style.landmark === 'piramide' && <mesh position-y={11} rotation-y={Math.PI / 4}><coneGeometry args={[18, 22, 4]} /><meshLambertMaterial color="#c99a55" /></mesh>}
      {style.landmark === 'montanha' && <><mesh position-y={17}><coneGeometry args={[20, 34, 8]} /><meshLambertMaterial color="#8b9bb4" /></mesh><mesh position-y={28}><coneGeometry args={[7.2, 12.3, 8]} /><meshLambertMaterial color="#ffffff" /></mesh></>}
      {style.landmark === 'vulcao' && <><mesh position-y={13}><cylinderGeometry args={[6, 22, 26, 10, 1, true]} /><meshLambertMaterial color="#3a2b2b" side={THREE.DoubleSide} /></mesh><mesh position-y={25} rotation-x={-Math.PI / 2}><circleGeometry args={[6, 10]} /><meshBasicMaterial color="#ff6a1a" /></mesh></>}
      {style.landmark === 'cristal' && <mesh position-y={14} scale={[1, 2.4, 1]}><octahedronGeometry args={[6, 0]} /><meshStandardMaterial color="#c9b6ff" emissive="#5a30d0" roughness={0.15} /></mesh>}
    </group>
  );
}

/** Decoração só é desenhada quando o jogador está perto da ilha (carregamento por região). */
function IslandContent({ island, low }: { island: Island; low: boolean }) {
  const style = STYLES[island.theme as Exclude<Theme, 'cidade'>];
  const items = useMemo(() => scatter(island, style.count, island.name.length), [island, style]);
  const [near, setNear] = useState(false);
  useFrame(() => {
    const d = Math.hypot(player.x - island.x, player.z - island.z) - island.r;
    const next = d < (low ? 70 : 160);
    if (next !== near) setNear(next);
  });
  return <><Landmark island={island} style={style} />{near && style.layers.map((l, i) => <Field key={i} items={items} layer={l} />)}</>;
}

function Sea() {
  const ref = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#1f7fb5', roughness: 0.25, metalness: 0.25 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.time = uniforms.time;
      shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.z += sin(position.x * 0.09 + time) * 0.35 + cos(position.y * 0.11 + time * 1.3) * 0.3;');
    };
    return m;
  }, [uniforms]);
  useFrame(({ clock }) => { uniforms.time.value = clock.elapsedTime; });
  return <mesh ref={ref} rotation-x={-Math.PI / 2} position-y={-1.8} material={material}><planeGeometry args={[1800, 1800, 160, 160]} /></mesh>;
}

export function Archipelago({ low }: { low: boolean }) {
  return (
    <>
      <Sea />
      <RigidBody type="fixed" colliders={false}>
        {ISLANDS.map((i) => <CylinderCollider key={i.id} args={[1.5, i.r]} position={[i.x, -1.5, i.z]} />)}
        {ISLANDS.slice(1).map((i) => { const p = landmark(i); return <CylinderCollider key={i.id} args={[6, ['vulcao', 'neve', 'deserto'].includes(i.theme) ? 15 : 3.5]} position={[p.x, 6, p.z]} />; })}
        {ISLANDS.slice(1).flatMap((i) => { const s = STYLES[i.theme as Exclude<Theme, 'cidade'>]; return scatter(i, s.count, i.name.length).map((t, k) => <CylinderCollider key={i.id + k} args={[1.2, s.radius * t.s]} position={[t.x, 1.2, t.z]} />); })}
        {BRIDGES.map((b, i) => (
          <group key={i} position={[b.x, 0, b.z]} rotation-y={b.angle}>
            <CuboidCollider args={[BRIDGE_HALF_WIDTH, 0.2, b.length / 2]} position={[0, -0.2, 0]} />
            {[-1, 1].map((s) => <CuboidCollider key={s} args={[0.15, 0.6, b.length / 2 - 7]} position={[s * BRIDGE_HALF_WIDTH, 0.6, 0]} />)}
          </group>
        ))}
      </RigidBody>
      {ISLANDS.map((i) => (
        <group key={i.id} position={[i.x, 0, i.z]}>
          <mesh rotation-x={-Math.PI / 2} position-y={-0.03} receiveShadow><circleGeometry args={[i.r - 5, 72]} /><meshLambertMaterial color={i.ground} /></mesh>
          <mesh rotation-x={-Math.PI / 2} position-y={-0.04}><ringGeometry args={[i.r - 5, i.r, 72]} /><meshLambertMaterial color="#e8d49a" /></mesh>
          <mesh position-y={-2.05}><cylinderGeometry args={[i.r, i.r * 0.9, 4, 72, 1, true]} /><meshLambertMaterial color="#c4aa70" /></mesh>
        </group>
      ))}
      {BRIDGES.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation-y={b.angle}>
          <mesh position-y={-0.21} receiveShadow><boxGeometry args={[BRIDGE_HALF_WIDTH * 2, 0.4, b.length]} /><meshLambertMaterial color="#a77b4b" /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * BRIDGE_HALF_WIDTH, 1.1, 0]}><boxGeometry args={[0.3, 0.2, b.length - 14]} /><meshLambertMaterial color="#6b4a2c" /></mesh>)}
        </group>
      ))}
      {ISLANDS.slice(1).map((i) => <IslandContent key={i.id} island={i} low={low} />)}
    </>
  );
}
