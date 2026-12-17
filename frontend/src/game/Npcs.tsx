import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import type * as THREE from 'three';
import { initialNpc, stepNpc } from '@engine/npc';
import { turnToward } from '@engine/movement';
import { npcs } from '@engine/world';
import { Character } from './Character';
import { player } from '../store';

export const npcStates = npcs.map(initialNpc);

function Npc({ index }: { index: number }) {
  const def = npcs[index];
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<THREE.Group>(null);
  useEffect(() => () => { npcStates[index] = initialNpc(def); }, [index, def]);
  useFrame((_, dt) => {
    const s = (npcStates[index] = stepNpc(npcStates[index], def, [player.x, player.z], Math.min(dt, 0.05)));
    body.current?.setNextKinematicTranslation({ x: s.x, y: 0.9, z: s.z });
    if (visual.current) visual.current.rotation.y = turnToward(visual.current.rotation.y, s.heading, dt * 8);
  });
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[def.route[0][0], 0.9, def.route[0][1]]}>
      <CapsuleCollider args={[0.5, 0.38]} />
      <group ref={visual} position={[0, -0.9, 0]}>
        <Character model={def.model} getAnim={() => (npcStates[index].moving ? 'Walking_A' : 'Idle')} />
      </group>
    </RigidBody>
  );
}
export const Npcs = () => <>{npcs.map((n, i) => <Npc key={n.id} index={i} />)}</>;
