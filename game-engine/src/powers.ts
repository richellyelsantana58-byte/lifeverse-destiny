import type { Ability, AbilityKind } from './combat';

export interface PowerAbility { name: string; form: 'ability' | 'evolution' | 'transformation' | 'ultimate'; kind: AbilityKind | 'buff'; unlock_mastery: number; mult: number; cost: number; cooldown: number; radius: number; range: number; duration: number; color: string; anim: string; description?: string }
export interface PowerInfo {
  power: { id: number; name: string; description: string; element: string; color: string } | null;
  rank?: { code: string; name: string; color: string }; mastery?: number; mastery_xp?: number; abilities?: PowerAbility[];
}
export const MAX_MASTERY = 30;
/** XP de maestria para o próximo nível (igual ao do servidor: 60 por nível). */
export const MASTERY_STEP = 60;
export const masteryOf = (xp: number) => Math.min(MAX_MASTERY, 1 + Math.floor(xp / MASTERY_STEP));

const toAbility = (a: PowerAbility): Ability => ({ name: a.name, kind: a.kind as AbilityKind, cost: a.cost, cooldown: a.cooldown, mult: a.mult, range: a.range, radius: a.radius, color: a.color, anim: a.anim });

/** Habilidade principal liberada (evolução substitui a forma básica) e a suprema, conforme a maestria. */
export function loadout(abilities: PowerAbility[], mastery: number) {
  const open = abilities.filter((a) => a.unlock_mastery <= mastery);
  const main = open.filter((a) => (a.form === 'ability' || a.form === 'evolution') && a.kind !== 'buff').sort((a, b) => b.unlock_mastery - a.unlock_mastery)[0];
  const ult = open.find((a) => a.form === 'ultimate' && a.kind !== 'buff');
  const trans = open.find((a) => a.form === 'transformation');
  return { skill: main ? toAbility(main) : null, ultimate: ult ? toAbility(ult) : null, transformation: trans ? { name: trans.name, cost: trans.cost, cooldown: trans.cooldown, mult: trans.mult, duration: trans.duration, color: trans.color } : null };
}
export const rankOrder = ['D-', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
