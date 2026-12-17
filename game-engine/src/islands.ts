/** Arquipélago de Aurora: ilhas planas sobre o mar, ligadas por pontes à ilha inicial. */
export type Theme = 'cidade' | 'floresta' | 'deserto' | 'neve' | 'vulcao' | 'mistica';
export interface Island { id: string; name: string; theme: Theme; x: number; z: number; r: number; ground: string; story: string }

export const ISLANDS: Island[] = [
  { id: 'aurora', name: 'Ilha Aurora', theme: 'cidade', x: 0, z: 0, r: 150, ground: '#6fa35a', story: 'Onde quase toda vida começa.' },
  { id: 'esmeralda', name: 'Ilha Esmeralda', theme: 'floresta', x: 320, z: 0, r: 90, ground: '#3f8a4a', story: 'Mata fechada e árvores antigas.' },
  { id: 'dunas', name: 'Ilha das Dunas', theme: 'deserto', x: -320, z: 0, r: 85, ground: '#dcb978', story: 'Ruínas cobertas de areia.' },
  { id: 'geada', name: 'Ilha da Geada', theme: 'neve', x: 0, z: -330, r: 90, ground: '#e8eef6', story: 'Neve que nunca derrete.' },
  { id: 'brasa', name: 'Ilha da Brasa', theme: 'vulcao', x: 0, z: 320, r: 85, ground: '#4a3f3f', story: 'Um vulcão que ainda respira.' },
  { id: 'veu', name: 'Ilha do Véu', theme: 'mistica', x: 250, z: -250, r: 70, ground: '#5b4f8f', story: 'Cristais que guardam energia.' },
];

export const BRIDGE_HALF_WIDTH = 4;
export interface Bridge { x: number; z: number; length: number; angle: number }
export const BRIDGES: Bridge[] = ISLANDS.slice(1).map((i) => {
  const d = Math.hypot(i.x, i.z), ux = i.x / d, uz = i.z / d;
  const from = ISLANDS[0].r - 6, to = d - i.r + 6, mid = (from + to) / 2;
  return { x: ux * mid, z: uz * mid, length: to - from, angle: Math.atan2(ux, uz) };
});

export const islandAt = (x: number, z: number) => ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) <= i.r);
export function onBridge(x: number, z: number) {
  return BRIDGES.some((b) => {
    const dx = x - b.x, dz = z - b.z, sin = Math.sin(b.angle), cos = Math.cos(b.angle);
    return Math.abs(dx * sin + dz * cos) <= b.length / 2 && Math.abs(dx * cos - dz * sin) <= BRIDGE_HALF_WIDTH;
  });
}
export const onLand = (x: number, z: number) => !!islandAt(x, z) || onBridge(x, z);

export interface Deco { x: number; z: number; s: number }
/** Espalha decoração de forma determinística, deixando livre o centro e o caminho da ponte. */
export function scatter(island: Island, count: number, seed = 1): Deco[] {
  const out: Deco[] = [];
  const toHub = Math.atan2(-island.z, -island.x);
  for (let k = 1; out.length < count; k++) {
    const a = k * 2.399963 + seed, rr = Math.sqrt(((k * 7919 + seed * 131) % 1000) / 1000);
    const r = 14 + rr * (island.r - 20);
    const x = island.x + Math.cos(a) * r, z = island.z + Math.sin(a) * r;
    const nearPath = Math.abs(Math.atan2(Math.sin(a - toHub), Math.cos(a - toHub))) * r < 9;
    if (!nearPath) out.push({ x, z, s: 0.8 + (k % 5) * 0.2 });
  }
  return out;
}
