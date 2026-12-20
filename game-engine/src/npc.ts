export type Point = [number, number];
export interface NpcDef {
  id: string; name: string; role: string; model: 'mage' | 'rogue' | 'barbarian';
  route: Point[]; lines: string[]; teaches?: 'percepcao' | 'aura' | 'soberania';
}
export interface NpcState { x: number; z: number; target: number; heading: number; moving: boolean }

export const NPC_SPEED = 1.4;
export const GREET_RADIUS = 2.8;

export const initialNpc = (d: NpcDef): NpcState =>
  ({ x: d.route[0][0], z: d.route[0][1], target: 1 % d.route.length, heading: 0, moving: false });

/** Anda pela rota; para e encara o jogador quando ele está perto. */
export function stepNpc(s: NpcState, d: NpcDef, player: Point, dt: number): NpcState {
  const px = player[0] - s.x, pz = player[1] - s.z;
  if (Math.hypot(px, pz) < GREET_RADIUS) return { ...s, heading: Math.atan2(px, pz), moving: false };
  if (d.route.length < 2) return { ...s, moving: false };
  const [tx, tz] = d.route[s.target];
  const dx = tx - s.x, dz = tz - s.z, dist = Math.hypot(dx, dz);
  const step = NPC_SPEED * dt;
  if (dist <= step) return { ...s, x: tx, z: tz, target: (s.target + 1) % d.route.length, moving: true };
  return { ...s, x: s.x + (dx / dist) * step, z: s.z + (dz / dist) * step, heading: Math.atan2(dx, dz), moving: true };
}
