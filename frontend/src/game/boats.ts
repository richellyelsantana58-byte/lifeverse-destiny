import { DOCKS, nearestLandSpot, stepBoat, type BoatState } from '@engine/boats';
import { input, player, useUi } from '../store';

/** Estado dos barcos (local a cada cliente; ainda não sincronizado no multiplayer). */
export const boats: (BoatState & { id: number; roll: number })[] = DOCKS.map((d) => ({ id: d.id, x: d.x, z: d.z, heading: d.heading, speed: 0, roll: 0 }));
export const sailing = { boat: -1 };
export const BOARD_RADIUS = 12;
export const nearestBoat = () => { let best = -1, bd = BOARD_RADIUS; boats.forEach((b, i) => { const d = Math.hypot(player.x - b.x, player.z - b.z); if (d < bd) { bd = d; best = i; } }); return best; };

export function toggleBoat(): string | null {
  if (sailing.boat >= 0) {
    const b = boats[sailing.boat], spot = nearestLandSpot(b.x, b.z);
    if (!spot) return 'Chegue mais perto de uma costa para desembarcar';
    player.warp = [spot[0], spot[1]]; sailing.boat = -1; b.speed = 0; return null;
  }
  const i = nearestBoat(); if (i >= 0) { sailing.boat = i; useUi.getState().set({ dialog: null }); }
  return null;
}
export function stepBoats(dt: number) {
  boats.forEach((b, i) => {
    const mine = i === sailing.boat;
    // caso gêmeo para o resto: sem piloto, o barco desliza e para
    const hit = stepBoat(b, mine ? -input.y : 0, mine ? input.x : 0, dt);
    b.roll += ((mine ? -input.x * 0.18 * Math.min(1, Math.abs(b.speed) / 8) : 0) - b.roll) * Math.min(1, dt * 3);
    if (hit && mine) useUi.getState().set({ dialog: { name: 'Barco', text: 'Terra à vista! Use Interagir para desembarcar.' } });
  });
}
