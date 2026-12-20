/** Aparência é só cosmética: não muda família, riqueza nem poderes. O banco valida os mesmos valores. */
export const SETS = ['knight', 'mage', 'rogue', 'barbarian'] as const;
export type SetName = (typeof SETS)[number];
const setLabels: Record<SetName, string> = { knight: 'Cavaleiro', mage: 'Mago', rogue: 'Ladino', barbarian: 'Bárbaro' };

export const COLORS = { original: '#ffffff', rubi: '#ff6b6b', oceano: '#6fa8ff', floresta: '#7ed68a', ouro: '#ffd35c', roxo: '#b98cff', rosa: '#ff9ad2', sombra: '#5a5f73' };
export const HAIR_COLORS = { preto: '#1b1716', castanho: '#6b4226', loiro: '#e8c15a', ruivo: '#c2491d', prateado: '#d9dde6', azul: '#3a7bff', rosa: '#ff5fb0', verde: '#35c98a' };

export const AVATARS = ['padrao', 'shino', 'shibu', 'fumiriya', 'darkness'] as const;
export type AvatarName = (typeof AVATARS)[number];
const AVATAR_BY_SET: Record<SetName, AvatarName> = { knight: 'fumiriya', mage: 'shino', rogue: 'shibu', barbarian: 'darkness' };
const sets = SETS.map((s) => [s, setLabels[s]] as const);
export const OPTIONS = {
  avatar: ['Personagem', [['padrao', 'Estilizado (peças)'], ['shino', 'Shino (anime)'], ['shibu', 'Shibu (anime)'], ['fumiriya', 'Fumiriya (anime)'], ['darkness', 'Darkness (anime)']]],
  head: ['Rosto', sets],
  hair: ['Cabelo', [['natural', 'Do rosto'], ['espetado', 'Espetado'], ['longo', 'Longo'], ['rabo', 'Rabo de cavalo'], ['coque', 'Coque'], ['moicano', 'Moicano'], ['black', 'Black power'], ['franja', 'Franja anime'], ['heroi', 'Herói espetado']]],
  hairColor: ['Cor do cabelo', Object.keys(HAIR_COLORS).map((k) => [k, k] as const)],
  hat: ['Chapéu', [['none', 'Nenhum'], ['knight', 'Elmo'], ['mage', 'Chapéu de mago'], ['barbarian', 'Pele de urso'], ['coroa', 'Coroa'], ['chifres', 'Chifres'], ['aureola', 'Auréola']]],
  body: ['Tronco', sets],
  arms: ['Braços', sets],
  legs: ['Pernas', sets],
  outfit: ['Traje anime', [['none', 'Nenhum'], ['academia', 'Academia de energia'], ['sobretudo', 'Sobretudo'], ['capuz', 'Moletom com capuz'], ['haori', 'Haori'], ['ninja', 'Ninja urbano']]],
  cape: ['Capa', [['none', 'Nenhuma'], ...sets]],
  color: ['Cor da roupa', Object.keys(COLORS).map((k) => [k, k] as const)],
  accessory: ['Acessório', [['none', 'Nenhum'], ['oculos', 'Óculos'], ['mochila', 'Mochila'], ['asas', 'Asas'], ['cachecol', 'Cachecol'], ['katana', 'Katana'], ['aura', 'Aura de energia'], ['venda', 'Máscara']]],
  size: ['Altura', [['baixo', 'Baixo'], ['medio', 'Médio'], ['alto', 'Alto']]],
} as const satisfies Record<string, readonly [string, readonly (readonly [string, string])[]]>;

export type Appearance = Record<keyof typeof OPTIONS, string>;
export const SIZE: Record<string, number> = { baixo: 0.68, medio: 0.75, alto: 0.82 };

export const defaultLook = (set: SetName = 'knight'): Appearance => ({
  avatar: AVATAR_BY_SET[set], head: set, hair: 'natural', hairColor: 'castanho', hat: set === 'rogue' ? 'none' : set,
  body: set, arms: set, legs: set, outfit: 'none', cape: set, color: 'original', accessory: 'none', size: 'medio',
});

/** Descarta valores desconhecidos vindos do banco ou de versões antigas. */
export function sanitizeLook(raw: unknown, fallback: Appearance = defaultLook()): Appearance {
  const out = { ...fallback };
  if (raw && typeof raw === 'object') for (const key of Object.keys(OPTIONS) as (keyof Appearance)[]) {
    const v = (raw as Record<string, unknown>)[key];
    if (OPTIONS[key][1].some(([id]) => id === v)) out[key] = v as string;
  }
  return out;
}
export const randomLook = (rnd: () => number = Math.random): Appearance =>
  Object.fromEntries((Object.keys(OPTIONS) as (keyof Appearance)[]).map((k) => [k, OPTIONS[k][1][Math.floor(rnd() * OPTIONS[k][1].length)][0]])) as Appearance;
