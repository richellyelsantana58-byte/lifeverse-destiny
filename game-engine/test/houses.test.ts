import { describe, expect, it } from 'vitest';
import { DESIGNS, PIECE_NAMES, buildHouse, houseHeight } from '../src/houses';
import { readdirSync, existsSync } from 'node:fs';

describe('casas modulares', () => {
  it('cada casa tem exatamente uma porta e peças dentro da área (com tolerância dos beirais)', () => {
    for (const [k, d] of Object.entries(DESIGNS)) {
      const ps = buildHouse(d);
      expect(ps.filter((p) => /^Door_/.test(p.name)).length, k).toBe(1);
      for (const p of ps) if (!/^Roof_|^Prop_|^Balcony_/.test(p.name) && !(p.name === "Floor_WoodDark" && p.z > d.d / 2)) { expect(Math.abs(p.x)).toBeLessThanOrEqual(d.w / 2 + 0.01); expect(Math.abs(p.z)).toBeLessThanOrEqual(d.d / 2 + 0.01); }
      expect(houseHeight(d)).toBeGreaterThan(d.floors * 3);
    }
  });
  it('todas as peças usadas existem no kit baixado (quando ele está presente)', () => {
    const dir = '/home/claude/assets-src/mega/glTF';
    if (!existsSync(dir)) return;
    const have = new Set(readdirSync(dir).filter((f) => f.endsWith('.gltf')).map((f) => f.replace('.gltf', '')));
    expect(PIECE_NAMES.filter((n) => !have.has(n))).toEqual([]);
  });
});
