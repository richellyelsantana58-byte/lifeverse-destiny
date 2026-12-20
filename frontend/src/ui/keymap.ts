import { create } from 'zustand';

/** Ações do teclado e suas teclas padrão. O jogador pode trocar qualquer uma (útil em emuladores e teclados diferentes). */
export const ACTIONS = [
  { id: 'up', label: 'Andar para frente', def: 'KeyW' }, { id: 'down', label: 'Andar para trás', def: 'KeyS' }, { id: 'left', label: 'Esquerda', def: 'KeyA' }, { id: 'right', label: 'Direita', def: 'KeyD' },
  { id: 'run', label: 'Correr (segurar)', def: 'ShiftLeft' }, { id: 'jump', label: 'Pular', def: 'Space' }, { id: 'attack', label: 'Atacar', def: 'KeyJ' }, { id: 'skill', label: 'Habilidade', def: 'KeyK' },
  { id: 'ultimate', label: 'Suprema', def: 'KeyU' }, { id: 'transform', label: 'Transformar', def: 'KeyR' }, { id: 'dodge', label: 'Esquivar', def: 'KeyL' }, { id: 'lock', label: 'Travar (livre)', def: 'KeyQ' },
  { id: 'cycle', label: 'Marcar/trocar alvo', def: 'Tab' }, { id: 'interact', label: 'Interagir', def: 'KeyE' }, { id: 'observe', label: 'Percepção', def: 'KeyF' }, { id: 'aura', label: 'Aura', def: 'KeyG' },
  { id: 'sovereign', label: 'Soberania', def: 'KeyH' }, { id: 'stats', label: 'Atributos', def: 'KeyP' }, { id: 'inventory', label: 'Inventário', def: 'KeyI' }, { id: 'map', label: 'Mapa', def: 'KeyM' },
  { id: 'hud', label: 'Editar HUD', def: 'KeyY' },
] as const;
export type ActionId = (typeof ACTIONS)[number]['id'];
const KEY = 'lv.keys.v1';
const load = (): Partial<Record<ActionId, string>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const save = (m: Partial<Record<ActionId, string>>) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* só nesta sessão */ } };

interface KeymapState { map: Partial<Record<ActionId, string>>; rebinding: ActionId | null; start: (a: ActionId | null) => void; bind: (a: ActionId, code: string) => void; reset: () => void }
export const useKeymap = create<KeymapState>((set, get) => ({
  map: load(), rebinding: null, start: (a) => set({ rebinding: a }),
  // se a tecla já era de outra ação, as duas trocam de lugar (nunca ficam duas ações na mesma tecla)
  bind: (a, code) => { const cur = get().map, was = keyOf(a, cur), other = ACTIONS.find((x) => x.id !== a && keyOf(x.id, cur) === code);
    const map = { ...cur, [a]: code, ...(other ? { [other.id]: was } : {}) }; save(map); set({ map, rebinding: null }); },
  reset: () => { save({}); set({ map: {} }); },
}));
export const keyOf = (a: ActionId, m: Partial<Record<ActionId, string>> = useKeymap.getState().map) => m[a] ?? ACTIONS.find((x) => x.id === a)!.def;
export const actionFor = (code: string): ActionId | null => ACTIONS.find((a) => keyOf(a.id) === code)?.id ?? null;
/** Nome curto de uma tecla para mostrar na tela. */
export const keyLabel = (code: string) => code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'Shift').replace('Space', 'Espaço').replace('Arrow', '↑↓←→'.slice(0, 0)).replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt');
