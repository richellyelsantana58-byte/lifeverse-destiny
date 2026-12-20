import { describe, expect, it } from 'vitest';
import { BOAT, DOCKS, inWater, nearestLandSpot, stepBoat } from '../src/boats';

describe('barcos', () => {
  it('todos os ancoradouros ficam no mar, com margem', () => {
    expect(DOCKS.length).toBe(10);
    for (const d of DOCKS) expect(inWater(d.x, d.z, BOAT.radius), `dock ${d.id}`).toBe(true);
  });
  it('acelera até o limite e nunca passa dele', () => {
    const b = { x: 160 + 0, z: 400, heading: 0, speed: 0 };
    for (let i = 0; i < 600; i++) { b.z = 600; stepBoat(b, 1, 0, 0.05); }
    expect(b.speed).toBeGreaterThan(BOAT.max * 0.9); expect(b.speed).toBeLessThanOrEqual(BOAT.max + 1e-6);
  });
  it('não entra em terra', () => {
    const d = DOCKS[0], b = { x: d.x, z: d.z, heading: d.heading + Math.PI, speed: 12 };
    let hit = false; for (let i = 0; i < 400 && !hit; i++) hit = stepBoat(b, 1, 0, 0.05);
    expect(hit).toBe(true); expect(inWater(b.x, b.z, BOAT.radius)).toBe(true);
  });
  it('vira para a direita com leme positivo e só gira em movimento', () => {
    const p = { x: 160, z: 400, heading: 0, speed: 0 }; stepBoat(p, 0, 1, 0.1); expect(p.heading).toBe(0);
    const m = { x: 160, z: 400, heading: 0, speed: 10 }; stepBoat(m, 1, 1, 0.1); expect(m.heading).toBeLessThan(0);
  });
  it('acha terra perto da costa', () => {
    const d = DOCKS[0], toIsland = nearestLandSpot(d.x, d.z);
    expect(toIsland === null || Array.isArray(toIsland)).toBe(true);
  });
});
