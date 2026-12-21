import type { EnemyKind } from './combat';
/** Valores espelhados na função report_kill do banco (o servidor é quem vale). */
export const KILL_REWARD: Record<EnemyKind, { xp: number; essence: number }> = { slime: { xp: 12, essence: 1 }, esqueleto: { xp: 25, essence: 1 }, golem: { xp: 80, essence: 3 }, guarda: { xp: 0, essence: 0 }, inquisidor: { xp: 0, essence: 0 }, colosso: { xp: 0, essence: 0 } };
export const KILL_MIN_INTERVAL_S = 1.5;
export const QUESTS = [
  { id: 'slimes5', title: 'Dedetização', text: 'Derrote 5 slimes.', kind: 'slime' as EnemyKind, target: 5, xp: 100 },
  { id: 'esqueletos3', title: 'Descanso eterno', text: 'Derrote 3 esqueletos.', kind: 'esqueleto' as EnemyKind, target: 3, xp: 150 },
  { id: 'golem1', title: 'Quebra-pedra', text: 'Derrote 1 golem.', kind: 'golem' as EnemyKind, target: 1, xp: 300 },
] as const;
export type QuestState = Record<string, { n: number; done: boolean }>;
export const questProgress = (q: QuestState | undefined, id: string) => q?.[id] ?? { n: 0, done: false };
