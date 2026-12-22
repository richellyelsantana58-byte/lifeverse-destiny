import { useEffect } from 'react';
import { supabase } from '../account/supabase';
import { useUi, worldClock } from '../store';

/** A cada 30 s busca no servidor o que o administrador mudou no mundo (anúncio e meteoro forçado). */
export function WorldSync() {
  const logged = useUi((s) => !!s.character);
  useEffect(() => {
    if (!logged || !supabase) return;
    let off = false;
    const pull = async () => {
      const { data, error } = await supabase!.rpc('world_info');
      if (off || error || !data) return;
      const w = data as { announcement: string; meteor_force: { event: string; until: string } | null };
      worldClock.force = w.meteor_force ? { event: w.meteor_force.event, until: Date.parse(w.meteor_force.until) } : null;
      useUi.getState().set({ announcement: w.announcement });
    };
    void pull(); const t = setInterval(() => void pull(), 30_000);
    return () => { off = true; clearInterval(t); };
  }, [logged]);
  return null;
}

export function Banned() {
  const c = useUi((s) => s.character);
  if (!c?.banned) return null;
  return <div className="bannedscreen"><h2>Conta suspensa</h2><p>{c.ban_reason || 'Fale com o administrador do jogo.'}</p><button onClick={() => void supabase?.auth.signOut().then(() => location.reload())}>Sair</button></div>;
}
