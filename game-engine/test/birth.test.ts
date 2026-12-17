import { describe, expect, it } from 'vitest';
import { FAMILIES, familyIndex, sliceMiddle } from '../src/birth';
import { defaultLook, randomLook, sanitizeLook } from '../src/appearance';

describe('roleta', () => {
  it('pesos somam 100', () => expect(FAMILIES.reduce((s, f) => s + f.weight, 0)).toBe(100));
  it('limites caem na fatia certa', () => { expect(familyIndex(0)).toBe(0); expect(familyIndex(0.3)).toBe(1); expect(familyIndex(0.999)).toBe(6); });
  it('ponteiro para no meio da fatia sorteada', () => FAMILIES.forEach((_, i) => expect(familyIndex(sliceMiddle(i) / 360)).toBe(i)));
});
describe('aparência', () => {
  it('rejeita valor desconhecido', () => expect(sanitizeLook({ hat: 'x', hair: 'longo' })).toEqual({ ...defaultLook(), hair: 'longo' }));
  it('aleatória é sempre válida', () => { for (let i = 0; i < 20; i++) { const l = randomLook(); expect(sanitizeLook(l)).toEqual(l); } });
});
