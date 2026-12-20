import { sanitizeLook, type Appearance } from './appearance';

/** Regras de rede do multiplayer: tudo que chega de outro jogador é validado e limitado antes de ser usado. */
export const NET_HZ = 8;
export const STALE_S = 5;
export const MAX_PEERS = 24;
export const CHAT_MAX = 160;
export const CHAT_COOLDOWN_S = 1.2;
export const WORLD_LIMIT = 2000;
const ANIMS = new Set(['Idle', 'Walking_A', 'Running_A', 'Jump_Idle', 'Dodge_Forward', 'Death_A', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop', 'Spellcast_Shoot', 'Spellcast_Raise', '1H_Ranged_Shoot']);

export interface PeerState { id: string; name: string; x: number; y: number; z: number; h: number; anim: string; cls: string; lvl: number; hp: number; maxHp: number; aura: boolean; look: Appearance }

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
export const cleanText = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Nome da sala: só letras, números e hífen. */
export const cleanRoom = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'amigos';

export function parseState(raw: unknown, selfId?: string): PeerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = cleanText(r.id, 40); if (!id || id === selfId) return null;
  const x = num(r.x, -WORLD_LIMIT, WORLD_LIMIT), y = num(r.y, -50, 500), z = num(r.z, -WORLD_LIMIT, WORLD_LIMIT), h = num(r.h, -10, 10);
  if (x === null || y === null || z === null || h === null) return null;
  const maxHp = num(r.maxHp, 1, 1e6) ?? 100, hp = Math.min(maxHp, num(r.hp, 0, 1e6) ?? maxHp);
  return { id, name: cleanText(r.name, 24) || 'Jogador', x, y, z, h, anim: typeof r.anim === 'string' && ANIMS.has(r.anim) ? r.anim : 'Idle', cls: cleanText(r.cls, 16), lvl: Math.round(num(r.lvl, 1, 9999) ?? 1), hp, maxHp, aura: r.aura === true, look: sanitizeLook(r.look) };
}
export function parseChat(raw: unknown, selfId?: string): { id: string; name: string; text: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>, id = cleanText(r.id, 40), text = cleanText(r.text, CHAT_MAX);
  if (!id || id === selfId || !text) return null;
  return { id, name: cleanText(r.name, 24) || 'Jogador', text };
}
export function parseBuildingHit(raw: unknown, count: number): { i: number; hp: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>, i = num(r.i, 0, count - 1), hp = num(r.hp, 0, 1e5);
  return i === null || hp === null || !Number.isInteger(i) ? null : { i, hp };
}
/** Suavização exponencial independente da taxa de quadros. */
export const smooth = (cur: number, target: number, dt: number, rate = 12) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
export const smoothAngle = (cur: number, target: number, dt: number, rate = 12) => { const d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur)); return cur + d * (1 - Math.exp(-rate * dt)); };
export const canChat = (lastAt: number, now: number) => now - lastAt >= CHAT_COOLDOWN_S;
