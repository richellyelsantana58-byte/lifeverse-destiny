/** Regras do proprietário (17/12/2026). Funções puras para o servidor aplicar nas fases 6, 7 e 9. */
export const REROLL_PRICE = 1_000_000; // moedas do jogo; valor provisório
export const REROLL_COOLDOWN_DAYS = 30;

export interface RerollState {
  dead: boolean; deathByTechnicalFault: boolean; balance: number; debt: number; daysSinceLastRoll: number; inCombat: boolean;
}
export type Reroll = { allowed: true; reason: 'morte' | 'pagamento'; cost: number } | { allowed: false; why: string };

/** Nova roleta somente por morte ou pagando muito caro. */
export function canReroll(s: RerollState, pay: boolean): Reroll {
  if (s.dead) return s.deathByTechnicalFault
    ? { allowed: false, why: 'Morte por falha técnica: o personagem é restaurado, sem nova roleta.' }
    : { allowed: true, reason: 'morte', cost: 0 };
  if (!pay) return { allowed: false, why: 'Só em caso de morte ou pagamento.' };
  if (s.inCombat) return { allowed: false, why: 'Não é possível durante um combate.' };
  if (s.debt > 0) return { allowed: false, why: 'Quite as dívidas primeiro.' };
  if (s.daysSinceLastRoll < REROLL_COOLDOWN_DAYS) return { allowed: false, why: 'Aguarde o intervalo entre roletas.' };
  if (s.balance < REROLL_PRICE) return { allowed: false, why: 'Saldo insuficiente.' };
  return { allowed: true, reason: 'pagamento', cost: REROLL_PRICE };
}

export interface Fighter { id: string; inArena: boolean; arenaId: string | null; acceptedMatch: string | null; acceptedLethal: boolean }
export type Damage = 'nenhum' | 'treino' | 'mortal';

/** Fora de arena o modo matar fica sempre desativado. Morte só em duelo mortal aceito pelos dois. */
export function pvpDamage(a: Fighter, b: Fighter): Damage {
  if (a.id === b.id || !a.inArena || !b.inArena || !a.arenaId || a.arenaId !== b.arenaId) return 'nenhum';
  if (!a.acceptedMatch || a.acceptedMatch !== b.acceptedMatch) return 'nenhum';
  return a.acceptedLethal && b.acceptedLethal ? 'mortal' : 'treino';
}
