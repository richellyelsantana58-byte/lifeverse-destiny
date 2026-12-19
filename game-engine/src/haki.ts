import { BASE_DAMAGE, ENEMY_LEVEL, ENEMY_TYPES, levelScale, type Enemy } from './combat';

/**
 * Artes de combate de maestria infinita (originais, inspiradas no gênero):
 * Percepção (ver pontos fracos e prever o resultado), Aura (reforço de poder) e Soberania (dominar inimigos mais fracos).
 * Os níveis não têm teto: cada um custa mais XP que o anterior e dá efeito maior.
 */
export type ArtId = 'percepcao' | 'aura' | 'soberania';
export const ARTS: Record<ArtId, { name: string; unlock: number; blurb: string }> = {
  percepcao: { name: 'Percepção', unlock: 3, blurb: 'Enxerga pontos fracos, intenções de ataque e prevê quem vence o combate.' },
  aura: { name: 'Aura', unlock: 5, blurb: 'Envolve o corpo em energia: mais dano e resistência enquanto estiver ativa.' },
  soberania: { name: 'Soberania', unlock: 12, blurb: 'Vontade esmagadora: paralisa quem tem poder menor que o seu.' },
};
export const ART_IDS = Object.keys(ARTS) as ArtId[];

/** XP acumulado para ALCANÇAR o nível n (n=1 → 0). Contínuo e sem teto; o servidor usa a mesma fórmula. */
export const xpForArtLevel = (n: number) => (n <= 1 ? 0 : Math.ceil((40 / 2.55) * Math.pow(n - 1, 2.55)));
export const artLevel = (xp: number) => { let n = 1 + Math.floor(Math.pow((Math.max(0, xp) * 2.55) / 40, 1 / 2.55)); while (xpForArtLevel(n) > xp) n--; while (xpForArtLevel(n + 1) <= xp) n++; return Math.max(1, n); };
export const artProgress = (xp: number) => { const n = artLevel(xp), a = xpForArtLevel(n), b = xpForArtLevel(n + 1); return { level: n, into: xp - a, need: b - a, pct: (xp - a) / (b - a) }; };

const TITLES = ['Desperto', 'Atento', 'Treinado', 'Mestre', 'Grão-mestre', 'Lendário', 'Mítico', 'Divino', 'Transcendente', 'Absoluto'];
/** Patamar: sobe a cada dobra de nível. Depois do último título, continua como "Absoluto +N". */
export const tier = (level: number) => Math.floor(Math.log2(level + 1));
export const tierName = (level: number) => { const t = tier(level); return t < TITLES.length ? TITLES[t] : `${TITLES[TITLES.length - 1]} +${t - TITLES.length + 1}`; };

export const isUnlocked = (art: ArtId, charLevel: number) => charLevel >= ARTS[art].unlock;

// --- Percepção ---
export const observeRange = (n: number) => 12 + 7 * Math.log(1 + n);
/** Quantos segundos o tempo desacelera quando um golpe inimigo está prestes a acertar. */
export const foresightSlow = (n: number) => ({ factor: Math.max(0.12, 0.45 - 0.03 * Math.sqrt(n)), seconds: 0.3 + 0.05 * Math.sqrt(n) });
export const weakPointMult = (n: number) => 1.5 + 0.08 * Math.sqrt(n);
export const observeEnergyPerSec = (n: number) => 2.5 + 0.2 * Math.log(1 + n);
/** O que a Percepção revela em cada patamar. */
export const observeReveals = (n: number) => ({ weakPoints: true, hp: tier(n) >= 1, verdict: tier(n) >= 2, intent: tier(n) >= 3, stats: tier(n) >= 5 });

export type Verdict = 'vitoria_segura' | 'vitoria' | 'equilibrado' | 'perigoso' | 'derrota';
export const VERDICT_TEXT: Record<Verdict, string> = { vitoria_segura: 'Vitória segura', vitoria: 'Vitória provável', equilibrado: 'Equilibrado', perigoso: 'Perigoso', derrota: 'Derrota certa' };
export const VERDICT_COLOR: Record<Verdict, string> = { vitoria_segura: '#7dffb0', vitoria: '#b8ff7a', equilibrado: '#ffe27a', perigoso: '#ff9a4a', derrota: '#ff4a5a' };

export interface Fighter { hp: number; dps: number }
/** Compara quanto tempo cada lado leva para derrubar o outro. */
export function forecast(me: Fighter, foe: Fighter): { verdict: Verdict; ratio: number } {
  const killFoe = foe.hp / Math.max(0.01, me.dps), killMe = me.hp / Math.max(0.01, foe.dps), ratio = killMe / killFoe;
  const verdict: Verdict = ratio >= 3 ? 'vitoria_segura' : ratio >= 1.4 ? 'vitoria' : ratio >= 0.8 ? 'equilibrado' : ratio >= 0.4 ? 'perigoso' : 'derrota';
  return { verdict, ratio };
}
export const enemyDps = (kind: Enemy['kind'], armor = 0) => { const t = ENEMY_TYPES[kind]; return (t.dmg * (1 - Math.min(0.6, armor))) / (t.cooldown + t.windup); };
export const playerDps = (level: number, mult: number, cooldown: number, atk = 1, auraLevel = 0) => (BASE_DAMAGE * mult * levelScale(level) * atk * auraDamage(auraLevel)) / Math.max(0.2, cooldown);

// --- Aura ---
export const auraDamage = (n: number) => (n <= 0 ? 1 : 1 + 0.05 * Math.pow(n, 0.85));
/** Redução de dano extra: tende a 50% sem nunca chegar lá. */
export const auraArmor = (n: number) => (n <= 0 ? 0 : 0.5 * (1 - 1 / (1 + 0.04 * n)));
export const auraEnergyPerSec = (n: number) => 3 + 0.3 * Math.log(1 + n);

// --- Soberania ---
export const sovereignPower = (n: number) => 4 + 1.6 * n;
export const sovereignRadius = (n: number) => 9 + 5 * Math.log(1 + n);
export const sovereignStun = (n: number) => 2 + 0.5 * Math.sqrt(n);
export const SOVEREIGN_COST = 40, SOVEREIGN_COOLDOWN = 14;
/** Quem tem nível de poder maior que a Soberania resiste. */
export const sovereignAffects = (n: number, kind: Enemy['kind']) => ENEMY_LEVEL[kind] <= sovereignPower(n);

/** Janela em que o inimigo está exposto (preparando golpe ou paralisado): acertar aí é ponto fraco. */
export const isExposed = (e: Pick<Enemy, 'state' | 'stun'>) => e.state === 'windup' || e.stun > 0;
