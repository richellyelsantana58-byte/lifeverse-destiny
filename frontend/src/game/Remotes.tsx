import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CLASS_KIT } from '@engine/combat';
import { defaultLook } from '@engine/appearance';
import { NET_HZ, smooth, smoothAngle } from '@engine/net';
import { combat, player, useUi } from '../store';
import { Avatar } from './Avatar';
import { dropStale, hooks, joinRoom, leaveRoom, netSend, peers, selfId, useNet } from './net';
import { bstate, remoteBuilding } from './destruction';

/** Envia o próprio estado 8×/s e cuida de entrar/sair da sala. */
export function NetLoop() {
  const enabled = useNet((s) => s.enabled), room = useNet((s) => s.room);
  const acc = useRef(0), sweep = useRef(0);
  useEffect(() => { hooks.building = remoteBuilding; return () => { hooks.building = () => {}; }; }, []);
  useEffect(() => { if (!enabled) { leaveRoom(); return; } joinRoom(room); return () => leaveRoom(); }, [enabled, room]);
  useFrame((_, dt) => {
    sweep.current += dt; if (sweep.current > 1) { sweep.current = 0; dropStale(); }
    acc.current += dt; if (acc.current < 1 / NET_HZ || !useNet.getState().enabled) return; acc.current = 0;
    const ui = useUi.getState(), c = ui.character;
    netSend('s', { id: selfId, name: c?.first_name ?? `Visitante ${selfId.slice(0, 3)}`, x: player.x, y: player.y, z: player.z, h: player.heading, anim: combat.dead ? 'Death_A' : player.anim,
      cls: c?.char_class ?? ui.demoClass, lvl: c?.level ?? 1, hp: Math.round(combat.hp), maxHp: Math.round(combat.maxHp), aura: combat.aura, look: ui.look ?? defaultLook(c?.traits.modelo) });
  });
  return null;
}

function tagTexture(name: string, lvl: number) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(8,12,24,.7)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 14); g.fill();
  g.font = 'bold 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(`${name}  ·  nv ${lvl}`, 128, 33, 236);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function RemoteView({ id }: { id: string }) {
  const group = useRef<THREE.Group>(null), hpBar = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null);
  const first = peers.get(id)!;
  const tag = useMemo(() => tagTexture(first.name, first.lvl), [first.name, first.lvl]);
  useEffect(() => () => tag.dispose(), [tag]);
  useFrame((_, dt) => {
    const p = peers.get(id), g = group.current; if (!p || !g) return;
    if (p.fresh) { p.rx = p.x; p.ry = p.y; p.rz = p.z; p.rh = p.h; p.fresh = false; }
    p.rx = smooth(p.rx, p.x, dt); p.ry = smooth(p.ry, p.y, dt); p.rz = smooth(p.rz, p.z, dt); p.rh = smoothAngle(p.rh, p.h, dt);
    g.position.set(p.rx, p.ry - 0.88, p.rz); g.rotation.y = p.rh;
    if (hpBar.current) { const f = p.hp / p.maxHp; hpBar.current.scale.x = Math.max(0.001, f); hpBar.current.position.x = -(1 - f) * 0.5; }
    if (ring.current) ring.current.visible = p.aura;
  });
  return (
    <group ref={group}>
      <Avatar look={first.look} armed={CLASS_KIT[first.cls as keyof typeof CLASS_KIT]?.weapon} getAnim={() => peers.get(id)?.anim ?? 'Idle'} />
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.06} visible={false}><ringGeometry args={[0.6, 0.85, 28]} /><meshBasicMaterial color="#ffd86b" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      <sprite position-y={2.45} scale={[2.4, 0.6, 1]}><spriteMaterial map={tag} transparent depthTest={false} /></sprite>
      <group position-y={2.1}>
        <mesh><planeGeometry args={[1.1, 0.12]} /><meshBasicMaterial color="#222" transparent opacity={0.8} depthTest={false} /></mesh>
        <mesh ref={hpBar} position-z={0.01}><planeGeometry args={[1, 0.08]} /><meshBasicMaterial color="#5be37a" depthTest={false} /></mesh>
      </group>
    </group>
  );
}

export function Remotes() {
  const ids = useNet((s) => s.ids);
  void bstate;
  return <>{ids.map((id) => peers.has(id) && <RemoteView key={id} id={id} />)}</>;
}
