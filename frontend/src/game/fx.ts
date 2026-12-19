import * as THREE from 'three';

/** Efeitos compartilhados: partículas aditivas, formas (anéis e arcos), textos flutuantes e luz de impacto. */
export const fx = { shake: 0 };
const N = 1200;
export const pool = {
  pos: new Float32Array(N * 3), col: new Float32Array(N * 3), base: new Float32Array(N * 3),
  vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), grav: new Float32Array(N), head: 0,
};
pool.pos.fill(-9999);

export function emit(x: number, y: number, z: number, count: number, o: { color: string; speed?: number; life?: number; gravity?: number; up?: number; spread?: number } ) {
  const c = new THREE.Color(o.color), { speed = 4, life = 0.6, gravity = 6, up = 2, spread = 1 } = o;
  for (let k = 0; k < count; k++) {
    const i = pool.head; pool.head = (pool.head + 1) % N;
    const a = Math.random() * Math.PI * 2, el = (Math.random() - 0.3) * spread, s = speed * (0.4 + Math.random() * 0.8);
    pool.pos.set([x, y, z], i * 3);
    pool.vel.set([Math.cos(a) * Math.cos(el) * s, Math.sin(el) * s + up, Math.sin(a) * Math.cos(el) * s], i * 3);
    pool.base.set([c.r, c.g, c.b], i * 3);
    pool.life[i] = pool.max[i] = life * (0.6 + Math.random() * 0.8); pool.grav[i] = gravity;
  }
}

export interface Shape { type: 'ring' | 'slash'; x: number; y: number; z: number; rot: number; color: string; t: number; dur: number; size: number }
export const shapes: Shape[] = [];
export const addShape = (s: Omit<Shape, 't'>) => { if (shapes.length < 16) shapes.push({ ...s, t: 0 }); };

export interface Float { x: number; y: number; z: number; text: string; color: string; t: number; big: boolean }
export const floats: Float[] = [];
export const addFloat = (x: number, y: number, z: number, text: string, color = '#fff', big = false) => floats.push({ x, y, z, text, color, t: 0, big });

export const light = { x: 0, y: 0, z: 0, color: '#fff', intensity: 0 };
export const flash = (x: number, y: number, z: number, color: string, intensity = 60) => Object.assign(light, { x, y, z, color, intensity });

/** Impacto padrão: faíscas, anel de choque, clarão e tremor. */
export function impact(x: number, y: number, z: number, color: string, power = 1) {
  emit(x, y, z, Math.round(18 * power), { color, speed: 5 * power, life: 0.5, gravity: 9 });
  emit(x, y, z, Math.round(6 * power), { color: '#ffffff', speed: 7, life: 0.25, gravity: 0 });
  addShape({ type: 'ring', x, y, z, rot: 0, color, dur: 0.35, size: 1.6 * power });
  flash(x, y + 0.5, z, color, 40 * power);
  fx.shake = Math.min(0.5, fx.shake + 0.08 * power);
}

/** Fila de pedaços físicos a lançar (consumida por PhysProps). */
export const debris: { x: number; y: number; z: number; count: number; color: string }[] = [];
