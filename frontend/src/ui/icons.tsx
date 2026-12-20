import type { ReactNode } from 'react';

/** Conjunto de ícones próprio (traço de 2 px, 24×24), sem dependências externas. */
const P: Record<string, ReactNode> = {
  speaker: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l4 6M21 9l-4 6" /></>,
  bag: <><path d="M6 8h12l1 12H5z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /><path d="M9 13h6" /></>,
  pin: <><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.6" /></>,
  chat: <><path d="M4 5h16v11H10l-5 4v-4H4z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" strokeWidth="2.6" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.7 2.5 1.7c0 2.3-5 1.2-5 3.8 0 1 1 1.7 2.5 1.7s2.5-.6 2.5-1.6" strokeWidth="1.5" /></>,
  spark: <path d="M12 2.5l2.3 7.2 7.2 2.3-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z" />,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
  heart: <path d="M12 20.5s-8-5-8-10.7A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z" />,
  bolt: <path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z" />,
  sword: <><path d="M14 4.5l5.5-.5-.5 5.5L9.5 19 5 14.5z" /><path d="M7.5 12.5l4 4M5 19l-1.5 1.5" /></>,
  swords: <><path d="M4 4l9 9M13 4l-9 9M11 15l-2 2 2 2M15 11l2-2 2 2M20 20l-6-6" /><path d="M19.5 4.5l-7 7" /></>,
  target: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.6" /><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" /></>,
  run: <><circle cx="15" cy="4.8" r="2" /><path d="M9 21l3-6-3-3 2.5-4.5 4 2 3 3M8 11.5l3-3.5" /></>,
  boot: <path d="M9 3h5v9l5 3v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3l5-2z" />,
  hand: <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V15c0 4-2.5 6-6 6s-5-1.8-6-4.6l-1.2-3.3a1.5 1.5 0 0 1 2.8-.9L8 14" />,
  up: <path d="M12 20V5M5.5 11.5L12 5l6.5 6.5" />,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  flame: <path d="M12 2.5c1 4.2 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.2 1-3.6 2.2-4.6.1 2 1 3 2 3.2-.8-4-.2-6.6 1.3-9.6z" />,
  people: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3 19c0-3.4 2.6-5.5 6-5.5s6 2.1 6 5.5M15.5 14c3 0 5.5 1.7 5.5 4.5" /></>,
  skull: <><path d="M5 11a7 7 0 0 1 14 0v3l-2 1v3h-3v-2h-4v2H7v-3l-2-1z" /><circle cx="9.5" cy="11.5" r="1.3" /><circle cx="14.5" cy="11.5" r="1.3" /></>,
  alert: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v5M12 16.5h.01" strokeWidth="2.6" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" />,
  shield: <path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z" />,
};
export function Icon({ name, size = 24, fill = false, className }: { name: keyof typeof P | string; size?: number; fill?: boolean; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>;
}
/** Marca do jogo: losango com um L cortado por um raio. */
export const Logo = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#9fb4d8" /></linearGradient></defs>
    <path d="M24 3l19 12v18L24 45 5 33V15z" fill="rgba(255,255,255,.08)" stroke="url(#lg)" strokeWidth="2.4" strokeLinejoin="round" /><path d="M17 12v21h15M30 10l-6 12h7l-8 15" fill="none" stroke="url(#lg)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
