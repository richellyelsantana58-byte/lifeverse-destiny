import { DAY_SECONDS } from './daynight';
/** Relógio do mundo compartilhado: igual ao do servidor (migração 014). Um dia = 30 minutos reais. */
export const WORLD_EPOCH_MS = Date.UTC(2026, 11, 20, 21, 0, 0);
export const METEOR_EVERY = 100;
export function worldTime(nowMs: number) {
  const t = (nowMs - WORLD_EPOCH_MS) / 1000 / DAY_SECONDS, day = Math.floor(t);
  return { day, hour: ((t - day) * 24 + 8) % 24 };
}
export type MeteorPhase = 'none' | 'warning' | 'falling' | 'boss';
export interface MeteorState { phase: MeteorPhase; day: number; hour: number; event: string | null; daysLeft: number; }
/**
 * Dia 100, 200, 300…: o céu avisa no dia anterior, o meteoro cai ao meio-dia e o Colosso fica até o fim do dia seguinte.
 * O servidor aceita a recompensa só nessa janela (`private.meteor_event`).
 */
export function meteorState(nowMs: number): MeteorState {
  const { day, hour } = worldTime(nowMs), m = day % METEOR_EVERY;
  const daysLeft = day <= 0 ? METEOR_EVERY - day : (METEOR_EVERY - m) % METEOR_EVERY || METEOR_EVERY;
  const base = { day, hour, daysLeft };
  if (day > 0 && m === 0 && hour >= 12) return { ...base, phase: hour < 12.6 ? 'falling' : 'boss', event: `meteor_${day}` };
  if (day > 1 && m === 1) return { ...base, phase: 'boss', event: `meteor_${day - 1}` };
  if (m === METEOR_EVERY - 1 || (m === 0 && hour < 12 && day > 0)) return { ...base, phase: 'warning', event: null };
  return { ...base, phase: 'none', event: null };
}

/** Onde o meteoro cai (ilha Aurora, fora da cidade). */
export const CRATER = { x: 70, z: -105, radius: 14 };
