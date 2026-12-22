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
import { Icon } from './icons';
import { QUESTS, questProgress } from '@engine/quests';
import { peers } from '../game/net';
import { cleanRoom } from '@engine/net';
import { sendChat, useNet } from '../game/net';
import { LEVEL_NAMES, isCouncil } from '@engine/law';
import { Shop } from '../account/Shop';
import { PowerPanel } from '../account/PowerReveal';
import { AdminPanel, ADMIN_EMAIL } from '../account/AdminPanel';
import { input, player, useUi, combat, powerKit, type Panel, worldClock } from '../store';
import { StatsPanel } from './Stats';
import { ACTIONS, keyLabel, keyOf, useKeymap, type ActionId } from './keymap';
import { HudEditor, HudLayoutStyle } from './HudEditor';
import { useHudLayout } from './hudLayout';
import { TeachPanel } from './Teach';
import { pointsLeft } from '@engine/stats';
import { CLASS_KIT } from '@engine/combat';
import { CLASSES, type ClassId } from '@engine/classes';
import { npcStates } from '../game/Npcs';
import { bindControls } from './controls';
import { setAmbience } from './audio';
import { GuildPanel, RankingPanel } from './Ranking';
import { Banned, WorldSync } from './WorldSync';
import { AccountMenu } from '../account/AccountMenu';

