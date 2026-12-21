import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import grassUrl from '../assets/grass-tile.jpg';
import * as THREE from 'three';
import { BRIDGES, BRIDGE_HALF_WIDTH, ISLANDS, scatter, type Island, type Theme } from '@engine/islands';
import { daylight, sunElevation } from '@engine/daynight';
import { player, useQ, worldClock } from '../store';
import { windify } from './shaders';
import { GROUND_SURFACES, makeSurface } from './textures';

const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
interface Layer { geo: THREE.BufferGeometry; mat: THREE.Material; y: number; scale?: number }
interface Style { count: number; radius: number; layers: Layer[]; landmark: 'arvore' | 'piramide' | 'montanha' | 'vulcao' | 'cristal' }
const cone = (r: number, h: number, n = 7) => new THREE.ConeGeometry(r, h, n), cyl = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 7);

const STYLES: Record<Exclude<Theme, 'cidade'>, Style> = {
  floresta: { count: 260, radius: 0.4, landmark: 'arvore', layers: [{ geo: cyl(0.25, 0.4, 3), mat: lambert('#5d3f2b'), y: 1.5 }, { geo: new THREE.IcosahedronGeometry(2.1, 0), mat: windify(lambert('#2e8b45'), 1, 2.2), y: 4 }] },
  deserto: { count: 90, radius: 0.5, landmark: 'piramide', layers: [{ geo: cyl(0.45, 0.45, 3.2), mat: lambert('#3f8f55'), y: 1.6 }, { geo: new THREE.BoxGeometry(1.8, 0.35, 0.35), mat: lambert('#3f8f55'), y: 2 }] },
  neve: { count: 180, radius: 0.4, landmark: 'montanha', layers: [{ geo: cyl(0.2, 0.3, 1.6), mat: lambert('#5d3f2b'), y: 0.8 }, { geo: cone(1.6, 4), mat: windify(lambert('#4d7d78'), 0.8, 4), y: 3.4 }, { geo: cone(0.8, 1.6), mat: lambert('#ffffff'), y: 5 }] },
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

const THEME_SURFACE: Record<string, keyof typeof GROUND_SURFACES> = { cidade: 'grama', floresta: 'grama', deserto: 'areia', neve: 'neve', vulcao: 'rocha', mistica: 'mistica' };

/** Mar: ondas somadas com normal analítica, fresnel refletindo o céu, brilho do sol e espuma perto das praias. */
function Sea() {
  const q = useQ();
  const uniforms = useMemo(() => ({ time: { value: 0 }, skyCol: { value: new THREE.Color('#bfe3fa') }, deepCol: { value: new THREE.Color('#0d5a8c') }, sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5) }, sunCol: { value: new THREE.Color('#fff0c8') }, isl: { value: ISLANDS.map((i) => new THREE.Vector3(i.x, i.z, i.r)) } }), []);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#1f7fb5', roughness: 0.18, metalness: 0.2 });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = 'uniform float time; varying vec3 vWorld;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float px = position.x, py = position.y;
          float dx = 0.35 * 0.09 * cos(px * 0.09 + time) + ${q.waterDetail ? '0.12 * 0.31 * cos(px * 0.31 + py * 0.17 + time * 1.9)' : '0.0'};
          float dy = -0.3 * 0.11 * sin(py * 0.11 + time * 1.3) + ${q.waterDetail ? '0.12 * 0.17 * cos(px * 0.31 + py * 0.17 + time * 1.9)' : '0.0'};
          objectNormal = normalize(vec3(-dx, -dy, 1.0));`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.z += sin(position.x * 0.09 + time) * 0.35 + cos(position.y * 0.11 + time * 1.3) * 0.3 ${q.waterDetail ? '+ sin(position.x * 0.31 + position.y * 0.17 + time * 1.9) * 0.12' : ''};
          vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      shader.fragmentShader = `uniform float time; uniform vec3 skyCol; uniform vec3 deepCol; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 isl[6]; varying vec3 vWorld;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }\n` + shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float sh = 1e9; for (int k = 0; k < 6; k++) sh = min(sh, length(vWorld.xz - isl[k].xy) - isl[k].z);
          vec3 V = normalize(vViewPosition);
          float fres = pow(1.0 - clamp(dot(V, normalize(normal)), 0.0, 1.0), 3.0);
          float depthMix = smoothstep(0.0, 70.0, sh);
          vec3 water = mix(vec3(0.20, 0.72, 0.78), deepCol, depthMix);
          gl_FragColor.rgb = mix(water, skyCol, fres * 0.6) + gl_FragColor.rgb * 0.15;
          ${q.waterDetail ? `
          vec3 sunV = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz); vec3 H = normalize(sunV + V);
          gl_FragColor.rgb += sunCol * pow(max(dot(normalize(normal), H), 0.0), 220.0) * 2.2;
          float foamN = vn(vWorld.xz * 0.55 + time * 0.4);
          float foam = smoothstep(7.0, 0.5, sh + sin(time * 1.2 + vWorld.x * 0.2) * 1.2) * smoothstep(0.35, 0.8, foamN);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.98, 1.0), clamp(foam, 0.0, 0.9));` : ''}`);
    };
    m.customProgramCacheKey = () => `sea${q.waterDetail}`;
    return m;
  }, [uniforms, q.waterDetail]);
  useFrame(({ clock }) => {
    uniforms.time.value = clock.elapsedTime;
    const h = worldClock.hour, l = daylight(h), el = sunElevation(h);
    uniforms.skyCol.value.set('#0a1030').lerp(new THREE.Color('#bfe3fa'), l).lerp(new THREE.Color('#ff9a5c'), Math.max(0, 1 - Math.abs(el) * 4) * 0.5);
    uniforms.deepCol.value.set('#050c24').lerp(new THREE.Color('#0d5a8c'), l);
    uniforms.sunDir.value.set(Math.cos((h / 24) * Math.PI * 2) * 0.7, Math.max(el, 0.05) * 0.9, 0.5).normalize();
    uniforms.sunCol.value.set(l > 0.15 ? '#fff0c8' : '#7080b0').multiplyScalar(l > 0.15 ? 1 : 0.2);
  });
  return <mesh rotation-x={-Math.PI / 2} position-y={-1.8} material={material}><planeGeometry args={[1800, 1800, q.waterDetail ? 220 : 160, q.waterDetail ? 220 : 160]} /></mesh>;
}

