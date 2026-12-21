import type { ClassId } from './classes';

export type AbilityKind = 'melee' | 'bolt' | 'nova' | 'volley' | 'heal' | 'beam' | 'storm' | 'wave';
export interface Ability { name: string; kind: AbilityKind; cost: number; cooldown: number; mult: number; range: number; radius: number; color: string; anim: string }
export const CLASS_KIT: Record<ClassId, { basic: Ability; skill: Ability; weapon: string; hpMult: number }> = {
  guerreiro: { weapon: 'espada', hpMult: 1.15,
    basic: { name: 'Golpe', kind: 'melee', cost: 0, cooldown: 0.55, mult: 1, range: 3, radius: 0, color: '#ffe9b0', anim: '1H_Melee_Attack_Slice_Horizontal' },
    skill: { name: 'Redemoinho', kind: 'nova', cost: 30, cooldown: 6, mult: 1.8, range: 0, radius: 5, color: '#ff8a3c', anim: '1H_Melee_Attack_Chop' } },
  assassino: { weapon: 'adaga', hpMult: 0.9,
    basic: { name: 'Corte', kind: 'melee', cost: 0, cooldown: 0.4, mult: 0.8, range: 2.6, radius: 0, color: '#c9b8ff', anim: '1H_Melee_Attack_Chop' },
    skill: { name: 'Golpe sombrio', kind: 'melee', cost: 25, cooldown: 5, mult: 3, range: 3.4, radius: 0, color: '#9d5cff', anim: '1H_Melee_Attack_Slice_Horizontal' } },
  guardiao: { weapon: 'escudo', hpMult: 1.3,
    basic: { name: 'Pancada', kind: 'melee', cost: 0, cooldown: 0.65, mult: 0.9, range: 2.8, radius: 0, color: '#9fd0ff', anim: '1H_Melee_Attack_Chop' },
    skill: { name: 'Onda de choque', kind: 'nova', cost: 30, cooldown: 7, mult: 1.5, range: 0, radius: 6, color: '#6fb6ff', anim: '1H_Melee_Attack_Chop' } },
  mago: { weapon: 'cajado', hpMult: 0.85,
    basic: { name: 'Faísca', kind: 'bolt', cost: 0, cooldown: 0.7, mult: 1, range: 26, radius: 0, color: '#8fd3ff', anim: 'Spellcast_Shoot' },
    skill: { name: 'Bola de fogo', kind: 'bolt', cost: 35, cooldown: 6, mult: 2.6, range: 28, radius: 4.5, color: '#ff6a1a', anim: 'Spellcast_Shoot' } },
  curandeiro: { weapon: 'cajado', hpMult: 1,
    basic: { name: 'Raio de luz', kind: 'bolt', cost: 0, cooldown: 0.75, mult: 0.9, range: 24, radius: 0, color: '#fff3a0', anim: 'Spellcast_Shoot' },
    skill: { name: 'Toque curativo', kind: 'heal', cost: 30, cooldown: 8, mult: 0.4, range: 0, radius: 6, color: '#7dffb0', anim: 'Spellcast_Raise' } },
  arqueiro: { weapon: 'arco', hpMult: 0.95,
    basic: { name: 'Flecha', kind: 'bolt', cost: 0, cooldown: 0.5, mult: 0.9, range: 30, radius: 0, color: '#d9ffb0', anim: '1H_Ranged_Shoot' },
    skill: { name: 'Chuva de flechas', kind: 'volley', cost: 30, cooldown: 6, mult: 0.9, range: 30, radius: 0, color: '#9dff6a', anim: '1H_Ranged_Shoot' } },
};

export const DODGE = { cooldown: 1.2, invuln: 0.45, speed: 12, time: 0.35 };
export const maxHp = (cls: ClassId, level: number) => Math.round((100 + 12 * level) * CLASS_KIT[cls].hpMult);
export const MAX_ENERGY = 100, ENERGY_REGEN = 8;
export const levelScale = (level: number) => 1 + 0.08 * (level - 1);

/** Dano com variação de 10% e crítico de 12% (x1,8). `rnd` é injetável para testes. */
export function rollDamage(base: number, mult: number, level: number, rnd: () => number = Math.random, critChance = 0.12) {
  const crit = rnd() < critChance;
  return { amount: Math.max(1, Math.round(base * mult * levelScale(level) * (0.9 + rnd() * 0.2) * (crit ? 1.8 : 1))), crit };
}
export const BASE_DAMAGE = 18;
export const takeDamage = (cls: ClassId, raw: number, armor = 0) => Math.max(1, Math.round(raw * (cls === 'guardiao' ? 0.75 : 1) * (1 - Math.min(0.6, armor))));

/** Heading: frente = (sin h, cos h). */
export function inArc(px: number, pz: number, heading: number, tx: number, tz: number, range: number, arcDeg: number) {
  const dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 0.001) return true;
  const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - heading), Math.cos(Math.atan2(dx, dz) - heading)));
  return diff <= (arcDeg * Math.PI) / 360;
}

