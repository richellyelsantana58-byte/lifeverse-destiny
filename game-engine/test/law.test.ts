import { describe, expect, it } from 'vitest';
import { addHeat, buildingHp, decayHeat, distToBox, heatForBuilding, heatLevel, hitBuilding, wanted } from '../src/law';

describe('Conselho', () => {
  it('níveis de notoriedade crescem com a notoriedade', () => {
    expect([0, 9, 10, 25, 45, 70, 90, 100].map(heatLevel)).toEqual([0, 0, 1, 2, 3, 4, 5, 5]);
  });
  it('o Conselho só envia guardas a partir do nível 2 e inquisidores no 4', () => {
    expect(wanted(1)).toEqual({ guards: 0, inquisitors: 0 });
    expect(wanted(2).guards).toBe(2); expect(wanted(3).inquisitors).toBe(0); expect(wanted(5).inquisitors).toBe(2);
  });
  it('dano em construção rende notoriedade proporcional e destrói no fim', () => {
    const max = buildingHp('building_C');
    const a = hitBuilding(max, max, max / 2); expect(a.destroyed).toBe(false); expect(a.heat).toBeCloseTo(heatForBuilding(max) / 2);
    const b = hitBuilding(a.hp, max, 9999); expect(b.destroyed).toBe(true); expect(b.dealt).toBeCloseTo(max / 2);
    expect(hitBuilding(0, max, 10).destroyed).toBe(false);
  });
  it('derrubar quatro prédios grandes deixa o jogador Perseguido ou pior', () => {
    expect(heatLevel(4 * heatForBuilding(buildingHp('building_H')))).toBeGreaterThanOrEqual(4);
  });
  it('a notoriedade só cai depois de um tempo sem crimes e nunca fica negativa', () => {
    expect(decayHeat(50, 5, 1)).toBe(50); expect(decayHeat(50, 30, 1)).toBeLessThan(50); expect(decayHeat(0.5, 30, 10)).toBe(0);
    expect(addHeat(95, 20)).toBe(100); expect(addHeat(3, -10)).toBe(0);
  });
  it('distância ponto-caixa', () => {
    const b = { x: 0, z: 0, hx: 4, hz: 4 };
    expect(distToBox(1, 1, b)).toBe(0); expect(distToBox(7, 0, b)).toBe(3); expect(distToBox(7, 8, b)).toBeCloseTo(5);
  });
});
