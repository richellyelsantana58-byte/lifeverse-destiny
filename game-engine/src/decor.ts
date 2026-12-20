import type { Piece } from './houses';

/** Castelo de pedra montado com as peças do MegaKit: muralhas (3 fiadas), 4 torres (4 fiadas + telhado) e portão a sul. */
const ROW = 3.12;
export function buildCastle(): Piece[] {
  const out: Piece[] = [];
  const add = (name: string, x: number, y: number, z: number, rot = 0) => out.push({ name, x, y, z, rot });
  const wall = (x0: number, z0: number, x1: number, z1: number, rot: number, rows: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      for (let r = 0; r < rows; r++) add(r === 1 && k % 3 === 1 ? 'Wall_UnevenBrick_Window_Thin_Round' : 'Wall_UnevenBrick_Straight', x, r * ROW, z, rot);
    }
  };
  wall(-12, -80, 12, -80, Math.PI, 3);
  wall(14, -78, 14, -68, Math.PI / 2, 3);
  wall(-14, -68, -14, -78, -Math.PI / 2, 3);
  wall(-12, -66, -5, -66, 0, 3); wall(5, -66, 12, -66, 0, 3);
  for (const [cx, cz] of [[-14, -66], [14, -66], [-14, -80], [14, -80]]) {
    for (let r = 0; r < 4; r++) {
      for (const [dx, dz, rot] of [[-1, 2, 0], [1, 2, 0], [-1, -2, Math.PI], [1, -2, Math.PI], [2, 1, Math.PI / 2], [2, -1, Math.PI / 2], [-2, 1, -Math.PI / 2], [-2, -1, -Math.PI / 2]] as [number, number, number][])
        add(r === 2 ? 'Wall_UnevenBrick_Window_Wide_Round' : 'Wall_UnevenBrick_Straight', cx + dx, r * ROW, cz + dz, rot);
      for (const [dx, dz] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) add('Corner_Exterior_Brick', cx + dx, r * ROW, cz + dz);
    }
    add('Roof_Tower_RoundTiles', cx, 4 * ROW, cz);
  }
  return out;
}
export const CASTLE_BOXES = [[0, -80, 12, 0.5, 4.7], [14, -73, 0.5, 7, 4.7], [-14, -73, 0.5, 7, 4.7], [-8.5, -66, 3.5, 0.5, 4.7], [8.5, -66, 3.5, 0.5, 4.7],
  ...[[-14, -66], [14, -66], [-14, -80], [14, -80]].map(([x, z]) => [x, z, 2, 2, 6.2])] as number[][];

/** Tufos de grama alta em volta das casas e nas bordas das ruas (determinístico). */
export function grassTufts(boxes: { x: number; z: number; hx: number; hz: number }[], roadAt: (x: number, z: number) => boolean) {
  const r = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const out: { x: number; z: number; s: number; h: number }[] = [];
  boxes.forEach((b, i) => {
    for (let k = 0; k < 26; k++) {
      const a = r(i * 31 + k) * 4, side = Math.floor(a), t = r(i * 17 + k * 3) * 2 - 1, off = 0.35 + r(i * 7 + k * 5) * 1.3;
      const x = b.x + (side === 0 ? t * b.hx : side === 1 ? b.hx + off : side === 2 ? t * b.hx : -b.hx - off) * (side % 2 ? 1 : 1);
      const z = b.z + (side === 1 || side === 3 ? t * b.hz : side === 0 ? b.hz + off : -b.hz - off);
      if (roadAt(x, z)) continue;
      out.push({ x, z, s: 0.7 + r(i + k * 11) * 0.9, h: r(i * 5 + k) });
    }
  });
  return out;
}
