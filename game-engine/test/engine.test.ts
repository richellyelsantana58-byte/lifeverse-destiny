import { describe, expect, it } from 'vitest';
import { cameraRelative, turnToward } from '../src/movement';
import { advance, clockLabel, daylight, DAY_SECONDS } from '../src/daynight';
import { initialNpc, stepNpc } from '../src/npc';
import { buildingBoxes, coins, npcs, SPAWN } from '../src/world';
import { addItem } from '../src/inventory';

const inside = (x: number, z: number, pad = 0.4) =>
  buildingBoxes.some((b) => Math.abs(x - b.x) < b.hx + pad && Math.abs(z - b.z) < b.hz + pad);

describe('movimento', () => {
  it('frente com câmera em yaw 0 vai para -Z', () => expect(cameraRelative(0, 1, 0).z).toBeCloseTo(-1));
  it('diagonal não é mais rápida', () => { const d = cameraRelative(1, 1, 0.7); expect(Math.hypot(d.x, d.z)).toBeCloseTo(1); });
  it('gira pelo caminho curto', () => expect(turnToward(3, -3, 1) - 3).toBeCloseTo(2 * Math.PI - 6));
});
describe('tempo', () => {
  it('um dia completo volta à mesma hora', () => expect(advance(8, DAY_SECONDS)).toBeCloseTo(8));
  it('claro ao meio-dia, escuro à meia-noite', () => { expect(daylight(12)).toBe(1); expect(daylight(0)).toBe(0); });
  it('formata', () => expect(clockLabel(7.5)).toBe('07:30'));
});
describe('mundo', () => {
  it('nascimento, moedas e rotas ficam fora de prédios', () => {
    expect(inside(SPAWN[0], SPAWN[2])).toBe(false);
    for (const [x, z] of coins) expect(inside(x, z)).toBe(false);
    for (const n of npcs) for (let i = 0; i < n.route.length; i++) {
      const a = n.route[i], b = n.route[(i + 1) % n.route.length];
      for (let t = 0; t <= 1; t += 0.05) expect(inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)).toBe(false);
    }
  });
  it('NPC para perto do jogador', () => {
    const s = initialNpc(npcs.find((n) => n.id === 'lia')!);
    expect(stepNpc(s, npcs.find((n) => n.id === 'lia')!, [s.x + 1, s.z], 0.1).moving).toBe(false);
    expect(stepNpc(s, npcs.find((n) => n.id === 'lia')!, [99, 99], 0.1).moving).toBe(true);
  });
  it('inventário soma', () => expect(addItem(addItem({}, 'moeda'), 'moeda', 2)).toEqual({ moeda: 3 }));
});
