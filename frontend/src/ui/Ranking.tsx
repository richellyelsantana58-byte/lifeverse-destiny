import { useEffect, useState } from 'react';
import { supabase, friendly } from '../account/supabase';
import { CLASSES, type ClassId } from '@engine/classes';
import { useUi } from '../store';
import { BOARDS, fetchBoard, fetchGuilds, type GuildRow, type MyGuild, type Row } from './ranking';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const cls = (c: string | null) => (c && CLASSES[c as ClassId]?.name) || '';

/** Placas de ranking: quem é o mais forte em cada coisa. Os dados vêm do servidor. */
export function RankingPanel() {
  const character = useUi((s) => s.character);
  const [board, setBoard] = useState('nivel'), [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    if (!character) return; let off = false; setRows(null); setErr('');
    void fetchBoard(board, 20).then((r) => { if (off) return; if (r) setRows(r); else setErr('Não foi possível carregar a placa agora.'); });
    return () => { off = true; };
  }, [board, character]);
  if (!character) return <p>Entre numa conta para ver os rankings. Na demonstração não há outros jogadores reais.</p>;
  const b = BOARDS.find((x) => x.id === board)!;
  return (
    <div className="rank">
      <div className="tabs">{BOARDS.map((x) => <button key={x.id} className={x.id === board ? 'on' : ''} onClick={() => setBoard(x.id)}>{x.label}</button>)}</div>
      {err && <small className="err">{err}</small>}
      {!rows && !err && <small>Carregando…</small>}
      {rows && !rows.length && <small>Ninguém nesta placa ainda. Seja o primeiro!</small>}
      {rows && <ol>{rows.map((r) => <li key={r.rank + r.name}><b>#{r.rank}</b><span>{r.guild ? `[${r.guild}] ` : ''}{r.name} <small>{cls(r.class)} · nv {fmt(r.level)}</small></span><em>{fmt(r.value)} {b.unit}</em></li>)}</ol>}
      <small>Atualiza a cada 30 s. Só aparecem personagens vivos; quem morre sai da placa.</small>
    </div>
  );
}

export function GuildPanel() {
  const character = useUi((s) => s.character);
  const [data, setData] = useState<{ mine: MyGuild | null; list: GuildRow[] } | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const [name, setName] = useState(''), [tag, setTag] = useState('');
  const load = () => void fetchGuilds().then((d) => (d ? setData(d) : setMsg('Não foi possível carregar as guildas.')));
  useEffect(() => { if (character) load(); }, [character]);
  if (!character || !supabase) return <p>Entre numa conta para criar ou entrar numa guilda.</p>;
  const call = async (fn: string, args?: Record<string, unknown>) => {
    setBusy(true); setMsg(''); const { error } = await supabase!.rpc(fn, args); setBusy(false);
    if (error) setMsg(({ SALDO_INSUFICIENTE: 'Você precisa de 2000 moedas para fundar uma guilda.', JA_EM_GUILDA: 'Você já está em uma guilda.', GUILDA_CHEIA: 'Essa guilda está cheia (30).', NOME_OU_SIGLA_EM_USO: 'Nome ou sigla já em uso.', NOME_OU_SIGLA_INVALIDO: 'Nome de 3 a 24 letras; sigla de 2 a 4 letras/números.' } as Record<string, string>)[error.message.replace(/^.*?([A-Z_]{6,}).*$/s, '$1')] ?? friendly(error.message));
    load();
  };
  return (
    <div className="guild">
      {msg && <small className="err">{msg}</small>}
      {data?.mine ? (
        <>
          <b>[{data.mine.tag}] {data.mine.name} {data.mine.leader && '👑'}</b>
          <ul>{data.mine.members.map((m) => <li key={m.name}><span>{m.name} <small>{cls(m.class)}</small></span><b>nv {fmt(m.level)}</b></li>)}</ul>
          <button disabled={busy} onClick={() => void call('leave_guild')}>Sair da guilda</button>
        </>
      ) : (
        <>
          <b>Fundar uma guilda (2000 moedas)</b>
          <div className="row"><input placeholder="Nome (3 a 24)" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /><input placeholder="SIGLA" maxLength={4} style={{ maxWidth: 70 }} value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} /></div>
          <button disabled={busy || name.trim().length < 3 || tag.length < 2} onClick={() => void call('create_guild', { gname: name, gtag: tag })}>Fundar</button>
        </>
      )}
      <b>Guildas (por poder = soma dos níveis)</b>
      {data && !data.list.length && <small>Nenhuma guilda ainda.</small>}
      <ul>{data?.list.map((g, i) => <li key={g.id}><span>#{i + 1} [{g.tag}] {g.name} <small>{g.members} membros</small></span><b>{fmt(g.power)}</b>
        {!data.mine && <button disabled={busy} onClick={() => void call('join_guild', { gid: g.id })}>Entrar</button>}</li>)}</ul>
    </div>
  );
}
