/** Perfis gráficos. Cada nível liga mais recursos; o jogador escolhe e pode mudar a qualquer momento. */
export type QualityId = 'baixo' | 'medio' | 'alto' | 'ultra';
export interface QualitySettings {
  label: string; dpr: [number, number]; shadows: boolean; shadowMap: number; antialias: boolean;
  post: boolean; bloom: boolean; smaa: boolean; ao: boolean; vignette: boolean;
  grass: number; clouds: boolean; fireflies: boolean; windSway: boolean; waterDetail: boolean; proceduralTextures: boolean; normalMaps: boolean; debris: number;
}
export const QUALITY: Record<QualityId, QualitySettings> = {
  baixo: { label: 'BAIXO', dpr: [0.8, 0.8], shadows: false, shadowMap: 512, antialias: false, post: false, bloom: false, smaa: false, ao: false, vignette: false,
    grass: 1500, clouds: false, fireflies: false, windSway: false, waterDetail: false, proceduralTextures: false, normalMaps: false, debris: 4 },
  medio: { label: 'MÉDIO', dpr: [1, 1.25], shadows: true, shadowMap: 1024, antialias: false, post: true, bloom: true, smaa: false, ao: false, vignette: true,
    grass: 5000, clouds: true, fireflies: true, windSway: true, waterDetail: true, proceduralTextures: true, normalMaps: false, debris: 8 },
  alto: { label: 'ALTO', dpr: [1, 1.5], shadows: true, shadowMap: 2048, antialias: true, post: true, bloom: true, smaa: true, ao: false, vignette: true,
    grass: 12000, clouds: true, fireflies: true, windSway: true, waterDetail: true, proceduralTextures: true, normalMaps: true, debris: 14 },
  ultra: { label: 'ULTRA', dpr: [1, 2], shadows: true, shadowMap: 4096, antialias: true, post: true, bloom: true, smaa: true, ao: true, vignette: true,
    grass: 24000, clouds: true, fireflies: true, windSway: true, waterDetail: true, proceduralTextures: true, normalMaps: true, debris: 24 },
};
export const QUALITY_ORDER: QualityId[] = ['baixo', 'medio', 'alto', 'ultra'];
export const isQuality = (v: unknown): v is QualityId => typeof v === 'string' && (QUALITY_ORDER as string[]).includes(v);
/** Escolha inicial: celular ou tela pequena começa em MÉDIO; o resto em ALTO. O jogador pode mudar. */
export const defaultQuality = (touch: boolean): QualityId => (touch ? 'medio' : 'alto');
