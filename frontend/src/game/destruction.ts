import { create } from 'zustand';
import { buildingBoxes, buildings } from '@engine/world';
import { buildingHp, distToBox, hitBuilding, rebuildSeconds } from '@engine/law';
import { combat, law, player } from '../store';
import { netSend, selfId } from './net';
import { addFloat, debris, emit, fx } from './fx';

export interface BState { hp: number; max: number; t: number; shake: number; rebuild: number; dirty: boolean; tilt: number }
export const bstate: BState[] = buildings.map((b, i) => { const max = buildingHp(b.model); return { hp: max, max, t: 0, shake: 0, rebuild: 0, dirty: true, tilt: (i % 2 ? 1 : -1) * (0.12 + (i % 5) * 0.03) }; });
/** Construções cujo colisor já foi removido (em ruínas). */
export const useWorld = create<{ gone: number[] }>(() => ({ gone: [] }));
const setGone = (i: number, gone: boolean) => useWorld.setState((s) => ({ gone: gone ? (s.gone.includes(i) ? s.gone : [...s.gone, i]) : s.gone.filter((x) => x !== i) }));

const STONE = ['#b9a98f', '#8a6a52', '#a39a8a'];
function chunks(i: number, n: number) { const b = buildingBoxes[i]; debris.push({ x: b.x + (Math.random() - 0.5) * 4, y: b.hy * 1.2, z: b.z + (Math.random() - 0.5) * 4, count: n, color: STONE[Math.floor(Math.random() * 3)] }); }
function dust(i: number, n: number, hFrac = 0.5) { const b = buildingBoxes[i]; emit(b.x + (Math.random() - 0.5) * b.hx * 2, b.hy * 2 * hFrac, b.z + (Math.random() - 0.5) * b.hz * 2, n, { color: '#c8bfae', speed: 2.5, life: 1.6, gravity: -0.6, up: 1.5, spread: 0.6 }); }

/** Aplica dano a uma construção; devolve a notoriedade gerada. */
export function damageBuilding(i: number, amount: number): number {
  const s = bstate[i]; if (s.hp <= 0 || s.t > 0 || amount <= 0) return 0;
  const before = s.hp / s.max, r = hitBuilding(s.hp, s.max, amount);
  s.hp = r.hp; s.shake = 0.5; s.dirty = true;
  dust(i, 10); if (Math.random() < 0.5) chunks(i, 2);
  for (const th of [0.66, 0.33]) if (before > th && s.hp / s.max <= th) { chunks(i, 6); dust(i, 40, 0.8); fx.shake = Math.max(fx.shake, 0.5); addFloat(buildingBoxes[i].x, buildingBoxes[i].hy * 1.6, buildingBoxes[i].z, 'Rachaduras!', '#ffd9a0', true); }
  netSend('b', { id: selfId, i, hp: s.hp });
  if (r.destroyed) { s.t = 0.0001; fx.shake = 1; chunks(i, 10); dust(i, 90, 0.9); addFloat(buildingBoxes[i].x, buildingBoxes[i].hy * 2, buildingBoxes[i].z, 'DESABOU!', '#ff9a6a', true); }
  return r.heat;
}
/** Soma notoriedade e reinicia o relógio de "tempo sem crimes". */
export function crime(heat: number) { if (heat <= 0) return; law.heat = Math.min(100, law.heat + heat); law.quiet = 0; }

export function hitCircle(x: number, z: number, r: number, dmg: number) {
  let heat = 0;
  buildingBoxes.forEach((b, i) => { if (distToBox(x, z, b) <= r && bstate[i].hp > 0) heat += damageBuilding(i, dmg); });
  crime(heat); return heat > 0;
}

export function stepBuildings(dt: number) {
  bstate.forEach((s, i) => {
    if (s.shake > 0) { s.shake = Math.max(0, s.shake - dt * 1.5); s.dirty = true; }
    if (s.hp <= 0 && s.t > 0 && s.t < 1) {
      s.t = Math.min(1, s.t + dt / 2.4); s.dirty = true;
      if (Math.random() < dt * 14) dust(i, 6, Math.random());
      if (Math.random() < dt * 2.5) chunks(i, 3);
      if (s.t >= 0.7) setGone(i, true);
      if (s.t >= 1) s.rebuild = rebuildSeconds;
    } else if (s.hp <= 0 && s.t >= 1 && s.rebuild > 0) {
      s.rebuild -= dt;
      const b = buildingBoxes[i];
      if (s.rebuild <= 0 && Math.hypot(player.x - b.x, player.z - b.z) > 14) { s.hp = s.max; s.t = 0.999; s.dirty = true; }
      else if (s.rebuild <= 0) s.rebuild = 5;
    } else if (s.hp > 0 && s.t > 0) {
      s.t = Math.max(0, s.t - dt / 4); s.dirty = true; if (s.t < 0.7) setGone(i, false);
    }
  });
  void combat;
}

/** Golpe vindo de outro jogador: só reduz a vida (nunca cura) e não gera notoriedade para quem assiste. */
export function remoteBuilding(i: number, hp: number) {
  const s = bstate[i]; if (!s || hp >= s.hp || s.t > 0) return;
  const before = s.hp; s.hp = Math.max(0, hp); s.shake = 0.5; s.dirty = true; dust(i, 10);
  if (before > 0 && s.hp <= 0) { s.t = 0.0001; chunks(i, 10); dust(i, 90, 0.9); fx.shake = Math.max(fx.shake, 0.6); }
}
