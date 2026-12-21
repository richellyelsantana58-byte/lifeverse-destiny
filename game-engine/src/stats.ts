/** Sistema de pontos de atributo. O servidor valida o gasto; o cliente só aplica os efeitos. */
export const STAT_IDS = ['forca', 'defesa', 'vitalidade', 'regeneracao', 'energia', 'agilidade', 'precisao'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Alloc = Partial<Record<StatId, number>>;

export const STATS: Record<StatId, { name: string; icon: string; color: string; per: string; description: string }> = {
  forca: { name: 'Força', icon: 'sword', color: '#ff7a5c', per: '+4% de dano', description: 'Todo o dano causado: golpes, poderes e destruição.' },
  defesa: { name: 'Defesa', icon: 'shield', color: '#6fb6ff', per: '+1% de redução de dano', description: 'Reduz o dano recebido (limite de 35% extra).' },
  vitalidade: { name: 'Vitalidade', icon: 'heart', color: '#ff5c7a', per: '+10 de vida máxima', description: 'Mais vida para aguentar combates longos.' },
  regeneracao: { name: 'Regeneração', icon: 'spark', color: '#7dffb0', per: '+0,3% da vida por segundo', description: 'Recupera vida sozinho, fora e dentro do combate.' },
  energia: { name: 'Energia', icon: 'bolt', color: '#8f9bff', per: '+5 de energia, +0,6/s', description: 'Mais energia máxima e recuperação mais rápida.' },
  agilidade: { name: 'Agilidade', icon: 'run', color: '#ffe066', per: '+1,2% de velocidade', description: 'Corre mais e esquiva com recarga menor.' },
  precisao: { name: 'Precisão', icon: 'target', color: '#ffb35c', per: '+0,6% de crítico', description: 'Chance de golpe crítico (dano x1,8).' },
};

export const POINTS_PER_LEVEL = 3, START_POINTS = 5;
/** `bonus` = pontos extras de eventos (ex.: chefe do meteoro). Não há teto por atributo: o objetivo é ser o mais forte. */
export const pointsTotal = (level: number, bonus = 0) => START_POINTS + POINTS_PER_LEVEL * (Math.max(1, level) - 1) + Math.max(0, bonus);
export const pointsSpent = (a: Alloc) => STAT_IDS.reduce((s, k) => s + Math.max(0, Math.floor(a[k] ?? 0)), 0);
export const pointsLeft = (level: number, a: Alloc, bonus = 0) => pointsTotal(level, bonus) - pointsSpent(a);
/** Pode gastar `n` pontos em `id`? (mesma regra do servidor) */
export const canSpend = (level: number, a: Alloc, id: StatId, n = 1, bonus = 0) => n >= 1 && n <= pointsLeft(level, a, bonus);

export interface StatEffects { atk: number; armor: number; hp: number; regen: number; energyMax: number; energyRegen: number; speed: number; dodgeCd: number; crit: number }
export function effects(a: Alloc): StatEffects {
  const g = (k: StatId) => Math.max(0, a[k] ?? 0);
  return { atk: 1 + 0.04 * g('forca'), armor: Math.min(0.35, 0.01 * g('defesa')), hp: 10 * g('vitalidade'), regen: 0.003 * g('regeneracao'),
    energyMax: 100 + 5 * g('energia'), energyRegen: 8 + 0.6 * g('energia'), speed: Math.min(2, 1 + 0.012 * g('agilidade')), dodgeCd: Math.max(0.6, 1 - 0.01 * g('agilidade')), crit: Math.min(0.5, 0.12 + 0.006 * g('precisao')) };
}
