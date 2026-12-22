import { useCallback, useEffect, useState } from 'react';
import { CLASSES, type ClassId } from '@engine/classes';

export type Call = (fn: string, args?: Record<string, unknown>) => Promise<{ ok: boolean; data: unknown }>;
const fmt = (n: unknown) => Number(n ?? 0).toLocaleString('pt-BR');
const cls = (c: string | null) => (c && CLASSES[c as ClassId]?.name) || 'sem classe';
const when = (s: string) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

interface Dash { players: number; alive: number; dead: number; banned: number; max_level: number; avg_level: number; coins: number; guilds: number; powers: number; new_24h: number; by_class: Record<string, number>;
  settings: { permadeath?: boolean; reroll_price?: number; reroll_min_days?: number; xp_mult?: number; announcement?: string }; world: { day: number; hour: number; meteor_force: { until: string } | null } }

function useDash(call: Call) {
  const [d, setD] = useState<Dash | null>(null);
  const load = useCallback(async () => { const r = await call('admin_dashboard'); if (r.ok) setD(r.data as Dash); }, [call]);
  useEffect(() => { void load(); }, [load]);
  return { d, load };
}

export function Overview({ call }: { call: Call }) {
  const { d, load } = useDash(call);
  if (!d) return <p>Carregando…</p>;
  const cards: [string, string][] = [['Personagens', fmt(d.players)], ['Vivos', fmt(d.alive)], ['Mortos', fmt(d.dead)], ['Banidos', fmt(d.banned)], ['Novos em 24h', fmt(d.new_24h)],
    ['Maior nível', fmt(d.max_level)], ['Nível médio', fmt(d.avg_level)], ['Guildas', fmt(d.guilds)], ['Poderes ativos', fmt(d.powers)], ['Saldo do livro-caixa', fmt(d.coins)], ['Dia do mundo', fmt(d.world.day)], ['Hora do mundo', `${Math.floor(d.world.hour)}h`]];
  return (
    <>
      <div className="cards">{cards.map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
      <b>Vivos por classe</b>
      <ul>{Object.entries(d.by_class).map(([k, v]) => <li key={k}><span>{cls(k)}</span><b>{fmt(v)}</b></li>)}</ul>
      <button onClick={() => void load()}>Atualizar</button>
    </>
  );
}

export function World({ call }: { call: Call }) {
  const { d, load } = useDash(call);
  const [ann, setAnn] = useState<string | null>(null);
  if (!d) return <p>Carregando…</p>;
  const s = d.settings;
  const set = async (k: string, v: unknown) => { await call('admin_set_setting', { k, v }); void load(); };
  const num = (k: 'xp_mult' | 'reroll_price' | 'reroll_min_days', label: string, def: number) => (
    <label>{label}<input type="number" min={0} key={k + s[k]} defaultValue={s[k] ?? def} onBlur={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && v !== (s[k] ?? def)) void set(k, v); }} /></label>
  );
  return (
    <>
      <b>Evento do meteoro</b>
      <small>{d.world.meteor_force ? `Forçado, ativo até ${when(d.world.meteor_force.until)}` : 'Nenhum evento forçado. O normal cai a cada 100 dias.'}</small>
      <div className="row">{[10, 30, 60].map((m) => <button key={m} onClick={async () => { await call('admin_force_meteor', { minutes: m }); void load(); }}>Soltar meteoro ({m} min)</button>)}
        <button onClick={async () => { await call('admin_force_meteor', { minutes: 0 }); void load(); }}>Cancelar evento forçado</button></div>
      <b>Anúncio para todos os jogadores</b>
      <div className="row"><input className="grow" maxLength={200} value={ann ?? s.announcement ?? ''} onChange={(e) => setAnn(e.target.value)} placeholder="Ex.: Manutenção às 22h" />
        <button onClick={() => void set('announcement', ann ?? s.announcement ?? '')}>Publicar</button><button onClick={() => { setAnn(''); void set('announcement', ''); }}>Limpar</button></div>
      <b>Regras do jogo</b>
      <div className="row">{num('xp_mult', 'Multiplicador de XP (0 a 100)', 1)}{num('reroll_price', 'Preço para renascer', 1000000)}{num('reroll_min_days', 'Dias mínimos para renascer', 30)}
        <label>Morte permanente<input type="checkbox" checked={!!s.permadeath} onChange={(e) => void set('permadeath', e.target.checked)} /></label></div>
    </>
  );
}

