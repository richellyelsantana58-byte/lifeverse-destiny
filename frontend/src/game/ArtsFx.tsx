import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VERDICT_COLOR, auraEnergyPerSec, observeRange, tier, type Verdict } from '@engine/haki';
import { artFx, combat, observeInfo, player } from '../store';
import { enemies } from './Combat';
import { emit } from './fx';
import { artLevels } from './arts';

const NOISE = `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return 0.5 * vn(p) + 0.25 * vn(p * 2.0) + 0.125 * vn(p * 4.0) + 0.0625 * vn(p * 8.0); }`;

/** Chamas de aura: ruído que sobe em colunas, com núcleo claro e pontas na cor do poder. */
const auraMat = (scale: number, speed: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, color: { value: new THREE.Color('#ffd86b') }, power: { value: 1 }, scale: { value: scale }, speed: { value: speed } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float time; uniform vec3 color; uniform float power; uniform float scale; uniform float speed;${NOISE}
    void main(){
      float y = vUv.y, ang = vUv.x * 6.2831;
      vec2 p = vec2(cos(ang) * 1.6 + sin(ang) * 1.6, y * scale - time * speed);
      float n = fbm(p + vec2(0.0, fbm(p * 1.3 + time * 0.4) * 1.2));
      float flame = smoothstep(y * 0.95, y * 0.95 + 0.35, n * 1.25);
      float a = flame * (1.0 - smoothstep(0.55, 1.0, y)) * smoothstep(0.0, 0.08, y) * power;
      vec3 col = mix(color, vec3(1.0, 0.97, 0.88), (1.0 - y) * 0.55 * flame) * (1.2 + power * 0.8);
      float rim = pow(1.0 - abs(dot(normalize(vN), vec3(0.0, 0.0, 1.0))), 1.5);
      gl_FragColor = vec4(col, a * (0.55 + rim * 0.6));
    }`,
});

function Aura() {
  const g = useRef<THREE.Group>(null), line = useRef<THREE.LineSegments>(null);
  const inner = useMemo(() => auraMat(2.2, 2.6), []), outer = useMemo(() => auraMat(1.5, 1.7), []);
  const ground = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, color: { value: new THREE.Color('#ffd86b') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float time; uniform vec3 color;${NOISE} void main(){ vec2 c = vUv - 0.5; float r = length(c) * 2.0, a = atan(c.y, c.x); float n = fbm(vec2(a * 2.0, r * 3.0 - time));
      float al = smoothstep(1.0, 0.25, r) * (0.35 + n * 0.8) * smoothstep(0.0, 0.2, r); gl_FragColor = vec4(color * 1.4, al * 0.8); }` }), []);
  const bolts = useMemo(() => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 24), 3)); return geo; }, []);
  const t = useRef(0);
  useFrame(({ clock }, dt) => {
    const gr = g.current; if (!gr) return;
    const lv = artLevels().aura, on = combat.aura && !combat.dead; gr.visible = on; if (!on) return;
    const k = Math.min(1.6, 0.55 + Math.log(1 + lv) * 0.25), col = new THREE.Color(artFx.auraColor);
    for (const m of [inner, outer, ground]) { m.uniforms.time.value = clock.elapsedTime; m.uniforms.color.value.copy(col); }
    inner.uniforms.power.value = k; outer.uniforms.power.value = k * 0.7;
    gr.position.set(player.x, 0, player.z); const s = 1 + Math.log(1 + lv) * 0.12; gr.scale.set(s, s * (1 + Math.sin(clock.elapsedTime * 9) * 0.02), s);
    if (Math.random() < dt * (10 + lv)) emit(player.x + (Math.random() - 0.5) * 1.2, 0.3, player.z + (Math.random() - 0.5) * 1.2, 1, { color: artFx.auraColor, speed: 0.4, life: 1.1, gravity: -2.4, up: 3.4, spread: 0.1 });
    // relâmpagos ao redor do corpo a partir do patamar 2 (nível 3+)
    const L = line.current!; L.visible = tier(lv) >= 2;
    t.current += dt; if (L.visible && t.current > 0.06) {
      t.current = 0; const a = bolts.attributes.position as THREE.BufferAttribute; let n = 0;
      for (let b = 0; b < 3 + Math.min(5, tier(lv)); b++) {
        let ang = Math.random() * 6.28, y = Math.random() * 0.5, r = 0.75; const steps = 4;
        for (let i = 0; i < steps && n < 24; i++, n++) {
          const a0 = [Math.cos(ang) * r, y, Math.sin(ang) * r]; ang += (Math.random() - 0.5) * 0.9; y += 0.25 + Math.random() * 0.4; r = 0.7 + Math.random() * 0.4;
          a.setXYZ(n * 2, a0[0], a0[1], a0[2]); a.setXYZ(n * 2 + 1, Math.cos(ang) * r, y, Math.sin(ang) * r);
        }
      }
      for (; n < 24; n++) { a.setXYZ(n * 2, 0, -9, 0); a.setXYZ(n * 2 + 1, 0, -9, 0); }
      a.needsUpdate = true;
    }
  });
  void auraEnergyPerSec;
  return (
    <group ref={g} visible={false}>
      <mesh position-y={1.55} material={inner} renderOrder={5}><cylinderGeometry args={[0.8, 1.0, 3.2, 28, 1, true]} /></mesh>
      <mesh position-y={1.75} material={outer} renderOrder={5}><cylinderGeometry args={[1.0, 1.4, 3.8, 28, 1, true]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} material={ground} renderOrder={4}><planeGeometry args={[3.6, 3.6]} /></mesh>
      <lineSegments ref={line} geometry={bolts} renderOrder={6} frustumCulled={false}><lineBasicMaterial color="#fff6c8" blending={THREE.AdditiveBlending} transparent depthWrite={false} /></lineSegments>
    </group>
  );
}

