import { describe, expect, it } from 'vitest';
import { artLevel, artProgress, auraArmor, auraDamage, forecast, foresightSlow, isExposed, observeReveals, sovereignAffects, sovereignPower, tier, tierName, weakPointMult, xpForArtLevel } from '../src/haki';
import { spawnEnemy, stepEnemy } from '../src/combat';
describe('maestria infinita', () => {
  it('nível e XP são inversos e crescentes, sem teto', () => {
    expect(artLevel(0)).toBe(1);
    for (const n of [2, 3, 10, 50, 100, 1000, 100000]) { expect(artLevel(xpForArtLevel(n))).toBe(n); expect(artLevel(xpForArtLevel(n) - 1)).toBe(n - 1); expect(xpForArtLevel(n + 1)).toBeGreaterThan(xpForArtLevel(n)); }
    expect(artLevel(1e15)).toBeGreaterThan(100000);
  });
  it('cada nível é mais forte que o anterior', () => {
    for (let n = 1; n < 500; n++) { expect(weakPointMult(n + 1)).toBeGreaterThan(weakPointMult(n)); expect(auraDamage(n + 1)).toBeGreaterThan(auraDamage(n)); expect(sovereignPower(n + 1)).toBeGreaterThan(sovereignPower(n)); expect(auraArmor(n + 1)).toBeGreaterThan(auraArmor(n)); }
    expect(auraArmor(1e9)).toBeLessThan(0.5);
    expect(foresightSlow(1000).factor).toBeGreaterThanOrEqual(0.12);
  });
  it('patamares e títulos continuam depois do último', () => { expect(tier(1)).toBe(1); expect(tierName(1)).toBe('Atento'); expect(tierName(2 ** 12)).toBe('Absoluto +3'); expect(observeReveals(1).verdict).toBe(false); expect(observeReveals(3).verdict).toBe(true); expect(observeReveals(31).stats).toBe(true); });
  it('progresso entre níveis', () => { const p = artProgress(xpForArtLevel(5) + 1); expect(p.level).toBe(5); expect(p.pct).toBeGreaterThan(0); expect(p.pct).toBeLessThan(1); });
  it('previsão de combate', () => {
    expect(forecast({ hp: 500, dps: 100 }, { hp: 50, dps: 5 }).verdict).toBe('vitoria_segura');
    expect(forecast({ hp: 100, dps: 10 }, { hp: 1000, dps: 50 }).verdict).toBe('derrota');
    expect(forecast({ hp: 100, dps: 20 }, { hp: 100, dps: 20 }).verdict).toBe('equilibrado');
  });
  it('soberania só afeta quem é mais fraco', () => { expect(sovereignAffects(1, 'slime')).toBe(true); expect(sovereignAffects(1, 'golem')).toBe(false); expect(sovereignAffects(4, 'golem')).toBe(true); });
  it('paralisia congela o inimigo e o deixa exposto', () => {
    const e = { ...spawnEnemy('x', 'slime', 0, 0), stun: 1 }, r = stepEnemy(e, { x: 1, z: 0, alive: true }, 0.5);
    expect(r.hit).toBe(0); expect(r.enemy.x).toBe(0); expect(r.enemy.stun).toBeCloseTo(0.5); expect(isExposed(r.enemy)).toBe(true);
    expect(isExposed({ state: 'idle', stun: 0 })).toBe(false); expect(isExposed({ state: 'windup', stun: 0 })).toBe(true);
  });
});