interface PlayerRow { id: string; name: string; class: string | null; level: number; alive: boolean; banned: boolean; balance: number }
interface Detail { character: { id: string; first_name: string; surname: string; char_class: string | null; level: number; xp: number; bonus_points: number; banned: boolean; ban_reason: string | null; died_at: string | null; died_cause: string | null };
  state: { balance: number; inventory: Record<string, number> }; power: { id: number; name: string; rank: string } | null; guild: { name: string; tag: string } | null; ledger: { amount: number; reason: string; created_at: string }[] }
interface PowerOpt { id: number; name: string; rank: string }

function Editor({ id, call, onChange, onBack }: { id: string; call: Call; onChange: () => void; onBack: () => void }) {
  const [p, setP] = useState<Detail | null>(null), [powers, setPowers] = useState<PowerOpt[]>([]);
  const [level, setLevel] = useState(''), [points, setPoints] = useState(''), [coins, setCoins] = useState(''), [item, setItem] = useState('Essência'), [qty, setQty] = useState('1'), [pid, setPid] = useState('');
  const load = useCallback(async () => { const r = await call('admin_player', { cid: id }); if (r.ok) setP(r.data as Detail); }, [call, id]);
  useEffect(() => { void load(); void call('admin_overview').then((r) => { if (r.ok) setPowers((r.data as { powers: PowerOpt[] }).powers); }); }, [load, call]);
  if (!p) return <><button onClick={onBack}>← Voltar</button><p>Carregando…</p></>;
  const c = p.character;
  const run = async (fn: string, args: Record<string, unknown>) => { await call(fn, args); await load(); onChange(); };
  const patch = (v: Record<string, unknown>) => run('admin_set_player', { cid: id, patch: v });
  return (
    <>
      <button onClick={onBack}>← Voltar</button>
      <b>{c.first_name} {c.surname} {p.guild ? `[${p.guild.tag}]` : ''}</b>
      <small>{cls(c.char_class)} · nível {fmt(c.level)} · {fmt(c.xp)} XP · {fmt(c.bonus_points)} pontos bônus · {fmt(p.state.balance)} moedas · poder: {p.power ? `${p.power.name} (${p.power.rank})` : 'nenhum'}
        {c.died_at ? ` · MORTO (${c.died_cause ?? '?'})` : ''}{c.banned ? ` · BANIDO (${c.ban_reason || 'sem motivo'})` : ''}</small>
      <div className="row"><input type="number" min={1} placeholder="Novo nível" value={level} onChange={(e) => setLevel(e.target.value)} /><button disabled={!level} onClick={() => void patch({ level: Number(level) })}>Definir nível</button>
        <input type="number" min={0} placeholder="Pontos bônus" value={points} onChange={(e) => setPoints(e.target.value)} /><button disabled={points === ''} onClick={() => void patch({ bonus_points: Number(points) })}>Definir pontos</button>
        <button onClick={() => void patch({ reset_stats: true })}>Zerar atributos</button></div>
      <div className="row"><label>Classe<select value={c.char_class ?? ''} onChange={(e) => void patch({ class: e.target.value })}><option value="" disabled>sem classe</option>{Object.entries(CLASSES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label></div>
      <div className="row"><input type="number" placeholder="Moedas (negativo tira)" value={coins} onChange={(e) => setCoins(e.target.value)} /><button disabled={!Number(coins)} onClick={() => { void run('admin_give_coins', { cid: id, amount: Math.trunc(Number(coins)) }); setCoins(''); }}>Dar/tirar moedas</button></div>
      <div className="row"><input placeholder="Item" maxLength={40} value={item} onChange={(e) => setItem(e.target.value)} /><input type="number" placeholder="Qtd" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: 70 }} />
        <button disabled={!item.trim() || !Number(qty)} onClick={() => void run('admin_give_item', { cid: id, item, qty: Math.trunc(Number(qty)) })}>Dar/tirar item</button></div>
      <small>Inventário: {Object.entries(p.state.inventory).map(([k, v]) => `${k} ×${v}`).join(', ') || 'vazio'}</small>
      <div className="row"><select value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Escolher poder…</option>{powers.map((x) => <option key={x.id} value={x.id}>{x.rank} · {x.name}</option>)}</select>
        <button disabled={!pid} onClick={() => void run('admin_give_power', { cid: id, pid: Number(pid) })}>Dar poder (troca o atual)</button></div>
      <div className="row danger">
        {c.banned ? <button onClick={() => void patch({ banned: false })}>Desbanir</button>
          : <button onClick={() => { const r = prompt('Motivo do banimento:'); if (r !== null) void patch({ banned: true, ban_reason: r }); }}>Banir</button>}
        {c.died_at ? <button onClick={() => void patch({ revive: true })}>Reviver</button>
          : <button onClick={() => { if (confirm(`Matar ${c.first_name} permanentemente?`)) void patch({ kill: true }); }}>Matar</button>}
      </div>
      <b>Últimas movimentações</b>
      <ul>{p.ledger.map((l, i) => <li key={i}><span>{l.reason} <small>{when(l.created_at)}</small></span><b>{fmt(l.amount)}</b></li>)}</ul>
    </>
  );
}

