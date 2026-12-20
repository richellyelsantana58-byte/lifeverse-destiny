import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { clockLabel, daylight } from '@engine/daynight';
import { buildings, coins, npcs, ROADS, TILE } from '@engine/world';
import { BRIDGES, ISLANDS, islandAt } from '@engine/islands';
import { QUALITY, QUALITY_ORDER } from '@engine/quality';
import { propBodies } from '../game/PhysProps';
import { artLevels } from '../game/arts';
import { ARTS, SOVEREIGN_COOLDOWN, SOVEREIGN_COST, tierName, type ArtId } from '@engine/haki';
import { law, observeInfo } from '../store';
import { enemies } from '../game/Combat';
import { bstate } from '../game/destruction';
import { cleanRoom } from '@engine/net';
import { sendChat, useNet } from '../game/net';
import { LEVEL_NAMES } from '@engine/law';
import { Shop } from '../account/Shop';
import { PowerPanel } from '../account/PowerReveal';
import { AdminPanel, ADMIN_EMAIL } from '../account/AdminPanel';
import { input, player, useUi, combat, powerKit, type Panel } from '../store';
import { CLASS_KIT } from '@engine/combat';
import { CLASSES, type ClassId } from '@engine/classes';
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
    <svg viewBox="-420 -440 840 870" className="map">
      <rect x="-420" y="-440" width="840" height="870" fill="#1d6f9c" />
      {BRIDGES.map((b, i) => <line key={i} x1={b.x - (Math.sin(b.angle) * b.length) / 2} y1={b.z - (Math.cos(b.angle) * b.length) / 2} x2={b.x + (Math.sin(b.angle) * b.length) / 2} y2={b.z + (Math.cos(b.angle) * b.length) / 2} stroke="#b8905c" strokeWidth={10} />)}
      {ISLANDS.map((i) => <g key={i.id}><circle cx={i.x} cy={i.z} r={i.r} fill={i.ground} stroke="#f2dfa7" strokeWidth={6} />
        <text x={i.x} y={i.z - i.r * 0.6} textAnchor="middle" fontSize={24} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={4} paintOrder="stroke">{i.name}</text></g>)}
      {ROADS.map((r) => <g key={r} fill="#555a66"><rect x={r * TILE - 5} y={-55} width={10} height={110} /><rect y={r * TILE - 5} x={-55} height={10} width={110} /></g>)}
      {buildings.map((b) => <rect key={`${b.x},${b.z}`} x={b.x - 4} y={b.z - 4} width={8} height={8} fill="#d9b38c" />)}
      {coins.map(([x, z], i) => !collected.includes(i) && <circle key={i} cx={x} cy={z} r={5} fill="#ffd24a" />)}
      {npcStates.map((n, i) => <circle key={npcs[i].id} cx={n.x} cy={n.z} r={6} fill="#ff7ab0" />)}
      <circle cx={player.x} cy={player.z} r={10} fill="#fff" stroke="#111" strokeWidth={4} />
    </svg>
  );
}

function useCombatTick() {
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 100); return () => window.clearInterval(t); }, []);
}
function Vitals() {
  useCombatTick();
  return (
    <>
      <div className="vitals">
        <div className="bar hp"><i style={{ width: `${(combat.hp / combat.maxHp) * 100}%` }} /><span>{Math.ceil(combat.hp)}/{combat.maxHp}</span></div>
        <div className="bar en"><i style={{ width: `${combat.energy}%` }} /></div>
        <small>{CLASSES[combat.cls].name} · nv {combat.level} · abates {combat.kills}</small>
      </div>
      {combat.hurt > 0 && <div className="hurt" />}
      {combat.dead && <div className="ko">Derrotado… voltando ao início</div>}
    </>
  );
}
function CombatButtons() {
  useCombatTick();
  const kit = CLASS_KIT[combat.cls];
  const sk = powerKit.skill ?? kit.skill, ul = powerKit.ultimate, tr = powerKit.transformation;
  const cd = (v: number, max: number) => ({ '--cd': `${Math.min(100, (v / max) * 100)}%` }) as React.CSSProperties;
  return (
    <>
      <button className="atk" onPointerDown={() => { input.attack = true; }}>Atacar<small>{kit.basic.name}</small></button>
      <button className="skl" style={cd(combat.skillCd, sk.cooldown)} disabled={combat.energy < sk.cost} onPointerDown={() => { input.skill = true; }}>{sk.name}<small>{sk.cost} en</small></button>
      {ul && <button className="skl ult" style={cd(combat.ultCd, ul.cooldown)} disabled={combat.energy < ul.cost} onPointerDown={() => { input.ultimate = true; }}>{ul.name}<small>{ul.cost} en</small></button>}
      {tr && <button className={`skl form ${combat.formT > 0 ? 'on' : ''}`} style={cd(combat.formCd, tr.cooldown)} disabled={combat.energy < tr.cost} onPointerDown={() => { input.transform = true; }}>{tr.name}<small>{combat.formT > 0 ? `${combat.formT.toFixed(0)}s` : `${tr.cost} en`}</small></button>}
      <button className="dod" style={cd(combat.dodgeCd, 1.2)} onPointerDown={() => { input.dodge = true; }}>Esquiva</button>
    </>
  );
}

