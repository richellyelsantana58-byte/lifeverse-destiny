import { describe, expect, it } from 'vitest';
import { canReroll, pvpDamage, REROLL_PRICE, type Fighter, type RerollState } from '../src/rules';

const s: RerollState = { dead: false, deathByTechnicalFault: false, balance: REROLL_PRICE, debt: 0, daysSinceLastRoll: 99, inCombat: false };
const f = (id: string, o: Partial<Fighter> = {}): Fighter => ({ id, inArena: true, arenaId: 'a1', acceptedMatch: 'm1', acceptedLethal: false, ...o });

describe('roleta', () => {
  it('morte libera sem custo', () => expect(canReroll({ ...s, dead: true }, false)).toMatchObject({ allowed: true, cost: 0 }));
  it('falha técnica não conta', () => expect(canReroll({ ...s, dead: true, deathByTechnicalFault: true }, true).allowed).toBe(false));
  it('vivo precisa pagar o preço cheio', () => {
    expect(canReroll(s, false).allowed).toBe(false);
    expect(canReroll(s, true)).toMatchObject({ allowed: true, cost: REROLL_PRICE });
    expect(canReroll({ ...s, balance: REROLL_PRICE - 1 }, true).allowed).toBe(false);
  });
  it('bloqueia fuga de dívida, combate e repetição', () => {
    for (const o of [{ debt: 1 }, { inCombat: true }, { daysSinceLastRoll: 1 }]) expect(canReroll({ ...s, ...o }, true).allowed).toBe(false);
  });
});
describe('pvp', () => {
  it('nada fora da arena, mesmo aceitando morte', () => expect(pvpDamage(f('a', { acceptedLethal: true }), f('b', { inArena: false, acceptedLethal: true }))).toBe('nenhum'));
  it('exige mesma arena e mesmo duelo', () => {
    expect(pvpDamage(f('a'), f('b', { arenaId: 'a2' }))).toBe('nenhum');
    expect(pvpDamage(f('a'), f('b', { acceptedMatch: null }))).toBe('nenhum');
  });
  it('mortal só com os dois aceitando', () => {
    expect(pvpDamage(f('a', { acceptedLethal: true }), f('b'))).toBe('treino');
    expect(pvpDamage(f('a', { acceptedLethal: true }), f('b', { acceptedLethal: true }))).toBe('mortal');
  });
});