const grassTex = (() => { const t = new THREE.TextureLoader().load(grassUrl); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();

function IslandGround({ island }: { island: Island }) {
  const q = useQ();
  const mats = useMemo(() => {
    if (!q.proceduralTextures) return { top: new THREE.MeshLambertMaterial({ color: island.ground }), sand: new THREE.MeshLambertMaterial({ color: '#e8d49a' }) };
    const mk = (name: keyof typeof GROUND_SURFACES, rep: number, color: string) => { const t = makeSurface(GROUND_SURFACES[name]); const m = t.map.clone(), n = t.normal.clone(); [m, n].forEach((x) => { x.repeat.set(rep, rep); x.needsUpdate = true; });
      return new THREE.MeshStandardMaterial({ map: m, normalMap: q.normalMaps ? n : null, roughness: 0.92, color }); };
    const refGrass = island.theme === 'cidade' || island.theme === 'floresta';
    const topRef = refGrass ? (() => { const m = grassTex.clone(); m.repeat.set(island.r / 5, island.r / 5); m.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: m, roughness: 1, color: island.theme === 'cidade' ? '#d8e8d0' : '#ffffff' }); })() : null;
    return { top: topRef ?? mk(THEME_SURFACE[island.theme] ?? 'grama', island.r / 6, island.theme === 'cidade' ? island.ground : '#ffffff'), sand: mk('areia', island.r / 5, '#ffffff') };
  }, [q.proceduralTextures, q.normalMaps, island]);
  return (
    <group position={[island.x, 0, island.z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.03} receiveShadow material={mats.top}><circleGeometry args={[island.r - 5, 72]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.04} receiveShadow material={mats.sand}><ringGeometry args={[island.r - 5, island.r, 72]} /></mesh>
      <mesh position-y={-2.05}><cylinderGeometry args={[island.r, island.r * 0.9, 4, 72, 1, true]} /><meshLambertMaterial color="#c4aa70" /></mesh>
    </group>
  );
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
      {ISLANDS.map((i) => <IslandGround key={i.id} island={i} />)}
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
