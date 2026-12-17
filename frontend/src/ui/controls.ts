import { input, useUi } from '../store';

/** Teclado, mouse e toque na área 3D (girar câmera e pinça para zoom). */
export function bindControls() {
  const keys = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  const axis = () => {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    input.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    input.y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  };
  const down = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) input.jump = true; }
    if (e.code === 'KeyE' && !e.repeat) input.interact = true;
    if (e.code === 'KeyJ' && !e.repeat) input.attack = true;
    if (e.code === 'KeyK' && !e.repeat) input.skill = true;
    if (e.code === 'KeyL' && !e.repeat) input.dodge = true;
    if (e.code.startsWith('Shift')) useUi.getState().set({ running: true });
    keys.add(e.code); axis();
  };
  const up = (e: KeyboardEvent) => {
    if (e.code.startsWith('Shift')) useUi.getState().set({ running: false });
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
