import { describe, expect, it } from 'vitest';
import { KILL_REWARD, QUESTS, questProgress } from '../src/quests';
import { ENEMY_TYPES } from '../src/combat';
describe('missões', () => {
  it('recompensas cobrem todos os inimigos', () => Object.keys(ENEMY_TYPES).forEach((k) => expect(KILL_REWARD[k as keyof typeof KILL_REWARD]).toBeDefined()));
  it('missões miram inimigos existentes', () => QUESTS.forEach((q) => expect(ENEMY_TYPES[q.kind]).toBeDefined()));
  it('progresso padrão é zero', () => expect(questProgress(undefined, 'slimes5')).toEqual({ n: 0, done: false }));
});
