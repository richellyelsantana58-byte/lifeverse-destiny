import { useHudLayout } from './hudLayout';
import { actionFor, keyOf, useKeymap, type ActionId } from './keymap';
import { input, useUi } from '../store';

/** Teclado, mouse e toque na área 3D (girar câmera e pinça para zoom). */
export function bindControls() {
  const keys = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  const axis = () => {
    const k = (a: ActionId, alt: string) => (keys.has(keyOf(a)) || keys.has(alt) ? 1 : 0);
    input.x = k('right', 'ArrowRight') - k('left', 'ArrowLeft');
    input.y = k('up', 'ArrowUp') - k('down', 'ArrowDown');
  };
  const toggle = (p: 'stats' | 'inventory' | 'map') => useUi.getState().set({ panel: useUi.getState().panel === p ? null : p });
  const down = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const km = useKeymap.getState();
    if (km.rebinding) { // esperando o jogador apertar a nova tecla
      e.preventDefault(); if (e.code === 'Escape') km.start(null); else km.bind(km.rebinding, e.code); return;
    }
    const a = actionFor(e.code);
    if (a === 'jump' || a === 'cycle') e.preventDefault();
    if (a && !e.repeat) {
      if (a === 'jump') input.jump = true; else if (a === 'interact') input.interact = true; else if (a === 'attack') input.attack = true; else if (a === 'skill') input.skill = true;
      else if (a === 'dodge') input.dodge = true; else if (a === 'lock') input.lock = true; else if (a === 'cycle') input.cycle = true; else if (a === 'ultimate') input.ultimate = true;
      else if (a === 'transform') input.transform = true; else if (a === 'observe') input.observe = true; else if (a === 'aura') input.aura = true; else if (a === 'sovereign') input.sovereign = true;
      else if (a === 'stats' || a === 'inventory' || a === 'map') toggle(a);
      else if (a === 'hud') useHudLayout.getState().set({ editing: !useHudLayout.getState().editing, sel: null });
    }
    if (e.code === 'Escape' && !e.repeat) useUi.getState().set({ panel: null });
    if (a === 'run') useUi.getState().set({ running: true });
    keys.add(e.code); axis();
  };
  const up = (e: KeyboardEvent) => {
    if (actionFor(e.code) === 'run') useUi.getState().set({ running: false });
    keys.delete(e.code); axis();
  };
  const blur = () => { keys.clear(); pointers.clear(); axis(); };
  const isScene = (e: Event) => (e.target as HTMLElement).tagName === 'CANVAS';
  const zoom = (d: number) => { input.distance = Math.max(3, Math.min(14, input.distance + d)); };
  const pdown = (e: PointerEvent) => { if (isScene(e)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const pmove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (pointers.size === 1) {
      input.yaw -= (e.clientX - p.x) * 0.006;
      input.pitch = Math.max(-0.05, Math.min(1.2, input.pitch + (e.clientY - p.y) * 0.004));
    } else {
      const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
      zoom((Math.hypot(p.x - other.x, p.y - other.y) - Math.hypot(e.clientX - other.x, e.clientY - other.y)) * 0.03);
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const pup = (e: PointerEvent) => pointers.delete(e.pointerId);
  const wheel = (e: WheelEvent) => { if (isScene(e)) zoom(e.deltaY * 0.01); };
  const list: [string, EventListener][] = [['keydown', down as EventListener], ['keyup', up as EventListener], ['blur', blur],
    ['pointerdown', pdown as EventListener], ['pointermove', pmove as EventListener], ['pointerup', pup as unknown as EventListener],
    ['pointercancel', pup as unknown as EventListener], ['wheel', wheel as EventListener]];
  list.forEach(([n, f]) => window.addEventListener(n, f));
  return () => list.forEach(([n, f]) => window.removeEventListener(n, f));
}
