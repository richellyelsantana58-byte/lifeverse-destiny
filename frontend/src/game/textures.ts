import * as THREE from 'three';

/** Texturas procedurais (sem baixar nada): ruído com várias oitavas, cor + mapa de relevo derivado da altura. */
function hash(x: number, y: number, seed: number) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, seed: number, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i); f *= 2; a *= 0.5; } return s; }

export interface TexOpts { size?: number; base: string; dark: string; light: string; scale?: number; seed?: number; stretch?: number; normalStrength?: number }
const cache = new Map<string, { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; rough: number }>();

/** Gera mapa de cor e normal em uma única passagem (tileável: o ruído usa módulo). */
export function makeSurface(o: TexOpts) {
  const key = JSON.stringify(o); const hit = cache.get(key); if (hit) return hit;
  const n = o.size ?? 128, sc = o.scale ?? 6, seed = o.seed ?? 1, st = o.stretch ?? 1, str = o.normalStrength ?? 2.2;
  const col = document.createElement('canvas'), nor = document.createElement('canvas'); col.width = col.height = nor.width = nor.height = n;
  const cg = col.getContext('2d')!, ng = nor.getContext('2d')!, ci = cg.createImageData(n, n), ni = ng.createImageData(n, n);
  const c0 = new THREE.Color(o.dark), c1 = new THREE.Color(o.light), cb = new THREE.Color(o.base), tmp = new THREE.Color();
  const h = new Float32Array(n * n);
  // ruído tileável: mistura 4 amostras deslocadas pelo período
  const tile = (x: number, y: number) => {
    const p = sc, fx = x / n, fy = y / n;
    return (fbm(fx * p, fy * p * st, seed) * (1 - fx) * (1 - fy) + fbm((fx - 1) * p, fy * p * st, seed) * fx * (1 - fy) + fbm(fx * p, (fy - 1) * p * st, seed) * (1 - fx) * fy + fbm((fx - 1) * p, (fy - 1) * p * st, seed) * fx * fy);
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = tile(x, y);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, v = h[i], t = Math.min(1, Math.max(0, (v - 0.25) * 1.9));
    tmp.copy(t < 0.5 ? c0 : cb).lerp(t < 0.5 ? cb : c1, t < 0.5 ? t * 2 : (t - 0.5) * 2);
    ci.data.set([tmp.r * 255, tmp.g * 255, tmp.b * 255, 255], i * 4);
    const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)], u = h[((y + n - 1) % n) * n + x], d = h[((y + 1) % n) * n + x];
    const nx = (l - r) * str, ny = (u - d) * str, nz = 1, len = Math.hypot(nx, ny, nz);
    ni.data.set([(nx / len * 0.5 + 0.5) * 255, (ny / len * 0.5 + 0.5) * 255, (nz / len * 0.5 + 0.5) * 255, 255], i * 4);
  }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0);
  const mk = (c: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  const out = { map: mk(col, true), normal: mk(nor, false), rough: 0.9 }; cache.set(key, out); return out;
}
export const GROUND_SURFACES = {
  grama: { base: '#4f9a45', dark: '#3a7a35', light: '#6bb85a', scale: 7, seed: 3 },
  areia: { base: '#e2cb8c', dark: '#c9b070', light: '#f2e0a8', scale: 9, seed: 7, normalStrength: 1.4 },
  neve: { base: '#eef4f8', dark: '#cfdbe6', light: '#ffffff', scale: 6, seed: 11, normalStrength: 1.2 },
  rocha: { base: '#4a3f40', dark: '#2d2526', light: '#6c5d5b', scale: 8, seed: 13, normalStrength: 3 },
  mistica: { base: '#5b4aa6', dark: '#3a2c7a', light: '#8a78e0', scale: 6, seed: 17 },
  madeira: { base: '#9b7140', dark: '#6f4d28', light: '#b8895a', scale: 5, seed: 19, stretch: 0.12, normalStrength: 2.6 },
  pedra: { base: '#bdb5a3', dark: '#9d957f', light: '#d8d0bc', scale: 10, seed: 23, normalStrength: 2.4 },
} as const;