/** Cúpula da Soberania: onda de vontade que se expande com rachaduras e borda luminosa. */
function Dome() {
  const m = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, p: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; uniform float time; uniform float p;${NOISE}
      void main(){ float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float cr = fbm(vP.xz * 5.0 + vP.y * 3.0 + time * 0.5); float crack = smoothstep(0.47, 0.5, cr) * (1.0 - smoothstep(0.5, 0.54, cr));
        vec3 col = mix(vec3(0.45, 0.12, 0.9), vec3(1.0, 0.22, 0.35), fres) + crack * vec3(1.0, 0.85, 1.0) * 1.6;
        float a = (fres * 0.9 + crack * 0.8 + 0.06) * (1.0 - p) * (1.0 - p); gl_FragColor = vec4(col * 1.6, a); }` }), []);
  useFrame(({ clock }, dt) => {
    const d = artFx.dome, mesh = m.current; if (!mesh) return;
    d.t += dt; const dur = 1.1, p = Math.min(1, d.t / dur); mesh.visible = p < 1;
    if (!mesh.visible) return;
    const e = 1 - Math.pow(1 - p, 3); mesh.position.set(d.x, 0, d.z); mesh.scale.setScalar(Math.max(0.01, d.radius * e)); mat.uniforms.p.value = p; mat.uniforms.time.value = clock.elapsedTime;
  });
  return <mesh ref={m} material={mat} visible={false} renderOrder={7} frustumCulled={false}><sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>;
}

/** Percepção: anéis de leitura sob cada inimigo (cor = previsão), alvo no ponto fraco quando exposto e o alcance visível. */
function Observe() {
  const rings = useRef<THREE.Mesh[]>([]), marks = useRef<THREE.Group[]>([]), range = useRef<THREE.Mesh>(null);
  const ringMat = useMemo(() => enemies.map(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), []);
  const markMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff3b5a', transparent: true, depthTest: false, blending: THREE.AdditiveBlending }), []);
  useFrame(({ clock }) => {
    const on = combat.observe && !combat.dead, lv = artLevels().percepcao, R = observeRange(lv);
    if (range.current) { range.current.visible = on; range.current.position.set(player.x, 0.1, player.z); const pulse = 1 + (clock.elapsedTime % 2) * 0.0; range.current.scale.setScalar(R * pulse); }
    enemies.forEach((e, i) => {
      const r = rings.current[i], mk = marks.current[i]; if (!r || !mk) return;
      const d = Math.hypot(e.x - player.x, e.z - player.z), show = on && e.state !== 'dead' && d < R;
      r.visible = show; mk.visible = false; if (!show) return;
      const info = observeInfo.value, near = info && Math.abs(d) < 1e9;
      const verdict = (near ? info!.verdict : 'equilibrado') as Verdict;
      ringMat[i].color.set(VERDICT_COLOR[verdict] ?? '#ffe27a');
      const sz = e.kind === 'golem' ? 2.2 : 1.2; r.position.set(e.x, 0.12, e.z); r.scale.setScalar(sz * (1 + Math.sin(clock.elapsedTime * 3 + i) * 0.05));
      if (e.state === 'windup' || e.stun > 0) { mk.visible = true; mk.position.set(e.x, e.kind === 'golem' ? 2.7 : e.kind === 'esqueleto' ? 1.5 : 0.9, e.z); mk.rotation.y = clock.elapsedTime * 3; mk.scale.setScalar(1 + Math.sin(clock.elapsedTime * 14) * 0.18); }
    });
  });
  return (
    <>
      <mesh ref={range} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[0.985, 1, 96]} /><meshBasicMaterial color="#8fd3ff" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      {enemies.map((_, i) => (
        <group key={i}>
          <mesh ref={(el) => { if (el) rings.current[i] = el; }} rotation-x={-Math.PI / 2} visible={false} material={ringMat[i]}><ringGeometry args={[0.85, 1, 40]} /></mesh>
          <group ref={(el) => { if (el) marks.current[i] = el; }} visible={false} renderOrder={9}>
            <mesh material={markMat}><torusGeometry args={[0.38, 0.035, 6, 24]} /></mesh>
            <mesh material={markMat}><sphereGeometry args={[0.1, 8, 8]} /></mesh>
            {[0, 1, 2, 3].map((k) => <mesh key={k} material={markMat} position={[Math.cos(k * 1.571) * 0.5, 0, Math.sin(k * 1.571) * 0.5]} rotation-y={-k * 1.571}><boxGeometry args={[0.2, 0.04, 0.04]} /></mesh>)}
          </group>
        </group>
      ))}
    </>
  );
}

export function ArtsFx() { return <><Aura /><Dome /><Observe /></>; }
