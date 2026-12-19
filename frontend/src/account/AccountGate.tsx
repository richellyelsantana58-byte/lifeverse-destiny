import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { supabase, friendly, type Character } from './supabase';
import { AuthScreen } from './AuthScreen';
import { Birth } from './Birth';
import { Demo } from './Demo';
import { Customizer } from './Customizer';
import { defaultLook, sanitizeLook, type Appearance } from '@engine/appearance';
import { Legal, type Doc } from './Legal';
import { bindPreferences, getConsent, setConsent } from './consent';
import { useUi } from '../store';
import { DeathScreen } from './DeathScreen';
import { PowerReveal } from './PowerReveal';
import type { PowerInfo } from '@engine/powers';

/** Só libera o mundo para quem tem sessão e já nasceu. Sem Supabase configurado, abre a demonstração. */
export function AccountGate({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(supabase ? undefined : null);
  const [recovering, setRecovering] = useState(false);
  const [needsBirth, setNeedsBirth] = useState(false);
  const [error, setError] = useState('');
  const [needsPower, setNeedsPower] = useState(false);
  const [banner, setBanner] = useState(() => !!supabase && !getConsent());
  const character = useUi((s) => s.character);
  const doc = useUi((s) => s.doc);
  const dead = useUi((s) => s.dead);
  const setUi = useUi((s) => s.set);
  const openDoc = (d: Doc | null) => setUi({ doc: d });

  const look = useUi((s) => s.look);
  const editing = useUi((s) => s.editing);
  useEffect(bindPreferences, []);
  useEffect(() => {
    if (character?.appearance) setUi({ look: sanitizeLook(character.appearance, defaultLook(character.traits.modelo)) });
  }, [character, setUi]);
  async function saveLook(a: Appearance) {
    const { error } = await supabase!.rpc('set_appearance', { look: a });
    if (error) return friendly(error.message);
    setUi({ look: a, editing: false });
    return null;
  }
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setUserId(session?.user.id ?? null);
      useUi.getState().set({ email: session?.user.email?.toLowerCase() ?? null });
      if (!session) { useUi.getState().set({ character: null, look: null, editing: false, panel: null, ready: false, inventory: {}, collected: [], power: null }); setNeedsBirth(false); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    setError('');
    const { data, error } = await supabase.from('characters').select('*').maybeSingle();
    if (error) return setError(friendly(error.message));
    if (data) {
      const inv = await supabase.from('inventory').select('item, qty');
      const pw = await supabase.rpc('my_power');
      const info = pw.data as PowerInfo | null;
      if (info?.power) useUi.getState().set({ power: info }); else setNeedsPower(true);
      useUi.getState().set({ character: data as Character, inventory: Object.fromEntries((inv.data ?? []).map((r) => [r.item, r.qty])) });
    } else setNeedsBirth(true);
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  let view: ReactNode;
  if (!supabase) view = <Demo>{children}</Demo>;
  else if (userId === undefined) view = <div className="loading">Carregando…</div>;
  else if (recovering) view = <AuthScreen initial="reset" onDoc={openDoc} onReset={() => setRecovering(false)} />;
  else if (!userId) view = <AuthScreen onDoc={openDoc} />;
  else if (dead) view = <DeathScreen onReborn={() => { setUi({ dead: null, character: null, look: null, editing: false, panel: null, ready: false, inventory: {}, collected: [], power: null, wallet: null }); setNeedsPower(false); setNeedsBirth(true); }} />;
  else if (character && needsPower) view = <PowerReveal onDone={() => setNeedsPower(false)} />;
  else if (character && editing) view = <Customizer initial={look ?? defaultLook(character.traits.modelo)} onSave={saveLook} onCancel={() => setUi({ editing: false })} />;
  else if (character) view = children;
  else if (needsBirth) view = <Birth onBorn={(c) => { setNeedsBirth(false); setNeedsPower(true); setUi({ character: c, editing: true, look: null }); }} />;
  else view = <div className="loading">{error || 'Procurando sua vida…'}{error && <button onClick={load}>Tentar de novo</button>}</div>;

  return (
    <>
      {view}
      {doc && <Legal doc={doc} onClose={() => openDoc(null)} />}
      {banner && !doc && (
        <div className="cookie">
          <span>Usamos armazenamento essencial para sua sessão. Preferências são opcionais.</span>
          <button onClick={() => { setConsent('essential'); setBanner(false); }}>Só essenciais</button>
          <button onClick={() => { setConsent('preferences'); setBanner(false); }}>Aceitar</button>
          <button onClick={() => openDoc('cookies')}>Gerenciar</button>
        </div>
      )}
    </>
  );
}
