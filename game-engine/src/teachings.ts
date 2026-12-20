import type { ArtId } from './haki';

/** Mestres que ensinam as artes: por moedas ou por provação (abates). Os mesmos números existem no banco (learn_art). */
export const TEACHINGS: Record<ArtId, { price: number; trial: { kind: 'slime' | 'esqueleto' | 'golem'; n: number; label: string }; pitch: string }> = {
  percepcao: { price: 800, trial: { kind: 'slime', n: 10, label: 'slimes' }, pitch: 'Feche os olhos e escute o mundo. Depois abra-os: tudo terá um ponto fraco.' },
  aura: { price: 2500, trial: { kind: 'esqueleto', n: 8, label: 'esqueletos' }, pitch: 'Sua energia já existe. Eu só ensino a vesti-la como uma armadura viva.' },
  soberania: { price: 9000, trial: { kind: 'golem', n: 3, label: 'golens' }, pitch: 'Poucos nascem com vontade capaz de fazer os fracos se ajoelharem. Os outros precisam provar.' },
};
