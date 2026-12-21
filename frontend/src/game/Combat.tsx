import { CRATER } from '@engine/events';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BASE_DAMAGE, CLASS_KIT, damageEnemy, DODGE, ENEMY_LEVEL, ENEMY_SPAWNS, ENEMY_TYPES, ENERGY_REGEN, inArc, MAX_ENERGY, maxHp, rollDamage, spawnEnemy, stepEnemy, takeDamage, type Ability, type Enemy } from '@engine/combat';
import { defaultLook } from '@engine/appearance';
import { buildingBoxes } from '@engine/world';
import { distToBox } from '@engine/law';
import { addItem } from '@engine/inventory';
import { Avatar } from './Avatar';
import { addFloat, addShape, debris, emit, flash, fx, impact } from './fx';
import { gearStats } from '@engine/economy';
import { loadout } from '@engine/powers';
import { hitCircle } from './destruction';
import { GUARD_SLOTS, LEVEL_NAMES, addHeat, decayHeat, heatForKill, heatLevel, isCouncil, wanted } from '@engine/law';
import { currentEffects, currentStats, artFx, combat, law, input, observeInfo, player, powerKit, useUi, worldClock } from '../store';
import { artLevels, trainArt } from './arts';
import { ARTS, auraArmor, auraDamage, auraEnergyPerSec, enemyDps, forecast, foresightSlow, isExposed, observeEnergyPerSec, observeRange, observeReveals, playerDps, sovereignAffects, sovereignRadius, sovereignStun, SOVEREIGN_COOLDOWN, SOVEREIGN_COST, VERDICT_COLOR, VERDICT_TEXT, weakPointMult } from '@engine/haki';
import { supabase, type Character } from '../account/supabase';
import { addFloat as float } from './fx';

export const enemies: Enemy[] = ENEMY_SPAWNS.map(([k, x, z], i) => spawnEnemy(`e${i}`, k, x, z));
/** Vagas reservadas ao Conselho: ficam "mortas" e paradas até a notoriedade pedir guardas. */
const GUARD_FIRST = enemies.length;
const bossDone = new Set<string>();
for (let k = 0; k < GUARD_SLOTS; k++) enemies.push({ ...spawnEnemy(`g${k}`, k < 4 ? 'guarda' : 'inquisidor', 0, -9999), state: 'dead', respawn: 1e9 });
export const BOSS_I = enemies.length;
enemies.push({ ...spawnEnemy('boss', 'colosso', CRATER.x, CRATER.z), state: 'dead', respawn: 1e9 });
const guardCd: number[] = Array(GUARD_SLOTS).fill(0);
const knock: { vx: number; vz: number }[] = enemies.map(() => ({ vx: 0, vz: 0 }));
const COUNCIL_LOOK = { ...defaultLook('barbarian'), avatar: 'darkness' };
const buildDmg = (mult: number) => BASE_DAMAGE * mult * combat.formMult * combat.atk * (combat.aura ? auraDamage(artLevels().aura) : 1) * (1 + 0.08 * (combat.level - 1)) * 1.2;
interface Shot { x: number; y: number; z: number; vx: number; vz: number; life: number; dmg: number; crit: boolean; color: string; radius: number; alive: boolean }
const shots: Shot[] = [];
const SKELETON = { ...defaultLook('rogue'), avatar: 'padrao', hat: 'none', hair: 'natural', color: 'sombra', outfit: 'none', cape: 'none' };