const HINTS: ActionId[] = ['up', 'run', 'jump', 'attack', 'skill', 'ultimate', 'transform', 'dodge', 'lock', 'cycle', 'interact', 'observe', 'aura', 'sovereign', 'stats', 'inventory', 'map', 'hud'];
function KeyHints() {
  const [open, setOpen] = useState(true);
  useKeymap((s) => s.map);
  return (
    <div className="keys" data-open={open}>
      <button onClick={() => setOpen(!open)}>{open ? 'Ocultar teclas' : 'Teclas'}</button>
      {open && <ul><li><kbd>{[keyOf('up'), keyOf('left'), keyOf('down'), keyOf('right')].map(keyLabel).join(' ')}</kbd><span>Mover</span></li>{HINTS.slice(1).map((id) => <li key={id}><kbd>{keyLabel(keyOf(id))}</kbd><span>{ACTIONS.find((x) => x.id === id)!.label}</span></li>)}<li><kbd>Enter</kbd><span>Chat</span></li><li><kbd>Mouse</kbd><span>Girar câmera · roda: zoom</span></li></ul>}
    </div>
  );
}
function LockBtn() {
  useCombatTick();
  return <><button className={`lockbtn ${combat.lock !== -1 ? 'on' : ''}`} onPointerDown={() => { buzz(); input.lock = true; }} aria-label="Travar mira"><Icon name="target" size={28} /><span>{combat.lock === -1 ? 'Travar' : 'Travado'}</span></button>
    <button className={`lockbtn alvo ${combat.lock >= 0 ? 'on' : ''}`} onPointerDown={() => { buzz(); input.cycle = true; }} aria-label="Marcar alvo"><Icon name="skull" size={24} /><span>Alvo</span></button></>;
}
function KeyBindings() {
  const map = useKeymap((s) => s.map), rebinding = useKeymap((s) => s.rebinding), { start, reset } = useKeymap.getState();
  return (
    <details className="keybind">
      <summary><b>Teclas do teclado (PC / emulador)</b></summary>
      <small>Clique numa ação e aperte a nova tecla. Se a tecla já era de outra ação, as duas trocam de lugar. Esc cancela.</small>
      <div className="kb">{ACTIONS.map((a) => <button key={a.id} className={rebinding === a.id ? 'wait' : ''} onClick={() => start(rebinding === a.id ? null : a.id)}><span>{a.label}</span><kbd>{rebinding === a.id ? 'aperte…' : keyLabel(keyOf(a.id, map))}</kbd></button>)}</div>
      <button onClick={reset}>Restaurar teclas padrão</button>
    </details>
  );
}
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
      <svg className="stick-marks" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30" /><path d="M50 9l6 8h-12zM50 91l6-8h-12zM9 50l8-6v12zM91 50l-8-6v12z" /></svg>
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
const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } };
/** Minimapa circular: gira com a câmera, mostra ilhas, ruas, moradores, inimigos e amigos. */
function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, R = 70, S = cv.width / 2 / R;
    const draw = () => {
      const c = cv.width / 2; g.clearRect(0, 0, cv.width, cv.height);
      g.save(); g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.clip(); g.fillStyle = '#1c5d86'; g.fillRect(0, 0, cv.width, cv.height);
      g.translate(c, c); g.rotate(input.yaw + Math.PI); g.scale(S, S); g.translate(-player.x, -player.z);
      for (const i of ISLANDS) { g.fillStyle = i.ground; g.beginPath(); g.arc(i.x, i.z, i.r, 0, 7); g.fill(); g.strokeStyle = '#f2dfa7'; g.lineWidth = 1.2; g.stroke(); }
      g.strokeStyle = '#b8905c'; g.lineWidth = 4; for (const b of BRIDGES) { g.beginPath(); g.moveTo(b.x - Math.sin(b.angle) * b.length / 2, b.z - Math.cos(b.angle) * b.length / 2); g.lineTo(b.x + Math.sin(b.angle) * b.length / 2, b.z + Math.cos(b.angle) * b.length / 2); g.stroke(); }
      g.fillStyle = '#4a4f5c'; for (const r of ROADS) { g.fillRect(r * TILE - 2.5, -55, 5, 110); g.fillRect(-55, r * TILE - 2.5, 110, 5); }
      g.fillStyle = '#d9b38c'; for (const b of buildings) if (Math.abs(b.x - player.x) < R && Math.abs(b.z - player.z) < R) g.fillRect(b.x - 4, b.z - 4, 8, 8);
      g.fillStyle = '#ff7ab0'; for (const n of npcStates) { g.beginPath(); g.arc(n.x, n.z, 1.6, 0, 7); g.fill(); }
      g.fillStyle = '#ff3b3b'; for (const e of enemies) if (e.state !== 'dead' && Math.hypot(e.x - player.x, e.z - player.z) < R * 1.4) { g.beginPath(); g.arc(e.x, e.z, isCouncil(e.kind) ? 2.4 : 1.8, 0, 7); g.fill(); }
      g.fillStyle = '#5be0ff'; for (const pe of peers.values()) { g.beginPath(); g.arc(pe.x, pe.z, 2.2, 0, 7); g.fill(); }
      g.restore();
      g.save(); g.translate(c, c); g.rotate(input.yaw + Math.PI - player.heading + Math.PI); // seta do jogador
      g.fillStyle = '#4fd0ff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
      g.save(); g.translate(c, c); g.rotate(input.yaw + Math.PI); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText('N', 0, -c + 18); g.restore();
    };
    draw(); const t = window.setInterval(draw, 100); return () => window.clearInterval(t);
  }, []);
  return <canvas ref={ref} className="minimap" width={190} height={190} />;
}
function QuestTracker() {
  useCombatTick();
  const quests = useUi((s) => s.character?.quests);
  const q = QUESTS.find((x) => !questProgress(quests, x.id).done) ?? null;
  if (!q) return null;
  let d = Infinity; for (const e of enemies) if (e.kind === q.kind && e.state !== 'dead') d = Math.min(d, Math.hypot(e.x - player.x, e.z - player.z));
  const p = questProgress(quests, q.id);
  return <div className="quest"><i className="diamond" /><div><b>{q.title}</b><span>{q.text} ({p.n}/{q.target})</span>{Number.isFinite(d) && <em>{Math.round(d)}m ➤</em>}</div></div>;
}
function Portrait() {
  useCombatTick();
  const hpP = Math.max(0, Math.min(100, (combat.hp / combat.maxHp) * 100));
  return <div className="portrait"><div className="face"><Icon name={CLASSES[combat.cls].name === 'Mago' ? 'spark' : 'swords'} size={30} /></div><div className="mini"><i style={{ width: `${hpP}%` }} /><span>Nv. {combat.level}</span></div></div>;
}
function FpsLine() {
  const [fps, setFps] = useState(0), online = useNet((s) => s.online), status = useNet((s) => s.status);
  useEffect(() => { let n = 0, t0 = performance.now(), raf = 0; const loop = () => { n++; const t = performance.now(); if (t - t0 >= 1000) { setFps(n); n = 0; t0 = t; } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, []);
  return <div className="fps">FPS: {fps}{status === 'online' ? ` · Jogadores: ${online}` : ''}</div>;
}
function Vitals() {
  useCombatTick();
  const hpP = Math.max(0, Math.min(100, (combat.hp / combat.maxHp) * 100));
  return (
    <>
      <div className="vitals">
        <div className="bar hp" data-low={hpP < 30}><b className="lv">Nv. {combat.level}</b><div className="track"><i style={{ width: `${hpP}%` }} /><span>{Math.ceil(combat.hp)}/{combat.maxHp}</span></div></div>
        <div className="bar en"><Icon name="bolt" size={14} fill /><div className="track"><i style={{ width: `${combat.energy}%` }} /><span>{Math.round(combat.energy)}/100</span></div></div>
      </div>
    </>
  );
}
function Overlays() {
  useCombatTick();
  return <>{combat.hurt > 0 && <div className="hurt" />}{combat.dead && <div className="ko">Derrotado… voltando ao início</div>}</>;
}
function OnlineRow() {
  const status = useNet((s) => s.status), online = useNet((s) => s.online), room = useNet((s) => s.room);
  if (status !== 'online') return null;
  return <div className="chip"><Icon name="people" size={18} /><span>{online} <b>•</b> {room[0].toUpperCase() + room.slice(1)}</span></div>;
}
function ActionBtn({ cls, icon, label, sub, cd = 0, cdMax = 1, on, disabled, onPress }: { cls: string; icon: string; label: string; sub?: string; cd?: number; cdMax?: number; on?: boolean; disabled?: boolean; onPress: () => void }) {
  const deg = cd > 0 ? Math.min(360, (cd / cdMax) * 360) : 0;
  return (
    <button className={`act ${cls} ${on ? 'on' : ''} ${cd > 0 ? 'cooling' : ''}`} style={{ '--cdd': `${deg}deg` } as React.CSSProperties} disabled={disabled} onPointerDown={() => { buzz(); onPress(); }}>
      <Icon name={icon} size={26} /><span className="lab">{label}</span>{sub && <small>{sub}</small>}
      {cd > 0 && <em>{cd >= 10 ? Math.ceil(cd) : cd.toFixed(1)}</em>}
    </button>
  );
}
function CombatButtons() {
  useCombatTick();
  const kit = CLASS_KIT[combat.cls];
  const sk = powerKit.skill ?? kit.skill, ul = powerKit.ultimate, tr = powerKit.transformation;
  return (
    <>
      <ActionBtn cls="atk" icon="sword" label="Atacar" onPress={() => { input.attack = true; }} />
      <ActionBtn cls="skl" icon="target" label={sk.name} sub={`${sk.cost} en`} cd={combat.skillCd} cdMax={sk.cooldown} disabled={combat.energy < sk.cost} onPress={() => { input.skill = true; }} />
      <ActionBtn cls="dod" icon="run" label="Esquiva" cd={combat.dodgeCd} cdMax={1.2} onPress={() => { input.dodge = true; }} />
      {ul && <ActionBtn cls="ult" icon="bolt" label={ul.name} sub={`${ul.cost} en`} cd={combat.ultCd} cdMax={ul.cooldown} disabled={combat.energy < ul.cost} onPress={() => { input.ultimate = true; }} />}
      {tr && <ActionBtn cls="form" icon="spark" label={tr.name} sub={combat.formT > 0 ? `${combat.formT.toFixed(0)}s` : `${tr.cost} en`} on={combat.formT > 0} cd={combat.formCd} cdMax={tr.cooldown} disabled={combat.energy < tr.cost} onPress={() => { input.transform = true; }} />}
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
function ArtsInfo() {
  useCombatTick();
  const info = observeInfo.value;
  return (
    <>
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
function Arts() {
  useCombatTick();
  const lv = artLevels(), flag = (k: 'observe' | 'aura' | 'sovereign') => () => { buzz(); input[k] = true; };
  const info = observeInfo.value;
  const ICON: Record<ArtId, string> = { percepcao: 'eye', aura: 'spark', soberania: 'flame' }, NAME: Record<ArtId, string> = { percepcao: 'Percepção', aura: 'Aura', soberania: 'Soberania' };
  const btn = (id: ArtId, on: boolean, f: () => void, extra = '') => lv[id] > 0
    ? <button key={id} className={`art ${id} ${on ? 'on' : ''}`} onPointerDown={f}><Icon name={ICON[id]} size={26} /><span><b>{NAME[id]}</b><small>nv {lv[id]} • {tierName(lv[id])}{extra}</small></span></button>
    : <button key={id} className="art locked" disabled><Icon name={ICON[id]} size={26} /><span><b>{NAME[id]}</b><small>nível {ARTS[id].unlock}</small></span></button>;
  return (
    <>
      <div className="arts">
        {btn('percepcao', combat.observe, flag('observe'))}
        {btn('aura', combat.aura, flag('aura'))}
        {btn('soberania', false, flag('sovereign'), combat.sovCd > 0 ? ` • ${Math.ceil(combat.sovCd)}s` : ` • ${SOVEREIGN_COST}en`)}
      </div>
      <ArtsInfo />
    </>
  );
}
void SOVEREIGN_COOLDOWN;

function PanelView({ panel }: { panel: Exclude<Panel, null> }) {
  const s = useUi();
  const items = Object.entries(s.inventory);
  return (
    <div className="panel">
      <header><b>{({ map: 'Mapa do Arquipélago', inventory: 'Inventário', power: 'Meu poder', admin: 'Painel do administrador', shop: 'Loja e trabalho', stats: 'Atributos', teach: 'Mestre de artes', character: 'Personagem e opções', ranking: 'Placas de ranking', guild: 'Guildas' })[panel]}</b>
        <button onClick={() => s.set({ panel: null })} aria-label="Fechar">✕</button></header>
      {panel === 'map' && <><MapView /><small>Branco: você · rosa: moradores · amarelo: moedas</small></>}
      {panel === 'inventory' && (items.length
        ? <ul>{items.map(([k, v]) => <li key={k}><span>{k}</span><b>×{v}</b></li>)}</ul>
        : <p>Vazio. Procure moedas pela cidade.</p>)}
      {panel === 'shop' && <Shop />}
      {panel === 'stats' && <StatsPanel />}
      {panel === 'ranking' && <RankingPanel />}
      {panel === 'guild' && <GuildPanel />}
      {panel === 'teach' && <TeachPanel />}
      {panel === 'power' && <PowerPanel />}
      {panel === 'admin' && <AdminPanel />}
      {panel === 'character' && <>
        <AccountMenu />
        <label><input type="checkbox" checked={s.touchUi} onChange={(e) => s.set({ touchUi: e.target.checked })} /> Botões de toque na tela (celular/tablet)</label>
        <label><input type="checkbox" checked={s.rain} onChange={(e) => s.set({ rain: e.target.checked })} /> Chuva e neblina</label>
        <button onClick={() => { useHudLayout.getState().set({ editing: true, sel: null }); s.set({ panel: null }); }}>Editar HUD (mover, redimensionar, esconder)</button>
        <KeyBindings />
        <NetSettings />
        <b>Qualidade gráfica</b>
        <div className="row">{QUALITY_ORDER.map((q) => <button key={q} className={s.quality === q ? 'on' : ''} onClick={() => s.set({ quality: q })}>{QUALITY[q].label}</button>)}</div>
        <small>BAIXO: celulares fracos · MÉDIO: celulares atuais · ALTO/ULTRA: celulares fortes e PC (sombras maiores, mais grama, pós-processamento).</small>
        {!s.character && <div className="row">{(Object.keys(CLASSES) as ClassId[]).map((c) => <button key={c} className={s.demoClass === c ? 'on' : ''} onClick={() => s.set({ demoClass: c })}>{CLASSES[c].name}</button>)}</div>}
        {!s.character && <div className="row">{([['Manhã', 8], ['Meio-dia', 12], ['Entardecer', 17.6], ['Noite', 22]] as const).map(([n, h]) =>
          <button key={n} onClick={() => s.set({ hour: h })}>{n}</button>)}</div>}
        {s.character && <small>O dia do mundo é igual para todos os jogadores (30 min reais = 1 dia).</small>}
        <small>Modelos: KayKit, de Kay Lousberg (CC0).</small>
      </>}
    </div>
  );
}

export function Hud() {
  const { ready, panel, prompt, dialog, meteor, banner, announcement, hour, rain, sound, running, touchUi, set } = useUi();
  const name = useUi((s) => s.character?.first_name);
  const hasAccount = useUi((s) => !!s.character);
  const pts = useUi((s) => pointsLeft(s.character?.level ?? 1, s.character ? (s.character.stats ?? {}) : s.demoStats));
  const hasPower = useUi((s) => !!s.power?.power);
  const isAdmin = useUi((s) => s.email === ADMIN_EMAIL);
  const [place, setPlace] = useState('Ilha Aurora');
  useEffect(() => { const t = window.setInterval(() => setPlace(islandAt(player.x, player.z)?.name ?? 'Ponte sobre o mar'), 500); return () => window.clearInterval(t); }, []);
  useEffect(bindControls, []);
  const night = daylight(hour) < 0.3;
  useEffect(() => { setAmbience(sound, rain, night); }, [sound, rain, night]);
  useEffect(() => {
    // acesso somente leitura para testes automatizados
    (window as unknown as { lifeverse: unknown }).lifeverse = { clock: worldClock, powerKit, player, input, combat, ui: useUi.getState, law, enemies, bs: () => bstate, props: () => propBodies.map((b) => b.translation()) };
  }, []);
  if (!ready) return null;
  const open = (p: Panel) => () => set({ panel: panel === p ? null : p });
  return (
    <div className="hud">
      <HudLayoutStyle /><HudEditor />
      <div className="lcol">
        <div className="mapwrap"><Minimap /><div className="place"><Icon name="pin" size={16} fill /> <span>{place}<small>{clockLabel(hour)}</small></span></div></div>
        <QuestTracker />
        <OnlineRow />
        <Wanted />
      </div>
      <Vitals />
      <Portrait />
      <FpsLine />
      <nav>
        <button onClick={() => set({ sound: !sound })}><Icon name={sound ? 'speaker' : 'mute'} /><span>Som</span></button>
        <button onClick={open('inventory')}><Icon name="bag" /><span>Inventário</span></button>
        <button onClick={open('map')}><Icon name="pin" /><span>Mapa</span></button>
        {hasAccount && <button onClick={open('shop')}><Icon name="coin" /><span>Loja</span></button>}
        <button onClick={open('stats')} className={pts > 0 ? 'badge' : ''} data-n={pts}><Icon name="star" /><span>Atributos</span></button>
        <button onClick={open('ranking')}><Icon name="star" /><span>Ranking</span></button>
        {hasAccount && <button onClick={open('guild')}><Icon name="shield" /><span>Guilda</span></button>}
        {hasPower && <button onClick={open('power')}><Icon name="spark" /><span>Poder</span></button>}
        {isAdmin && <button onClick={open('admin')}><Icon name="gear" /><span>Admin</span></button>}
        <button onClick={open('character')}><Icon name="alert" /><span>Missões</span></button>
        <button onClick={() => useNet.getState().set({ chatOpen: !useNet.getState().chatOpen })}><Icon name="chat" /><span>Chat</span></button>
        <button onClick={open('character')}><Icon name="menu" /><span>Menu</span></button>
      </nav>
      {panel && <PanelView panel={panel} />}
      <WorldSync />
      <Banned />
      {banner && <div className="banner">{banner}</div>}
      {announcement && <div className="announce">📢 {announcement}</div>}
      {meteor !== 'none' && <div className="meteorbar">{meteor === 'warning' ? '☄ O céu avisa: um meteoro vai cair em breve!' : meteor === 'falling' ? '☄ O METEORO ESTÁ CAINDO!' : '☄ Colosso Meteórico na cratera (nordeste da Aurora)'}</div>}
      {dialog && <div className="dialog"><b>{dialog.name}</b><p>{dialog.text}</p></div>}
      <Overlays />
      {touchUi ? <Arts /> : <><ArtsInfo />{!panel && <KeyHints />}</>}
      <Chat />
      {touchUi && <><Joystick /><LockBtn /></>}
      {touchUi && <div className="actions">
        <CombatButtons />
        <ActionBtn cls="run" icon="boot" label="Correr" on={running} onPress={() => set({ running: !running })} />
        <ActionBtn cls="use" icon="hand" label="Interagir" disabled={!prompt} onPress={() => { input.interact = true; }} />
        <ActionBtn cls="jump" icon="up" label="Pular" onPress={() => { input.jump = true; }} />
      </div>}
      {prompt && !dialog && <div className="prompt">{prompt}</div>}
    </div>
  );
}
