import { createClient } from '@supabase/supabase-js';
import type { ClassId } from '@engine/classes';

// URL e chave "publishable" são públicas por natureza; a proteção está no RLS e nas funções do banco.
// Na build de arquivo único (pré-visualização sem rede) as contas ficam desligadas.
const single = import.meta.env.MODE === 'single';
const url = single ? '' : import.meta.env.VITE_SUPABASE_URL ?? 'https://vledbgwvpsryesrmhmqg.supabase.co';
const key = single ? '' : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_5_8kKPNII_iXmI65m6ZwVA_5zfqIuKB';

export const supabase = url && key ? createClient(url, key, { realtime: { params: { eventsPerSecond: 20 } } }) : null;
export const TERMS_VERSION = '2026-12';

const MESSAGES: [RegExp, string][] = [
  [/CONTA_SUSPENSA/, 'Sua conta está suspensa.'], [/NIVEL_INVALIDO|VALOR_INVALIDO|ITEM_INVALIDO|PONTOS_INVALIDOS/, 'Valor inválido.'], [/TEXTO_LONGO/, 'Texto longo demais (máximo 200).'],
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed|EMAIL_NAO_CONFIRMADO/i, 'Confirme seu e-mail antes de continuar.'],
  [/already registered/i, 'Este e-mail já tem conta.'],
  [/not authorized/i, 'O envio de e-mail para este endereço ainda não está liberado.'],
  [/rate limit/i, 'Muitas tentativas. Aguarde um pouco e tente de novo.'],
  [/password/i, 'Senha recusada: use pelo menos 8 caracteres e evite senhas comuns.'],
  [/ABATE_RAPIDO/, 'Abate muito rápido: o servidor ignorou este.'],
  [/TREINO_EM_ESPERA/, 'Descanse um pouco: o treino libera a cada 60 segundos.'],
  [/NASCIMENTO_JA_USADO/, 'Este e-mail já usou o seu único nascimento.'],
  [/SALDO_INSUFICIENTE/, 'Saldo insuficiente.'], [/JA_POSSUI/, 'Você já possui este item.'], [/ITEM_INVALIDO/, 'Item inválido.'],
  [/ESSENCIA_INSUFICIENTE/, 'Você não tem Essência suficiente.'], [/NIVEL_INSUFICIENTE/, 'Nível insuficiente para este emprego.'],
  [/SALARIO_EM_ESPERA/, 'O salário ainda não está disponível.'], [/SEM_EMPREGO/, 'Aceite um emprego primeiro.'],
  [/RENASCER_EM_ESPERA/, 'Ainda é cedo: o renascimento pago só libera depois de 30 dias de vida.'], [/PROTECAO_DE_NASCIMENTO/, 'Proteção de recém-nascido.'],
  [/fetch|network/i, 'Sem conexão. Verifique a internet.'],
];
export const friendly = (message: string) => MESSAGES.find(([re]) => re.test(message))?.[1] ?? 'Não foi possível concluir. Tente novamente.';

export interface Character {
  id: string; first_name: string; surname: string; father_name: string | null; mother_name: string | null;
  family_kind: string; social_class: string; initial_wealth: number; birthplace: string; story: string; born_at: string; appearance: unknown; char_class: ClassId | null; level: number; xp: number; quests: Record<string, { n: number; done: boolean }>; equipment?: Record<string, string>; haki?: Record<string, number>; stats?: Record<string, number>; arts_learned?: string[]; kills?: Record<string, number>; bonus_points?: number; events?: Record<string, boolean>; banned?: boolean; ban_reason?: string | null; job?: string | null; siblings: { nome: string; idade_relativa: string }[];
  traits: { olhos: string; cabelo: string; personalidade: string; potencial_magico: number; afinidade: string; modelo: 'knight' | 'mage' | 'rogue' | 'barbarian' };
}
export const CLASS_LABEL: Record<string, string> = { miseravel: 'Miserável', pobre: 'Pobre', baixa: 'Classe baixa', media: 'Classe média',
  media_alta: 'Classe média alta', rico: 'Rico', milionario: 'Milionário', bilionario: 'Bilionário', nobreza: 'Nobreza' };
