/** Classes iniciais. A classe vem da afinidade sorteada no nascimento; o jogador não escolhe. */
export type ClassId = 'guerreiro' | 'mago' | 'assassino' | 'guardiao' | 'curandeiro' | 'arqueiro';
export const CLASSES: Record<ClassId, { name: string; focus: string; skills: [number, string][] }> = {
  guerreiro: { name: 'Guerreiro', focus: 'Força e resistência', skills: [[1, 'Golpe forte'], [5, 'Grito de guerra'], [10, 'Investida']] },
  mago: { name: 'Mago', focus: 'Magia e elementos', skills: [[1, 'Faísca'], [5, 'Escudo arcano'], [10, 'Tempestade']] },
  assassino: { name: 'Assassino', focus: 'Furtividade e agilidade', skills: [[1, 'Passo leve'], [5, 'Golpe pelas costas'], [10, 'Sombra rápida']] },
  guardiao: { name: 'Guardião', focus: 'Defesa e proteção', skills: [[1, 'Guarda firme'], [5, 'Muralha'], [10, 'Proteger aliado']] },
  curandeiro: { name: 'Curandeiro', focus: 'Cura e suporte', skills: [[1, 'Toque curativo'], [5, 'Bênção'], [10, 'Renovar']] },
  arqueiro: { name: 'Arqueiro', focus: 'Precisão à distância', skills: [[1, 'Tiro certeiro'], [5, 'Chuva de flechas'], [10, 'Olho de águia']] },
};
export const AFFINITY_CLASS: Record<string, ClassId> = { fogo: 'mago', água: 'curandeiro', terra: 'guardiao', ar: 'arqueiro', luz: 'guerreiro', sombra: 'assassino' };

export const MAX_LEVEL = 50;
export const TRAIN_COOLDOWN_S = 60;
export const xpForLevel = (level: number) => Math.floor(100 * level ** 1.5);
/** Ganho de treino cresce com o potencial mágico (1 a 100), com teto: 10 a 20 XP. */
export const trainGain = (potential: number) => 10 + Math.floor(Math.min(100, Math.max(1, potential)) / 10);

export function addXp(level: number, xp: number, gain: number) {
  let l = level, x = xp + gain;
  while (l < MAX_LEVEL && x >= xpForLevel(l)) { x -= xpForLevel(l); l++; }
  return l >= MAX_LEVEL ? { level: MAX_LEVEL, xp: 0 } : { level: l, xp: x };
}
export const unlockedSkills = (c: ClassId, level: number) => CLASSES[c].skills.filter(([l]) => level >= l).map(([, n]) => n);