export type EnemyKind = 'slime' | 'esqueleto' | 'golem' | 'guarda' | 'inquisidor' | 'colosso';
export const ENEMY_TYPES: Record<EnemyKind, { name: string; hp: number; dmg: number; speed: number; aggro: number; range: number; cooldown: number; windup: number; radius: number }> = {
  slime: { name: 'Slime', hp: 40, dmg: 6, speed: 2.4, aggro: 14, range: 1.7, cooldown: 1.5, windup: 0.4, radius: 0.8 },
  esqueleto: { name: 'Esqueleto', hp: 75, dmg: 11, speed: 3.2, aggro: 18, range: 2.1, cooldown: 1.3, windup: 0.45, radius: 0.8 },
  golem: { name: 'Golem', hp: 220, dmg: 24, speed: 1.7, aggro: 15, range: 3, cooldown: 2.4, windup: 0.8, radius: 1.5 },
  guarda: { name: 'Guarda do Conselho', hp: 140, dmg: 14, speed: 3.9, aggro: 90, range: 2.3, cooldown: 1.2, windup: 0.4, radius: 0.8 },
  inquisidor: { name: 'Inquisidor do Conselho', hp: 420, dmg: 30, speed: 4.5, aggro: 100, range: 3, cooldown: 1.6, windup: 0.55, radius: 1 },
  colosso: { name: 'Colosso Meteórico', hp: 9000, dmg: 55, speed: 3.4, aggro: 140, range: 6, cooldown: 2.2, windup: 0.9, radius: 3.2 },
};
export const RESPAWN_S = 25, LEASH = 40;
/** Nível de poder de cada inimigo (usado pela Soberania e pela previsão da Percepção). */
export const ENEMY_LEVEL: Record<EnemyKind, number> = { slime: 2, esqueleto: 5, golem: 10, guarda: 8, inquisidor: 16, colosso: 40 };

export interface Enemy { id: string; kind: EnemyKind; home: [number, number]; x: number; z: number; hp: number; state: 'idle' | 'chase' | 'windup' | 'dead' | 'return'; cd: number; windup: number; heading: number; respawn: number; flash: number; stun: number }
export const spawnEnemy = (id: string, kind: EnemyKind, x: number, z: number): Enemy =>
  ({ id, kind, home: [x, z], x, z, hp: ENEMY_TYPES[kind].hp, state: 'idle', cd: 0, windup: 0, heading: 0, respawn: 0, flash: 0, stun: 0 });

export const ENEMY_SPAWNS: [EnemyKind, number, number][] = [
  ['slime', 110, 70], ['slime', 95, 98], ['slime', 115, 80], ['esqueleto', -100, 80], ['esqueleto', -115, 58], ['slime', -95, -95],
  ['slime', 325, 22], ['slime', 300, -25], ['esqueleto', 345, -20],
  ['golem', -335, 20], ['golem', -300, -22], ['esqueleto', -345, -25],
  ['esqueleto', 22, -320], ['esqueleto', -22, -345], ['golem', 18, 300], ['golem', -25, 335], ['esqueleto', 245, -235],
];

/** IA: perseguir, preparar o golpe (telégrafo) e atacar; volta para casa se se afastar demais. */
export function stepEnemy(e: Enemy, player: { x: number; z: number; alive: boolean }, dt: number): { enemy: Enemy; hit: number } {
  const t = ENEMY_TYPES[e.kind];
  let s = { ...e, flash: Math.max(0, e.flash - dt), cd: Math.max(0, e.cd - dt) };
  if (s.stun > 0 && s.state !== 'dead') return { enemy: { ...s, stun: Math.max(0, s.stun - dt), state: 'idle', windup: 0 }, hit: 0 };
  if (s.state === 'dead') {
    s.respawn -= dt;
    return { enemy: s.respawn <= 0 ? spawnEnemy(e.id, e.kind, e.home[0], e.home[1]) : s, hit: 0 };
  }
  const dx = player.x - s.x, dz = player.z - s.z, d = Math.hypot(dx, dz);
  const homeD = Math.hypot(s.x - s.home[0], s.z - s.home[1]);
  const move = (tx: number, tz: number, speed: number) => {
    const ax = tx - s.x, az = tz - s.z, ad = Math.hypot(ax, az) || 1;
    s = { ...s, x: s.x + (ax / ad) * speed * dt, z: s.z + (az / ad) * speed * dt, heading: Math.atan2(ax, az) };
  };
  if (s.state === 'windup') {
    s.windup -= dt;
    if (s.windup > 0) return { enemy: { ...s, heading: Math.atan2(dx, dz) }, hit: 0 };
    s = { ...s, state: 'chase', cd: t.cooldown };
    return { enemy: s, hit: player.alive && d <= t.range * 1.4 ? t.dmg : 0 };
  }
  if (!player.alive || d > t.aggro || homeD > LEASH) {
    if (homeD > 1) { s.state = 'return'; move(s.home[0], s.home[1], t.speed * 1.4); if (homeD < 3) s.hp = t.hp; } else s.state = 'idle';
    return { enemy: s, hit: 0 };
  }
  if (d <= t.range) {
    s.heading = Math.atan2(dx, dz);
    if (s.cd <= 0) return { enemy: { ...s, state: 'windup', windup: t.windup }, hit: 0 };
    return { enemy: { ...s, state: 'chase' }, hit: 0 };
  }
  s.state = 'chase'; move(player.x, player.z, t.speed);
  return { enemy: s, hit: 0 };
}
export function damageEnemy(e: Enemy, amount: number): { enemy: Enemy; killed: boolean } {
  if (e.state === 'dead') return { enemy: e, killed: false };
  const hp = e.hp - amount;
  if (hp <= 0) return { enemy: { ...e, hp: 0, state: 'dead', respawn: RESPAWN_S }, killed: true };
  return { enemy: { ...e, hp, flash: 0.15 }, killed: false };
}
