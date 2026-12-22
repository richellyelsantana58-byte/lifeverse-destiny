import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { advance, daylight, sunElevation } from '@engine/daynight';
import { PLAZA } from '@engine/world';
import { meteorState, worldTime } from '@engine/events';
import { player, useQ, useUi, worldClock } from '../store';

const NIGHT = new THREE.Color('#0d1433'), DAY = new THREE.Color('#8ec9f0'), DUSK = new THREE.Color('#f0965a'), GREY = new THREE.Color('#7d8894'), OMEN = new THREE.Color('#8a2a1c'), MIST = new THREE.Color('#dfe6ee'), WARM = new THREE.Color('#ffb070'), SUNSET = new THREE.Color('#ff8a3c');

function Rain() {
  const ref = useRef<THREE.LineSegments>(null);
  const geo = useMemo(() => {
    const n = 700, a = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 40 - 20, y = Math.random() * 18, z = Math.random() * 40 - 20;
      a.set([x, y, z, x, y - 0.6, z], i * 6);
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3));
  }, []);
  useFrame((_, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 2) {
      let y = p.getY(i) - dt * 18;
      if (y < 0) y += 18;
      p.setY(i, y); p.setY(i + 1, y - 0.6);
    }
    p.needsUpdate = true;
    ref.current?.position.set(player.x, 0, player.z);
  });
  return <lineSegments ref={ref} geometry={geo} frustumCulled={false}><lineBasicMaterial color="#cfe2ff" transparent opacity={0.55} /></lineSegments>;
}

function Fountain() {
  const water = useRef<THREE.Mesh>(null);
  const jet = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (water.current) water.current.position.y = 0.72 + Math.sin(t * 2) * 0.03;
    if (jet.current) jet.current.scale.set(1, 1 + Math.sin(t * 7) * 0.08, 1);
  });
  return (
    <group position={[PLAZA.x, 0, PLAZA.z]}>
      <mesh position-y={0.4} castShadow receiveShadow><cylinderGeometry args={[3, 3.2, 0.8, 20, 1, true]} /><meshLambertMaterial color="#d8d2c4" side={THREE.DoubleSide} /></mesh>
      <mesh ref={water} rotation-x={-Math.PI / 2}><circleGeometry args={[2.95, 20]} /><meshStandardMaterial color="#3aa6d8" roughness={0.15} metalness={0.3} transparent opacity={0.85} /></mesh>
      <mesh position-y={1.2}><cylinderGeometry args={[0.35, 0.5, 2, 10]} /><meshLambertMaterial color="#d8d2c4" /></mesh>
      <mesh ref={jet} position-y={2.7}><coneGeometry args={[0.45, 1.3, 10, 1, true]} /><meshBasicMaterial color="#bfe9ff" transparent opacity={0.6} /></mesh>
    </group>
  );
}

