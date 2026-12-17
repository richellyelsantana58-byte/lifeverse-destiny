import { useState } from 'react';
import { COLORS, HAIR_COLORS, OPTIONS, randomLook, type Appearance } from '@engine/appearance';
import { HeroStage } from './HeroStage';

type Key = keyof Appearance;
const TABS: [string, Key[]][] = [['Cabeça', ['head', 'hair', 'hairColor', 'hat']], ['Roupas', ['outfit', 'body', 'arms', 'legs', 'cape', 'color']], ['Extras', ['accessory', 'size']]];
const SWATCH: Partial<Record<Key, Record<string, string>>> = { color: COLORS, hairColor: HAIR_COLORS };

export function Customizer({ initial, onSave, onCancel }: { initial: Appearance; onSave: (a: Appearance) => Promise<string | null> | string | null | void; onCancel?: () => void }) {
  const [look, setLook] = useState(initial);
  const [tab, setTab] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() { setBusy(true); const e = await onSave(look); if (e) { setError(e); setBusy(false); } }
  return (
    <div className="editor">
      <HeroStage look={look} shift={-1.3} />
      <div className="drawer">
        <div className="tabs">{TABS.map(([n], i) => <button key={n} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{n}</button>)}</div>
        <div className="choices">
          {TABS[tab][1].map((key) => (
            <section key={key}>
              <h3>{OPTIONS[key][0]}</h3>
              <div className="row">{OPTIONS[key][1].map(([id, label]) => SWATCH[key]
                ? <button key={id} aria-label={label} title={label} aria-pressed={look[key] === id} className="swatch" style={{ background: SWATCH[key]![id] }} onClick={() => setLook({ ...look, [key]: id })} />
                : <button key={id} aria-pressed={look[key] === id} onClick={() => setLook({ ...look, [key]: id })}>{label}</button>)}</div>
            </section>
          ))}
          <small>Cabelos aparecem sem chapéu ou elmo. A aparência não muda sua família nem seus poderes.</small>
        </div>
        {error && <p className="msg">{error}</p>}
        <div className="foot">
          <button onClick={() => setLook(randomLook())}>🎲 Aleatório</button>
          {onCancel && <button onClick={onCancel}>Cancelar</button>}
          <button className="primary" disabled={busy} onClick={save}>Salvar visual</button>
        </div>
      </div>
    </div>
  );
}
