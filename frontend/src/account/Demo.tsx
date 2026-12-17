import { useState, type ReactNode } from 'react';
import { familyIndex, FAMILIES } from '@engine/birth';
import { defaultLook, type Appearance } from '@engine/appearance';
import { HeroStage } from './HeroStage';
import { Roulette } from './Roulette';
import { Customizer } from './Customizer';
import { CLASS_LABEL } from './supabase';
import { useUi } from '../store';

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
function roll() {
  const index = familyIndex(Math.random()), klass = pick(FAMILIES[index].classes);
  const reveals: [string, string][] = [['Classe social', CLASS_LABEL[klass]], ['Afinidade', pick(['fogo', 'água', 'terra', 'ar', 'luz', 'sombra'])],
    ['Potencial mágico', `${1 + Math.floor(Math.random() ** 2 * 100)}/100`], ['Personalidade', pick(['corajosa', 'curiosa', 'reservada', 'gentil', 'ambiciosa', 'leal'])]];
  return { index, reveals };
}

/** Entrada da versão sem contas: mesma roleta e editor, com sorteio local que não vale como nascimento. */
export function Demo({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<'title' | 'wheel' | 'look' | 'world'>('title');
  const [result, setResult] = useState(roll);
  const look = useUi((s) => s.look);
  const set = useUi((s) => s.set);
  const editing = useUi((s) => s.editing);
  const save = (l: Appearance) => { set({ look: l, editing: false }); setStep('world'); };
  if (step === 'world') return editing ? <Customizer initial={look ?? defaultLook()} onSave={save} onCancel={() => set({ editing: false })} /> : children;
  if (step === 'look') return <Customizer initial={look ?? defaultLook()} onSave={save} onCancel={() => setStep('title')} />;
  if (step === 'wheel') return <Roulette result={result.index} reveals={result.reveals} note="Sorteio de demonstração: não é salvo e não é o seu nascimento." onDone={() => setStep('look')} />;
  return (
    <div className="hero">
      <HeroStage />
      <div className="card glass">
        <h1 className="logo">LIFEVERSE<span>DESTINY</span></h1>
        <p>Uma vida. Um destino. Um universo inteiro.</p>
        <button className="primary big" onClick={() => { setResult(roll()); setStep('wheel'); }}>🎡 Girar a roleta</button>
        <button onClick={() => setStep('look')}>🧝 Criar meu personagem</button>
        <button onClick={() => setStep('world')}>Entrar no mundo</button>
      </div>
    </div>
  );
}
