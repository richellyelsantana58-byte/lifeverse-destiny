import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BASE_DAMAGE, CLASS_KIT, damageEnemy, DODGE, ENEMY_SPAWNS, ENEMY_TYPES, ENERGY_REGEN, inArc, MAX_ENERGY, maxHp, rollDamage, spawnEnemy, stepEnemy, takeDamage, type Ability, type Enemy } from '@engine/combat';
import { defaultLook } from '@engine/appearance';
import { addItem } from '@engine/inventory';
import { Avatar } from './Avatar';
import { addFloat, addShape, debris, emit, flash, fx, impact } from './fx';
import { gearStats } from '@engine/economy';
import { loadout } from '@engine/powers';
import { combat, input, player, powerKit, useUi } from '../store';
import { supabase, type Character } from '../account/supabase';
import { addFloat as float } from './fx';

const enemies: Enemy[] = ENEMY_SPAWNS.map(([k, x, z], i) => spawnEnemy(`e${i}`, k, x, z));
interface Shot { x: number; y: number; z: number; vx: number; vz: number; life: number; dmg: number; crit: boolean; color: string; radius: number; alive: boolean }
const shots: Shot[] = [];
const SKELETON = { ...defaultLook('rogue'), hat: 'none', hair: 'natural', color: 'sombra', outfit: 'none', cape: 'none' };

const fwd = () => ({ x: Math.sin(player.heading), z: Math.cos(player.heading) });
function hurtEnemy(e: Enemy, i: number, mult: number, color: string, power = 1) {
  const { amount, crit } = rollDamage(BASE_DAMAGE, mult * combat.formMult * combat.atk, combat.level);
  const r = damageEnemy(e, amount);
  enemies[i] = r.enemy;
  impact(e.x, 1, e.z, crit ? '#ffd23c' : color, crit ? power * 1.4 : power);
  addFloat(e.x, 2.4, e.z, String(amount), crit ? '#ffd23c' : '#ffffff', crit);
  if (r.killed) {
    combat.kills++;
    emit(e.x, 1, e.z, 40, { color: '#b8ffb0', speed: 6, life: 0.9, gravity: 2 });
    debris.push({ x: e.x, y: 1.2, z: e.z, count: e.kind === 'golem' ? 8 : 4, color: e.kind === 'slime' ? '#5be37a' : e.kind === 'golem' ? '#7a6f66' : '#e8e2d0' });
    const ui = useUi.getState();
    if (supabase && ui.character) {
      // com conta: o servidor concede XP, Essência e missões
      void supabase.rpc('report_kill', { kind: e.kind }).then(({ data, error }) => {
        if (error || !data) return;
        const d = data as { character: Character; inventory: Record<string, number> };
        const before = useUi.getState().character;
        useUi.getState().set({ character: d.character, inventory: d.inventory });
        float(e.x, 3, e.z, '+1 Essência', '#9dffb0');
        if (before && d.character.level > before.level) float(player.x, 3.4, player.z, `Nível ${d.character.level}!`, '#ffd35c', true);
      });
    } else { addFloat(e.x, 3, e.z, '+1 Essência', '#9dffb0'); ui.set({ inventory: addItem(ui.inventory, 'Essência') }); }
  }
}
function use(a: Ability) {
  // mira assistida: vira para o inimigo vivo mais próximo, para facilitar no toque
  const reach = a.kind === 'nova' || a.kind === 'heal' ? 0 : Math.min(a.range + 3, 16);
  let best = -1, bd = reach;
  enemies.forEach((e, i) => { const d = Math.hypot(e.x - player.x, e.z - player.z); if (e.state !== 'dead' && d < bd) { bd = d; best = i; } });
  if (best >= 0) player.heading = Math.atan2(enemies[best].x - player.x, enemies[best].z - player.z);
  const f = fwd(), cx = player.x, cz = player.z;
  player.action = a.anim; player.actionT = 0.55;
  if (a.kind === 'melee') {
    addShape({ type: 'slash', x: cx + f.x * 1.3, y: 1.1, z: cz + f.z * 1.3, rot: player.heading, color: a.color, dur: 0.22, size: a.range * 0.75 });
    emit(cx + f.x * 1.8, 1.2, cz + f.z * 1.8, 10, { color: a.color, speed: 3, life: 0.3, gravity: 0 });
    enemies.forEach((e, i) => { if (e.state !== 'dead' && inArc(cx, cz, player.heading, e.x, e.z, a.range + ENEMY_TYPES[e.kind].radius, 120)) hurtEnemy(e, i, a.mult, a.color); });
  } else if (a.kind === 'nova') {
    addShape({ type: 'ring', x: cx, y: 0.15, z: cz, rot: 0, color: a.color, dur: 0.5, size: a.radius });
    addShape({ type: 'ring', x: cx, y: 0.3, z: cz, rot: 0, color: '#ffffff', dur: 0.35, size: a.radius * 0.6 });
    emit(cx, 0.5, cz, 60, { color: a.color, speed: a.radius * 1.4, life: 0.6, gravity: 3, spread: 0.3 });
    flash(cx, 2, cz, a.color, 90); fx.shake = 0.4;
    enemies.forEach((e, i) => { if (e.state !== 'dead' && Math.hypot(e.x - cx, e.z - cz) < a.radius + ENEMY_TYPES[e.kind].radius) hurtEnemy(e, i, a.mult, a.color, 1.2); });
  } else if (a.kind === 'heal') {
    const heal = Math.round(combat.maxHp * (a.mult + 0.1));
    combat.hp = Math.min(combat.maxHp, combat.hp + heal);
    addShape({ type: 'ring', x: cx, y: 0.15, z: cz, rot: 0, color: a.color, dur: 0.7, size: a.radius });
    emit(cx, 0.2, cz, 50, { color: a.color, speed: 1.5, life: 1.2, gravity: -2, up: 2.5, spread: 0.2 });
    addFloat(cx, 2.8, cz, `+${heal}`, '#7dffb0', true);
    flash(cx, 2, cz, a.color, 50);
  } else {
    const n = a.kind === 'volley' ? 5 : 1;
    for (let k = 0; k < n; k++) {
      const ang = player.heading + (n > 1 ? (k - 2) * 0.16 : 0), speed = 28;
      shots.push({ x: cx + f.x * 0.8, y: 1.3, z: cz + f.z * 0.8, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, life: a.range / speed, dmg: a.mult, crit: false, color: a.color, radius: a.radius, alive: true });
    }
    flash(cx + f.x, 1.5, cz + f.z, a.color, 35);
  }
}

