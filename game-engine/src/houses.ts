/**
 * Casas modulares montadas com as peças do Medieval Village MegaKit (Quaternius, CC0).
 * Unidades do kit: paredes de 2 m de largura e 3 m de altura; pisos de 2×2 m; o lado externo olha para +z.
 */
export interface Piece { name: string; x: number; y: number; z: number; rot: number }
export interface HouseDesign { w: number; d: number; floors: number; lower: 'brick' | 'plaster'; tower?: boolean; style: number }

export const FLOOR_H = 3;
/** Altura da cumeeira acima do último piso, por largura (peças Roof_RoundTiles_W×D). */
const RIDGE: Record<number, number> = { 4: 3.7, 6: 4.9, 8: 6 };
export const DESIGNS: Record<string, HouseDesign> = {
  A: { w: 6, d: 6, floors: 2, lower: 'brick', style: 0 },
  B: { w: 6, d: 8, floors: 2, lower: 'plaster', style: 1 },
  C: { w: 8, d: 8, floors: 3, lower: 'brick', style: 2 },
  D: { w: 6, d: 8, floors: 3, lower: 'brick', style: 3 },
  E: { w: 4, d: 6, floors: 2, lower: 'plaster', style: 4 },
  F: { w: 6, d: 6, floors: 3, lower: 'plaster', style: 5 },
  G: { w: 8, d: 10, floors: 2, lower: 'brick', style: 6 },
  H: { w: 4, d: 4, floors: 3, lower: 'brick', tower: true, style: 7 },
};
export const houseHeight = (d: HouseDesign) => d.floors * FLOOR_H + (d.tower ? 6.8 : RIDGE[d.w]);

export function buildHouse(d: HouseDesign): Piece[] {
  const out: Piece[] = [];
  const nx = d.w / 2, nz = d.d / 2, hw = d.w / 2, hd = d.d / 2;
  const add = (name: string, x: number, y: number, z: number, rot = 0) => out.push({ name, x, y, z, rot });
  const doorK = Math.floor((nx - 1) / 2);
  const wallKind = (f: number) => (f === 0 && d.lower === 'brick' ? 'UnevenBrick' : 'Plaster');
  for (let f = 0; f < d.floors; f++) {
    const y = f * FLOOR_H, kind = wallKind(f);
    // lados: 0 frente (+z), 1 direita (+x), 2 trás (-z), 3 esquerda (-x)
    for (let side = 0; side < 4; side++) {
      const n = side % 2 === 0 ? nx : nz, rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side];
      for (let k = 0; k < n; k++) {
        const u = -(n * 2) / 2 + 1 + 2 * k; // posição ao longo da parede
        const [x, z] = side === 0 ? [u, hd] : side === 2 ? [-u, -hd] : side === 1 ? [hw, -u] : [-hw, u];
        const isDoor = f === 0 && side === 0 && k === doorK;
        const win = !isDoor && ((k + side + d.style + f) % 2 === 0 || (side === 0 && f > 0));
        const round = (d.style + k + f) % 3 === 0;
        if (isDoor) {
          add(`Wall_${kind}_Door_Round`, x, y, z, rot);
          add(`Door_${[1, 2, 4, 8][d.style % 4]}_Round`, x - Math.cos(rot) * 0.55, y, z + Math.sin(rot) * 0.55, rot);
        } else if (win) {
          add(`Wall_${kind}_Window_${round ? 'Wide_Round' : 'Wide_Flat'}`, x, y, z, rot);
          add(`Window_${round ? 'Wide_Round1' : 'Wide_Flat1'}`, x, y, z, rot);
          if (side === 0 && !round) add('WindowShutters_Wide_Flat_Open', x, y, z, rot);
        } else add(kind === 'Plaster' && (k + d.style) % 3 === 1 ? 'Wall_Plaster_WoodGrid' : `Wall_${kind}_Straight`, x, y, z, rot);
      }
    }
    for (const [cx, cz] of [[hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd]]) add('Corner_Exterior_Wood', cx, y, cz);
    if (f > 0) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add('Floor_WoodDark', -hw + 1 + 2 * i, y, -hd + 1 + 2 * j);
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add('Floor_UnevenBrick', -hw + 1 + 2 * i, 0.02, -hd + 1 + 2 * j);
  // varanda de madeira sobre a porta (2º piso), trepadeiras, caixotes e cerca no quintal
  if (d.floors >= 2 && !d.tower) for (let k = 0; k < nx; k++) {
    const u = -(nx * 2) / 2 + 1 + 2 * k;
    add('Floor_WoodDark', u, FLOOR_H - 0.1, hd + 1); add('Balcony_Simple_Straight', u, FLOOR_H, hd + 1.0);
  }
  const vines = ['Prop_Vine1', 'Prop_Vine4', 'Prop_Vine2', 'Prop_Vine5'];
  for (let i = 0; i < 4; i++) {
    const side = (i + d.style) % 4, rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side], n = side % 2 === 0 ? nx : nz;
    const u = -n + 1 + 2 * ((i * 2 + d.style) % n), fy = (d.floors - 1) * FLOOR_H + 2.9;
    const [x, z] = side === 0 ? [u, hd + 0.1] : side === 2 ? [-u, -hd - 0.1] : side === 1 ? [hw + 0.1, -u] : [-hw - 0.1, u];
    add(vines[(i + d.style) % 4], x, fy, z, rot);
    if (i < 2) add('Prop_Vine9', x, FLOOR_H + 1, z, rot);
  }
  if (d.w <= 6 && d.d <= 8) {
    add('Prop_Crate', nx > 2 ? 1.6 : 1, 0, hd + 0.9);
    for (let k = 0; k < nx; k++) if (k !== doorK && d.w >= 6) add('Prop_WoodenFence_Single', -nx + 1 + 2 * k, 0, hd + 1.8);
    if (d.style % 3 === 0) add('Prop_Wagon', hw + 1.2, 0, hd - 0.2);
  }
  const top = d.floors * FLOOR_H;
  if (d.tower) add('Roof_Tower_RoundTiles', 0, top, 0);
  else {
    add(`Roof_RoundTiles_${d.w}x${d.d}`, 0, top, 0);
    add(`Roof_Front_Brick${d.w}`, 0, top, hd); add(`Roof_Front_Brick${d.w}`, 0, top, -hd, Math.PI);
    if (d.w >= 6) add('Prop_Chimney', d.w * 0.22, top + 1.1, d.d * 0.12);
  }
  return out;
}
export const PIECE_NAMES = [...new Set(Object.values(DESIGNS).flatMap((d) => buildHouse(d).map((p) => p.name)))].sort();
