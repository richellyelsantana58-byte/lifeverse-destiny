import { create } from 'zustand';
import type { MeteorPhase, MeteorState } from '@engine/events';
import { addItem, type Inventory } from '@engine/inventory';

import type { ClassId } from '@engine/classes';
import type { Appearance } from '@engine/appearance';
import type { Character } from './account/supabase';
import type { Doc } from './account/Legal';
import type { Wallet } from './account/Shop';
import type { PowerInfo } from '@engine/powers';
import { defaultQuality, QUALITY, type QualityId, type QualitySettings } from '@engine/quality';
import type { Ability } from '@engine/combat';
import { effects, type Alloc } from '@engine/stats';

export type Panel = 'inventory' | 'map' | 'character' | 'power' | 'admin' | 'shop' | 'stats' | 'teach' | 'ranking' | 'guild' | null;
interface Ui {
  ready: boolean; panel: Panel; prompt: string | null; dialog: { name: string; text: string } | null;
  inventory: Inventory; collected: number[]; rain: boolean; sound: boolean; quality: QualityId;
  touchUi: boolean; running: boolean; hour: number; meteor: MeteorPhase; banner: string | null; announcement: string; character: Character | null; doc: Doc | null; look: Appearance | null; editing: boolean; teach: 'percepcao' | 'aura' | 'soberania' | null; demoClass: ClassId; demoStats: Alloc; power: PowerInfo | null; email: string | null; wallet: Wallet | null; dead: { name: string; level: number } | null;
  set: (p: Partial<Ui>) => void; collect: (i: number) => void;
}
export const useUi = create<Ui>((set) => ({
  ready: false, panel: null, prompt: null, dialog: null, inventory: {}, collected: [],
  rain: false, sound: false, quality: defaultQuality(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)), touchUi: typeof window === 'undefined' ? true : !window.matchMedia('(hover: hover) and (pointer: fine)').matches, running: false, hour: 9, meteor: 'none', banner: null, announcement: '', character: null, doc: null, look: null, editing: false, teach: null, demoClass: 'guerreiro', demoStats: {}, power: null, email: null, wallet: null, dead: null,
  set: (p) => set(p),
  collect: (i) => set((s) => (s.collected.includes(i) ? s : { collected: [...s.collected, i], inventory: addItem(s.inventory, 'Moeda antiga') })),
}));

/** Entrada e estado por quadro: fora do React para não re-renderizar a cada frame. */
export const input = { x: 0, y: 0, jump: false, interact: false, attack: false, skill: false, ultimate: false, transform: false, dodge: false, observe: false, aura: false, sovereign: false, lock: false, cycle: false, teleport: null as null | [number, number], yaw: 0.35, pitch: 0.32, distance: 7 };
export const player = { x: 0, y: 0, z: 0, heading: Math.PI, grounded: false, anim: 'Idle', action: '', actionT: 0, warp: null as null | [number, number], dodgeSet: false, dodgeDir: 0 };
export const combat = { hp: 100, maxHp: 100, energy: 100, atkCd: 0, skillCd: 0, ultCd: 0, formCd: 0, formT: 0, formMult: 1, dodgeCd: 0, dodgeT: 0, energyMax: 100, energyRegen: 8, regen: 0, armor: 0, speed: 1, dodgeMult: 1, crit: 0.12, lock: -1, invuln: 0, dead: false, deadT: 0, respawn: false, kills: 0, hurt: 0, atk: 1, def: 0, observe: false, aura: false, slowT: 0, slowF: 1, foresightCd: 0, sovCd: 0,
  cls: 'guerreiro' as ClassId, level: 1 };

/** Kit vindo do poder sorteado (habilidades liberadas pela maestria). Vazio sem poder. */
export const powerKit = { skill: null as Ability | null, ultimate: null as Ability | null, transformation: null as null | { name: string; cost: number; cooldown: number; mult: number; duration: number; color: string } };

/** Hora contínua do mundo (o `hour` do painel só muda a cada 10 minutos de jogo). */
export const worldClock = { hour: 9, offsetMs: 0, meteor: null as MeteorState | null, force: null as { event: string; until: number } | null };

/** Configurações do perfil gráfico atual. */
export const useQ = (): QualitySettings => QUALITY[useUi((s) => s.quality)];

/** Quadro da Percepção mostrado no HUD: o inimigo mais próximo dentro do alcance. */
export interface ObserveInfo { name: string; verdict: string; verdictText: string; color: string; hp: number; maxHp: number; exposed: boolean; intent: string; stats: string }
export const observeInfo: { value: ObserveInfo | null } = { value: null };
/** Efeitos visuais disparados pela lógica de combate e desenhados em ArtsFx. */
export const artFx = { dome: { t: 99, x: 0, z: 0, radius: 10 }, auraColor: '#ffd86b' };

/** Notoriedade perante o Conselho (cliente; o servidor ainda não valida). */
export const law = { heat: 0, quiet: 99, level: 0 };

/** Pontos de atributo atuais: do servidor (conta) ou locais (demonstração). */
export const currentStats = (): Alloc => { const u = useUi.getState(); return u.character ? (u.character.stats ?? {}) : u.demoStats; };
export const currentEffects = () => effects(currentStats());