function slimeMesh() { return <mesh position-y={0.6} scale={[1, 0.8, 1]}><sphereGeometry args={[0.8, 16, 12]} /><meshStandardMaterial color="#5be37a" emissive="#1a7a33" transparent opacity={0.85} roughness={0.2} /></mesh>; }
function golemMesh() {
  const rock = <meshStandardMaterial color="#7a6f66" roughness={0.9} flatShading />;
  return <group><mesh position-y={1.4} castShadow><dodecahedronGeometry args={[1.2, 0]} />{rock}</mesh><mesh position-y={2.7}><dodecahedronGeometry args={[0.7, 0]} />{rock}</mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[s * 1.5, 1.3, 0]}><dodecahedronGeometry args={[0.55, 0]} />{rock}</mesh>)}
    {[-0.25, 0.25].map((s) => <mesh key={s} position={[s, 2.75, 0.6]}><sphereGeometry args={[0.1, 6, 6]} /><meshBasicMaterial color="#ff5a1a" /></mesh>)}</group>;
}

function EnemyView({ index }: { index: number }) {
  const group = useRef<THREE.Group>(null), bar = useRef<THREE.Mesh>(null), bars = useRef<THREE.Group>(null);
  const [near, setNear] = useState(false);
  const cam = useThree((s) => s.camera);
  const kind = enemies[index].kind;
  useFrame(({ clock }) => {
    const e = enemies[index], g = group.current;
    if (!g) return;
    const d = Math.hypot(player.x - e.x, player.z - e.z);
    if ((d < 90) !== near) setNear(d < 90);
    g.visible = e.state !== 'dead';
    g.position.set(e.x, 0, e.z); g.rotation.y = e.heading;
    const wind = e.state === 'windup' ? 1 + Math.sin(clock.elapsedTime * 40) * 0.06 + 0.15 : 1;
    const pop = 1 + e.flash * 2.5;
    g.scale.setScalar(wind * pop * (kind === 'slime' ? 1 + Math.sin(clock.elapsedTime * 6 + index) * 0.06 : 1));
    if (bars.current) { bars.current.quaternion.copy(cam.quaternion); bars.current.visible = e.hp < ENEMY_TYPES[kind].hp; }
    if (bar.current) { const p = e.hp / ENEMY_TYPES[kind].hp; bar.current.scale.x = Math.max(0.001, p); bar.current.position.x = -(1 - p) / 2; }
  });
  const h = kind === 'golem' ? 4 : kind === 'esqueleto' ? 2.6 : 1.8;
  return (
    <group ref={group}>
      {kind === 'slime' && slimeMesh()}
      {kind === 'golem' && golemMesh()}
      {kind === 'esqueleto' && near && <group scale={1.1}><Avatar look={SKELETON} armed="espada" getAnim={() => (enemies[index].state === 'chase' || enemies[index].state === 'return' ? 'Running_A' : enemies[index].state === 'windup' ? '1H_Melee_Attack_Chop' : 'Idle')} /></group>}
      <group ref={bars} position-y={h}>
        <mesh><planeGeometry args={[1.1, 0.14]} /><meshBasicMaterial color="#220" depthTest={false} transparent opacity={0.8} /></mesh>
        <mesh ref={bar} position-z={0.01}><planeGeometry args={[1, 0.1]} /><meshBasicMaterial color="#ff3b4a" depthTest={false} /></mesh>
      </group>
    </group>
  );
}

