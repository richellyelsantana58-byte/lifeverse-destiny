import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { buildingBoxes, buildings, propBoxes, props, roads, trees, PLAZA, type Box, type Placement } from '@engine/world';
import { useModel } from './assets';
import { windify } from './shaders';
import { detailify, type DetailKind } from './detail';
import { GROUND_SURFACES, makeSurface } from './textures';
import { useQ } from '../store';
import { useFrame } from '@react-three/fiber';
import { bstate, stepBuildings, useWorld } from './destruction';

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

const detailCache = new Map<string, THREE.Material>();
/** Cada tipo de superfície recebe uma cópia do material do GLB com o shader de detalhe correspondente. */
function detailed(m: THREE.Material | THREE.Material[], kind: DetailKind): THREE.Material | THREE.Material[] {
  const one = (x: THREE.Material) => { const k = `${x.uuid}${kind}`; let c = detailCache.get(k); if (!c) { c = detailify(x.clone() as THREE.MeshStandardMaterial, kind); detailCache.set(k, c); } return c; };
  return Array.isArray(m) ? m.map(one) : one(m);
}

function Models({ list, shadow, kind }: { list: Placement[]; shadow: boolean; kind: DetailKind }) {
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
      return meshes.map((mesh) => ({ key: model + mesh.uuid, mesh, material: detailed(mesh.material, kind), matrices: ps.map((p) => place(p).multiply(mesh.matrixWorld)) }));
    });
  }, [scene, list, kind]);
  return <>{parts.map((x) => <Instances key={x.key} geometry={x.mesh.geometry} material={x.material} matrices={x.matrices} shadow={shadow} />)}</>;
}

const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2, 6);
const crownGeo = new THREE.ConeGeometry(1.5, 3.6, 7);
const trunkMat = detailify(new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.95 }), 'prop');
const castleWall = detailify(new THREE.MeshStandardMaterial({ color: '#b9b4c7', roughness: 0.9 }), 'wall');
const castleBlock = detailify(new THREE.MeshStandardMaterial({ color: '#a9a3b8', roughness: 0.9 }), 'wall');
const crownMat = windify(new THREE.MeshLambertMaterial({ color: '#2f7d4a' }), 1.2, 3.6);
const crownStill = new THREE.MeshLambertMaterial({ color: '#2f7d4a' });
const treeMatrices = (y: number) => trees.map((t) => new THREE.Matrix4().compose(
  new THREE.Vector3(t.x, y * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s)));

/** Construções destrutíveis: cada instância é recalculada só quando muda (abalo, rachadura, desabamento). */
function Destructibles({ shadow }: { shadow: boolean }) {
  const { scene } = useModel('city');
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const groups = new Map<string, number[]>();
    buildings.forEach((p, i) => groups.set(p.model, [...(groups.get(p.model) ?? []), i]));
    return [...groups].flatMap(([model, idx]) => {
      const node = scene.getObjectByName(model)!; const meshes: THREE.Mesh[] = [];
      node.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      return meshes.map((mesh) => ({ key: model + mesh.uuid, mesh, idx, material: detailed(mesh.material, 'wall') }));
    });
  }, [scene]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color(), up: new THREE.Vector3(0, 1, 0) }), []);
  useFrame(({ clock }, dt) => {
    stepBuildings(Math.min(dt, 0.05));
    const T = tmp; let any = false;
    parts.forEach((pt, k) => {
      const im = refs.current[k]; if (!im) return;
      pt.idx.forEach((bi, n) => {
        const st = bstate[bi]; if (!st.dirty) return; any = true;
        const p = buildings[bi], h = 3 * p.scale, wob = st.shake * Math.sin(clock.elapsedTime * 60) * 0.02;
        const t = st.t, sink = t * t * h * 0.95, tiltAng = t * st.tilt * 1.4 + wob;
        T.q.setFromAxisAngle(T.up, p.rot).multiply(new THREE.Quaternion().setFromEuler(T.e.set(tiltAng, 0, -tiltAng * 0.6 + wob)));
        T.p.set(p.x, (p.y ?? 0) - sink, p.z); T.s.set(p.scale, (p.sy ?? p.scale) * (t >= 0.999 ? 0.0001 : 1 - t * 0.25), p.scale);
        T.m.compose(T.p, T.q, T.s).multiply(pt.mesh.matrixWorld); im.setMatrixAt(n, T.m);
        const dmg = 1 - st.hp / st.max, c = 1 - dmg * 0.55; im.setColorAt(n, T.c.setRGB(c, c * 0.96, c * 0.92));
      });
      if (any) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    });
    bstate.forEach((s) => { s.dirty = false; });
  });
  return <>{parts.map((pt, k) => <instancedMesh key={pt.key} ref={(r) => { refs.current[k] = r; }} args={[pt.mesh.geometry, pt.material, pt.idx.length]} castShadow={shadow} receiveShadow frustumCulled={false} />)}</>;
}

