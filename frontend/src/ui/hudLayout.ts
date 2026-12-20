import { create } from 'zustand';

/** Elementos do HUD que o jogador pode mover, redimensionar, tornar transparentes ou esconder. */
export const HUD_ITEMS = [
  { id: 'map', label: 'Minimapa', sel: '.hud .mapwrap' }, { id: 'quest', label: 'Missão', sel: '.hud .quest' }, { id: 'vitals', label: 'Vida e energia', sel: '.hud .vitals' },
  { id: 'portrait', label: 'Retrato', sel: '.hud .portrait' }, { id: 'nav', label: 'Menu', sel: '.hud nav' }, { id: 'stick', label: 'Joystick', sel: '.hud .stick' },
  { id: 'actions', label: 'Ações', sel: '.hud .actions' }, { id: 'arts', label: 'Artes', sel: '.hud .arts' }, { id: 'lock', label: 'Travar', sel: '.hud .lockbtn:not(.alvo)' },
  { id: 'alvo', label: 'Alvo', sel: '.hud .lockbtn.alvo' }, { id: 'keys', label: 'Teclas', sel: '.hud .keys' }, { id: 'chat', label: 'Chat', sel: '.hud .chatlog' },
] as const;
export type HudId = (typeof HUD_ITEMS)[number]['id'];
export interface HudItem { x: number; y: number; s: number; o: number; hide: boolean }
export const DEFAULT_ITEM: HudItem = { x: 0, y: 0, s: 1, o: 1, hide: false };
const KEY = 'lv.hud.v1';
const load = (): Partial<Record<HudId, HudItem>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const save = (items: Partial<Record<HudId, HudItem>>) => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* sem armazenamento: vale só nesta sessão */ } };

interface HudLayoutState { items: Partial<Record<HudId, HudItem>>; editing: boolean; sel: HudId | null; set: (p: Partial<{ editing: boolean; sel: HudId | null }>) => void; patch: (id: HudId, p: Partial<HudItem>) => void; reset: (id?: HudId) => void }
export const useHudLayout = create<HudLayoutState>((set, get) => ({
  items: load(), editing: false, sel: null,
  set: (p) => set(p),
  patch: (id, p) => { const items = { ...get().items, [id]: { ...DEFAULT_ITEM, ...get().items[id], ...p } }; save(items); set({ items }); },
  reset: (id) => { const items = id ? { ...get().items } : {}; if (id) delete items[id]; save(items); set({ items }); },
}));

/** CSS gerado a partir do layout; usa as propriedades `translate` e `scale`, que não brigam com o `transform` já usado no HUD. */
export function layoutCss(items: Partial<Record<HudId, HudItem>>, editing: boolean) {
  return HUD_ITEMS.map(({ id, sel }) => {
    const it = items[id]; if (!it) return '';
    const hidden = it.hide ? (editing ? 'opacity:.25;outline:2px dashed #ff6b6b;' : 'display:none!important;') : `opacity:${it.o};`;
    return `${sel}{translate:${it.x}px ${it.y}px;scale:${it.s};transform-origin:center;${hidden}}`;
  }).join('\n');
}
