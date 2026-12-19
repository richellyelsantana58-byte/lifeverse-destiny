import { describe, expect, it } from 'vitest';
import { defaultQuality, isQuality, QUALITY, QUALITY_ORDER } from '../src/quality';
describe('qualidade', () => {
  it('cada nível liga pelo menos o que o anterior ligava', () => {
    for (let i = 1; i < QUALITY_ORDER.length; i++) {
      const a = QUALITY[QUALITY_ORDER[i - 1]], b = QUALITY[QUALITY_ORDER[i]];
      expect(b.grass).toBeGreaterThanOrEqual(a.grass); expect(b.shadowMap).toBeGreaterThanOrEqual(a.shadowMap); expect(b.dpr[1]).toBeGreaterThanOrEqual(a.dpr[1]);
      for (const k of ['shadows', 'post', 'bloom', 'smaa', 'ao', 'clouds', 'windSway', 'normalMaps'] as const) if (a[k]) expect(b[k]).toBe(true);
    }
  });
  it('valida e escolhe o padrão', () => { expect(isQuality('ultra')).toBe(true); expect(isQuality('x')).toBe(false); expect(defaultQuality(true)).toBe('medio'); expect(defaultQuality(false)).toBe('alto'); });
});
