import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import type * as THREE from 'three';
import { coins, npcs } from '@engine/world';
import { GREET_RADIUS } from '@engine/npc';
import { input, player, useUi } from '../store';
import { npcStates } from './Npcs';
import { nearestBoat, sailing, toggleBoat } from './boats';

function Coins() {
  const collected = useUi((s) => s.collected);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => group.current?.children.forEach((c) => { c.rotation.y = clock.elapsedTime * 2; }));
  return (
    <group ref={group}>
      {coins.map(([x, z], i) => !collected.includes(i) && (
        <group key={i} position={[x, 0.8, z]}>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.35, 0.35, 0.08, 16]} /><meshStandardMaterial color="#ffd24a" emissive="#7a5200" metalness={0.6} roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  );
}

export function Interactions() {
  const line = useRef<number[]>(npcs.map(() => 0));
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useFrame(() => {
    const ui = useUi.getState();
    const near = (x: number, z: number, r: number) => Math.hypot(player.x - x, player.z - z) < r;
    const coin = coins.findIndex(([x, z], i) => !ui.collected.includes(i) && near(x, z, 1.8));
    const npc = npcStates.findIndex((s) => near(s.x, s.z, GREET_RADIUS));
    const boat = nearestBoat();
    const prompt = sailing.boat >= 0 ? 'Desembarcar' : coin >= 0 ? 'Pegar moeda' : npc >= 0 ? `Conversar com ${npcs[npc].name}` : boat >= 0 ? 'Embarcar no barco' : null;
    if (prompt !== ui.prompt) ui.set({ prompt });
    if (ui.dialog && npc < 0) ui.set({ dialog: null });
    if (!input.interact) return;
    input.interact = false;
    if (sailing.boat >= 0 || (boat >= 0 && coin < 0 && npc < 0)) { const msg = toggleBoat(); if (msg) ui.set({ dialog: { name: 'Barco', text: msg } }); }
    else if (coin >= 0) ui.collect(coin);
    else if (npc >= 0) {
      const d = npcs[npc];
      if (d.teaches) { ui.set({ panel: 'teach', teach: d.teaches, dialog: null }); return; }
      ui.set({ dialog: { name: `${d.name} · ${d.role}`, text: d.lines[line.current[npc]++ % d.lines.length] } });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => useUi.getState().set({ dialog: null }), 6000);
    }
  });
  return (
    <>
      <Coins />
      {[[-3, -6], [-2.1, -6.2], [-2.6, -7], [6, 26]].map(([x, z], i) => (
        <RigidBody key={i} position={[x, 0.5, z]} colliders={false} mass={8}>
          <CuboidCollider args={[0.4, 0.36, 0.4]} />
          <mesh castShadow receiveShadow><boxGeometry args={[0.8, 0.72, 0.8]} /><meshLambertMaterial color="#b07a43" /></mesh>
        </RigidBody>
      ))}
    </>
  );
}