export function Players({ call }: { call: Call }) {
  const [q, setQ] = useState(''), [rows, setRows] = useState<PlayerRow[]>([]), [sel, setSel] = useState<string | null>(null), [page, setPage] = useState(0);
  const load = useCallback(async () => { const r = await call('admin_players', { q, lim: 30, off: page * 30 }); if (r.ok) setRows(r.data as PlayerRow[]); }, [call, q, page]);
  useEffect(() => { const t = setTimeout(() => void load(), 300); return () => clearTimeout(t); }, [load]);
  if (sel) return <Editor id={sel} call={call} onChange={() => void load()} onBack={() => setSel(null)} />;
  return (
    <>
      <input placeholder="Buscar por nome" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      <ul>{rows.map((r) => <li key={r.id}><span>{r.name} <small>{cls(r.class)} · nv {fmt(r.level)} · {fmt(r.balance)} moedas{r.alive ? '' : ' · morto'}{r.banned ? ' · BANIDO' : ''}</small></span><button onClick={() => setSel(r.id)}>Gerenciar</button></li>)}</ul>
      {!rows.length && <small>Nenhum jogador encontrado.</small>}
      <div className="row"><button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button><small>Página {page + 1}</small><button disabled={rows.length < 30} onClick={() => setPage(page + 1)}>Próxima</button></div>
    </>
  );
}

export function Guilds({ call }: { call: Call }) {
  const [rows, setRows] = useState<{ id: number; name: string; tag: string; members: number }[]>([]);
  const load = useCallback(async () => { const r = await call('admin_guilds'); if (r.ok) setRows(r.data as typeof rows); }, [call]);
  useEffect(() => { void load(); }, [load]);
  return rows.length ? <ul>{rows.map((g) => <li key={g.id}><span>[{g.tag}] {g.name} <small>{g.members} membros</small></span>
    <button onClick={async () => { if (confirm(`Apagar a guilda ${g.name}?`)) { await call('admin_delete_guild', { gid: g.id }); void load(); } }}>Apagar</button></li>)}</ul> : <small>Nenhuma guilda ainda.</small>;
}

export function Audit({ call }: { call: Call }) {
  const [rows, setRows] = useState<{ at: string; action: string; detail: unknown }[]>([]);
  useEffect(() => { void call('admin_audit', { lim: 80 }).then((r) => { if (r.ok) setRows(r.data as typeof rows); }); }, [call]);
  return rows.length ? <ul>{rows.map((a, i) => <li key={i}><span>{a.action} <small>{JSON.stringify(a.detail)}</small></span><small>{when(a.at)}</small></li>)}</ul> : <small>Nenhuma ação registrada.</small>;
}
