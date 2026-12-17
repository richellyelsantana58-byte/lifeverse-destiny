import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { clockLabel, daylight } from '@engine/daynight';
import { buildings, coins, npcs, PLAZA, ROADS, TILE } from '@engine/world';
import { input, player, useUi, type Panel } from '../store';
import { npcStates } from '../game/Npcs';
import { bindControls } from './controls';
import { setAmbience } from './audio';
import { AccountMenu } from '../account/AccountMenu';

function Joystick() {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== id.current) return;
    const r = e.currentTarget.getBoundingClientRect(), max = r.width / 2;
    let x = e.clientX - r.left - max, y = e.clientY - r.top - max;
    const k = Math.min(1, max / (Math.hypot(x, y) || 1)); x *= k; y *= k;
    setKnob({ x, y }); input.x = x / max; input.y = -y / max;
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id.current) return;
    id.current = null; setKnob({ x: 0, y: 0 }); input.x = 0; input.y = 0;
  };
  return (
    <div className="stick" aria-label="Joystick de movimento"
      onPointerDown={(e) => { id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <i style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

function MapView() {
  const collected = useUi((s) => s.collected);
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 200); return () => window.clearInterval(t); }, []);
  return (
    <svg viewBox="-65 -85 130 150" className="map">
      <rect x="-65" y="-85" width="130" height="150" fill="#4d7a45" />
      {ROADS.map((r) => <g key={r} fill="#555a66"><rect x={r * TILE - 5} y={-55} width={10} height={110} /><rect y={r * TILE - 5} x={-55} height={10} width={110} /></g>)}
      {buildings.map((b) => <rect key={`${b.x},${b.z}`} x={b.x - 4} y={b.z - 4} width={8} height={8} fill="#d9b38c" />)}
      <rect x={-15} y={-81} width={30} height={16} fill="#a9a3b8" />
      <circle cx={PLAZA.x} cy={PLAZA.z} r={3.5} fill="#3aa6d8" />
      {coins.map(([x, z], i) => !collected.includes(i) && <circle key={i} cx={x} cy={z} r={1.6} fill="#ffd24a" />)}
      {npcStates.map((n, i) => <circle key={npcs[i].id} cx={n.x} cy={n.z} r={2} fill="#ff7ab0" />)}
      <circle cx={player.x} cy={player.z} r={3} fill="#fff" stroke="#111" strokeWidth={1} />
    </svg>
  );
}

function PanelView({ panel }: { panel: Exclude<Panel, null> }) {
  const s = useUi();
  const items = Object.entries(s.inventory);
  return (
    <div className="panel">
      <header><b>{panel === 'map' ? 'Mapa · Vila Aurora' : panel === 'inventory' ? 'Inventário' : 'Personagem e opções'}</b>
        <button onClick={() => s.set({ panel: null })} aria-label="Fechar">✕</button></header>
      {panel === 'map' && <><MapView /><small>Branco: você · rosa: moradores · amarelo: moedas</small></>}
      {panel === 'inventory' && (items.length
        ? <ul>{items.map(([k, v]) => <li key={k}><span>{k}</span><b>×{v}</b></li>)}</ul>
        : <p>Vazio. Procure moedas pela cidade.</p>)}
      {panel === 'character' && <>
        <AccountMenu />
        <label><input type="checkbox" checked={s.rain} onChange={(e) => s.set({ rain: e.target.checked })} /> Chuva e neblina</label>
        <label><input type="checkbox" checked={s.lowQuality} onChange={(e) => s.set({ lowQuality: e.target.checked })} /> Modo leve (celular fraco)</label>
        <div className="row">{([['Manhã', 8], ['Meio-dia', 12], ['Entardecer', 17.6], ['Noite', 22]] as const).map(([n, h]) =>
          <button key={n} onClick={() => s.set({ hour: h })}>{n}</button>)}</div>
        <small>Modelos: KayKit, de Kay Lousberg (CC0).</small>
      </>}
    </div>
  );
}

export function Hud() {
  const { ready, panel, prompt, dialog, hour, rain, sound, running, set } = useUi();
  const name = useUi((s) => s.character?.first_name);
  useEffect(bindControls, []);
  const night = daylight(hour) < 0.3;
  useEffect(() => { setAmbience(sound, rain, night); }, [sound, rain, night]);
  useEffect(() => {
    // acesso somente leitura para testes automatizados
    (window as unknown as { lifeverse: unknown }).lifeverse = { player, input, ui: useUi.getState };
  }, []);
  if (!ready) return null;
  const open = (p: Panel) => () => set({ panel: panel === p ? null : p });
  return (
    <div className="hud">
      <div className="top">
        <div className="badge"><b>LIFEVERSE</b><span>{name ?? 'Demo'} · {clockLabel(hour)}</span></div>
        <nav>
          <button onClick={() => set({ sound: !sound })}>{sound ? '🔊' : '🔇'}<span>Som</span></button>
          <button onClick={open('inventory')}>🎒<span>Itens</span></button>
          <button onClick={open('map')}>🗺️<span>Mapa</span></button>
          <button onClick={open('character')}>🧝<span>Menu</span></button>
        </nav>
      </div>
      {panel && <PanelView panel={panel} />}
      {dialog && <div className="dialog"><b>{dialog.name}</b><p>{dialog.text}</p></div>}
      <Joystick />
      <div className="actions">
        <button className={running ? 'on' : ''} onClick={() => set({ running: !running })}>Correr</button>
        <button disabled={!prompt} onPointerDown={() => { input.interact = true; }}>Interagir</button>
        <button className="jump" onPointerDown={() => { input.jump = true; }}>Pular</button>
      </div>
      {prompt && !dialog && <div className="prompt">{prompt}</div>}
    </div>
  );
}
