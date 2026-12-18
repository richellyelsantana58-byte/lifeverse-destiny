import { useEffect, useState } from 'react';
import { Roulette, type Slice } from './Roulette';
import { friendly, supabase } from './supabase';
import { useUi } from '../store';
import { rankOrder, type PowerInfo } from '@engine/powers';

export const RANK_NAMES: Record<string, string> = { 'D-': 'Básico', D: 'Comum', C: 'Incomum', B: 'Raro', A: 'Épico', S: 'Lendário', SS: 'Mítico', SSS: 'Divino' };

/** Revela o poder já sorteado pelo servidor (uma vez por personagem). A animação só mostra o resultado. */
export function PowerReveal({ onDone }: { onDone: () => void }) {
  const [info, setInfo] = useState<PowerInfo | null>(null);
  const [slices, setSlices] = useState<Slice[]>([]);
  const [error, setError] = useState('');
  async function load() {
    setError('');
    const [{ data, error }, ranks] = await Promise.all([supabase!.rpc('draw_power'), supabase!.from('power_ranks').select('code, weight, color, name')]);
    if (error) return setError(friendly(error.message));
    const list = ((ranks.data ?? []) as { code: string; weight: number; color: string }[]).filter((r) => r.weight > 0).sort((a, b) => rankOrder.indexOf(a.code) - rankOrder.indexOf(b.code));
    setSlices(list.map((r) => ({ kind: `${r.code} · ${RANK_NAMES[r.code] ?? ''}`, weight: Number(r.weight), color: r.color })));
    setInfo(data as PowerInfo);
  }
  useEffect(() => { void load(); }, []);
  if (error) return <div className="loading">{error}<button onClick={load}>Tentar de novo</button></div>;
  if (!info?.power || !info.rank || !slices.length) return <div className="loading">O destino escolhe o seu poder…</div>;
  const idx = Math.max(0, slices.findIndex((s) => s.kind.startsWith(`${info.rank!.code} ·`)));
  return <Roulette slices={slices} result={idx} title="Roleta dos Poderes" label="Roleta dos poderes"
    note="Seu poder é permanente. Ele evolui com a maestria, usando-o em combate."
    reveals={[['Rank', `${info.rank.code} · ${info.rank.name}`], ['Poder', info.power.name], ['Elemento', info.power.element], ['Habilidades', `${info.abilities?.length ?? 0} (liberam por maestria)`]]}
    onDone={() => { useUi.getState().set({ power: info }); onDone(); }} />;
}

export function PowerPanel() {
  const p = useUi((s) => s.power);
  if (!p?.power) return <p>Você ainda não tem um poder.</p>;
  return (
    <div className="powerpanel">
      <b style={{ color: p.rank?.color }}>{p.rank?.code} · {p.rank?.name}</b>
      <h3 style={{ margin: '2px 0' }}>{p.power.name}</h3>
      <small>{p.power.description} Elemento: {p.power.element}.</small>
      <small>Maestria {p.mastery}/30 · {p.mastery_xp} XP de maestria (cresce ao vencer inimigos)</small>
      <ul>{(p.abilities ?? []).map((a) => { const open = a.unlock_mastery <= (p.mastery ?? 1);
        return <li key={a.name} style={{ opacity: open ? 1 : 0.45 }}><span>{open ? '' : '🔒 '}{a.name}</span><small>{{ ability: 'Habilidade', evolution: 'Evolução', transformation: 'Transformação', ultimate: 'Suprema' }[a.form]} · maestria {a.unlock_mastery}</small></li>; })}</ul>
    </div>
  );
}