export function Atmosphere() {
  const rain = useUi((s) => s.rain);
  const q = useQ();
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const lamps = useRef<THREE.Group>(null);
  const stars = useRef<THREE.Points>(null);
  const scene = useThree((s) => s.scene);
  const hour = useRef(useUi.getState().hour);
  const shown = useRef(-1);
  const sky = useMemo(() => new THREE.Color(), []);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const starGeo = useMemo(() => {
    const pts = Array.from({ length: 300 }, () => new THREE.Vector3().setFromSphericalCoords(600, Math.random() * 1.3, Math.random() * Math.PI * 2));
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  useFrame((_, dt) => {
    // O painel pode saltar o relógio; depois ele segue daqui.
    const ui = useUi.getState();
    const nowMs = Date.now() + worldClock.offsetMs;
    let ms = meteorState(nowMs);
    if (worldClock.force && worldClock.force.until > Date.now()) ms = { ...ms, phase: 'boss', event: worldClock.force.event };
    worldClock.meteor = ms;
    if (ms.phase !== ui.meteor) ui.set({ meteor: ms.phase });
    if (ui.character) hour.current = worldTime(nowMs).hour; // online: relógio único do mundo, igual para todos
    else {
      if (shown.current !== -1 && Math.abs(ui.hour - shown.current) > 0.001) hour.current = ui.hour;
      hour.current = advance(hour.current, Math.min(dt, 0.1));
    }
    if (Math.floor(hour.current * 6) !== Math.floor(shown.current * 6)) { shown.current = hour.current; ui.set({ hour: hour.current }); }
    else if (ui.hour !== shown.current) shown.current = ui.hour;

    worldClock.hour = hour.current;
    const light = daylight(hour.current), el = sunElevation(hour.current);
    sky.copy(NIGHT).lerp(DAY, light);
    sky.lerp(DUSK, Math.max(0, 1 - Math.abs(el) * 4) * 0.6);
    if (rain) sky.lerp(GREY, 0.6 * light + 0.1);
    if (ms.phase === 'warning') sky.lerp(OMEN, 0.35 + 0.15 * Math.sin(performance.now() / 700));
    if (ms.phase === 'boss' || ms.phase === 'falling') sky.lerp(OMEN, 0.28);
    scene.background = sky;
    if (!scene.fog) scene.fog = new THREE.Fog(sky, 60, 520);
    const fog = scene.fog as THREE.Fog;
    // neblina por horário: manhã bem enevoada, entardecer quente, noite azulada e mais curta
    const dawn = Math.max(0, 1 - Math.abs(hour.current - 6.5) / 2.2), dusk = Math.max(0, 1 - Math.abs(hour.current - 18) / 1.8);
    fog.color.copy(sky).lerp(MIST, dawn * 0.55).lerp(WARM, dusk * 0.35);
    fog.near = rain ? 15 : 80 - dawn * 55 - (1 - light) * 30; fog.far = rain ? 110 : 560 - dawn * 330 - dusk * 90 - (1 - light) * 140;
    sky.lerp(fog.color, 0.5);
    if (sun.current) {
      sunTarget.position.set(player.x, 0, player.z);
      sun.current.position.set(player.x + Math.cos((hour.current / 24) * Math.PI * 2) * 20, 8 + Math.abs(el) * 30, player.z + 14);
      sun.current.intensity = (el > 0 ? 2.2 * light : 0.7) * (rain ? 0.4 : 1);
      // luz da lua: vem do lado oposto ao sol, azulada e mais forte que antes; o pôr do sol é laranja e baixo
      const low = Math.max(0, 1 - Math.abs(el) * 3.2);
      if (el > 0) sun.current.color.set('#fff2d8').lerp(SUNSET, low); else sun.current.color.set('#8fb0ff');
      if (el <= 0) { sun.current.position.set(player.x - Math.cos((hour.current / 24) * Math.PI * 2) * 20, 14 + Math.abs(el) * 24, player.z - 14); sun.current.intensity = 1.05 * (rain ? 0.4 : 1); }
    }
    if (hemi.current) {
      hemi.current.intensity = 0.7 + light * 0.6 + (light < 0.3 ? 0.15 : 0);
      hemi.current.color.set('#8fa6ff').lerp(new THREE.Color('#cfe4ff'), light).lerp(SUNSET, Math.max(0, 1 - Math.abs(el) * 3.5) * 0.45);
    }
    if (lamps.current) lamps.current.visible = light < 0.45;
    if (stars.current) { stars.current.visible = light < 0.2 && !rain; stars.current.position.set(player.x, 0, player.z); }
  });

  return (
    <>
      <primitive object={sunTarget} />
      <hemisphereLight ref={hemi} args={['#cfe4ff', '#54663f', 1]} />
      <directionalLight ref={sun} target={sunTarget} castShadow={q.shadows} shadow-mapSize={[q.shadowMap, q.shadowMap]} shadow-camera-left={-28} shadow-camera-right={28}
        shadow-camera-top={28} shadow-camera-bottom={-28} shadow-camera-far={90} shadow-bias={-0.0004} shadow-normalBias={0.05} />
      <points ref={stars} geometry={starGeo}><pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} fog={false} /></points>
      {/* lâmpadas: esferas emissivas + só duas luzes reais, para poupar o celular */}
      <group ref={lamps} visible={false}>
        {[-40, -20, -10, 10, 20, 40].flatMap((t) => [[3.3, t], [t, -3.3]]).map(([x, z]) => (
          <mesh key={`${x},${z}`} position={[x, 3.7, z]}><sphereGeometry args={[0.18, 6, 6]} /><meshBasicMaterial color="#ffd98a" /></mesh>
        ))}
        <pointLight position={[3, 4, 10]} color="#ffc46b" intensity={30} distance={18} />
        <pointLight position={[PLAZA.x, 5, PLAZA.z]} color="#ffc46b" intensity={50} distance={22} />
      </group>
      <Fountain />
      {rain && <Rain />}
    </>
  );
}
