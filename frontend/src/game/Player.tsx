import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, useBeforePhysicsStep, type RapierRigidBody, type RapierCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { cameraRelative, turnToward, GRAVITY, JUMP_SPEED, RUN_SPEED, WALK_SPEED } from '@engine/movement';
import { SPAWN } from '@engine/world';
import { onLand } from '@engine/islands';
import { Avatar } from './Avatar';
import { defaultLook } from '@engine/appearance';
import { input, player, useUi, combat } from '../store';
import { CLASS_KIT, DODGE } from '@engine/combat';
import { fx } from './fx';
import { boats, sailing } from './boats';

const HALF = 0.5, RADIUS = 0.38;

export function Player() {
  const saved = useUi((s) => s.look);
  const set = useUi((s) => s.character?.traits.modelo);
  const cls = useUi((s) => s.character?.char_class ?? s.demoClass);
  const look = useMemo(() => saved ?? defaultLook(set), [saved, set]);
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const visual = useRef<THREE.Group>(null);
  const vy = useRef(0);
  const safe = useRef({ x: SPAWN[0], y: SPAWN[1], z: SPAWN[2] });
  const gesture = useRef(0);
  const controller = useRef<ReturnType<ReturnType<typeof useRapier>['world']['createCharacterController']> | null>(null);
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const c = world.createCharacterController(0.02);
    c.enableAutostep(0.4, 0.2, true);
    c.enableSnapToGround(0.3);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(70);
    controller.current = c;
    return () => { world.removeCharacterController(c); controller.current = null; };
  }, [world]);

  useBeforePhysicsStep(() => {
    const c = controller.current, b = body.current, col = collider.current;
    if (!c || !b || !col) return;
    const dt = world.timestep;
    if (combat.respawn) { combat.respawn = false; vy.current = 0; b.setNextKinematicTranslation({ x: SPAWN[0], y: SPAWN[1], z: SPAWN[2] }); return; }
    if (input.teleport && import.meta.env.MODE !== 'production') { const [tx, tz] = input.teleport; input.teleport = null; vy.current = 0; b.setNextKinematicTranslation({ x: tx, y: 1.2, z: tz }); return; }
    if (player.warp && sailing.boat < 0) { const [wx, wz] = player.warp; player.warp = null; vy.current = 0; b.setNextKinematicTranslation({ x: wx, y: 1.2, z: wz }); return; }
    if (sailing.boat >= 0) { // a bordo: o corpo acompanha o convés e o leme é o joystick
      const bt = boats[sailing.boat]; vy.current = 0; player.grounded = true; player.heading = bt.heading; player.anim = 'Idle';
      b.setNextKinematicTranslation({ x: bt.x - Math.sin(bt.heading) * 0.2, y: -0.05, z: bt.z - Math.cos(bt.heading) * 0.2 }); return;
    }
    if (combat.dead) { input.x = 0; input.y = 0; input.jump = false; }
    const running = useUi.getState().running;
    const dodging = combat.dodgeT > 0;
    const dir = dodging ? { x: Math.sin(player.heading), z: Math.cos(player.heading) } : cameraRelative(input.x, input.y, input.yaw);
    const amount = dodging ? 1 : Math.min(1, Math.hypot(input.x, input.y));
    const speed = dodging ? DODGE.speed : (running ? RUN_SPEED : WALK_SPEED) * (player.actionT > 0.25 ? 0.55 : 1);
    if (input.jump && player.grounded) vy.current = JUMP_SPEED;
    input.jump = false;
    vy.current = Math.max(-25, vy.current + GRAVITY * dt);
    c.computeColliderMovement(col, { x: dir.x * speed * dt, y: vy.current * dt, z: dir.z * speed * dt }, rapier.QueryFilterFlags.EXCLUDE_SENSORS);
    const move = c.computedMovement();
    player.grounded = c.computedGrounded();
    if (player.grounded && vy.current < 0) vy.current = 0;
    const p = b.translation();
    const next = { x: p.x + move.x, y: p.y + move.y, z: p.z + move.z };
    // cair no mar devolve ao último chão firme: nunca pune o jogador
    if (player.grounded && onLand(next.x, next.z)) safe.current = { x: next.x, y: next.y + 0.2, z: next.z };
    if (next.y < -3) { Object.assign(next, safe.current); vy.current = 0; }
    b.setNextKinematicTranslation(next);

    if (amount > 0.05 && !dodging && !combat.dead) player.heading = turnToward(player.heading, Math.atan2(dir.x, dir.z), dt * 12);
    gesture.current = Math.max(0, gesture.current - dt);
    player.anim = !player.grounded && Math.abs(vy.current) > 1 ? 'Jump_Idle'
      : amount > 0.05 ? (running ? 'Running_A' : 'Walking_A')
      : gesture.current > 0 ? 'Interact' : 'Idle';
    if (dodging) player.anim = 'Dodge_Forward'; else if (player.actionT > 0) player.anim = player.action;
  });

  const target = useRef(new THREE.Vector3());
  useFrame(() => {
    const b = body.current;
    if (!b || !visual.current) return;
    const p = b.translation();
    Object.assign(player, { x: p.x, y: p.y, z: p.z });
    visual.current.rotation.y = player.heading;
    if (input.interact) { gesture.current = 0.9; }

    // Câmera em terceira pessoa: órbita + raio contra obstáculos para não atravessar paredes.
    target.current.lerp(new THREE.Vector3(p.x, p.y + 0.9, p.z), 0.35);
    const cp = Math.cos(input.pitch);
    const dir = { x: Math.sin(input.yaw) * cp, y: Math.sin(input.pitch), z: Math.cos(input.yaw) * cp };
    const hit = world.castRay(new rapier.Ray(target.current, dir), input.distance, true,
      rapier.QueryFilterFlags.EXCLUDE_SENSORS | rapier.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, undefined, b);
    const d = hit ? Math.max(1.2, hit.timeOfImpact - 0.25) : input.distance;
    camera.position.set(target.current.x + dir.x * d, target.current.y + dir.y * d, target.current.z + dir.z * d);
    camera.lookAt(target.current);
    if (fx.shake > 0.005) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake));
  });

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={SPAWN} enabledRotations={[false, false, false]}>
      <CapsuleCollider ref={collider} args={[HALF, RADIUS]} />
      <group ref={visual} position={[0, -(HALF + RADIUS), 0]}>
        <Avatar look={look} armed={CLASS_KIT[cls].weapon} getAnim={() => player.anim} />
      </group>
    </RigidBody>
  );
}
