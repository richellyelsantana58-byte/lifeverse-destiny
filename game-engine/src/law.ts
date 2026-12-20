/**
 * O Conselho: a lei da cidade. Destruir construções gera Notoriedade; quanto maior, mais guardas
 * (e depois inquisidores) caçam o jogador. A notoriedade só cai com o tempo sem novos crimes.
 */
export const BUILDING_HP: Record<string, number> = { A: 160, B: 160, C: 320, D: 320, E: 240, F: 240, G: 320, H: 360 };
export const buildingHp = (model: string) => BUILDING_HP[model.slice(-1)] ?? 240;
/** Notoriedade total ao destruir uma construção inteira (proporcional ao tamanho). */
export const heatForBuilding = (maxHp: number) => 14 + maxHp / 20;
export const HEAT_MAX = 100;
export const HEAT_STEPS = [10, 25, 45, 70, 90] as const;
export const heatLevel = (heat: number) => HEAT_STEPS.filter((t) => heat >= t).length;
export const LEVEL_NAMES = ['Cidadão', 'Observado', 'Procurado', 'Perseguido', 'Inimigo da cidade', 'Fora da lei'] as const;
export const GUARD_SLOTS = 6;
/** Quantos guardas e inquisidores o Conselho envia para cada nível. */
export const wanted = (level: number): { guards: number; inquisitors: number } =>
  [{ guards: 0, inquisitors: 0 }, { guards: 0, inquisitors: 0 }, { guards: 2, inquisitors: 0 }, { guards: 3, inquisitors: 0 }, { guards: 4, inquisitors: 1 }, { guards: 4, inquisitors: 2 }][Math.max(0, Math.min(5, level))];
export const QUIET_BEFORE_DECAY = 20;
export const rebuildSeconds = 240;
export const addHeat = (heat: number, amount: number) => Math.max(0, Math.min(HEAT_MAX, heat + amount));
/** Depois de 20 s sem crimes, a notoriedade cai; fica mais rápida quanto maior ela for. */
export const decayHeat = (heat: number, quiet: number, dt: number) => (quiet < QUIET_BEFORE_DECAY ? heat : Math.max(0, heat - (1.2 + heat * 0.012) * dt));
export const heatForKill = (kind: string) => (kind === 'inquisidor' ? 10 : kind === 'guarda' ? 4 : 0);
export const isCouncil = (kind: string) => kind === 'guarda' || kind === 'inquisidor';
/** Dano real que sobrou na construção e o quanto isso vale em notoriedade. */
export function hitBuilding(hp: number, max: number, damage: number): { hp: number; dealt: number; heat: number; destroyed: boolean } {
  const dealt = Math.min(hp, Math.max(0, damage));
  return { hp: hp - dealt, dealt, heat: (dealt / max) * heatForBuilding(max), destroyed: hp > 0 && hp - dealt <= 0 };
}
/** Distância de um ponto a uma caixa no plano (0 se estiver dentro). */
export const distToBox = (px: number, pz: number, b: { x: number; z: number; hx: number; hz: number }) =>
  Math.hypot(Math.max(Math.abs(px - b.x) - b.hx, 0), Math.max(Math.abs(pz - b.z) - b.hz, 0));