const fwd = () => ({ x: Math.sin(player.heading), z: Math.cos(player.heading) });
function hurtEnemy(e: Enemy, i: number, mult: number, color: string, power = 1) {
  const lv = artLevels(), weak = combat.observe && lv.percepcao > 0 && isExposed(e);
  const { amount, crit } = rollDamage(BASE_DAMAGE, mult * combat.formMult * combat.atk * (combat.aura ? auraDamage(lv.aura) : 1) * (weak ? weakPointMult(lv.percepcao) : 1), combat.level, Math.random, combat.crit);
  if (weak) { addFloat(e.x, 3.2, e.z, 'PONTO FRACO!', '#ff5a7a', true); impact(e.x, 1.6, e.z, '#ff5a7a', 1.3); trainArt('percepcao'); }
  if (combat.aura) trainArt('aura');
  const r = damageEnemy(e, amount);
  enemies[i] = r.enemy;
  { const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz) || 1, heavy = e.kind === 'golem' || e.kind === 'inquisidor' ? 0.35 : 1; knock[i].vx += (dx / d) * 6 * power * heavy; knock[i].vz += (dz / d) * 6 * power * heavy; }
  impact(e.x, 1, e.z, crit ? '#ffd23c' : color, crit ? power * 1.4 : power);
  addFloat(e.x, 2.4, e.z, String(amount), crit ? '#ffd23c' : '#ffffff', crit);
  if (r.killed && isCouncil(e.kind)) {
    law.heat = addHeat(law.heat, heatForKill(e.kind)); law.quiet = 0; enemies[i] = { ...enemies[i], respawn: 1e9 };
    guardCd[i - GUARD_FIRST] = 14; addFloat(e.x, 3, e.z, 'Guarda derrotado — o Conselho vai se vingar!', '#ff8a6a', true);
    emit(e.x, 1, e.z, 30, { color: '#ffd9a0', speed: 5, life: 0.8, gravity: 2 });
  } else if (r.killed && e.kind === 'colosso') {
    enemies[i] = { ...enemies[i], respawn: 1e9 };
    const ev = worldClock.meteor?.event; if (ev) bossDone.add(ev);
    emit(e.x, 2, e.z, 120, { color: '#ffb060', speed: 12, life: 1.6, gravity: 2 }); fx.shake = 1;
    const ui = useUi.getState();
    if (supabase && ui.character && ev) {
      void supabase.rpc('report_boss', { kind: 'colosso' }).then(({ data, error }) => {
        if (error || !data) { ui.set({ banner: 'O Colosso caiu, mas o servidor não confirmou a recompensa: ' + (error?.message ?? 'sem resposta') }); return; }
        const d = data as { character: Character; xp: number; points: number; coins: number };
        useUi.getState().set({ character: d.character, banner: `COLOSSO DERROTADO! +${d.xp} XP · +${d.points} pontos de atributo · +${d.coins} moedas` });
        setTimeout(() => useUi.getState().set({ banner: null }), 9000);
      });
    } else { ui.set({ banner: 'Colosso derrotado! (no modo demonstração não há recompensa; entre numa conta para ganhar XP e pontos)' }); setTimeout(() => useUi.getState().set({ banner: null }), 9000); }
  } else if (r.killed) {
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
/** Poderes prolongados (raio, tempestade, onda): rodam por alguns instantes e causam dano por pulsos. */
interface Cast { kind: 'beam' | 'storm' | 'wave'; a: Ability; t: number; dur: number; x: number; z: number; ang: number; tick: number; hit: Set<number> }
const casts: Cast[] = [];
function stepCasts(dt: number) {
  for (const c of casts) {
    c.t += dt; c.tick -= dt;
    const col = c.a.color;
    if (c.kind === 'beam') {
      const L = Math.min(40, Math.max(14, c.a.range)), sx = Math.sin(c.ang), sz = Math.cos(c.ang), ox = player.x + sx * 0.8, oz = player.z + sz * 0.8;
      for (let k = 0; k < 34; k++) { const d = Math.random() * L, j = (Math.random() - 0.5) * 0.5; emit(ox + sx * d - sz * j, 1.3 + j, oz + sz * d + sx * j, 1, { color: k % 3 === 0 ? '#ffffff' : col, speed: 0.8, life: 0.25, gravity: 0, up: 0 }); }
      emit(ox, 1.3, oz, 4, { color: '#ffffff', speed: 3, life: 0.2, gravity: 0 });
      flash(ox + sx * 3, 1.5, oz + sz * 3, col, 70); fx.shake = Math.max(fx.shake, 0.18);
      if (c.tick <= 0) {
        c.tick = 0.12;
        for (let d = 2; d <= L; d += 3) hitCircle(ox + sx * d, oz + sz * d, 1.6, buildDmg(c.a.mult * 0.16));
        enemies.forEach((e, i) => { if (e.state === 'dead') return; const rx = e.x - ox, rz = e.z - oz, along = rx * sx + rz * sz, side = Math.abs(rx * sz - rz * sx);
          if (along > 0 && along < L && side < 1.2 + ENEMY_TYPES[e.kind].radius) hurtEnemy(e, i, c.a.mult * 0.2, col, 0.6); });
      }
      const ex = ox + sx * L, ez = oz + sz * L; emit(ex, 1.2, ez, 6, { color: col, speed: 6, life: 0.5, gravity: 6 });
    } else if (c.kind === 'storm') {
      if (c.tick <= 0) {
        c.tick = 0.17; const R = c.a.radius + 4, a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        for (let k = 0; k < 40; k++) emit(x + (Math.random() - 0.5) * 0.3, Math.random() * 16, z + (Math.random() - 0.5) * 0.3, 1, { color: k % 2 ? '#ffffff' : col, speed: 0.4, life: 0.25, gravity: 0, up: 0 });
        addShape({ type: 'ring', x, y: 0.2, z, rot: 0, color: col, dur: 0.35, size: 3 }); emit(x, 0.5, z, 24, { color: col, speed: 6, life: 0.5, gravity: 8 });
        flash(x, 6, z, '#cfe6ff', 130); fx.shake = Math.max(fx.shake, 0.3);
        hitCircle(x, z, 3, buildDmg(c.a.mult * 0.6));
        enemies.forEach((e, i) => { if (e.state !== 'dead' && Math.hypot(e.x - x, e.z - z) < 3 + ENEMY_TYPES[e.kind].radius) hurtEnemy(e, i, c.a.mult * 0.45, col, 1.1); });
      }
    } else {
      const r = Math.max(0.5, (c.t / c.dur) * Math.max(8, c.a.range)), half = 1.05;
      for (let k = 0; k < 28; k++) { const g = c.ang + (Math.random() * 2 - 1) * half; emit(c.x + Math.sin(g) * r, 0.4 + Math.random() * 1.6, c.z + Math.cos(g) * r, 1, { color: k % 4 === 0 ? '#ffffff' : col, speed: 1.5, life: 0.45, gravity: -1, up: 1.2 }); }
      flash(c.x + Math.sin(c.ang) * r, 1.5, c.z + Math.cos(c.ang) * r, col, 80); fx.shake = Math.max(fx.shake, 0.2);
      if (c.tick <= 0) {
        c.tick = 0.06;
        for (let g = -half; g <= half; g += 0.5) hitCircle(c.x + Math.sin(c.ang + g) * r, c.z + Math.cos(c.ang + g) * r, 1.8, buildDmg(c.a.mult * 0.18));
        enemies.forEach((e, i) => { if (e.state === 'dead' || c.hit.has(i)) return; const d = Math.hypot(e.x - c.x, e.z - c.z), ang = Math.atan2(e.x - c.x, e.z - c.z), da = Math.abs(Math.atan2(Math.sin(ang - c.ang), Math.cos(ang - c.ang)));
          if (da < half + 0.2 && Math.abs(d - r) < 2.2) { c.hit.add(i); hurtEnemy(e, i, c.a.mult, col, 1.2); } });
      }
    }
  }
  for (let i = casts.length - 1; i >= 0; i--) if (casts[i].t >= casts[i].dur) casts.splice(i, 1);
}
function use(a: Ability) {
  // mira assistida: vira para o inimigo vivo mais próximo, para facilitar no toque
  const reach = a.kind === 'nova' || a.kind === 'heal' ? 0 : Math.min(a.range + 3, 16);
  let best = -1, bd = reach;
  enemies.forEach((e, i) => { const d = Math.hypot(e.x - player.x, e.z - player.z); if (e.state !== 'dead' && d < bd) { bd = d; best = i; } });
  if (combat.lock >= 0 && enemies[combat.lock]?.state !== 'dead') best = combat.lock;
  if (best >= 0) player.heading = Math.atan2(enemies[best].x - player.x, enemies[best].z - player.z);
  const f = fwd(), cx = player.x, cz = player.z;
  player.action = a.anim; player.actionT = 0.55;
  if (a.kind === 'melee') {
    addShape({ type: 'slash', x: cx + f.x * 1.3, y: 1.1, z: cz + f.z * 1.3, rot: player.heading, color: a.color, dur: 0.22, size: a.range * 0.75 });
    emit(cx + f.x * 1.8, 1.2, cz + f.z * 1.8, 10, { color: a.color, speed: 3, life: 0.3, gravity: 0 });
    hitCircle(cx + f.x * a.range * 0.55, cz + f.z * a.range * 0.55, a.range * 0.5 + 0.6, buildDmg(a.mult));
    enemies.forEach((e, i) => { if (e.state !== 'dead' && inArc(cx, cz, player.heading, e.x, e.z, a.range + ENEMY_TYPES[e.kind].radius, 120)) hurtEnemy(e, i, a.mult, a.color); });
  } else if (a.kind === 'nova') {
    addShape({ type: 'ring', x: cx, y: 0.15, z: cz, rot: 0, color: a.color, dur: 0.5, size: a.radius });
    addShape({ type: 'ring', x: cx, y: 0.3, z: cz, rot: 0, color: '#ffffff', dur: 0.35, size: a.radius * 0.6 });
    emit(cx, 0.5, cz, 60, { color: a.color, speed: a.radius * 1.4, life: 0.6, gravity: 3, spread: 0.3 });
    flash(cx, 2, cz, a.color, 90); fx.shake = 0.4;
    hitCircle(cx, cz, a.radius, buildDmg(a.mult));
    enemies.forEach((e, i) => { if (e.state !== 'dead' && Math.hypot(e.x - cx, e.z - cz) < a.radius + ENEMY_TYPES[e.kind].radius) hurtEnemy(e, i, a.mult, a.color, 1.2); });
  } else if (a.kind === 'beam' || a.kind === 'storm' || a.kind === 'wave') {
    const ahead = Math.min(a.range, 14);
    casts.push({ kind: a.kind, a, t: 0, dur: a.kind === 'beam' ? 0.9 : a.kind === 'storm' ? 1.4 : 0.55, x: a.kind === 'storm' ? cx + f.x * ahead : cx, z: a.kind === 'storm' ? cz + f.z * ahead : cz, ang: player.heading, tick: 0, hit: new Set() });
    flash(cx, 2, cz, a.color, 90); fx.shake = 0.3;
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
  const lockRing = useRef<THREE.Mesh>(null), group = useRef<THREE.Group>(null), bar = useRef<THREE.Mesh>(null), bars = useRef<THREE.Group>(null);
  const [near, setNear] = useState(false);
  const cam = useThree((s) => s.camera);
  const kind = enemies[index].kind;
  useFrame(({ clock }) => {
    const e = enemies[index], g = group.current;
    if (!g) return;
    const d = Math.hypot(player.x - e.x, player.z - e.z);
    if ((d < 90) !== near) setNear(d < 90);
    g.visible = e.state !== 'dead';
    if (lockRing.current) { const on = combat.lock === index && e.state !== 'dead'; lockRing.current.visible = on; if (on) { lockRing.current.rotation.z = clock.elapsedTime * 2.2; lockRing.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.06); } }
    g.position.set(e.x, 0, e.z); g.rotation.y = e.heading;
    const wind = e.state === 'windup' ? 1 + Math.sin(clock.elapsedTime * 40) * 0.06 + 0.15 : 1;
    const pop = 1 + e.flash * 2.5;
    g.scale.setScalar(wind * pop * (kind === 'slime' ? 1 + Math.sin(clock.elapsedTime * 6 + index) * 0.06 : 1));
    if (bars.current) { bars.current.quaternion.copy(cam.quaternion); bars.current.visible = e.hp < ENEMY_TYPES[kind].hp; }
    if (bar.current) { const p = e.hp / ENEMY_TYPES[kind].hp; bar.current.scale.x = Math.max(0.001, p); bar.current.position.x = -(1 - p) / 2; }
  });
  const h = kind === 'colosso' ? 10 : kind === 'golem' ? 4 : kind === 'inquisidor' ? 3.2 : kind === 'esqueleto' || kind === 'guarda' ? 2.6 : 1.8;
  return (
    <group ref={group}>
      <mesh ref={lockRing} rotation-x={-Math.PI / 2} position-y={0.1} visible={false} renderOrder={10}><ringGeometry args={[ENEMY_TYPES[kind].radius + 0.45, ENEMY_TYPES[kind].radius + 0.75, 3]} /><meshBasicMaterial color="#ff3b4a" transparent opacity={0.95} depthTest={false} /></mesh>
      {kind === 'slime' && slimeMesh()}
      {kind === 'golem' && golemMesh()}
      {kind === 'colosso' && <group scale={2.6}>{golemMesh()}<pointLight color="#ff6a1a" intensity={40} distance={30} position-y={3} /><mesh position-y={2.2}><icosahedronGeometry args={[1.5, 1]} /><meshBasicMaterial color="#ff5a1a" transparent opacity={0.25} depthWrite={false} /></mesh></group>}
      {kind === 'esqueleto' && near && <group scale={1.1}><Avatar look={SKELETON} armed="espada" getAnim={() => (enemies[index].state === 'chase' || enemies[index].state === 'return' ? 'Running_A' : enemies[index].state === 'windup' ? '1H_Melee_Attack_Chop' : 'Idle')} /></group>}
      {(kind === 'guarda' || kind === 'inquisidor') && near && (
        <group scale={kind === 'inquisidor' ? 1.4 : 1.1}>
          <Avatar look={COUNCIL_LOOK} armed="espada" getAnim={() => (enemies[index].state === 'chase' || enemies[index].state === 'return' ? 'Running_A' : enemies[index].state === 'windup' ? '1H_Melee_Attack_Chop' : 'Idle')} />
          <mesh rotation-x={-Math.PI / 2} position-y={0.08}><ringGeometry args={[0.7, 0.85, 24]} /><meshBasicMaterial color={kind === 'inquisidor' ? '#ff3b3b' : '#ffcf5a'} transparent opacity={0.8} depthWrite={false} /></mesh>
        </group>
      )}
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
  const statKey = JSON.stringify(useUi((s) => (s.character ? s.character.stats : s.demoStats)) ?? {});
  useEffect(() => { const g = gearStats(equipment), e = currentEffects(); combat.atk = g.atk * e.atk; combat.def = g.def + e.armor; combat.energyMax = e.energyMax; combat.energyRegen = e.energyRegen; combat.regen = e.regen; combat.speed = e.speed; combat.dodgeMult = e.dodgeCd; combat.crit = e.crit;
    const ratio = combat.maxHp > 0 ? combat.hp / combat.maxHp : 1; combat.maxHp = maxHp(combat.cls, combat.level) + e.hp; combat.hp = Math.min(combat.maxHp, Math.max(1, combat.hp > 0 ? Math.round(combat.maxHp * ratio) : 0)); }, [equipment, statKey]);
  useEffect(() => {
    const l = power?.power ? loadout(power.abilities ?? [], power.mastery ?? 1) : { skill: null, ultimate: null, transformation: null };
    powerKit.skill = l.skill; powerKit.ultimate = l.ultimate; powerKit.transformation = l.transformation;
  }, [power]);
  const cls = character?.char_class ?? demoClass, level = character?.level ?? 1;
  useEffect(() => { Object.assign(combat, { cls, level, maxHp: maxHp(cls, level) + currentEffects().hp }); combat.hp = combat.maxHp; combat.energy = combat.energyMax; combat.dead = false; }, [cls, level]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), kit = CLASS_KIT[combat.cls];
    for (const k of ['atkCd', 'skillCd', 'ultCd', 'formCd', 'formT', 'dodgeCd', 'dodgeT', 'invuln', 'hurt', 'slowT', 'foresightCd', 'sovCd'] as const) combat[k] = Math.max(0, combat[k] - dt);
    if (combat.formT <= 0) combat.formMult = 1;
    player.actionT = Math.max(0, player.actionT - dt);
    // ---- trava de mira ----
    const lockOk = (i: number) => i >= 0 && !!enemies[i] && enemies[i].state !== 'dead' && Math.hypot(enemies[i].x - player.x, enemies[i].z - player.z) < 40;
    if (combat.lock >= 0 && !lockOk(combat.lock)) combat.lock = -2; // alvo morreu ou fugiu: continua com a trava livre
    if (input.lock) combat.lock = combat.lock === -1 ? -2 : -1;  // Q: trava livre liga/desliga (sem alvo)
    if (input.cycle) {                                           // Tab: marca/troca o alvo mais próximo
      const order = enemies.map((e, i) => ({ i, d: Math.hypot(e.x - player.x, e.z - player.z) })).filter((o) => lockOk(o.i) && o.d < 32).sort((a, b) => a.d - b.d);
      if (order.length) { const at = order.findIndex((o) => o.i === combat.lock); combat.lock = order[(at + 1) % order.length].i; }
      else addFloat(player.x, 2.6, player.z, 'Nenhum alvo por perto', '#8fb0ff');
    }
    input.lock = input.cycle = false;
    combat.energy = Math.min(combat.energyMax, combat.energy + combat.energyRegen * dt);
    if (!combat.dead && combat.regen > 0) combat.hp = Math.min(combat.maxHp, combat.hp + combat.maxHp * combat.regen * dt);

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
        combat.dodgeCd = DODGE.cooldown * combat.dodgeMult; combat.dodgeT = DODGE.time; combat.invuln = DODGE.invuln;
        emit(player.x, 0.3, player.z, 14, { color: '#cfe4ff', speed: 2, life: 0.4, gravity: 0 });
      }
      const lv = artLevels();
      if (input.observe) { if (lv.percepcao > 0) { combat.observe = !combat.observe; if (combat.observe && combat.energy < 5) combat.observe = false; } else addFloat(player.x, 2.6, player.z, `Percepção: nível ${ARTS.percepcao.unlock}`, '#8fb0ff'); }
      if (input.aura) { if (lv.aura > 0) { combat.aura = !combat.aura; if (combat.aura && combat.energy < 5) combat.aura = false; artFx.auraColor = power?.power?.color ?? '#ffd86b'; } else addFloat(player.x, 2.6, player.z, `Aura: nível ${ARTS.aura.unlock}`, '#8fb0ff'); }
      if (combat.observe) { combat.energy -= observeEnergyPerSec(lv.percepcao) * dt; }
      if (combat.aura) { combat.energy -= auraEnergyPerSec(lv.aura) * dt; }
      if (combat.energy <= 0) { combat.energy = 0; combat.observe = combat.aura = false; }
      if (input.sovereign) {
        if (lv.soberania <= 0) addFloat(player.x, 2.6, player.z, `Soberania: nível ${ARTS.soberania.unlock}`, '#8fb0ff');
        else if (combat.sovCd <= 0 && combat.energy >= SOVEREIGN_COST) {
          combat.sovCd = SOVEREIGN_COOLDOWN; combat.energy -= SOVEREIGN_COST;
          const R = sovereignRadius(lv.soberania); let hit = 0;
          artFx.dome = { t: 0, x: player.x, z: player.z, radius: R }; fx.shake = 0.9; flash(player.x, 2, player.z, '#9a5cff', 160);
          addShape({ type: 'ring', x: player.x, y: 0.2, z: player.z, rot: 0, color: '#b88cff', dur: 0.9, size: R }); addShape({ type: 'ring', x: player.x, y: 0.4, z: player.z, rot: 0, color: '#ff4a6a', dur: 0.6, size: R * 0.6 });
          enemies.forEach((e, i) => {
            if (e.state === 'dead' || Math.hypot(e.x - player.x, e.z - player.z) > R) return;
            if (sovereignAffects(lv.soberania, e.kind)) { enemies[i] = { ...e, stun: sovereignStun(lv.soberania) }; addFloat(e.x, 3, e.z, 'Paralisado', '#c9a6ff', true); hit++; }
            else addFloat(e.x, 3, e.z, 'Resistiu!', '#ff9a9a');
          });
          if (hit) trainArt('soberania');
        } else if (combat.sovCd <= 0) addFloat(player.x, 2.6, player.z, 'Sem energia', '#8fb0ff');
      }
      input.attack = input.skill = input.ultimate = input.transform = input.dodge = input.observe = input.aura = input.sovereign = false;
    }

    const alive = !combat.dead, lv2 = artLevels();
    // ---- O Conselho: notoriedade, guardas e inquisidores ----
    law.quiet += dt; law.heat = decayHeat(law.heat, law.quiet, dt);
    const lvl = heatLevel(law.heat);
    if (lvl !== law.level) {
      const up = lvl > law.level; law.level = lvl;
      addFloat(player.x, 3.4, player.z, up ? `Conselho: ${LEVEL_NAMES[lvl]}` : `Conselho: ${LEVEL_NAMES[lvl]} (acalmou)`, up ? '#ff7a5a' : '#9fe8b0', true);
    }
    { const w = wanted(law.level);
      for (let k = 0; k < GUARD_SLOTS; k++) {
        const i = GUARD_FIRST + k, e = enemies[i], want = k < 4 ? k < w.guards : k - 4 < w.inquisitors; guardCd[k] = Math.max(0, guardCd[k] - dt);
        if (e.state === 'dead' && e.respawn < 1e8) enemies[i] = { ...e, respawn: 1e9 };
        const active = e.state !== 'dead';
        if (want && !active && alive && guardCd[k] <= 0) {
          const a = Math.random() * 6.28, d = 28 + Math.random() * 8, x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
          enemies[i] = { ...spawnEnemy(e.id, e.kind, x, z), state: 'chase' }; emit(x, 0.3, z, 30, { color: '#ffd9a0', speed: 2, life: 1, gravity: -1, up: 2 });
        } else if (!want && active) { enemies[i] = { ...e, state: 'dead', respawn: 1e9 }; }
        else if (active) enemies[i] = { ...e, home: [e.x, e.z], hp: e.hp };
      }
    }
    { const ms = worldClock.meteor, e = enemies[BOSS_I], ev = ms?.event ?? null, want = !!ev && (ms!.phase === 'boss') && !bossDone.has(ev) && !useUi.getState().character?.events?.[ev];
      if (want && e.state === 'dead' && e.respawn > 1e8) { enemies[BOSS_I] = { ...spawnEnemy('boss', 'colosso', CRATER.x, CRATER.z), state: 'idle' }; emit(CRATER.x, 2, CRATER.z, 80, { color: '#ff8a3a', speed: 9, life: 1.4, gravity: 2 }); useUi.getState().set({ banner: 'O Colosso Meteórico despertou na cratera!' }); setTimeout(() => useUi.getState().set({ banner: null }), 7000); }
      else if (!want && e.state !== 'dead') enemies[BOSS_I] = { ...e, state: 'dead', respawn: 1e9 }; }
    enemies.forEach((e, i) => { const k = knock[i]; if (k.vx || k.vz) { if (e.state !== 'dead') enemies[i] = { ...e, x: e.x + k.vx * dt, z: e.z + k.vz * dt }; k.vx *= Math.max(0, 1 - 7 * dt); k.vz *= Math.max(0, 1 - 7 * dt); if (Math.abs(k.vx) + Math.abs(k.vz) < 0.05) { k.vx = 0; k.vz = 0; } } });
    document.documentElement.classList.toggle('foresight', combat.slowT > 0);
    enemies.forEach((e, i) => {
      // Previsão: com a Percepção ativa, o tempo desacelera quando um golpe inimigo está prestes a acertar
      if (combat.observe && e.state === 'windup' && combat.slowT <= 0 && combat.foresightCd <= 0 && Math.hypot(e.x - player.x, e.z - player.z) < ENEMY_TYPES[e.kind].range * 2.2) {
        const f = foresightSlow(lv2.percepcao); combat.slowT = f.seconds; combat.slowF = f.factor; combat.foresightCd = 3 + f.seconds; addFloat(player.x, 3, player.z, 'Previsto!', '#8fd3ff', true);
      }
      const r = stepEnemy(e, { x: player.x, z: player.z, alive }, combat.slowT > 0 ? dt * combat.slowF : dt);
      enemies[i] = r.enemy;
      if (r.hit > 0 && combat.invuln <= 0 && alive) {
        const dmg = takeDamage(combat.cls, r.hit, combat.def + (combat.aura ? auraArmor(lv2.aura) : 0));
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

    {
      let best = -1, bd = Infinity; const R = combat.observe ? observeRange(lv2.percepcao) : 0;
      enemies.forEach((e, i) => { const d = Math.hypot(e.x - player.x, e.z - player.z); if (e.state !== 'dead' && d < R && d < bd) { bd = d; best = i; } });
      if (best < 0) observeInfo.value = null; else {
        const e = enemies[best], t = ENEMY_TYPES[e.kind], rv = observeReveals(lv2.percepcao), kit2 = CLASS_KIT[combat.cls];
        const f = forecast({ hp: combat.hp, dps: playerDps(combat.level, kit2.basic.mult, kit2.basic.cooldown, combat.atk, combat.aura ? lv2.aura : 0) }, { hp: e.hp, dps: enemyDps(e.kind, combat.def) });
        observeInfo.value = { name: t.name, verdict: f.verdict, verdictText: rv.verdict ? VERDICT_TEXT[f.verdict] : '???', color: rv.verdict ? VERDICT_COLOR[f.verdict] : '#cfd6e6', hp: Math.round(e.hp), maxHp: t.hp, exposed: isExposed(e),
          intent: rv.intent ? (e.state === 'windup' ? 'Vai atacar agora!' : e.state === 'chase' ? 'Vai avançar' : e.stun > 0 ? 'Paralisado' : 'Parado') : '???', stats: rv.stats ? `Dano ${t.dmg} · ${t.speed} m/s · poder ${ENEMY_LEVEL[e.kind]}` : '???' };
      }
    }
    stepCasts(dt);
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
      } else if (buildingBoxes.some((b) => s.y < b.hy * 2 && distToBox(s.x, s.z, b) < 0.3)) {
        s.alive = false; const R = Math.max(2.5, s.radius);
        addShape({ type: 'ring', x: s.x, y: 0.2, z: s.z, rot: 0, color: s.color, dur: 0.4, size: R }); emit(s.x, 1, s.z, 30, { color: s.color, speed: 5, life: 0.6, gravity: 5 });
        hitCircle(s.x, s.z, R, buildDmg(s.dmg) * (s.radius > 0 ? 1.4 : 0.6));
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