/** Bate-papo e lista de quem está na sala. */
function Chat() {
  const chat = useNet((s) => s.chat), open = useNet((s) => s.chatOpen), status = useNet((s) => s.status), online = useNet((s) => s.online), room = useNet((s) => s.room);
  const [text, setText] = useState(''), [, force] = useState(0);
  const name = useUi((s) => s.character?.first_name ?? 'Visitante');
  useEffect(() => { const t = window.setInterval(() => force((n) => n + 1), 1000); return () => window.clearInterval(t); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && !open && !(e.target instanceof HTMLInputElement)) useNet.getState().set({ chatOpen: true }); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  const t = performance.now() / 1000, recent = chat.filter((l) => open || t - l.at < 12).slice(-5);
  const send = () => { if (text.trim() && sendChat(text, name)) setText(''); };
  return (
    <>
      {status === 'online' && <div className="online" title={`Sala ${room}`}>👥 {online} · {room}</div>}
      <div className="chatlog">{recent.map((l, i) => <div key={i} className={l.mine ? 'mine' : ''}><b>{l.name}:</b> {l.text}</div>)}</div>
      {open && (
        <form className="chatbar" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input autoFocus value={text} maxLength={160} placeholder={status === 'online' ? 'Mensagem para a sala…' : 'Sem conexão com a sala'} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') useNet.getState().set({ chatOpen: false }); }} />
          <button type="submit">Enviar</button><button type="button" onClick={() => useNet.getState().set({ chatOpen: false })}>✕</button>
        </form>
      )}
    </>
  );
}

function NetSettings() {
  const { room, enabled, status, online, set } = useNet();
  const [draft, setDraft] = useState(room);
  return (
    <>
      <b>Multiplayer</b>
      <label><input type="checkbox" checked={enabled} onChange={(e) => { set({ enabled: e.target.checked }); try { localStorage.setItem('lv_net', e.target.checked ? '1' : '0'); } catch { /* sem armazenamento */ } }} /> Jogar com outras pessoas (posição e nome ficam visíveis na sala)</label>
      <div className="row"><input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={24} aria-label="Código da sala" /><button onClick={() => set({ room: cleanRoom(draft) })}>Entrar na sala</button></div>
      <small>Sala: <b>{room}</b> · {status === 'online' ? `${online} jogador(es) online` : status}. Combine o mesmo código com seus amigos. Sem dano entre jogadores (PvP desligado).</small>
    </>
  );
}

/** Indicador de notoriedade perante o Conselho. */
function Wanted() {
  useCombatTick();
  if (law.heat < 1) return null;
  const lv = law.level;
  return (
    <div className={`wanted lv${lv}`}>
      <div className="stars">{[1, 2, 3, 4, 5].map((k) => <i key={k} className={k <= lv ? 'on' : ''}>★</i>)}</div>
      <b>{LEVEL_NAMES[lv]}</b>
      <div className="bar"><span style={{ width: `${Math.min(100, law.heat)}%` }} /></div>
      {lv >= 2 && <small>O Conselho está caçando você</small>}
    </div>
  );
}

/** Botões das artes (Percepção, Aura, Soberania) e o quadro de leitura da Percepção. */
function Arts() {
  useCombatTick();
  const lv = artLevels(), flag = (k: 'observe' | 'aura' | 'sovereign') => () => { input[k] = true; };
  const info = observeInfo.value;
  const btn = (id: ArtId, label: string, on: boolean, f: () => void, extra = '') => lv[id] > 0
    ? <button key={id} className={`art ${id} ${on ? 'on' : ''}`} onPointerDown={f}>{label}<small>nv {lv[id]} · {tierName(lv[id])}{extra}</small></button>
    : <button key={id} className="art locked" disabled>{label}<small>nível {ARTS[id].unlock}</small></button>;
  return (
    <>
      <div className="arts">
        {btn('percepcao', 'Percepção', combat.observe, flag('observe'))}
        {btn('aura', 'Aura', combat.aura, flag('aura'))}
        {btn('soberania', 'Soberania', false, flag('sovereign'), combat.sovCd > 0 ? ` · ${Math.ceil(combat.sovCd)}s` : ` · ${SOVEREIGN_COST}en`)}
      </div>
      {combat.observe && info && (
        <div className="observe" style={{ borderColor: info.color }}>
          <b>{info.name}</b> <span style={{ color: info.color }}>{info.verdictText}</span>
          <small>Vida {info.hp}/{info.maxHp} · {info.exposed ? 'PONTO FRACO EXPOSTO' : 'guarda fechada'}</small>
          <small>Intenção: {info.intent}</small><small>{info.stats}</small>
        </div>
      )}
    </>
  );
}
void SOVEREIGN_COOLDOWN;

function PanelView({ panel }: { panel: Exclude<Panel, null> }) {
  const s = useUi();
  const items = Object.entries(s.inventory);
  return (
    <div className="panel">
      <header><b>{({ map: 'Mapa do Arquipélago', inventory: 'Inventário', power: 'Meu poder', admin: 'Painel do administrador', shop: 'Loja e trabalho', character: 'Personagem e opções' })[panel]}</b>
        <button onClick={() => s.set({ panel: null })} aria-label="Fechar">✕</button></header>
      {panel === 'map' && <><MapView /><small>Branco: você · rosa: moradores · amarelo: moedas</small></>}
      {panel === 'inventory' && (items.length
        ? <ul>{items.map(([k, v]) => <li key={k}><span>{k}</span><b>×{v}</b></li>)}</ul>
        : <p>Vazio. Procure moedas pela cidade.</p>)}
      {panel === 'shop' && <Shop />}
      {panel === 'power' && <PowerPanel />}
      {panel === 'admin' && <AdminPanel />}
      {panel === 'character' && <>
        <AccountMenu />
        <label><input type="checkbox" checked={s.rain} onChange={(e) => s.set({ rain: e.target.checked })} /> Chuva e neblina</label>
        <NetSettings />
        <b>Qualidade gráfica</b>
        <div className="row">{QUALITY_ORDER.map((q) => <button key={q} className={s.quality === q ? 'on' : ''} onClick={() => s.set({ quality: q })}>{QUALITY[q].label}</button>)}</div>
        <small>BAIXO: celulares fracos · MÉDIO: celulares atuais · ALTO/ULTRA: celulares fortes e PC (sombras maiores, mais grama, pós-processamento).</small>
        {!s.character && <div className="row">{(Object.keys(CLASSES) as ClassId[]).map((c) => <button key={c} className={s.demoClass === c ? 'on' : ''} onClick={() => s.set({ demoClass: c })}>{CLASSES[c].name}</button>)}</div>}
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
  const hasAccount = useUi((s) => !!s.character);
  const hasPower = useUi((s) => !!s.power?.power);
  const isAdmin = useUi((s) => s.email === ADMIN_EMAIL);
  const [place, setPlace] = useState('Ilha Aurora');
  useEffect(() => { const t = window.setInterval(() => setPlace(islandAt(player.x, player.z)?.name ?? 'Ponte sobre o mar'), 500); return () => window.clearInterval(t); }, []);
  useEffect(bindControls, []);
  const night = daylight(hour) < 0.3;
  useEffect(() => { setAmbience(sound, rain, night); }, [sound, rain, night]);
  useEffect(() => {
    // acesso somente leitura para testes automatizados
    (window as unknown as { lifeverse: unknown }).lifeverse = { player, input, combat, ui: useUi.getState, law, enemies, bs: () => bstate, props: () => propBodies.map((b) => b.translation()) };
  }, []);
  if (!ready) return null;
  const open = (p: Panel) => () => set({ panel: panel === p ? null : p });
  return (
    <div className="hud">
      <div className="top">
        <div className="badge"><b>LIFEVERSE</b><span>{name ?? 'Demo'} · {clockLabel(hour)}</span><span>{place}</span></div>
        <nav>
          <button onClick={() => set({ sound: !sound })}>{sound ? '🔊' : '🔇'}<span>Som</span></button>
          <button onClick={open('inventory')}>🎒<span>Itens</span></button>
          <button onClick={open('map')}>🗺️<span>Mapa</span></button>
          {hasAccount && <button onClick={open('shop')}>💰<span>Loja</span></button>}
          {hasPower && <button onClick={open('power')}>✨<span>Poder</span></button>}
          {isAdmin && <button onClick={open('admin')}>🛠️<span>Admin</span></button>}
          <button onClick={() => useNet.getState().set({ chatOpen: !useNet.getState().chatOpen })}>💬<span>Chat</span></button>
          <button onClick={open('character')}>🧝<span>Menu</span></button>
        </nav>
      </div>
      {panel && <PanelView panel={panel} />}
      {dialog && <div className="dialog"><b>{dialog.name}</b><p>{dialog.text}</p></div>}
      <Vitals />
      <Arts />
      <Wanted />
      <Chat />
      <Joystick />
      <div className="actions">
        <CombatButtons />
        <button className={running ? 'on' : ''} onClick={() => set({ running: !running })}>Correr</button>
        <button disabled={!prompt} onPointerDown={() => { input.interact = true; }}>Interagir</button>
        <button className="jump" onPointerDown={() => { input.jump = true; }}>Pular</button>
      </div>
      {prompt && !dialog && <div className="prompt">{prompt}</div>}
    </div>
  );
}
