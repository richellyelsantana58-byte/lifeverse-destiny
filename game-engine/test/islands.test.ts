import { describe, expect, it } from 'vitest';
import { BRIDGES, ISLANDS, islandAt, onLand, scatter } from '../src/islands';
import { coins, npcs, SPAWN } from '../src/world';

describe('arquipélago', () => {
  it('ilhas não se sobrepõem', () => ISLANDS.forEach((a, i) => ISLANDS.slice(i + 1).forEach((b) =>
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r))));
  it('cada ponte liga a ilha inicial até a outra sem buraco', () => BRIDGES.forEach((b, i) => {
    const t = ISLANDS[i + 1], d = Math.hypot(t.x, t.z);
    for (let s = 0; s <= d; s += 2) expect(onLand((t.x / d) * s, (t.z / d) * s)).toBe(true);
    expect(b.length).toBeGreaterThan(0);
  }));
  it('nascimento, moedas e moradores ficam em terra', () => {
    expect(islandAt(SPAWN[0], SPAWN[2])?.id).toBe('aurora');
    for (const [x, z] of coins) expect(onLand(x, z)).toBe(true);
    for (const n of npcs) for (const [x, z] of n.route) expect(onLand(x, z)).toBe(true);
  });
  it('decoração fica na própria ilha', () => ISLANDS.slice(1).forEach((i) => scatter(i, 50).forEach((t) => expect(islandAt(t.x, t.z)).toBe(i))));
  it('o mar não é chão', () => expect(onLand(200, 100)).toBe(false));
});
