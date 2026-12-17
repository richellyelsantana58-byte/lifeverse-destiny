import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { floats, light, pool, shapes, fx } from './fx';

const dot = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const glow = (color = '#fff') => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

function textTexture(text: string, color: string) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d')!; g.font = 'bold 42px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = '#000'; g.strokeText(text, 64, 34); g.fillStyle = color; g.fillText(text, 64, 34);
  return new THREE.CanvasTexture(c);
}

export function Effects() {
  const points = useRef<THREE.Points>(null);
  const meshes = useRef<THREE.Mesh[]>([]);
  const lamp = useRef<THREE.PointLight>(null);
  const group = useRef<THREE.Group>(null);
  const sprites = useRef(new Map<object, THREE.Sprite>());
  const geo = useMemo(() => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(pool.pos, 3)).setAttribute('color', new THREE.BufferAttribute(pool.col, 3)), []);
  const ring = useMemo(() => new THREE.RingGeometry(0.82, 1, 40), []);
  const arc = useMemo(() => new THREE.RingGeometry(0.55, 1, 28, 1, -0.9, 1.8), []);
  const mats = useMemo(() => Array.from({ length: 16 }, () => glow()), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    for (let i = 0; i < pool.life.length; i++) {
      if (pool.life[i] <= 0) { pool.pos[i * 3 + 1] = -9999; continue; }
      pool.life[i] -= dt;
      pool.vel[i * 3 + 1] -= pool.grav[i] * dt;
      for (let k = 0; k < 3; k++) pool.pos[i * 3 + k] += pool.vel[i * 3 + k] * dt;
      const f = Math.max(0, pool.life[i] / pool.max[i]);
      for (let k = 0; k < 3; k++) pool.col[i * 3 + k] = pool.base[i * 3 + k] * f;
    }
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    meshes.current.forEach((m, i) => {
      const s = shapes[i];
      m.visible = !!s;
      if (!s) return;
      s.t += dt;
      const p = s.t / s.dur;
      m.geometry = s.type === 'ring' ? ring : arc;
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(s.type === 'ring' ? -Math.PI / 2 : -Math.PI / 2 + 0.25, 0, s.type === 'ring' ? 0 : s.rot);
      if (s.type === 'slash') m.rotation.set(-Math.PI / 2, 0, s.rot - Math.PI / 2);
      m.scale.setScalar(s.size * (0.4 + p * 0.9));
      const mat = mats[i]; mat.color.set(s.color); mat.opacity = Math.max(0, 1 - p);
    });
    for (let i = shapes.length - 1; i >= 0; i--) if (shapes[i].t >= shapes[i].dur) shapes.splice(i, 1);

    if (lamp.current) { lamp.current.position.set(light.x, light.y, light.z); lamp.current.color.set(light.color); lamp.current.intensity = light.intensity; light.intensity *= Math.pow(0.0005, dt); }
    fx.shake *= Math.pow(0.02, dt);

    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.t += dt;
      let s = sprites.current.get(f);
      if (!s) {
        s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(f.text, f.color), transparent: true, depthTest: false }));
        group.current!.add(s); sprites.current.set(f, s);
      }
      s.position.set(f.x, f.y + f.t * 1.6, f.z); s.scale.set(f.big ? 3.2 : 2.2, f.big ? 1.6 : 1.1, 1);
      (s.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - f.t / 1.1);
      if (f.t > 1.1) { group.current!.remove(s); (s.material as THREE.SpriteMaterial).map?.dispose(); s.material.dispose(); sprites.current.delete(f); floats.splice(i, 1); }
    }
  });
  return (
    <>
      <points ref={points} geometry={geo} frustumCulled={false}>
        <pointsMaterial map={dot} alphaTest={0.01} size={0.45} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
      {mats.map((m, i) => <mesh key={i} ref={(el) => { if (el) meshes.current[i] = el; }} material={m} visible={false}><ringGeometry /></mesh>)}
      <pointLight ref={lamp} intensity={0} distance={22} />
      <group ref={group} />
    </>
  );
}
