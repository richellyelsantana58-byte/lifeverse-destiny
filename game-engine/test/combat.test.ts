import { describe, expect, it } from 'vitest';
import { damageEnemy, ENEMY_SPAWNS, ENEMY_TYPES, inArc, maxHp, rollDamage, spawnEnemy, stepEnemy, takeDamage, RESPAWN_S } from '../src/combat';
import { onLand } from '../src/islands';

const P = { x: 0, z: 0, alive: true };
describe('dano', () => {
  it('crítico multiplica e nível aumenta', () => {
    expect(rollDamage(20, 1, 1, () => 0.5).amount).toBe(20);
    expect(rollDamage(20, 1, 1, () => 0.05).crit).toBe(true);
    expect(rollDamage(20, 1, 11, () => 0.5).amount).toBeGreaterThan(30);
  });
  it('guardião reduz dano; vida cresce com nível', () => { expect(takeDamage('guardiao', 20)).toBe(15); expect(maxHp('mago', 10)).toBeGreaterThan(maxHp('mago', 1)); });
  it('arco de ataque', () => { expect(inArc(0, 0, 0, 0, 2, 3, 100)).toBe(true); expect(inArc(0, 0, 0, 0, -2, 3, 100)).toBe(false); expect(inArc(0, 0, 0, 0, 5, 3, 100)).toBe(false); });
});
describe('inimigos', () => {
  it('persegue, prepara e acerta só se o jogador ficar perto', () => {
    let e = spawnEnemy('a', 'slime', 5, 0);
    for (let i = 0; i < 40; i++) e = stepEnemy(e, P, 0.05).enemy;
    expect(Math.hypot(e.x, e.z)).toBeLessThan(ENEMY_TYPES.slime.range + 0.1);
    let hit = 0, windup = false;
    for (let i = 0; i < 40; i++) { const r = stepEnemy(e, P, 0.05); e = r.enemy; windup ||= e.state === 'windup'; hit += r.hit; }
    expect(windup).toBe(true); expect(hit).toBeGreaterThan(0);
  });
  it('esquivar o telégrafo evita o dano', () => {
    let e = { ...spawnEnemy('a', 'golem', 2, 0), state: 'windup' as const, windup: 0.3 }, hit = 0;
    for (let i = 0; i < 10; i++) { const r = stepEnemy(e, { x: 30, z: 0, alive: true }, 0.05); e = r.enemy; hit += r.hit; }
    expect(hit).toBe(0);
  });
  it('morre, reaparece com vida cheia', () => {
    const k = damageEnemy(spawnEnemy('a', 'slime', 0, 0), 999);
    expect(k.killed).toBe(true);
    let e = k.enemy; for (let i = 0; i < RESPAWN_S * 20 + 2; i++) e = stepEnemy(e, P, 0.05).enemy;
    expect(e.state).not.toBe('dead'); expect(e.hp).toBe(ENEMY_TYPES.slime.hp);
  });
  it('desiste e volta para casa se o jogador some', () => {
    let e = { ...spawnEnemy('a', 'esqueleto', 0, 0), x: 20, hp: 10 };
    for (let i = 0; i < 400; i++) e = stepEnemy(e, { x: 500, z: 500, alive: true }, 0.05).enemy;
    expect(Math.hypot(e.x, e.z)).toBeLessThan(2); expect(e.hp).toBe(ENEMY_TYPES.esqueleto.hp);
  });
  it('todos os pontos de nascimento ficam em terra', () => ENEMY_SPAWNS.forEach(([, x, z]) => expect(onLand(x, z)).toBe(true)));
});
