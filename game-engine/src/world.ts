import type { NpcDef } from './npc';
import { ISLANDS, scatter } from './islands';

/** Cidade inicial (Vila Aurora). Dados puros: o servidor poderá usar o mesmo mapa para validar movimentos. */
export const TILE = 10;
export const HALF = 5; // células de -5 a 5
export const ROADS = [-3, 0, 3];

export interface Placement { model: string; x: number; z: number; rot: number; scale: number; y?: number; sy?: number }
export interface Box { x: number; y: number; z: number; hx: number; hy: number; hz: number }

import { DESIGNS, houseHeight } from './houses';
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
      buildings.push({ model: `building_${letter}`, x, z, rot, scale: 1 });
    }
  }
}
export const buildingBoxes: Box[] = buildings.map((b) => {
  const d = DESIGNS[b.model.slice(-1)], h = houseHeight(d), swap = Math.abs(Math.sin(b.rot)) > 0.5;
  return { x: b.x, y: h / 2, z: b.z, hx: (swap ? d.d : d.w) / 2, hy: h / 2, hz: (swap ? d.w : d.d) / 2 };
});

export const PLAZA = { x: 15, z: 15 };
/** v: 0 pinheiro, 1 carvalho, 2 bétula, 3 árvore seca; isl: índice da ilha. */
export interface Tree { x: number; z: number; s: number; v: number; isl: number }
const variant = (k: number, mix: number[]) => mix[((k * 2654435761) >>> 0) % mix.length];
export const trees: Tree[] = [
  ...[[7, 7], [23, 7], [7, 23], [23, 23]].map(([x, z]) => ({ x, z, s: 1.1, v: 1, isl: 0 })),
];
// Bosques da ilha inicial, deixando livres a cidade, o castelo e as saídas para as pontes.
for (const t of scatter(ISLANDS[0], 900, 3)) {
  const inCity = Math.abs(t.x) < 62 && Math.abs(t.z) < 62, castle = Math.abs(t.x) < 24 && t.z < -55 && t.z > -90;
  if (inCity || castle || Math.abs(t.x) < 8 || Math.abs(t.z) < 8 || (t.x > 60 && t.z < -60)) continue;
  trees.push({ ...t, v: variant(trees.length, [0, 0, 1, 1, 1, 2]), isl: 0 });
}
// Bosques das outras ilhas (colisão só perto do jogador, ver City.tsx).
const FORESTS: [string, number, number[]][] = [['esmeralda', 1300, [1, 1, 0, 0, 2]], ['geada', 380, [0, 0, 0, 2]], ['brasa', 140, [3]], ['veu', 160, [1, 2]], ['dunas', 40, [3]]];
for (const [id, n, mix] of FORESTS) {
  const isl = ISLANDS.findIndex((i) => i.id === id);
  for (const t of scatter(ISLANDS[isl], n, 5 + isl)) trees.push({ ...t, v: variant(trees.length, mix), isl });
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
export const coins: [number, number][] = [...ISLANDS.slice(1).flatMap((i): [number, number][] => [[i.x + 6, i.z + 5], [i.x - 7, i.z - 4]]), [0, -10], [15, 6], [-10, 0], [20, 30], [-30, 15], [0, -47]];

export const npcs: NpcDef[] = [
  { id: 'kenzo', name: 'Mestre Kenzo', role: 'Mestre da Percepção', model: 'mage', route: [[11, 12]], teaches: 'percepcao', lines: ['Quem enxerga o golpe antes dele nascer nunca é pego.'] },
  { id: 'astra', name: 'Mestra Astra', role: 'Mestra da Aura', model: 'rogue', route: [[19, 12]], teaches: 'aura', lines: ['A aura é a vontade tornando-se luz.'] },
  { id: 'rei', name: 'Velho Rei Aldor', role: 'Mestre da Soberania', model: 'barbarian', route: [[15, 19.5]], teaches: 'soberania', lines: ['Coroas não fazem reis. A vontade faz.'] },
  { id: 'lia', name: 'Lia', role: 'Aprendiz de magia', model: 'mage', route: [[10, 10], [20, 10], [20, 20], [10, 20]],
    lines: ['Bem-vindo à Vila Aurora!', 'A fonte da praça é onde todos se encontram.', 'Um dia você poderá escolher o caminho da magia.'] },
  { id: 'bruno', name: 'Bruno', role: 'Comerciante', model: 'barbarian', route: [[-4, -12], [-4, 14]],
    lines: ['Bom dia! Minha loja ainda está em construção.', 'Ouvi dizer que há moedas perdidas pelas ruas.'] },
  { id: 'nara', name: 'Nara', role: 'Batedora', model: 'rogue', route: [[4, -34], [4, -46], [-4, -46], [-4, -34]],
    lines: ['O castelo ao norte guarda muitas histórias.', 'Cuidado com a floresta quando anoitecer.'] },
  { id: 'iara', name: 'Iara', role: 'Guarda-florestal', model: 'rogue', route: [[315, -8], [325, -8]],
    lines: ['Bem-vindo à Ilha Esmeralda.', 'As árvores daqui são mais velhas que o castelo.'] },
  { id: 'omar', name: 'Omar', role: 'Explorador', model: 'barbarian', route: [[-325, -8], [-315, -8]],
    lines: ['A areia esconde ruínas.', 'Beba água antes de atravessar as dunas.'] },
  { id: 'neve', name: 'Selma', role: 'Eremita', model: 'mage', route: [[-5, -338], [5, -338]],
    lines: ['Poucos atravessam a ponte da geada.', 'O frio ensina paciência.'] },
  { id: 'tito', name: 'Tito', role: 'Ferreiro', model: 'barbarian', route: [[-5, 312], [5, 312]],
    lines: ['O calor do vulcão alimenta minha forja.', 'Um dia farei armas de verdade.'] },
  { id: 'ysa', name: 'Ysa', role: 'Guardiã do Véu', model: 'mage', route: [[245, -258], [255, -258]],
    lines: ['Sente a energia dos cristais?', 'Aqui o destino fala baixo.'] },
];
