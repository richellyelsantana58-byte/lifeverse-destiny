import { describe, expect, it } from 'vitest';
import { addXp, AFFINITY_CLASS, CLASSES, MAX_LEVEL, trainGain, unlockedSkills, xpForLevel } from '../src/classes';

describe('classes', () => {
  it('toda afinidade leva a uma classe existente', () => Object.values(AFFINITY_CLASS).forEach((c) => expect(CLASSES[c]).toBeDefined()));
  it('sobe de nível e guarda o resto', () => expect(addXp(1, 0, xpForLevel(1) + 5)).toEqual({ level: 2, xp: 5 }));
  it('não passa do nível máximo', () => expect(addXp(MAX_LEVEL, 0, 1e9)).toEqual({ level: MAX_LEVEL, xp: 0 }));
  it('ganho de treino tem teto', () => { expect(trainGain(1)).toBe(10); expect(trainGain(100)).toBe(20); expect(trainGain(9999)).toBe(20); });
  it('habilidades liberam por nível', () => { expect(unlockedSkills('mago', 1)).toEqual(['Faísca']); expect(unlockedSkills('mago', 10)).toHaveLength(3); });
});
