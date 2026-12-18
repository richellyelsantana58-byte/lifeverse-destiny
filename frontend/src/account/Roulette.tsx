import { useEffect, useRef, useState } from 'react';
import { FAMILIES } from '@engine/birth';

let audio: AudioContext | null = null;
function beep(freq: number, len = 0.05, vol = 0.05) {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  } catch { /* sem áudio */ }
}
export interface Slice { kind: string; weight: number; color: string }
const FAMILY_SLICES: Slice[] = FAMILIES.map((f) => ({ kind: f.kind, weight: f.weight, color: f.color }));
const point = (deg: number, r: number) => [Math.sin((deg * Math.PI) / 180) * r, -Math.cos((deg * Math.PI) / 180) * r];
const total = (S: Slice[]) => S.reduce((s, f) => s + f.weight, 0);
const middle = (S: Slice[], i: number) => (S.slice(0, i).reduce((s, f) => s + f.weight, 0) + S[i].weight / 2) * (360 / total(S));
function slice(S: Slice[], i: number) {
  const k = 360 / total(S), start = S.slice(0, i).reduce((s, f) => s + f.weight, 0) * k, end = start + S[i].weight * k;
  const [x1, y1] = point(start, 100), [x2, y2] = point(end, 100);
  return `M0 0L${x1} ${y1}A100 100 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2}Z`;
}
const DURATION = 7000;

/** Roleta com fatias do tamanho real das chances. O resultado chega pronto; a animação só o revela. */
export function Roulette({ result, reveals, note, onDone, slices = FAMILY_SLICES, title = 'Roleta do Destino', label = 'Roleta do nascimento' }: { result: number; reveals: [string, string][]; note?: string; onDone: () => void; slices?: Slice[]; title?: string; label?: string }) {
  const S = slices;
  const wheel = useRef<SVGGElement>(null);
  const pointer = useRef<SVGPathElement>(null);
  const [phase, setPhase] = useState<'ready' | 'spinning' | 'done'>('ready');
  const [shown, setShown] = useState(0);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    if (phase !== 'done' || shown >= reveals.length) return;
    const t = window.setTimeout(() => { setShown(shown + 1); beep(520 + shown * 130, 0.18, 0.08); }, 800);
    return () => window.clearTimeout(t);
  }, [phase, shown, reveals.length]);

  function spin() {
    setPhase('spinning');
    const jitter = (Math.random() - 0.5) * S[result].weight * (360 / total(S)) * 0.8;
    const target = 360 * 8 + (360 - middle(S, result)) + jitter;
    const start = performance.now();
    let last = -1;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      const angle = target * (1 - Math.pow(1 - p, 4));
      wheel.current?.setAttribute('transform', `rotate(${angle})`);
      const notch = Math.floor(angle / 18);
      if (notch !== last) { last = notch; beep(900 - p * 300); pointer.current?.animate([{ transform: 'rotate(-24deg)' }, { transform: 'rotate(0deg)' }], 110); }
      if (p < 1) frame.current = requestAnimationFrame(step);
      else { setPhase('done'); [660, 880, 1100].forEach((f, i) => window.setTimeout(() => beep(f, 0.4, 0.1), i * 140)); }
    };
    frame.current = requestAnimationFrame(step);
  }
  const win = S[result];
  return (
    <div className={`roulette ${phase}`} style={{ '--win': win.color } as React.CSSProperties}>
      <div className="rays" />
      <svg viewBox="-125 -125 250 250" role="img" aria-label={label}>
        <circle r="112" fill="#1b1442" stroke="#ffd35c" strokeWidth="5" />
        <g ref={wheel}>
          {S.map((f, i) => <path key={f.kind} d={slice(S, i)} fill={f.color} stroke="#fff" strokeWidth="0.8" />)}
          {S.map((f, i) => { const m = middle(S, i), [x, y] = point(m, 78); return f.weight / total(S) >= 0.05 && <text key={f.kind} x={x} y={y} transform={`rotate(${m} ${x} ${y})`} textAnchor="middle">{+(f.weight / total(S) * 100).toFixed(1)}%</text>; })}
        </g>
        {Array.from({ length: 24 }, (_, i) => { const [x, y] = point(i * 15, 112); return <circle key={i} className="bulb" cx={x} cy={y} r="3.2" style={{ animationDelay: `${(i % 2) * 0.25}s` }} />; })}
        <circle r="20" fill="#ffd35c" stroke="#fff" strokeWidth="3" /><text className="hub" y="6" textAnchor="middle">✦</text>
        <path ref={pointer} d="M-11 -124L11 -124L0 -94Z" fill="#fff" stroke="#ff3d71" strokeWidth="3" style={{ transformOrigin: '0px -120px' }} />
      </svg>
      <div className="side">
        {phase !== 'done' ? <>
          <h2>{title}</h2>
          <ul className="legend">{S.map((f) => <li key={f.kind}><i style={{ background: f.color }} />{f.kind}<b>{+(f.weight / total(S) * 100).toFixed(1)}%</b></li>)}</ul>
          <button className="primary big" onClick={spin} disabled={phase === 'spinning'}>{phase === 'ready' ? 'GIRAR' : 'Girando…'}</button>
        </> : <>
          <h2 className="winner">{win.kind}</h2>
          <div className="reels">{reveals.map(([k, v], i) => <div key={k} className={i < shown ? 'open' : ''}><small>{k}</small><b>{i < shown ? v : '?'}</b></div>)}</div>
          {shown >= reveals.length && <button className="primary big" onClick={onDone}>Continuar</button>}
        </>}
        {note && <small className="note">{note}</small>}
      </div>
      {phase === 'done' && <div className="confetti">{Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: S[i % S.length].color, animationDelay: `${(i % 12) * 0.08}s`, animationDuration: `${2 + (i % 5) * 0.4}s` }} />))}</div>}
    </div>
  );
}