export function Combat() {
  const orbs = useRef<THREE.Mesh[]>([]);
  const orbMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const character = useUi((s) => s.character), demoClass = useUi((s) => s.demoClass);
  const power = useUi((s) => s.power), equipment = useUi((s) => s.wallet?.equipment ?? s.character?.equipment);
  useEffect(() => { const g = gearStats(equipment); combat.atk = g.atk; combat.def = g.def; }, [equipment]);
  useEffect(() => {
    const l = power?.power ? loadout(power.abilities ?? [], power.mastery ?? 1) : { skill: null, ultimate: null, transformation: null };
    powerKit.skill = l.skill; powerKit.ultimate = l.ultimate; powerKit.transformation = l.transformation;
  }, [power]);
  const cls = character?.char_class ?? demoClass, level = character?.level ?? 1;
  useEffect(() => { Object.assign(combat, { cls, level, maxHp: maxHp(cls, level) }); combat.hp = combat.maxHp; combat.energy = MAX_ENERGY; combat.dead = false; }, [cls, level]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), kit = CLASS_KIT[combat.cls];
    for (const k of ['atkCd', 'skillCd', 'ultCd', 'formCd', 'formT', 'dodgeCd', 'dodgeT', 'invuln', 'hurt'] as const) combat[k] = Math.max(0, combat[k] - dt);
    if (combat.formT <= 0) combat.formMult = 1;
    player.actionT = Math.max(0, player.actionT - dt);
    combat.energy = Math.min(MAX_ENERGY, combat.energy + ENERGY_REGEN * dt);

    if (combat.dead) {
      combat.deadT -= dt; input.attack = input.skill = input.dodge = false;
      if (combat.deadT <= 0) { combat.dead = false; combat.hp = Math.round(combat.maxHp * 0.5); combat.respawn = true; combat.invuln = 2; }
    } else {
      if (input.attack && combat.atkCd <= 0 && player.actionT < 0.3) { combat.atkCd = kit.basic.cooldown; use(kit.basic); }
      const sk = powerKit.skill ?? kit.skill;
      if (input.skill && combat.skillCd <= 0 && combat.energy >= sk.cost) { combat.skillCd = sk.cooldown; combat.energy -= sk.cost; use(sk); }
      else if (input.skill && combat.skillCd <= 0) addFloat(player.x, 2.6, player.z, 'Sem energia', '#8fb0ff');
      const ul = powerKit.ultimate;
      if (input.ultimate && ul && combat.ultCd <= 0 && combat.energy >= ul.cost) { combat.ultCd = ul.cooldown; combat.energy -= ul.cost; use(ul); fx.shake = 0.6; }
      const tr = powerKit.transformation;
      if (input.transform && tr && combat.formCd <= 0 && combat.energy >= tr.cost) {
        combat.formCd = tr.cooldown; combat.energy -= tr.cost; combat.formT = tr.duration; combat.formMult = tr.mult;
        addShape({ type: 'ring', x: player.x, y: 0.15, z: player.z, rot: 0, color: tr.color, dur: 0.8, size: 4 }); flash(player.x, 2, player.z, tr.color, 120);
        emit(player.x, 0.3, player.z, 60, { color: tr.color, speed: 3, life: 1, gravity: -2, up: 3, spread: 0.3 }); addFloat(player.x, 3, player.z, tr.name, tr.color, true);
      }
      if (input.dodge && combat.dodgeCd <= 0) {
        combat.dodgeCd = DODGE.cooldown; combat.dodgeT = DODGE.time; combat.invuln = DODGE.invuln;
        emit(player.x, 0.3, player.z, 14, { color: '#cfe4ff', speed: 2, life: 0.4, gravity: 0 });
      }
      input.attack = input.skill = input.ultimate = input.transform = input.dodge = false;
    }

    const alive = !combat.dead;
    enemies.forEach((e, i) => {
      const r = stepEnemy(e, { x: player.x, z: player.z, alive }, dt);
      enemies[i] = r.enemy;
      if (r.hit > 0 && combat.invuln <= 0 && alive) {
        const dmg = takeDamage(combat.cls, r.hit, combat.def);
        combat.hp -= dmg; combat.hurt = 0.35; fx.shake = Math.min(0.6, fx.shake + 0.3);
        impact(player.x, 1, player.z, '#ff3b4a', 0.8); addFloat(player.x, 2.4, player.z, `-${dmg}`, '#ff6b6b');
        if (combat.hp <= 0) { combat.hp = 0; combat.dead = true; combat.deadT = 3; player.action = 'Death_A'; player.actionT = 3;
          const ui = useUi.getState();
          if (supabase && ui.character) {
            // morte permanente decidida pelo servidor; qualquer falha técnica só faz reaparecer (nunca mata de vez)
            addFloat(player.x, 3, player.z, 'Sua vida chegou ao fim…', '#ff8a8a', true);
            void supabase.rpc('die').then(({ data, error }) => { if (!error && data) useUi.getState().set({ dead: data as { name: string; level: number } }); });
          } else addFloat(player.x, 3, player.z, 'Derrotado (demo: sem morte permanente)', '#ffd27a', true);
        }
      } else if (r.hit > 0) addFloat(player.x, 2.4, player.z, 'Esquivou!', '#9fe8ff');
    });

    shots.forEach((s) => {
      if (!s.alive) return;
      s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
      emit(s.x, s.y, s.z, 2, { color: s.color, speed: 0.6, life: 0.3, gravity: 0, up: 0 });
      const hit = enemies.findIndex((e) => e.state !== 'dead' && Math.hypot(e.x - s.x, e.z - s.z) < ENEMY_TYPES[e.kind].radius + 0.5);
      if (hit >= 0) {
        s.alive = false;
        if (s.radius > 0) {
          addShape({ type: 'ring', x: s.x, y: 0.2, z: s.z, rot: 0, color: s.color, dur: 0.45, size: s.radius });
          emit(s.x, 0.8, s.z, 50, { color: s.color, speed: 7, life: 0.7, gravity: 5 }); flash(s.x, 2, s.z, s.color, 100); fx.shake = 0.35;
          enemies.forEach((e, i) => { if (e.state !== 'dead' && Math.hypot(e.x - s.x, e.z - s.z) < s.radius + ENEMY_TYPES[e.kind].radius) hurtEnemy(e, i, s.dmg, s.color, 1.1); });
        } else hurtEnemy(enemies[hit], hit, s.dmg, s.color);
      } else if (s.life <= 0) s.alive = false;
    });
    for (let i = shots.length - 1; i >= 0; i--) if (!shots[i].alive) shots.splice(i, 1);
    orbs.current.forEach((m, i) => { const s = shots[i]; m.visible = !!s; if (s) { m.position.set(s.x, s.y, s.z); (m.material as THREE.MeshBasicMaterial).color.set(s.color); } });
  });
  return (
    <>
      {enemies.map((_, i) => <EnemyView key={i} index={i} />)}
      {Array.from({ length: 10 }, (_, i) => <mesh key={i} ref={(el) => { if (el) orbs.current[i] = el; }} material={orbMat} visible={false}><sphereGeometry args={[0.28, 10, 8]} /></mesh>)}
    </>
  );
}
