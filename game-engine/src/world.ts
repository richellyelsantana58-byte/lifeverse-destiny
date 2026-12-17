import type { NpcDef } from './npc';

/** Cidade inicial (Vila Aurora). Dados puros: o servidor poderá usar o mesmo mapa para validar movimentos. */
export const TILE = 10;
export const HALF = 5; // células de -5 a 5
export const WORLD_LIMIT = (HALF + 0.5) * TILE;
export const ROADS = [-3, 0, 3];

export interface Placement { model: string; x: number; z: number; rot: number; scale: number; y?: number; sy?: number }
export interface Box { x: number; y: number; z: number; hx: number; hy: number; hz: number }

const HEIGHT: Record<string, number> = { A: 1.65, B: 1.65, C: 2.98, D: 2.97, E: 2.35, F: 2.35, G: 2.98, H: 3.05 };
const isRoad = (i: number) => ROADS.includes(i);
export const isPlaza = (i: number, j: number) => i >= 1 && i <= 2 && j >= 1 && j <= 2;

export const roads: Placement[] = [];
export const buildings: Placement[] = [];
for (let i = -HALF; i <= HALF; i++) {
  for (let j = -HALF; j <= HALF; j++) {
    const x = i * TILE, z = j * TILE;
    if (isRoad(i) && isRoad(j)) roads.push({ model: 'road_junction', x, z, rot: 0, scale: 5, sy: 1, y: 0 });
    else if (isRoad(i) || isRoad(j)) roads.push({ model: 'road_straight', x, z, rot: isRoad(i) ? 0 : Math.PI / 2, scale: 5, sy: 1, y: 0 });
    else if (!isPlaza(i, j) && Math.abs(j) < 5) {
      const letter = 'ABCDEFGH'[Math.abs(i * 7 + j * 3) % 8];
      const rot = isRoad(i - 1) ? -Math.PI / 2 : isRoad(i + 1) ? Math.PI / 2 : j > 0 ? Math.PI : 0;
      buildings.push({ model: `building_${letter}`, x, z, rot, scale: 4 });
    }
  }
}
export const buildingBoxes: Box[] = buildings.map((b) => {
  const h = HEIGHT[b.model.slice(-1)] * b.scale;
  return { x: b.x, y: h / 2, z: b.z, hx: b.scale, hy: h / 2, hz: b.scale };
});

export const PLAZA = { x: 15, z: 15 };
export const trees: { x: number; z: number; s: number }[] = [
  ...[[7, 7], [23, 7], [7, 23], [23, 23]].map(([x, z]) => ({ x, z, s: 1 })),
];
// Floresta ao redor, gerada de forma determinística.
for (let k = 0; k < 110; k++) {
  const side = k % 4, along = -68 + ((k * 37) % 137), depth = 60 + ((k * 13) % 17);
  const [x, z] = side === 0 ? [along, depth] : side === 1 ? [along, -depth - 6] : side === 2 ? [depth, along] : [-depth, along];
  if (side === 1 && Math.abs(x) < 22) continue; // espaço do castelo
  trees.push({ x, z, s: 1 + (k % 5) * 0.18 });
}

export const props: Placement[] = [
  ...[[15, 8, 0], [15, 22, Math.PI], [8, 15, Math.PI / 2], [22, 15, -Math.PI / 2]].map(([x, z, rot]) => ({ model: 'bench', x, z, rot, scale: 5 })),
  ...[-20, -10, 10, 20, 40, -40].flatMap((t) => [
    { model: 'streetlight', x: 4.3, z: t, rot: Math.PI, scale: 4 },
    { model: 'streetlight', x: t, z: -4.3, rot: -Math.PI / 2, scale: 4 },
  ]),
  { model: 'car_sedan', x: 2.4, z: -18, rot: 0, scale: 4, y: 0.26 },
  { model: 'car_taxi', x: -2.4, z: 24, rot: Math.PI, scale: 4, y: 0.26 },
  { model: 'firehydrant', x: -4.3, z: 6, rot: 0, scale: 4 },
  ...[[6, 12], [6, 18], [24, 12], [24, 18]].map(([x, z]) => ({ model: 'bush', x, z, rot: 0, scale: 3 })),
];
export const propBoxes: Box[] = [
  ...props.filter((p) => p.model.startsWith('car')).map((p) => ({ x: p.x, y: 0.8, z: p.z, hx: 0.85, hy: 0.8, hz: 1.9 })),
  ...props.filter((p) => p.model === 'bench').map((p) => {
    const side = Math.abs(Math.sin(p.rot)) > 0.5;
    return { x: p.x, y: 0.25, z: p.z, hx: side ? 0.38 : 1, hy: 0.25, hz: side ? 1 : 0.38 };
  }),
  ...props.filter((p) => p.model === 'streetlight').map((p) => ({ x: p.x, y: 2, z: p.z, hx: 0.15, hy: 2, hz: 0.15 })),
];

export const SPAWN: [number, number, number] = [2, 1.2, 8];
export const coins: [number, number][] = [[0, -10], [15, 6], [-10, 0], [20, 30], [-30, 15], [0, -47]];

export const npcs: NpcDef[] = [
  { id: 'lia', name: 'Lia', role: 'Aprendiz de magia', model: 'mage', route: [[10, 10], [20, 10], [20, 20], [10, 20]],
    lines: ['Bem-vindo à Vila Aurora!', 'A fonte da praça é onde todos se encontram.', 'Um dia você poderá escolher o caminho da magia.'] },
  { id: 'bruno', name: 'Bruno', role: 'Comerciante', model: 'barbarian', route: [[-4, -12], [-4, 14]],
    lines: ['Bom dia! Minha loja ainda está em construção.', 'Ouvi dizer que há moedas perdidas pelas ruas.'] },
  { id: 'nara', name: 'Nara', role: 'Batedora', model: 'rogue', route: [[4, -34], [4, -46], [-4, -46], [-4, -34]],
    lines: ['O castelo ao norte guarda muitas histórias.', 'Cuidado com a floresta quando anoitecer.'] },
];
