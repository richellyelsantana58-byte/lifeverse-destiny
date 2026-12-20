import { useEffect, useState } from 'react';
import { ARTS } from '@engine/haki';
import { TEACHINGS } from '@engine/teachings';
import { supabase } from '../account/supabase';
import { useUi } from '../store';

const MSG: Record<string, string> = { SALDO_INSUFICIENTE: 'Você não tem moedas suficientes.', PROVACAO_INCOMPLETA: 'A provação ainda não foi cumprida.', JA_APRENDEU: 'Você já aprendeu esta arte.' };

/** Aula com um mestre: pagar em moedas ou cumprir a provação. O servidor confere saldo e abates. */
export function TeachPanel() {
  const art = useUi((s) => s.teach), character = useUi((s) => s.character), set = useUi((s) => s.set);
  const [balance, setBalance] = useState<number | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (character && supabase) void supabase.rpc('wallet').then(({ data }) => { if (data) setBalance((data as { balance: number }).balance); }); }, [character]);
  if (!art) return null;
  const a = ARTS[art], t = TEACHINGS[art];
  if (!character || !supabase) return <div><b>{a.name}</b><p>{t.pitch}</p><small>No modo demonstração todas as artes já vêm liberadas para você testar. Entre com uma conta para aprender de verdade (por {t.price} moedas ou cumprindo a provação).</small></div>;
  const learned = (character.arts_learned ?? []).includes(art), have = character.kills?.[t.trial.kind] ?? 0;
  const learn = async (method: 'buy' | 'trial') => {
    setBusy(true); setMsg('');
    const { data, error } = await supabase!.rpc('learn_art', { art, method });
    setBusy(false);
    if (error) { setMsg(MSG[error.message.replace(/^.*?([A-Z_]{6,}).*$/s, '$1')] ?? error.message); return; }
    const r = data as { arts_learned: string[]; wallet: { balance: number } };
    set({ character: { ...character, arts_learned: r.arts_learned } }); setBalance(r.wallet.balance); setMsg(`Você aprendeu ${a.name}!`);
  };
  return (
    <div className="teach">
      <b>{a.name}</b><p>{t.pitch}</p><small>{a.blurb}</small>
      {learned ? <p className="ok">✔ Você já domina esta arte. Treine-a em combate para subir de nível (sem limite).</p> : <>
        <div className="opt"><div><b>Pagar a aula</b><small>{t.price} moedas {balance !== null && `· seu saldo: ${balance}`}</small></div><button disabled={busy || (balance !== null && balance < t.price)} onClick={() => void learn('buy')}>Pagar</button></div>
        <div className="opt"><div><b>Provação</b><small>Derrote {t.trial.n} {t.trial.label} ({Math.min(have, t.trial.n)}/{t.trial.n}). Abates anteriores já contam.</small></div><button disabled={busy || have < t.trial.n} onClick={() => void learn('trial')}>Concluir</button></div>
      </>}
      {msg && <small className="msg">{msg}</small>}
    </div>
  );
}
