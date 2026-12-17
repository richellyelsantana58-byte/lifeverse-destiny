import { useState } from 'react';
import { useUi } from '../store';
import { friendly, supabase } from './supabase';
import { Sheet } from './Birth';
import { CLASSES, unlockedSkills, xpForLevel } from '@engine/classes';
import { QUESTS, questProgress } from '@engine/quests';
import type { Character } from './supabase';

export function AccountMenu() {
  const character = useUi((s) => s.character);
  const set = useUi((s) => s.set);
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  if (!supabase || !character) return <><p>Visitante: nada é salvo nesta versão sem conta.</p><button onClick={() => set({ editing: true, panel: null })}>Mudar aparência</button></>;
  async function remove() {
    const { error } = await supabase!.rpc('delete_my_account');
    if (error) return setError(friendly(error.message));
    await supabase!.auth.signOut({ scope: 'local' });
  }
  return (
    <>
      <b>{character.first_name} {character.surname}</b>
      <button onClick={() => set({ editing: true, panel: null })}>Mudar aparência</button>
      <Progress c={character} />
      <div className="quests"><b>Missões</b>{QUESTS.map((q) => { const p = questProgress(character.quests, q.id); return (
        <div key={q.id} className={p.done ? 'done' : ''}><span>{p.done ? '✓ ' : ''}{q.title}: {q.text}</span><small>{Math.min(p.n, q.target)}/{q.target} · +{q.xp} XP</small></div>); })}</div>
      <Sheet c={character} />
      {character.siblings.length > 0 && <small>Irmãos: {character.siblings.map((s) => `${s.nome} (${s.idade_relativa})`).join(', ')}</small>}
      <div className="row">
        <button onClick={() => set({ doc: 'cookies' })}>Cookies</button>
        <button onClick={() => set({ doc: 'privacy' })}>Privacidade</button>
        <button onClick={() => supabase!.auth.signOut()}>Sair</button>
      </div>
      <details>
        <summary>Excluir conta</summary>
        <p>Não dá para desfazer, e este e-mail não poderá nascer de novo. Digite EXCLUIR.</p>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Digite EXCLUIR" />
        <button disabled={confirm !== 'EXCLUIR'} onClick={remove}>Excluir definitivamente</button>
        {error && <p className="msg">{error}</p>}
      </details>
    </>
  );
}

function Progress({ c }: { c: Character }) {
  const set = useUi((s) => s.set);
  const [error, setError] = useState('');
  const cls = c.char_class ? CLASSES[c.char_class] : null;
  if (!cls || !c.char_class) return null;
  async function train() {
    const { data, error } = await supabase!.rpc('train');
    if (error) return setError(friendly(error.message));
    setError(''); set({ character: data as Character });
  }
  const need = xpForLevel(c.level);
  return (
    <div className="progress">
      <b>{cls.name} · nível {c.level}</b><small>{cls.focus}</small>
      <div className="bar"><i style={{ width: `${Math.min(100, (c.xp / need) * 100)}%` }} /></div>
      <small>{c.xp} / {need} XP · Habilidades: {unlockedSkills(c.char_class, c.level).join(', ')}</small>
      <button onClick={train}>Treinar</button>
      {error && <p className="msg">{error}</p>}
    </div>
  );
}
