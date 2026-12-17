import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { buildingBoxes, buildings, propBoxes, props, roads, trees, PLAZA, WORLD_LIMIT, type Box, type Placement } from '@engine/world';
import { useModel } from './assets';

/** Uma InstancedMesh por malha de cada modelo: poucas draw calls mesmo com muitas peças. */
function Instances({ geometry, material, matrices, shadow }: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; matrices: THREE.Matrix4[]; shadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    matrices.forEach((x, i) => m.setMatrixAt(i, x));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} castShadow={shadow} receiveShadow />;
}

const place = (p: Placement) => new THREE.Matrix4().compose(
  new THREE.Vector3(p.x, p.y ?? 0, p.z),
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot),
  new THREE.Vector3(p.scale, p.sy ?? p.scale, p.scale));

function Models({ list, shadow }: { list: Placement[]; shadow: boolean }) {
  const { scene } = useModel('city');
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const groups = new Map<string, Placement[]>();
    for (const p of list) groups.set(p.model, [...(groups.get(p.model) ?? []), p]);
    return [...groups].flatMap(([model, ps]) => {
      const node = scene.getObjectByName(model);
      if (!node) throw new Error(`Modelo ausente: ${model}`);
      const meshes: THREE.Mesh[] = [];
      node.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      return meshes.map((mesh) => ({ key: model + mesh.uuid, mesh, matrices: ps.map((p) => place(p).multiply(mesh.matrixWorld)) }));
    });
  }, [scene, list]);
  return <>{parts.map((x) => <Instances key={x.key} geometry={x.mesh.geometry} material={x.mesh.material} matrices={x.matrices} shadow={shadow} />)}</>;
}

const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2, 6);
const crownGeo = new THREE.ConeGeometry(1.5, 3.6, 7);
const trunkMat = new THREE.MeshLambertMaterial({ color: '#6b4a32' });
const crownMat = new THREE.MeshLambertMaterial({ color: '#2f7d4a' });
const treeMatrices = (y: number) => trees.map((t) => new THREE.Matrix4().compose(
  new THREE.Vector3(t.x, y * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s)));

const Cuboids = ({ boxes }: { boxes: Box[] }) => <>{boxes.map((b, i) => <CuboidCollider key={i} args={[b.hx, b.hy, b.hz]} position={[b.x, b.y, b.z]} />)}</>;

function Castle() {
  const towers = [[-14, -66], [14, -66], [-14, -80], [14, -80]];
  return (
    <group>
      {towers.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position-y={7} castShadow><cylinderGeometry args={[3, 3.4, 14, 10]} /><meshLambertMaterial color="#b9b4c7" /></mesh>
          <mesh position-y={16.5}><coneGeometry args={[4, 5, 10]} /><meshLambertMaterial color="#5b4b9a" /></mesh>
        </group>
      ))}
      {[[0, -80, 28, 2], [-14, -73, 2, 14], [14, -73, 2, 14], [-8.5, -66, 9, 2], [8.5, -66, 9, 2]].map(([x, z, w, d]) => (
        <mesh key={`${x}${z}`} position={[x, 4, z]} castShadow receiveShadow><boxGeometry args={[w, 8, d]} /><meshLambertMaterial color="#a9a3b8" /></mesh>
      ))}
    </group>
  );
}
const castleBoxes: Box[] = [[0, -80, 14, 1], [-14, -73, 1, 7], [14, -73, 1, 7], [-10, -66, 7.5, 3], [10, -66, 7.5, 3]]
  .map(([x, z, hx, hz]) => ({ x, y: 4, z, hx, hy: 4, hz }));

export function City({ low }: { low: boolean }) {
  const lim = WORLD_LIMIT + 24;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[120, 0.5, 120]} position={[0, -0.5, 0]} />
        <Cuboids boxes={buildingBoxes} />
        <Cuboids boxes={propBoxes} />
        <Cuboids boxes={castleBoxes} />
        <Cuboids boxes={[
          { x: 0, y: 5, z: lim + 8, hx: 100, hy: 5, hz: 1 }, { x: 0, y: 5, z: -lim - 24, hx: 100, hy: 5, hz: 1 },
          { x: lim + 8, y: 5, z: 0, hx: 1, hy: 5, hz: 100 }, { x: -lim - 8, y: 5, z: 0, hx: 1, hy: 5, hz: 100 }]} />
        <CylinderCollider args={[0.5, 3]} position={[PLAZA.x, 0.5, PLAZA.z]} />
        {trees.map((t, i) => <CylinderCollider key={i} args={[1.5, 0.35 * t.s]} position={[t.x, 1.5, t.z]} />)}
        {/* degraus para testar autostep */}
        {[0, 1, 2].map((k) => <CuboidCollider key={k} args={[2, 0.15 * (k + 1), 0.4]} position={[10, 0.15 * (k + 1), 7.6 - k * 0.8]} />)}
      </RigidBody>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow><planeGeometry args={[240, 240]} /><meshLambertMaterial color="#6fa35a" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[PLAZA.x, 0.015, PLAZA.z]} receiveShadow><planeGeometry args={[20, 20]} /><meshLambertMaterial color="#c9b89a" /></mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[10, 0.15 * (k + 1), 7.6 - k * 0.8]} castShadow receiveShadow><boxGeometry args={[4, 0.3 * (k + 1), 0.8]} /><meshLambertMaterial color="#a89a86" /></mesh>
      ))}
      <Models list={roads} shadow={false} />
      <Models list={buildings} shadow={!low} />
      <Models list={props} shadow={!low} />
      <Instances geometry={trunkGeo} material={trunkMat} matrices={useMemo(() => treeMatrices(1), [])} shadow={!low} />
      <Instances geometry={crownGeo} material={crownMat} matrices={useMemo(() => treeMatrices(3.4), [])} shadow={!low} />
      <Castle />
      {Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * Math.PI * 2, h = 24 + (k % 4) * 8;
        return <mesh key={k} position={[Math.cos(a) * 125, h / 2 - 2, Math.sin(a) * 125]}><coneGeometry args={[30, h, 6]} /><meshLambertMaterial color="#56708a" /></mesh>;
      })}
    </>
  );
}
