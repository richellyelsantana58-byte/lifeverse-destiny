import { useEffect, useRef, useState } from 'react';
import { FAMILIES } from '@engine/birth';
import './roulette.css';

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
  const frame = useRef(0), ang = useRef(0);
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
      wheel.current?.setAttribute('transform', `rotate(${angle})`); ang.current = angle;
      S.forEach((f, i) => { const m = middle(S, i), [x, y] = point(m, 70); emb.current[i]?.setAttribute('transform', `translate(${x} ${y}) rotate(${-angle}) scale(${f.weight / total(S) >= 0.04 ? 1 : 0.6})`); });
      { const under = ((360 - (angle % 360)) % 360), k = 360 / total(S); let acc = 0, idx = 0; for (let i = 0; i < S.length; i++) { acc += S[i].weight * k; if (under < acc) { idx = i; break; } }
        hot.current.forEach((el, i) => el?.setAttribute('fill-opacity', i === idx ? '1' : '0.55')); hot.current.forEach((el, i) => el?.setAttribute('stroke', i === idx ? S[i].color : '#3a4a86')); }
      const notch = Math.floor(angle / 18);
      if (notch !== last) { last = notch; beep(900 - p * 300); pointer.current?.animate([{ transform: 'rotate(-24deg)' }, { transform: 'rotate(0deg)' }], 110); }
      if (p < 1) frame.current = requestAnimationFrame(step);
      else { setPhase('done'); [660, 880, 1100].forEach((f, i) => window.setTimeout(() => beep(f, 0.4, 0.1), i * 140)); }
    };
    frame.current = requestAnimationFrame(step);
  }
  const win = S[result];
  const hot = useRef<(SVGPathElement | null)[]>([]), emb = useRef<(SVGGElement | null)[]>([]);
  const pct = (f: Slice) => +(f.weight / total(S) * 100).toFixed(1);
  return (
    <div className={`roulette rl ${phase}`} style={{ '--win': win.color } as React.CSSProperties}>
      <div className="rl-moon" /><div className="rl-stars" />
      <div className="rays" />
      <div className="rl-wheelbox">
        <svg viewBox="-135 -135 270 270" role="img" aria-label={label}>
          <defs>
            <radialGradient id="rlbg"><stop offset="0" stopColor="#1a2250" /><stop offset="1" stopColor="#070a1f" /></radialGradient>
            <filter id="rlglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <circle className="rl-ring" r="122" fill="#05081c" stroke="#2f63ff" strokeWidth="3" />
          <circle r="116" fill="none" stroke="#9cc0ff" strokeOpacity=".35" strokeWidth="1" />
          <g ref={wheel} className="rl-wheel">
            {S.map((f, i) => <path key={f.kind} ref={(el) => { hot.current[i] = el; }} d={slice(S, i)} fill="url(#rlbg)" stroke="#3a4a86" strokeWidth="1.4" className={phase === 'done' ? (i === result ? 'win' : 'lose') : ''} style={{ '--c': f.color } as React.CSSProperties} />)}
            {S.map((f, i) => { const m = middle(S, i), [x, y] = point(m, 70), big = f.weight / total(S) >= 0.04;
              return <g key={f.kind + 'e'} ref={(el) => { emb.current[i] = el; }} transform={`translate(${x} ${y}) rotate(${-ang.current}) scale(${big ? 1 : 0.6})`} className={`emb ${phase === 'done' && i === result ? 'win' : ''}`} style={{ '--c': f.color } as React.CSSProperties}>
                <path d="M-11 9L-13 -7L-5 0L0 -12L5 0L13 -7L11 9Z" fill={f.color} stroke="#fff" strokeOpacity=".75" strokeWidth="0.8" filter="url(#rlglow)" />
                <path d="M-9 12H9" stroke={f.color} strokeWidth="2.4" strokeLinecap="round" />
                {big && <text y="27" textAnchor="middle">{pct(f)}%</text>}
              </g>; })}
          </g>
          {Array.from({ length: 36 }, (_, i) => { const [x, y] = point(i * 10, 122); return <circle key={i} className="bulb" cx={x} cy={y} r="1.8" style={{ animationDelay: `${(i % 3) * 0.2}s` }} />; })}
          <circle r="25" fill="#050a22" stroke="#4a80ff" strokeWidth="2.5" className="rl-hub" />
          <path d="M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z" fill="#6fa4ff" filter="url(#rlglow)" className="rl-star" />
          <path ref={pointer} d="M-9 -134L9 -134L0 -108Z" fill="#9cc0ff" stroke="#2f63ff" strokeWidth="2.5" style={{ transformOrigin: '0px -130px' }} />
        </svg>
      </div>
      <div className="side">
        {phase !== 'done' ? <>
          <h2>{title}</h2>
          <p className="rl-sub">{phase === 'ready' ? 'Toque em Girar e deixe o destino escolher' : 'O destino está decidindo…'}</p>
          <ul className="legend">{S.map((f) => <li key={f.kind}><i style={{ background: f.color }} />{f.kind}<b>{pct(f)}%</b></li>)}</ul>
          <button className="rl-btn" onClick={spin} disabled={phase === 'spinning'}><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5" /></svg>{phase === 'ready' ? 'Girar' : 'Girando…'}</button>
        </> : <>
          <h2 className="winner">{win.kind}</h2>
          <div className="reels">{reveals.map(([k, v], i) => <div key={k} className={i < shown ? 'open' : ''}><small>{k}</small><b>{i < shown ? v : '?'}</b></div>)}</div>
          {shown >= reveals.length && <button className="rl-btn" onClick={onDone}>Continuar</button>}
        </>}
        {note && <small className="note">{note}</small>}
      </div>
      {phase === 'done' && <div className="confetti">{Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: S[i % S.length].color, animationDelay: `${(i % 12) * 0.08}s`, animationDuration: `${2 + (i % 5) * 0.4}s` }} />))}</div>}
    </div>
  );
}
