import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { friendly, supabase } from './supabase';
import type { Doc } from './Legal';
import './login.css';

export type Mode = 'login' | 'signup' | 'recover' | 'reset';
const TITLE: Record<Mode, string> = { login: 'Entrar', signup: 'Criar conta', recover: 'Recuperar senha', reset: 'Nova senha' };

export function AuthScreen({ initial = 'login', onDoc, onReset }: { initial?: Mode; onDoc: (d: Doc) => void; onReset?: () => void }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [shake, setShake] = useState(0);
  const stars = useMemo(() => Array.from({ length: 60 }, () => ({ x: Math.random() * 100, y: Math.random() * 45, d: 2 + Math.random() * 3, l: -Math.random() * 5 })), []);
  const fires = useMemo(() => Array.from({ length: 22 }, () => ({ x: Math.random() * 100, y: 55 + Math.random() * 45, d: 7 + Math.random() * 8, l: -Math.random() * 12, dx: (Math.random() - .5) * 120 })), []);
  const go = (m: Mode) => { setMode(m); setMessage(''); setPassword(''); };

  async function oauth(provider: 'google' | 'discord') {
    setBusy(true); setMessage('');
    const { error } = await supabase!.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
    if (error) { setMessage(`Entrar com ${provider === 'google' ? 'Google' : 'Discord'} ainda não está ativado neste jogo. Use e-mail e senha.`); setShake((n) => n + 1); setBusy(false); }
  }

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
    } catch (err) { setMessage(friendly((err as Error).message)); setShake((n) => n + 1); }
    setBusy(false);
  }

  const ic = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden>{d}</svg>;
  const label = mode === 'login' ? 'Entrar na Conta' : mode === 'signup' ? 'Criar Conta' : mode === 'recover' ? 'Enviar link' : 'Salvar nova senha';
  return (
    <div className="lg">
      <div className="lg-bg" />
      <div className="lg-moon" />
      <div className="lg-stars">{stars.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, ['--d' as string]: `${s.d}s`, ['--l' as string]: `${s.l}s` }} />)}</div>
      <div className="lg-shoot" />
      <div className="lg-fog" /><div className="lg-fog b" />
      <div className="lg-fire">{fires.map((f, i) => <i key={i} style={{ left: `${f.x}%`, top: `${f.y}%`, ['--d' as string]: `${f.d}s`, ['--l' as string]: `${f.l}s`, ['--x' as string]: `${f.dx}px` }} />)}</div>
      <div className="lg-vig" />
      <div className="lg-title"><b>LIFEVERSE</b><small>DESTINY</small></div>
      <form className="lg-card" key={shake} onSubmit={submit}>
        <h2>{TITLE[mode]}</h2>
        {mode !== 'reset' && <div className="lg-f">{ic(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>)}
          <input type="email" required placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
        {mode !== 'recover' && <div className="lg-f">{ic(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>)}
          <input type={show ? 'text' : 'password'} required placeholder={mode === 'reset' ? 'Nova senha' : 'Senha'} minLength={mode === 'login' ? 1 : 8}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow(!show)}>
            {ic(show ? <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></> : <><path d="M3 3l18 18" /><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.3 3.9M6.6 7.4A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 4-.9" /></>)}</button></div>}
        {mode === 'signup' && <label className="lg-chk"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
          <span>Tenho 18 anos ou mais e aceito os <a onClick={() => onDoc('terms')}>termos</a> e a <a onClick={() => onDoc('privacy')}>privacidade</a>.</span></label>}
        {message && <p className="lg-msg" role="alert">{message}</p>}
        <button type="submit" className="lg-btn" disabled={busy}>{busy ? 'Aguarde…' : <>{ic(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l5-5-5-5M15 12H3" /></>)}{label}</>}</button>
        {mode === 'login' && <>
          <div className="lg-sep">ou</div>
          <button type="button" className="lg-alt" disabled={busy} onClick={() => void oauth('google')}>
            <svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.600a4.800 4.800 0 0 1-2.100 3.100v2.600h3.400c2-1.800 3.100-4.500 3.100-7.600Z" /><path fill="#34A853" d="M12 22.500c2.800 0 5.200-.9 6.900-2.500l-3.400-2.600c-.9.600-2.100 1-3.500 1-2.700 0-5-1.800-5.800-4.300H2.700v2.700A10.500 10.500 0 0 0 12 22.500Z" /><path fill="#FBBC05" d="M6.200 14.100a6.300 6.300 0 0 1 0-4.100V7.300H2.700a10.500 10.500 0 0 0 0 9.500l3.500-2.700Z" /><path fill="#EA4335" d="M12 5.800c1.500 0 2.900.5 4 1.600l3-3A10.500 10.500 0 0 0 2.700 7.300L6.200 10c.8-2.500 3.100-4.200 5.800-4.200Z" /></svg>Entrar com Google</button>
          <button type="button" className="lg-alt" disabled={busy} onClick={() => void oauth('discord')}>
            <svg viewBox="0 0 24 24" fill="#fff"><path d="M19.700 5.300A16.500 16.500 0 0 0 15.600 4l-.5 1a15 15 0 0 0-4.200 0l-.5-1a16.500 16.500 0 0 0-4.100 1.300C3.700 9.200 3 13 3.300 16.700a16.600 16.600 0 0 0 5 2.500l1.100-1.800c-.6-.2-1.200-.5-1.700-.9l.4-.3a11.800 11.800 0 0 0 10.200 0l.4.300c-.5.400-1.100.700-1.700.900l1.100 1.800a16.600 16.600 0 0 0 5-2.500c.4-4.300-.7-8.100-3-11.400ZM9.500 14.500c-1 0-1.700-.9-1.700-2s.8-2 1.700-2 1.800.9 1.700 2c0 1.100-.7 2-1.700 2Zm5 0c-1 0-1.700-.9-1.700-2s.8-2 1.700-2 1.800.9 1.700 2c0 1.100-.7 2-1.700 2Z" /></svg>Entrar com Discord</button>
          <div className="lg-sep">Não tem uma conta?</div>
          <button type="button" className="lg-alt" onClick={() => go('signup')}>{ic(<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" /></>)}Criar uma Conta</button>
          <a className="lg-link" onClick={() => go('recover')}>Esqueceu sua senha?</a></>}
        {(mode === 'signup' || mode === 'recover') && <a className="lg-link" onClick={() => go('login')}>Voltar para entrar</a>}
        <div className="lg-foot"><a onClick={() => onDoc('terms')}>Termos</a><a onClick={() => onDoc('privacy')}>Privacidade</a><a onClick={() => onDoc('cookies')}>Cookies</a></div>
      </form>
    </div>
  );
}
