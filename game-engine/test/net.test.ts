import { describe, expect, it } from 'vitest';
import { canChat, cleanRoom, parseBuildingHit, parseChat, parseState, smooth, smoothAngle } from '../src/net';

const ok = { id: 'a1', name: 'Ana', x: 1, y: 2, z: 3, h: 1, anim: 'Running_A', cls: 'mago', lvl: 4, hp: 50, maxHp: 80, look: { hair: 'nao-existe' } };
describe('rede', () => {
  it('aceita estado válido e sanitiza a aparência', () => {
    const s = parseState(ok)!; expect(s.name).toBe('Ana'); expect(s.look.head).toBeTruthy(); expect(s.anim).toBe('Running_A');
  });
  it('rejeita lixo, números inválidos e o próprio id', () => {
    for (const bad of [null, 5, {}, { ...ok, x: NaN }, { ...ok, x: 1e9 }, { ...ok, id: '' }, { ...ok, h: 'a' }]) expect(parseState(bad)).toBeNull();
    expect(parseState(ok, 'a1')).toBeNull();
  });
  it('anima só com clipes conhecidos e limita a vida', () => {
    const s = parseState({ ...ok, anim: 'Hack', hp: 999, maxHp: 80 })!; expect(s.anim).toBe('Idle'); expect(s.hp).toBe(80);
  });
  it('chat remove marcas HTML, limita tamanho e ignora vazio', () => {
    expect(parseChat({ id: 'b', name: '<b>X</b>', text: '<img src=x onerror=1> oi' })!.text).not.toMatch(/[<>]/);
    expect(parseChat({ id: 'b', text: 'x'.repeat(500) })!.text.length).toBe(160); expect(parseChat({ id: 'b', text: '   ' })).toBeNull();
  });
  it('sala e golpes em prédios', () => {
    expect(cleanRoom('Minha Sala!! ÁÉ')).toBe('minhasalaae'); expect(cleanRoom('???')).toBe('amigos');
    expect(parseBuildingHit({ i: 3, hp: 10 }, 40)).toEqual({ i: 3, hp: 10 }); expect(parseBuildingHit({ i: 99, hp: 1 }, 40)).toBeNull(); expect(parseBuildingHit({ i: 1.5, hp: 1 }, 40)).toBeNull();
  });
  it('suavização converge e o ângulo toma o caminho curto', () => {
    expect(smooth(0, 10, 1)).toBeGreaterThan(9.9); expect(smoothAngle(3.1, -3.1, 0.05)).toBeGreaterThan(3.1);
    expect(canChat(0, 0.5)).toBe(false); expect(canChat(0, 2)).toBe(true);
  });
});
