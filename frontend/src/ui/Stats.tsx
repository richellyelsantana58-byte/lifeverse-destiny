import { useState } from 'react';
import { STATS, STAT_IDS, MAX_PER_STAT, canSpend, effects, pointsLeft, pointsTotal, type Alloc, type StatId } from '@engine/stats';
import { supabase } from '../account/supabase';
import { useUi } from '../store';
import { Icon } from './icons';

/** Painel de pontos de atributo. Com conta, o servidor valida e grava; sem conta (demonstração) fica só nesta sessão. */
export function StatsPanel() {
  const character = useUi((s) => s.character), demo = useUi((s) => s.demoStats), set = useUi((s) => s.set);
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const level = character?.level ?? 1, alloc: Alloc = character ? (character.stats ?? {}) : demo, left = pointsLeft(level, alloc), fx = effects(alloc);
  const apply = (a: Alloc) => { if (character) set({ character: { ...character, stats: a as Record<string, number> } }); else set({ demoStats: a }); };
  const spend = async (id: StatId, n: number) => {
    n = Math.min(n, left, MAX_PER_STAT - (alloc[id] ?? 0));
    if (!canSpend(level, alloc, id, n) || busy) return;
    if (!character || !supabase) { apply({ ...alloc, [id]: (alloc[id] ?? 0) + n }); return; }
    setBusy(true); setMsg('');
    const { data, error } = await supabase.rpc('spend_stat', { stat: id, n });
    setBusy(false);
    if (error) setMsg('Não foi possível gastar o ponto: ' + error.message); else apply({ ...alloc, [id]: (data as Record<string, number>)[id] });
  };
  const reset = async () => {
    if (busy) return; setBusy(true); setMsg('');
    if (character && supabase) { const { error } = await supabase.rpc('reset_stats'); if (error) { setBusy(false); setMsg('Erro ao redistribuir: ' + error.message); return; } }
    setBusy(false); apply({});
  };
  return (
    <div className="stats">
      <div className="statshead"><span>Pontos disponíveis</span><b className={left > 0 ? 'has' : ''}>{left}</b><small>de {pointsTotal(level)} · +3 por nível</small></div>
      {STAT_IDS.map((id) => {
        const s = STATS[id], v = alloc[id] ?? 0;
        return (
          <div key={id} className="statrow" style={{ '--c': s.color } as React.CSSProperties}>
            <Icon name={s.icon} size={24} />
            <div className="meta"><b>{s.name} <em>{v}</em></b><small>{s.per}</small><div className="bar"><i style={{ width: `${(v / MAX_PER_STAT) * 100}%` }} /></div></div>
            <button disabled={left < 1 || v >= MAX_PER_STAT || busy} onClick={() => void spend(id, 1)}>+1</button>
            <button disabled={left < 5 || v + 5 > MAX_PER_STAT || busy} onClick={() => void spend(id, 5)}>+5</button>
          </div>
        );
      })}
      <small className="sum">Dano ×{fx.atk.toFixed(2)} · Redução +{Math.round(fx.armor * 100)}% · Vida +{fx.hp} · Regeneração {(fx.regen * 100).toFixed(1)}%/s · Energia {fx.energyMax} (+{fx.energyRegen.toFixed(1)}/s) · Velocidade ×{fx.speed.toFixed(2)} · Crítico {Math.round(fx.crit * 100)}%</small>
      {msg && <small className="err">{msg}</small>}
      <div className="row"><button onClick={() => void reset()} disabled={busy}>Redistribuir pontos (grátis por enquanto)</button></div>
    </div>
  );
}
