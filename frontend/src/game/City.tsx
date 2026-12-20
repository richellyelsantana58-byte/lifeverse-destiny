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
import { buildHouse, DESIGNS } from '@engine/houses';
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

/** Rua de terra batida com paralelepípedos, gerada por shader em coordenadas de mundo (sem faixas de asfalto). */
const cobbleMat = (() => {
  const m = new THREE.MeshStandardMaterial({ color: '#8d7b62', roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vCw;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vCw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = `varying vec3 vCw;
      vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p) * 43758.5453); }
      float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 uv = vCw.xz * 0.9; vec2 g = floor(uv), f = fract(uv); float md = 8.0, md2 = 8.0; vec2 id = vec2(0.0);
        for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 o = vec2(float(i),float(j)); vec2 r = o + h2(g+o)*0.8 + 0.1 - f; float d = dot(r,r);
          if (d < md){ md2 = md; md = d; id = g+o; } else if (d < md2) md2 = d; }
        float edge = smoothstep(0.0, 0.11, sqrt(md2) - sqrt(md));
        float tone = h1(id);
        vec3 stone = mix(vec3(0.30,0.27,0.25), vec3(0.42,0.38,0.33), tone);
        vec3 dirt = vec3(0.24,0.18,0.12) * (0.85 + 0.3 * h1(floor(vCw.xz*6.0)));
        float worn = smoothstep(0.35, 0.75, h1(floor(vCw.xz*0.15)) * 0.6 + 0.4 * h1(floor(vCw.xz*0.5)));
        vec3 c = mix(dirt, stone, edge);
        diffuseColor.rgb = mix(c, dirt, worn * 0.45); }`);
  };
  return m;
})();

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
      return meshes.map((mesh) => ({ key: model + mesh.uuid, mesh, material: kind === 'road' ? cobbleMat : detailed(mesh.material, kind), matrices: ps.map((p) => place(p).multiply(mesh.matrixWorld)) }));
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

/** Vila: casas montadas com peças do MegaKit; cada peça de cada casa é uma instância (poucas draw calls). */
interface Slot { mesh: THREE.InstancedMesh; index: number; local: THREE.Matrix4 }
function Village({ shadow }: { shadow: boolean }) {
  const { scene } = useModel('village');
  const root = useRef<THREE.Group>(null);
  const built = useMemo(() => {
    scene.updateMatrixWorld(true);
    // instâncias por (peça, malha)
    const want = new Map<string, { bi: number; local: THREE.Matrix4 }[]>();
    buildings.forEach((p, bi) => {
      for (const pc of buildHouse(DESIGNS[p.model.slice(-1)])) {
        const key = pc.name; if (!want.has(key)) want.set(key, []);
        want.get(key)!.push({ bi, local: new THREE.Matrix4().compose(new THREE.Vector3(pc.x, pc.y, pc.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pc.rot), new THREE.Vector3(1, 1, 1)) });
      }
    });
    const meshes: THREE.InstancedMesh[] = [], byBuilding: Slot[][] = buildings.map(() => []);
    for (const [name, list] of want) {
      const node = scene.getObjectByName(name); if (!node) { console.warn('peça ausente', name); continue; }
      node.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const im = new THREE.InstancedMesh(m.geometry, m.material, list.length);
        im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
        const rel = m.matrixWorld.clone();
        list.forEach((it, i) => { byBuilding[it.bi].push({ mesh: im, index: i, local: it.local.clone().multiply(rel) }); });
        meshes.push(im);
      });
    }
    return { meshes, byBuilding };
  }, [scene, shadow]);
  const tmp = useMemo(() => ({ b: new THREE.Matrix4(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), qt: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), up: new THREE.Vector3(0, 1, 0), c: new THREE.Color() }), []);
  useFrame(({ clock }, dt) => {
    stepBuildings(Math.min(dt, 0.05));
    const T = tmp, touched = new Set<THREE.InstancedMesh>();
    bstate.forEach((st, bi) => {
      if (!st.dirty) return;
      const p = buildings[bi], box = buildingBoxes[bi], h = box.hy * 2, wob = st.shake * Math.sin(clock.elapsedTime * 60) * 0.02, t = st.t;
      const sink = t * t * h * 0.95, tilt = t * st.tilt * 1.4 + wob;
      T.q.setFromAxisAngle(T.up, p.rot).multiply(T.qt.setFromEuler(T.e.set(tilt, 0, -tilt * 0.6 + wob)));
      T.s.set(1, t >= 0.999 ? 0.0001 : 1 - t * 0.25, 1); T.p.set(p.x, -sink, p.z);
      T.b.compose(T.p, T.q, T.s);
      const dmg = 1 - st.hp / st.max, c = 1 - dmg * 0.55; T.c.setRGB(c, c * 0.96, c * 0.92);
      for (const sl of built.byBuilding[bi]) { T.m.multiplyMatrices(T.b, sl.local); sl.mesh.setMatrixAt(sl.index, T.m); sl.mesh.setColorAt(sl.index, T.c); touched.add(sl.mesh); }
    });
    for (const im of touched) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    bstate.forEach((s) => { s.dirty = false; });
  });
  return <group ref={root}>{built.meshes.map((m) => <primitive key={m.uuid} object={m} />)}</group>;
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
      <Village shadow={!low} />
      <Models list={props} shadow={!low} kind="prop" />
      <Instances geometry={trunkGeo} material={trunkMat} matrices={useMemo(() => treeMatrices(1), [])} shadow={!low} />
      <Instances geometry={crownGeo} material={q.windSway ? crownMat : crownStill} matrices={useMemo(() => treeMatrices(3.4), [])} shadow={!low} />
      <Castle />
    </>
  );
}
