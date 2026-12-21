import { describe, expect, it } from 'vitest';
import { addXp, AFFINITY_CLASS, CLASSES, trainGain, unlockedSkills, xpForLevel } from '../src/classes';

describe('classes', () => {
  it('toda afinidade leva a uma classe existente', () => Object.values(AFFINITY_CLASS).forEach((c) => expect(CLASSES[c]).toBeDefined()));
  it('sobe de nível e guarda o resto', () => expect(addXp(1, 0, xpForLevel(1) + 5)).toEqual({ level: 2, xp: 5 }));
  it('os níveis são infinitos', () => expect(addXp(50, 0, 1e9).level).toBeGreaterThan(50));
  it('ganho de treino tem teto', () => { expect(trainGain(1)).toBe(10); expect(trainGain(100)).toBe(20); expect(trainGain(9999)).toBe(20); });
  it('habilidades liberam por nível', () => { expect(unlockedSkills('mago', 1)).toEqual(['Faísca']); expect(unlockedSkills('mago', 10)).toHaveLength(3); });
});
