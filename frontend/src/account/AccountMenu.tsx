import { useState } from 'react';
import { useUi } from '../store';
import { friendly, supabase } from './supabase';
import { Sheet } from './Birth';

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
      <Sheet c={character} />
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
