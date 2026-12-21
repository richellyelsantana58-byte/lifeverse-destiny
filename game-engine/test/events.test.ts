import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../src/daynight';
import { WORLD_EPOCH_MS, meteorState, worldTime } from '../src/events';
const at = (day: number, hour: number) => WORLD_EPOCH_MS + ((day + ((hour - 8 + 24) % 24) / 24) * DAY_SECONDS) * 1000;
describe('relógio do mundo e meteoro', () => {
  it('um dia dura 30 minutos reais e começa às 8h', () => {
    expect(worldTime(WORLD_EPOCH_MS)).toEqual({ day: 0, hour: 8 }); expect(worldTime(WORLD_EPOCH_MS + 1800_000).day).toBe(1);
    expect(worldTime(WORLD_EPOCH_MS + 900_000).hour).toBeCloseTo(20);
  });
  it('sem evento nos dias comuns', () => expect(meteorState(at(50, 12)).phase).toBe('none'));
  it('avisa no dia 99', () => expect(meteorState(at(99, 10)).phase).toBe('warning'));
  it('cai ao meio-dia do dia 100 e vira chefe', () => {
    expect(meteorState(at(100, 9)).phase).toBe('warning');
    const f = meteorState(at(100, 12.2)); expect(f.phase).toBe('falling'); expect(f.event).toBe('meteor_100');
    expect(meteorState(at(100, 18)).phase).toBe('boss');
  });
  it('o chefe fica até o fim do dia 101 e some depois', () => {
    expect(meteorState(at(101, 15))).toMatchObject({ phase: 'boss', event: 'meteor_100' }); expect(meteorState(at(102, 8)).phase).toBe('none');
  });
  it('repete no dia 200', () => expect(meteorState(at(200, 13)).event).toBe('meteor_200'));
});
