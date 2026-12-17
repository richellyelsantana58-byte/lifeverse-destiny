export const WALK_SPEED = 3.2;
export const RUN_SPEED = 6.5;
export const JUMP_SPEED = 6.2;
export const GRAVITY = -18;

/** Converte o eixo do joystick (x: direita, y: frente) em direção no mundo, relativa à câmera. */
export function cameraRelative(x: number, y: number, yaw: number) {
  const len = Math.hypot(x, y);
  const k = len > 1 ? 1 / len : 1;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  // yaw = ângulo da câmera ao redor do personagem; a frente aponta para longe da câmera.
  return { x: (-sin * y + cos * x) * k, z: (-cos * y - sin * x) * k };
}

/** Interpola ângulos pelo caminho mais curto. */
export function turnToward(current: number, target: number, t: number) {
  const d = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + d * Math.min(1, t);
}
