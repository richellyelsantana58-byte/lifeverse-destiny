import { useCallback, useEffect, useState } from 'react';
import { friendly, supabase } from './supabase';
import { rankOrder } from '@engine/powers';
import { Audit, Guilds, Overview as Dashboard, Players, World, type Call } from './AdminWorld';

const TABS = [['geral', 'Visão geral'], ['jogadores', 'Jogadores'], ['mundo', 'Mundo'], ['poderes', 'Poderes'], ['guildas', 'Guildas'], ['auditoria', 'Auditoria']] as const;

interface Row { id: number; name: string; rank: string; element: string; active: boolean; weight: number; event_id: string | null; series: string | null; archetype: string | null; holders: number }
interface Overview { ranks: { code: string; name: string; weight: number }[]; powers: Row[]; draws: { created_at: string; rank: string; power: string; roll: number; character: string }[]; players: number }
export const ADMIN_EMAIL = 'srichellyel@gmail.com';

function Mfa({ onOk }: { onOk: () => void }) {
  const [qr, setQr] = useState(''); const [fid, setFid] = useState(''); const [code, setCode] = useState(''); const [msg, setMsg] = useState('');
  const [factors, setFactors] = useState<{ id: string; status: string }[] | null>(null);
  useEffect(() => { void supabase!.auth.mfa.listFactors().then(({ data }) => setFactors((data?.totp ?? []) as { id: string; status: string }[])); }, []);
  async function enroll() {
    const { data, error } = await supabase!.auth.mfa.enroll({ factorType: 'totp' });
    if (error) return setMsg(error.message);
    setFid(data.id); setQr(data.totp.qr_code);
  }
  async function verify(id: string) {
    const ch = await supabase!.auth.mfa.challenge({ factorId: id });
    if (ch.error) return setMsg(ch.error.message);
    const v = await supabase!.auth.mfa.verify({ factorId: id, challengeId: ch.data.id, code });
    if (v.error) return setMsg('Código inválido.');
    onOk();
  }
  const verified = factors?.find((f) => f.status === 'verified');
  return (
    <div className="mfa">
      <p>As ações de administrador exigem verificação em duas etapas (2FA).</p>
      {verified ? <><input inputMode="numeric" placeholder="Código do app autenticador" value={code} onChange={(e) => setCode(e.target.value)} /><button onClick={() => verify(verified.id)}>Confirmar</button></>
        : fid ? <><div dangerouslySetInnerHTML={{ __html: qr }} style={{ background: '#fff', padding: 6, width: 170 }} /><input inputMode="numeric" placeholder="Código de 6 dígitos" value={code} onChange={(e) => setCode(e.target.value)} /><button onClick={() => verify(fid)}>Ativar 2FA</button></>
        : <button onClick={enroll}>Ativar 2FA (app autenticador)</button>}
      {msg && <p className="msg">{msg}</p>}
    </div>
  );
}

export function AdminPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [need2fa, setNeed2fa] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ name: '', description: '', rank: 'D', element: 'físico', color: '#ffffff', series: '', kind: 'bolt', event_id: '' });
  const call = useCallback(async (fn: string, args?: Record<string, unknown>) => {
    const { data, error } = await supabase!.rpc(fn, args);
    if (error) { if (/SEM_PERMISSAO/.test(error.message)) setNeed2fa(true); else setMsg(friendly(error.message)); return null; }
    setMsg(''); return data;
  }, []);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('geral');
  const run = useCallback<Call>(async (fn, args) => {
    const { data, error } = await supabase!.rpc(fn, args);
    if (error) { if (/SEM_PERMISSAO/.test(error.message)) setNeed2fa(true); else setMsg(friendly(error.message)); return { ok: false, data: null }; }
    setMsg(''); return { ok: true, data };
  }, []);
  const load = useCallback(async () => { const d = await call('admin_overview'); if (d) { setNeed2fa(false); setData(d as Overview); } }, [call]);
  useEffect(() => { void load(); }, [load]);
  if (need2fa) return <Mfa onOk={async () => { await supabase!.auth.refreshSession(); void load(); }} />;
  if (!data) return <p>{msg || 'Carregando painel…'}</p>;
  const act = async (fn: string, args: Record<string, unknown>) => { if (await call(fn, args) !== null || true) void load(); };
  return (
    <div className="admin">
      <div className="tabs">{TABS.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setMsg(''); setTab(id); if (id === 'poderes') void load(); }}>{label}</button>)}</div>
      {msg && <p className="msg">{msg}</p>}
      {tab === 'geral' && <Dashboard call={run} />}
      {tab === 'jogadores' && <Players call={run} />}
      {tab === 'mundo' && <World call={run} />}
      {tab === 'guildas' && <Guilds call={run} />}
      {tab === 'auditoria' && <Audit call={run} />}
      {tab === 'poderes' && <>
      <b>Probabilidade dos ranks (peso)</b>
      <div className="row">{data.ranks.map((r) => <label key={r.code}>{r.code}<input type="number" min={0} max={100} step={0.5} defaultValue={r.weight} style={{ width: 56 }}
        onBlur={(e) => { if (Number(e.target.value) !== Number(r.weight)) void act('admin_set_rank_weight', { code: r.code, weight: Number(e.target.value) }); }} /></label>)}</div>
      <b>Novo poder</b>
      <div className="row">
        <input placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input placeholder="Obra/grupo (inspiração)" value={form.series} onChange={(e) => setForm({ ...form, series: e.target.value })} />
        <select value={form.rank} onChange={(e) => setForm({ ...form, rank: e.target.value })}>{rankOrder.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{['melee', 'bolt', 'nova', 'volley', 'heal'].map((r) => <option key={r}>{r}</option>)}</select>
        <input placeholder="Elemento" value={form.element} onChange={(e) => setForm({ ...form, element: e.target.value })} style={{ width: 90 }} />
        <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
        <input placeholder="Evento (opcional)" value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })} style={{ width: 120 }} />
        <button disabled={!form.name || !form.description} onClick={async () => { if (await call('admin_upsert_power', { p: form }) !== null) { setForm({ ...form, name: '', description: '' }); void load(); } }}>Criar</button>
      </div>
      <b>Catálogo</b>
      <table><thead><tr><th>Poder</th><th>Rank</th><th>Peso</th><th>Donos</th><th /></tr></thead><tbody>
        {data.powers.map((p) => <tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}>
          <td>{p.name}<small> {p.series ?? ''}{p.event_id ? ` · evento ${p.event_id}` : ''}</small></td>
          <td><select value={p.rank} onChange={(e) => void act('admin_set_power', { id: p.id, rank: e.target.value })}>{rankOrder.map((r) => <option key={r}>{r}</option>)}</select></td>
          <td><input type="number" min={0} step={0.5} defaultValue={p.weight} style={{ width: 52 }} onBlur={(e) => { if (Number(e.target.value) !== Number(p.weight)) void act('admin_set_power', { id: p.id, weight: Number(e.target.value) }); }} /></td>
          <td>{p.holders}</td>
          <td><button onClick={() => void act('admin_set_power', { id: p.id, active: !p.active })}>{p.active ? 'Desativar' : 'Ativar'}</button>
            <button disabled={p.holders > 0} onClick={() => { if (confirm(`Apagar ${p.name}?`)) void act('admin_delete_power', { id: p.id }); }}>Apagar</button></td></tr>)}
      </tbody></table>
      <b>Últimos sorteios</b>
      <ul>{data.draws.map((d, i) => <li key={i}><span>{d.character}</span><small>{d.rank} · {d.power}</small></li>)}</ul>
      </>}
    </div>
  );
}
