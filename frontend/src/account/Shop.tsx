import { useCallback, useEffect, useState } from 'react';
import { friendly, supabase } from './supabase';
import { useUi } from '../store';
import { REROLL_PRICE, REROLL_COOLDOWN_DAYS } from '@engine/rules';
import { ESSENCE_PRICE, ITEMS, JOBS, SALARY_COOLDOWN_S, netSalary, type Equipment, type ItemId, type JobId } from '@engine/economy';

export interface Wallet { balance: number; inventory: Record<string, number>; equipment: Equipment; job: JobId | null; last_salary_at: string | null }
const fmt = (n: number) => n.toLocaleString('pt-BR');

export function Shop() {
  const wallet = useUi((s) => s.wallet), level = useUi((s) => s.character?.level ?? 1), set = useUi((s) => s.set);
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const call = useCallback(async (fn: string, args?: Record<string, unknown>) => {
    if (!supabase) return;
    setBusy(true); setMsg('');
    const { data, error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error) return setMsg(friendly(error.message));
    const w = data as Wallet; set({ wallet: w, inventory: w.inventory });
  }, [set]);
  useEffect(() => { void call('wallet'); }, [call]);
  if (!supabase) return <p>A loja precisa de conta (modo visitante não salva nada).</p>;
  if (!wallet) return <p>{msg || 'Abrindo a loja…'}</p>;
  const left = wallet.last_salary_at ? Math.max(0, Math.ceil(SALARY_COOLDOWN_S - (now - new Date(wallet.last_salary_at).getTime()) / 1000)) : 0;
  const essence = wallet.inventory['Essência'] ?? 0;
  return (
    <div className="shop">
      <b>💰 {fmt(wallet.balance)} moedas <small>(fictícias, sem valor real)</small></b>
      {msg && <p className="msg" role="alert">{msg}</p>}
      <b>Equipamentos</b>
      <ul>{(Object.entries(ITEMS) as [ItemId, (typeof ITEMS)[ItemId]][]).map(([name, it]) => {
        const owned = (wallet.inventory[name] ?? 0) > 0, worn = wallet.equipment?.[it.slot] === name;
        return <li key={name}><span>{name}<small> {it.slot === 'weapon' ? `dano ×${it.atk}` : `defesa ${Math.round(it.def * 100)}%`}</small></span>
          {worn ? <b>Equipado</b> : owned ? <button disabled={busy} onClick={() => call('equip_item', { item: name })}>Equipar</button>
            : <button disabled={busy || wallet.balance < it.price} onClick={() => call('buy_item', { item: name })}>{fmt(it.price)}</button>}</li>;
      })}</ul>
      <b>Essência</b>
      <div className="row"><span>Você tem {essence} · vale {ESSENCE_PRICE} cada</span>
        <button disabled={busy || essence < 1} onClick={() => call('sell_essence', { n: 1 })}>Vender 1</button>
        <button disabled={busy || essence < 1} onClick={() => call('sell_essence', { n: essence })}>Vender tudo</button></div>
      <b>Emprego</b>
      <ul>{(Object.entries(JOBS) as [JobId, (typeof JOBS)[JobId]][]).map(([id, j]) => (
        <li key={id}><span>{j.name}<small> {j.salary}/5min (líquido {netSalary(j.salary)}) · nível {j.minLevel}</small></span>
          {wallet.job === id ? <b>Atual</b> : <button disabled={busy || level < j.minLevel} onClick={() => call('take_job', { job: id })}>{level < j.minLevel ? `nível ${j.minLevel}` : 'Aceitar'}</button>}</li>))}</ul>
      <b>Renascimento</b>
      <small>Uma nova roleta só vem com a morte ou pagando {fmt(REROLL_PRICE)} moedas, depois de {REROLL_COOLDOWN_DAYS} dias de vida. O personagem atual termina.</small>
      <button disabled={busy || wallet.balance < REROLL_PRICE} onClick={async () => { if (confirm('Isso encerra este personagem para sempre. Continuar?')) { setBusy(true); const { data, error } = await supabase!.rpc('rebirth_by_payment'); setBusy(false); if (error) setMsg(friendly(error.message)); else set({ dead: data as { name: string; level: number } }); } }}>Renascer pagando</button>
      {wallet.job && <button disabled={busy || left > 0} onClick={() => call('claim_salary')}>{left > 0 ? `Salário em ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Receber salário'}</button>}
    </div>
  );
}
