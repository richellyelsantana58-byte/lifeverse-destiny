import { describe, expect, it } from 'vitest';
import { loadout, masteryOf, type PowerAbility } from '../src/powers';
const mk = (form: PowerAbility['form'], unlock: number, kind: PowerAbility['kind'] = 'bolt', mult = 1): PowerAbility =>
  ({ name: form + unlock, form, kind, unlock_mastery: unlock, mult, cost: 10, cooldown: 3, radius: 0, range: 20, duration: form === 'transformation' ? 12 : 0, color: '#fff', anim: 'Spellcast_Shoot' });
const set = [mk('ability', 1), mk('evolution', 5, 'bolt', 1.7), mk('transformation', 10, 'buff', 1.5), mk('ultimate', 20, 'bolt', 3.4)];
describe('poderes', () => {
  it('maestria acompanha o servidor', () => { expect(masteryOf(0)).toBe(1); expect(masteryOf(59)).toBe(1); expect(masteryOf(60)).toBe(2); expect(masteryOf(99999)).toBe(30); });
  it('libera por maestria', () => {
    expect(loadout(set, 1).skill?.name).toBe('ability1'); expect(loadout(set, 1).ultimate).toBeNull();
    expect(loadout(set, 5).skill?.name).toBe('evolution5'); expect(loadout(set, 9).transformation).toBeNull();
    const l = loadout(set, 20); expect(l.transformation?.duration).toBe(12); expect(l.ultimate?.mult).toBe(3.4);
  });
});
