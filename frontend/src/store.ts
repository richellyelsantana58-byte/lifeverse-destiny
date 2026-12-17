import { create } from 'zustand';
import { addItem, type Inventory } from '@engine/inventory';

import type { Appearance } from '@engine/appearance';
import type { Character } from './account/supabase';
import type { Doc } from './account/Legal';

export type Panel = 'inventory' | 'map' | 'character' | null;
interface Ui {
  ready: boolean; panel: Panel; prompt: string | null; dialog: { name: string; text: string } | null;
  inventory: Inventory; collected: number[]; rain: boolean; sound: boolean; lowQuality: boolean;
  running: boolean; hour: number; character: Character | null; doc: Doc | null; look: Appearance | null; editing: boolean;
  set: (p: Partial<Ui>) => void; collect: (i: number) => void;
}
export const useUi = create<Ui>((set) => ({
  ready: false, panel: null, prompt: null, dialog: null, inventory: {}, collected: [],
  rain: false, sound: false, lowQuality: false, running: false, hour: 9, character: null, doc: null, look: null, editing: false,
  set: (p) => set(p),
  collect: (i) => set((s) => (s.collected.includes(i) ? s : { collected: [...s.collected, i], inventory: addItem(s.inventory, 'Moeda antiga') })),
}));

/** Entrada e estado por quadro: fora do React para não re-renderizar a cada frame. */
export const input = { x: 0, y: 0, jump: false, interact: false, yaw: 0.35, pitch: 0.32, distance: 7 };
export const player = { x: 0, y: 0, z: 0, heading: Math.PI, grounded: false, anim: 'Idle' };
