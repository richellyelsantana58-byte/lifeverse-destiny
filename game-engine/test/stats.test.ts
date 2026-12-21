import { describe, expect, it } from 'vitest';
import { canSpend, effects, pointsLeft, pointsTotal } from '../src/stats';

describe('pontos de atributo', () => {
  it('5 pontos iniciais e 3 por nível', () => { expect(pointsTotal(1)).toBe(5); expect(pointsTotal(10)).toBe(32); });
  it('não deixa gastar mais do que tem (sem teto por atributo, com bônus de eventos)', () => {
    expect(canSpend(1, {}, 'forca', 5)).toBe(true); expect(canSpend(1, {}, 'forca', 6)).toBe(false);
    expect(canSpend(1, { forca: 3, defesa: 2 }, 'forca')).toBe(false);
    expect(canSpend(50, { forca: 100 }, 'forca')).toBe(true); expect(pointsTotal(1, 15)).toBe(20); expect(canSpend(1, {}, 'forca', 20, 15)).toBe(true); expect(pointsLeft(2, { forca: 2 })).toBe(6);
    expect(canSpend(1, {}, 'forca', 0)).toBe(false);
  });
  it('efeitos crescem com os pontos e respeitam os limites', () => {
    const e = effects({ forca: 10, defesa: 50, precisao: 50, vitalidade: 3, energia: 4 });
    expect(e.atk).toBeCloseTo(1.4); expect(e.armor).toBe(0.35); expect(e.crit).toBe(0.42); expect(e.hp).toBe(30); expect(e.energyMax).toBe(120);
    expect(effects({}).atk).toBe(1);
  });
});
