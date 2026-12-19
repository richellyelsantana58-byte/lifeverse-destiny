import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { daylight, sunElevation } from '@engine/daynight';
import { player, useUi, worldClock } from '../store';

const vert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const frag = `
varying vec3 vDir; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float night; uniform float grey;
void main(){
  vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(horizon, top, pow(h, 0.55));
  float s = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(s, 600.0) * 3.0 + pow(s, 18.0) * 0.45) * (1.0 - grey);
  float m = max(dot(d, -sunDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * pow(m, 900.0) * 2.5 * night * (1.0 - grey);
  col = mix(col, vec3(dot(col, vec3(0.333))) * 0.95, grey * 0.6);
  gl_FragColor = vec4(col, 1.0);
}`;
const TOP_DAY = new THREE.Color('#2d78d6'), HOR_DAY = new THREE.Color('#bfe3fa'), TOP_NIGHT = new THREE.Color('#050a22'), HOR_NIGHT = new THREE.Color('#142048');
const TOP_DUSK = new THREE.Color('#4a3b8f'), HOR_DUSK = new THREE.Color('#ff9a5c'), GREY = new THREE.Color('#8a949f');

function Clouds() {
  const group = useRef<THREE.Group>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false, depthWrite: false }), []);
  const list = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.3, r = 220 + Math.random() * 360;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 110 + Math.random() * 70, s: 0.7 + Math.random() * 1.1, puffs: Array.from({ length: 5 }, () => [(Math.random() - 0.5) * 50, Math.random() * 7, (Math.random() - 0.5) * 22, 14 + Math.random() * 14]) };
  }), []);
  useFrame(({ clock }) => {
    const l = daylight(worldClock.hour), el = sunElevation(worldClock.hour), rain = useUi.getState().rain;
    mat.color.setRGB(0.25 + l * 0.75, 0.27 + l * 0.73, 0.38 + l * 0.62);
    if (rain) mat.color.multiplyScalar(0.62);
    if (el < 0.1 && el > -0.12) mat.color.lerp(HOR_DUSK, 0.45);
    if (group.current) { group.current.position.set(player.x, 0, player.z); group.current.rotation.y = clock.elapsedTime * 0.004; }
  });
  return (
    <group ref={group}>
      {list.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {c.puffs.map((p, k) => <mesh key={k} position={[p[0], p[1], p[2]]} scale={[1.6, 0.55, 1]} material={mat}><sphereGeometry args={[p[3], 8, 6]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

function Fireflies() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const a = new Float32Array(60 * 3); for (let i = 0; i < 60; i++) a.set([(Math.random() - 0.5) * 50, 0.5 + Math.random() * 3.5, (Math.random() - 0.5) * 50], i * 3);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3));
  }, []);
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!; const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,240,150,1)'); gr.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }, []);
  useFrame(({ clock }) => {
    const p = ref.current; if (!p) return;
    const night = daylight(worldClock.hour) < 0.3 && !useUi.getState().rain;
    p.visible = night; if (!night) return;
    const t = clock.elapsedTime, a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { a.setY(i, 0.8 + 1.6 * (1 + Math.sin(t * 0.7 + i)) + (i % 5) * 0.3); a.setX(i, a.getX(i) + Math.sin(t * 0.5 + i * 1.7) * 0.004); }
    a.needsUpdate = true; p.position.set(player.x, 0, player.z);
    (p.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 3) * 0.25;
  });
  return <points ref={ref} geometry={geo} frustumCulled={false} visible={false}><pointsMaterial map={tex} size={0.7} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#ffe98a" /></points>;
}

export function Sky() {
  const low = useUi((s) => s.lowQuality);
  const mesh = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color('#ffe2a8') }, night: { value: 0 }, grey: { value: 0 } }), []);
  useFrame(() => {
    const h = worldClock.hour, l = daylight(h), el = sunElevation(h), rain = useUi.getState().rain;
    const dusk = Math.max(0, 1 - Math.abs(el) * 4);
    uniforms.top.value.copy(TOP_NIGHT).lerp(TOP_DAY, l).lerp(TOP_DUSK, dusk * 0.7);
    uniforms.horizon.value.copy(HOR_NIGHT).lerp(HOR_DAY, l).lerp(HOR_DUSK, dusk * 0.85);
    if (rain) { uniforms.top.value.lerp(GREY, 0.55); uniforms.horizon.value.lerp(GREY, 0.7); }
    uniforms.sunDir.value.set(Math.cos((h / 24) * Math.PI * 2) * 0.7, el * 0.9, 0.5).normalize();
    uniforms.sunColor.value.set(el > 0.25 ? '#fff0c8' : '#ff9a4a');
    uniforms.night.value = 1 - l; uniforms.grey.value = rain ? 1 : 0;
    mesh.current?.position.set(player.x, 0, player.z);
  });
  return (
    <>
      <mesh ref={mesh} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[700, 32, 16]} />
        <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>
      {!low && <Clouds />}
      {!low && <Fireflies />}
    </>
  );
}
