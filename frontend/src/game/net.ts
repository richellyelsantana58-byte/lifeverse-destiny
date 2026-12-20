import { create } from 'zustand';
import { buildings } from '@engine/world';
import { CHAT_MAX, MAX_PEERS, STALE_S, canChat, cleanRoom, cleanText, parseBuildingHit, parseChat, parseState, type PeerState } from '@engine/net';
import { supabase } from '../account/supabase';
import { addFloat } from './fx';

export interface Peer extends PeerState { rx: number; ry: number; rz: number; rh: number; seen: number; lookKey: string; fresh: boolean }
export const peers = new Map<string, Peer>();
export type NetStatus = 'desligado' | 'conectando' | 'online' | 'erro';
export interface ChatLine { id: string; name: string; text: string; at: number; mine?: boolean }
export const useNet = create<{ room: string; enabled: boolean; status: NetStatus; online: number; ids: string[]; chat: ChatLine[]; chatOpen: boolean; set: (p: Partial<{ room: string; enabled: boolean; status: NetStatus; online: number; ids: string[]; chat: ChatLine[]; chatOpen: boolean }>) => void }>((set) => ({
  room: (() => { try { return cleanRoom(localStorage.getItem('lv_room') ?? 'amigos'); } catch { return 'amigos'; } })(),
  enabled: (() => { try { return localStorage.getItem('lv_net') !== '0'; } catch { return true; } })(),
  status: 'desligado', online: 1, ids: [], chat: [], chatOpen: false, set: (p) => set(p),
}));
/** Ganchos registrados por outros módulos (evita importação circular). */
export const hooks = { building: (_i: number, _hp: number) => {} };

interface Transport { send(ev: string, payload: unknown): void; close(): void }
export const selfId = `${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
let tr: Transport | null = null, lastChat = -99;
const now = () => performance.now() / 1000;
const refreshIds = () => useNet.getState().set({ ids: [...peers.keys()], online: peers.size + 1 });

function onMessage(ev: string, raw: unknown) {
  if (ev === 's') {
    const st = parseState(raw, selfId); if (!st) return;
    let p = peers.get(st.id);
    if (!p) { if (peers.size >= MAX_PEERS) return; p = { ...st, rx: st.x, ry: st.y, rz: st.z, rh: st.h, seen: now(), lookKey: JSON.stringify(st.look), fresh: true }; peers.set(st.id, p); refreshIds(); return; }
    const key = JSON.stringify(st.look);
    Object.assign(p, st, { seen: now(), look: key === p.lookKey ? p.look : st.look, lookKey: key });
  } else if (ev === 'c') {
    const c = parseChat(raw, selfId); if (!c) return;
    pushChat({ ...c, at: now() });
    const p = peers.get(c.id); if (p) addFloat(p.x, p.y + 1.4, p.z, c.text.slice(0, 40), '#ffffff');
  } else if (ev === 'b') { const b = parseBuildingHit(raw, buildings.length); if (b) hooks.building(b.i, b.hp); }
  else if (ev === 'bye') { const id = cleanText((raw as { id?: unknown })?.id, 40); if (peers.delete(id)) refreshIds(); }
}
function pushChat(l: ChatLine) { const s = useNet.getState(); s.set({ chat: [...s.chat.slice(-39), l] }); }

function viaSupabase(room: string): Transport | null {
  if (!supabase) return null;
  const ch = supabase.channel(`lv:${room}`, { config: { broadcast: { self: false }, presence: { key: selfId } } });
  for (const ev of ['s', 'c', 'b', 'bye']) ch.on('broadcast', { event: ev }, ({ payload }) => onMessage(ev, payload));
  ch.on('presence', { event: 'sync' }, () => useNet.getState().set({ online: Math.max(1, Object.keys(ch.presenceState()).length) }));
  ch.subscribe((status) => {
    const set = useNet.getState().set;
    if (status === 'SUBSCRIBED') { set({ status: 'online' }); void ch.track({ at: Date.now() }); }
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') set({ status: 'erro' });
  });
  return { send: (event, payload) => { void ch.send({ type: 'broadcast', event, payload }); }, close: () => { void supabase!.removeChannel(ch); } };
}
/** Sem conta/servidor (modo demo): abas do mesmo navegador conversam entre si, bom para testar. */
function viaLocal(room: string): Transport {
  const bc = new BroadcastChannel(`lv:${room}`);
  bc.onmessage = (m) => onMessage(m.data?.ev, m.data?.p);
  useNet.getState().set({ status: 'online' });
  return { send: (ev, p) => bc.postMessage({ ev, p }), close: () => bc.close() };
}

export function joinRoom(room = useNet.getState().room) {
  leaveRoom(); const r = cleanRoom(room);
  useNet.getState().set({ room: r, status: 'conectando', chat: [], online: 1 });
  try { localStorage.setItem('lv_room', r); } catch { /* sem armazenamento */ }
  tr = viaSupabase(r) ?? viaLocal(r);
}
export function leaveRoom() {
  if (tr) { tr.send('bye', { id: selfId }); tr.close(); tr = null; }
  peers.clear(); useNet.getState().set({ status: 'desligado', ids: [], online: 1 });
}
export const netSend = (ev: string, p: unknown) => { if (tr) tr.send(ev, p); };
export function sendChat(raw: string, name: string) {
  const text = cleanText(raw, CHAT_MAX), t = now(); if (!text || !canChat(lastChat, t)) return false;
  lastChat = t; netSend('c', { id: selfId, name, text }); pushChat({ id: selfId, name, text, at: t, mine: true }); return true;
}
export function dropStale() { const t = now(); let gone = false; for (const [id, p] of peers) if (t - p.seen > STALE_S) { peers.delete(id); gone = true; } if (gone) refreshIds(); }
