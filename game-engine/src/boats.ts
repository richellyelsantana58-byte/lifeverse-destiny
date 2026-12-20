import { ISLANDS, islandAt, onBridge } from './islands';

/** Barcos a vela: física simples de embarcação (aceleração, arrasto, giro proporcional à velocidade). */
export interface BoatState { x: number; z: number; heading: number; speed: number }
export const BOAT = { max: 15, reverse: -4, accel: 6, brake: 9, drag: 0.22, turn: 1.15, radius: 2.6 };

export const inWater = (x: number, z: number, margin = 0) =>
  !ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) <= i.r + margin) && !(onBridge(x, z) || onBridge(x + margin, z) || onBridge(x - margin, z) || onBridge(x, z + margin) || onBridge(x, z - margin));

/** `throttle` e `steer` em [-1, 1]; `steer` positivo vira para a direita (heading diminui). Retorna true se encostou em terra. */
export function stepBoat(b: BoatState, throttle: number, steer: number, dt: number): boolean {
  const t = Math.max(-1, Math.min(1, throttle)), s = Math.max(-1, Math.min(1, steer));
  const target = t >= 0 ? t * BOAT.max : t * -BOAT.reverse;
  const a = target > b.speed ? BOAT.accel : BOAT.brake;
  b.speed += Math.max(-a * dt, Math.min(a * dt, target - b.speed));
  b.speed *= Math.exp(-BOAT.drag * dt * (t === 0 ? 1 : 0.25));
  b.heading -= s * BOAT.turn * dt * Math.min(1, Math.abs(b.speed) / 4) * Math.sign(b.speed || 1);
  const nx = b.x + Math.sin(b.heading) * b.speed * dt, nz = b.z + Math.cos(b.heading) * b.speed * dt;
  if (!inWater(nx, nz, BOAT.radius)) { b.speed *= -0.25; return true; }
  b.x = nx; b.z = nz; return false;
}

/** Ancoradouros: um barco em cada costa de cada ponte (ilha inicial e ilha de destino). */
export interface Dock { id: number; x: number; z: number; heading: number }
export const DOCKS: Dock[] = ISLANDS.slice(1).flatMap((isl, k) => {
  const d = Math.hypot(isl.x, isl.z), ux = isl.x / d, uz = isl.z / d, side = 0.3;
  const at = (ix: number, iz: number, r: number, ang: number, toward: number): [number, number, number] => {
    const base = Math.atan2(toward * ux, toward * uz) + ang, px = ix + Math.sin(base) * (r + 4.5), pz = iz + Math.cos(base) * (r + 4.5);
    return [px, pz, Math.atan2(Math.sin(base), Math.cos(base))];
  };
  const [ax, az, ah] = at(0, 0, ISLANDS[0].r, side, 1), [bx, bz, bh] = at(isl.x, isl.z, isl.r, side, -1);
  return [{ id: k * 2, x: ax, z: az, heading: ah }, { id: k * 2 + 1, x: bx, z: bz, heading: bh }];
});
export const nearestLandSpot = (x: number, z: number): [number, number] | null => {
  for (let r = 3; r <= 9; r += 1.5) for (let a = 0; a < 16; a++) {
    const px = x + Math.sin(a * 0.3927) * r, pz = z + Math.cos(a * 0.3927) * r;
    if (islandAt(px, pz) || onBridge(px, pz)) return [px, pz];
  }
  return null;
};
