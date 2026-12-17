import { useState, type FormEvent } from 'react';
import { friendly, supabase } from './supabase';
import type { Doc } from './Legal';
import { HeroStage } from './HeroStage';

export type Mode = 'login' | 'signup' | 'recover' | 'reset';
const TITLE: Record<Mode, string> = { login: 'Entrar', signup: 'Criar conta', recover: 'Recuperar senha', reset: 'Nova senha' };

export function AuthScreen({ initial = 'login', onDoc, onReset }: { initial?: Mode; onDoc: (d: Doc) => void; onReset?: () => void }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const go = (m: Mode) => { setMode(m); setMessage(''); setPassword(''); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === 'signup' && !accept) return setMessage('Para criar a conta, aceite os termos e confirme sua idade.');
    setBusy(true); setMessage('');
    const auth = supabase!.auth, redirect = window.location.origin;
    try {
      if (mode === 'login') { const { error } = await auth.signInWithPassword({ email, password }); if (error) throw error; }
      if (mode === 'signup') {
        const { error } = await auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
        if (error) throw error;
        setMessage('Se o e-mail for novo, enviamos um link de confirmação. Abra-o neste aparelho.');
      }
      if (mode === 'recover') {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: redirect });
        if (error) throw error;
        setMessage('Se houver uma conta com esse e-mail, enviamos o link.');
      }
      if (mode === 'reset') { const { error } = await auth.updateUser({ password }); if (error) throw error; onReset?.(); }
    } catch (err) { setMessage(friendly((err as Error).message)); }
    setBusy(false);
  }

  return (
    <div className="hero">
      <HeroStage />
      <form className="card glass" onSubmit={submit}>
        <h1 className="logo">LIFEVERSE<span>DESTINY</span></h1>
        <h2>{TITLE[mode]}</h2>
        {mode !== 'reset' && <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
        {mode !== 'recover' && <label>{mode === 'reset' ? 'Nova senha' : 'Senha'}<input type="password" required minLength={mode === 'login' ? 1 : 8}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
        {mode === 'signup' && <label className="check"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
          <span>Tenho 18 anos ou mais e aceito os <a onClick={() => onDoc('terms')}>termos</a> e a <a onClick={() => onDoc('privacy')}>privacidade</a>.</span></label>}
        {message && <p className="msg" role="alert">{message}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Aguarde…' : TITLE[mode]}</button>
        {mode === 'login' && <div className="row"><a onClick={() => go('signup')}>Criar conta</a><a onClick={() => go('recover')}>Esqueci a senha</a></div>}
        {(mode === 'signup' || mode === 'recover') && <a onClick={() => go('login')}>Voltar para entrar</a>}
        <div className="row small"><a onClick={() => onDoc('terms')}>Termos</a><a onClick={() => onDoc('privacy')}>Privacidade</a><a onClick={() => onDoc('cookies')}>Cookies</a></div>
      </form>
    </div>
  );
}