const Cuboids = ({ boxes }: { boxes: Box[] }) => <>{boxes.map((b, i) => <CuboidCollider key={i} args={[b.hx, b.hy, b.hz]} position={[b.x, b.y, b.z]} />)}</>;

function Castle() {
  const towers = [[-14, -66], [14, -66], [-14, -80], [14, -80]];
  return (
    <group>
      {towers.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position-y={7} castShadow><cylinderGeometry args={[3, 3.4, 14, 10]} /><primitive object={castleWall} attach="material" /></mesh>
          <mesh position-y={16.5}><coneGeometry args={[4, 5, 10]} /><meshLambertMaterial color="#5b4b9a" /></mesh>
        </group>
      ))}
      {[[0, -80, 28, 2], [-14, -73, 2, 14], [14, -73, 2, 14], [-8.5, -66, 9, 2], [8.5, -66, 9, 2]].map(([x, z, w, d]) => (
        <mesh key={`${x}${z}`} position={[x, 4, z]} castShadow receiveShadow><boxGeometry args={[w, 8, d]} /><primitive object={castleBlock} attach="material" /></mesh>
      ))}
    </group>
  );
}
const castleBoxes: Box[] = [[0, -80, 14, 1], [-14, -73, 1, 7], [14, -73, 1, 7], [-10, -66, 7.5, 3], [10, -66, 7.5, 3]]
  .map(([x, z, hx, hz]) => ({ x, y: 4, z, hx, hy: 4, hz }));

function BuildingColliders() {
  const gone = useWorld((s) => s.gone);
  return <>{buildingBoxes.map((b, i) => (gone.includes(i) ? null : <CuboidCollider key={i} args={[b.hx, b.hy, b.hz]} position={[b.x, b.y, b.z]} />))}</>;
}

export function City({ low }: { low: boolean }) {
  const q = useQ();
  const plaza = useMemo(() => { if (!q.proceduralTextures) return new THREE.MeshLambertMaterial({ color: '#c9b89a' }); const t = makeSurface(GROUND_SURFACES.pedra); t.map.repeat.set(5, 5); t.normal.repeat.set(5, 5);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: q.normalMaps ? t.normal : null, roughness: 0.9, color: '#e8dcc0' }); }, [q.proceduralTextures, q.normalMaps]);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <BuildingColliders />
        <Cuboids boxes={propBoxes} />
        <Cuboids boxes={castleBoxes} />
        <CylinderCollider args={[0.5, 3]} position={[PLAZA.x, 0.5, PLAZA.z]} />
        {trees.map((t, i) => <CylinderCollider key={i} args={[1.5, 0.35 * t.s]} position={[t.x, 1.5, t.z]} />)}
        {/* degraus para testar autostep */}
        {[0, 1, 2].map((k) => <CuboidCollider key={k} args={[2, 0.15 * (k + 1), 0.4]} position={[10, 0.15 * (k + 1), 7.6 - k * 0.8]} />)}
      </RigidBody>
      <mesh rotation-x={-Math.PI / 2} position={[PLAZA.x, 0.015, PLAZA.z]} receiveShadow><planeGeometry args={[20, 20]} /><primitive object={plaza} attach="material" /></mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[10, 0.15 * (k + 1), 7.6 - k * 0.8]} castShadow receiveShadow><boxGeometry args={[4, 0.3 * (k + 1), 0.8]} /><meshLambertMaterial color="#a89a86" /></mesh>
      ))}
      <Models list={roads} shadow={false} kind="road" />
      <Destructibles shadow={!low} />
      <Models list={props} shadow={!low} kind="prop" />
      <Instances geometry={trunkGeo} material={trunkMat} matrices={useMemo(() => treeMatrices(1), [])} shadow={!low} />
      <Instances geometry={crownGeo} material={q.windSway ? crownMat : crownStill} matrices={useMemo(() => treeMatrices(3.4), [])} shadow={!low} />
      <Castle />
    </>
  );
}
