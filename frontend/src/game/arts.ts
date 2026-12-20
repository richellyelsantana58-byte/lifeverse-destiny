import { artLevel, ART_IDS, type ArtId } from '@engine/haki';
import { useUi } from '../store';
import { supabase } from '../account/supabase';

/** Níveis atuais das artes (0 = bloqueada). Sem conta (demonstração) todas começam no nível 3 para experimentar. */
export function artLevels(): Record<ArtId, number> {
  const { character } = useUi.getState();
  const out = {} as Record<ArtId, number>;
  for (const id of ART_IDS) out[id] = character ? ((character.arts_learned ?? []).includes(id) ? artLevel(Number((character.haki ?? {})[id] ?? 0)) : 0) : 3;
  return out;
}

const lastTrain: Partial<Record<ArtId, number>> = {};
/** Pede ao servidor XP de maestria da arte (o servidor limita a frequência e valida o nível). */
export function trainArt(id: ArtId) {
  const { character } = useUi.getState(), now = performance.now();
  if (!supabase || !character || now - (lastTrain[id] ?? -1e9) < 8500) return;
  lastTrain[id] = now;
  void supabase.rpc('train_haki', { kind: id }).then(({ data, error }) => {
    if (error || !data) return;
    const c = useUi.getState().character; if (c) useUi.getState().set({ character: { ...c, haki: data as Record<string, number> } });
  });
}
