import { Suspense, useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Character } from '../game/Character';
import { FAMILIES } from '@engine/birth';
import { Roulette } from './Roulette';
import './roulette.css';
import { CLASS_LABEL, friendly, supabase, TERMS_VERSION, type Character as Person } from './supabase';

function Stage({ model }: { model: Person['traits']['modelo'] }) {
  useFrame(({ camera, clock }) => {
    const t = Math.min(1, clock.elapsedTime / 12), a = t * 1.2 - 0.6, d = 7 - t * 3.2;
    camera.position.set(Math.sin(a) * d, 1.3 + (1 - t) * 2, Math.cos(a) * d);
    camera.lookAt(0, 1, 0);
  });
  return (
    <>
      <color attach="background" args={['#070a1d']} />
      <ambientLight intensity={0.5} />
      <spotLight position={[2, 6, 3]} intensity={120} angle={0.5} penumbra={1} color="#d9c6ff" />
      <mesh position-y={-0.1}><cylinderGeometry args={[1.2, 1.4, 0.2, 32]} /><meshStandardMaterial color="#3b2f6b" emissive="#2a1d5c" /></mesh>
      <Suspense fallback={null}><Character model={model} getAnim={() => 'Idle'} /></Suspense>
    </>
  );
}

export function Sheet({ c }: { c: Person }) {
  const rows: [string, string][] = [
    ['Pai', c.father_name ?? 'Desconhecido'], ['Mãe', c.mother_name ?? 'Desconhecida'], ['Família', c.family_kind],
    ['Classe social', CLASS_LABEL[c.social_class] ?? c.social_class], ['Patrimônio inicial', `${c.initial_wealth.toLocaleString('pt-BR')} moedas`],
    ['Local', c.birthplace], ['Olhos', c.traits.olhos], ['Cabelo', c.traits.cabelo], ['Personalidade', c.traits.personalidade],
    ['Potencial mágico', `${c.traits.potencial_magico}/100`], ['Afinidade', c.traits.afinidade],
  ];
  return <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

/** Apresentação do nascimento. O resultado já está gravado no servidor antes de começar. */
function Cinematic({ c, onEnter }: { c: Person; onEnter: () => void }) {
  const lines = ['O universo abre os olhos…', `Em ${c.birthplace}, uma nova vida começa.`, c.story, `Seu nome é ${c.first_name} ${c.surname}.`];
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= lines.length) return;
    const t = window.setTimeout(() => setStep(step + 1), step === 0 ? 5200 : 3200);
    return () => window.clearTimeout(t);
  }, [step, lines.length]);
  const done = step >= lines.length;
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    // batimentos do coração enquanto os olhos abrem
    try { const a = new AudioContext(); [0, 1.1, 2.2, 3.3].forEach((t) => [0, 0.22].forEach((d, k) => { const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + t + d; o.frequency.value = 55; g.gain.setValueAtTime(k ? 0.12 : 0.2, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25); o.connect(g).connect(a.destination); o.start(at); o.stop(at + 0.26); })); } catch { /* sem áudio */ }
    const t = window.setTimeout(() => setIntro(false), 4800); return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="cinema">
      {intro && <><div className="birth-blur" /><div className="birth-eyes" /><div className="birth-beat" /></>}
      <Canvas dpr={[1, 1.5]} camera={{ fov: 45 }}><Stage model={c.traits.modelo} /></Canvas>
      {done ? (
        <div className="certificate card"><h2>{c.first_name} {c.surname}</h2><Sheet c={c} />
          <button className="primary" onClick={onEnter}>Escolher meu visual</button></div>
      ) : <>
        <p key={step} className="line">{lines[step]}</p>
        <button className="skip" onClick={() => setStep(lines.length)}>Pular</button>
      </>}
    </div>
  );
}

export function Birth({ onBorn }: { onBorn: (c: Person) => void }) {
  const [born, setBorn] = useState<Person | null>(null);
  const [spun, setSpun] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function beBorn() {
    setBusy(true); setError('');
    const { data, error } = await supabase!.rpc('be_born', { terms_version: TERMS_VERSION });
    if (error) { setError(friendly(error.message)); setBusy(false); return; }
    setBorn(data as Person);
  }
  if (born && !spun) return <Roulette result={Math.max(0, FAMILIES.findIndex((f) => f.kind === born.family_kind))} onDone={() => setSpun(true)}
    reveals={[['Classe social', CLASS_LABEL[born.social_class] ?? born.social_class], ['Afinidade', born.traits.afinidade],
      ['Potencial mágico', `${born.traits.potencial_magico}/100`], ['Patrimônio', `${born.initial_wealth.toLocaleString('pt-BR')} moedas`]]} />;
  if (born) return <Cinematic c={born} onEnter={() => onBorn(born)} />;
  return (
    <div className="screen">
      <div className="card">
        <h2>Seu nascimento</h2>
        <p>Você só nasce <b>uma vez</b>. Família, riqueza, aparência e potencial são sorteados pelo servidor e não podem ser refeitos.</p>
        {error && <p className="msg" role="alert">{error}</p>}
        <button className="primary" onClick={beBorn} disabled={busy}>{busy ? 'Nascendo…' : 'Nascer'}</button>
        <a onClick={() => supabase!.auth.signOut()}>Sair</a>
      </div>
    </div>
  );
}
