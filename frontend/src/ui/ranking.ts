import { supabase } from '../account/supabase';
export interface Row { rank: number; name: string; class: string | null; level: number; value: number; guild: string | null }
export interface GuildRow { id: number; name: string; tag: string; members: number; power: number }
export interface MyGuild { id: number; name: string; tag: string; leader: boolean; members: { name: string; level: number; class: string | null }[] }
export const BOARDS: { id: string; label: string; unit: string }[] = [
  { id: 'nivel', label: 'Nível', unit: 'nv' }, { id: 'forca', label: 'Força', unit: 'pts' }, { id: 'defesa', label: 'Defesa', unit: 'pts' },
  { id: 'vitalidade', label: 'Vitalidade', unit: 'pts' }, { id: 'regeneracao', label: 'Regeneração', unit: 'pts' }, { id: 'energia', label: 'Energia', unit: 'pts' },
  { id: 'agilidade', label: 'Agilidade', unit: 'pts' }, { id: 'precisao', label: 'Precisão', unit: 'pts' }, { id: 'abates', label: 'Abates', unit: '' },
  { id: 'classe:guerreiro', label: 'Guerreiros', unit: 'nv' }, { id: 'classe:mago', label: 'Magos', unit: 'nv' }, { id: 'classe:arqueiro', label: 'Arqueiros', unit: 'nv' },
  { id: 'classe:assassino', label: 'Assassinos', unit: 'nv' }, { id: 'classe:guardiao', label: 'Guardiões', unit: 'nv' }, { id: 'classe:curandeiro', label: 'Curandeiros', unit: 'nv' },
];
const cache = new Map<string, { t: number; rows: Row[] }>();
/** Ranking do servidor (só nome, classe, nível e sigla da guilda). Guarda 30 s para não sobrecarregar o banco. */
export async function fetchBoard(board: string, lim = 10): Promise<Row[] | null> {
  if (!supabase) return null;
  const hit = cache.get(board + lim); if (hit && Date.now() - hit.t < 30_000) return hit.rows;
  const { data, error } = await supabase.rpc('leaderboard', { board, lim });
  if (error) return null;
  const rows = data as Row[]; cache.set(board + lim, { t: Date.now(), rows }); return rows;
}
export async function fetchGuilds(): Promise<{ mine: MyGuild | null; list: GuildRow[] } | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('guilds_overview');
  return error ? null : (data as { mine: MyGuild | null; list: GuildRow[] });
}
