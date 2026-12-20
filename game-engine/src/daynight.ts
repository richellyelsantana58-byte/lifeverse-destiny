/** Um dia do jogo dura DAY_SECONDS reais. Na demo roda no cliente; na versão online virá do servidor. */
export const DAY_SECONDS = 1800;
export const advance = (hour: number, dt: number) => (hour + (dt * 24) / DAY_SECONDS) % 24;
/** Elevação do sol de -1 (meia-noite) a 1 (meio-dia). */
export const sunElevation = (hour: number) => Math.sin(((hour - 6) / 24) * Math.PI * 2);
export const daylight = (hour: number) => Math.max(0, Math.min(1, sunElevation(hour) * 2.5 + 0.25));
export function clockLabel(hour: number) {
  const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
