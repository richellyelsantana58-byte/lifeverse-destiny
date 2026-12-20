import { useEffect } from 'react';
import { DEFAULT_ITEM, HUD_ITEMS, layoutCss, useHudLayout, type HudId } from './hudLayout';

/** Aplica o layout salvo. Fica sempre montado. */
export function HudLayoutStyle() {
  const items = useHudLayout((s) => s.items), editing = useHudLayout((s) => s.editing);
  useEffect(() => { document.body.classList.toggle('hud-edit', editing); }, [editing]);
  return <style>{layoutCss(items, editing)}</style>;
}

/** Acha o elemento pelo retângulo (vários do HUD têm pointer-events: none, então elementsFromPoint não os vê). */
const find = (x: number, y: number): HudId | null => {
  let best: HudId | null = null, area = Infinity;
  for (const it of HUD_ITEMS) {
    const el = document.querySelector(it.sel); if (!el) continue;
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    if (r.width * r.height < area) { area = r.width * r.height; best = it.id; }
  }
  return best;
};

/** Modo de edição: arraste qualquer elemento, ajuste tamanho/transparência, esconda ou restaure. Funciona com toque e mouse. */
export function HudEditor() {
  const editing = useHudLayout((s) => s.editing), sel = useHudLayout((s) => s.sel), items = useHudLayout((s) => s.items), { set, patch, reset } = useHudLayout.getState();
  useEffect(() => {
    if (!editing) return;
    let drag: { id: HudId; px: number; py: number; ox: number; oy: number } | null = null;
    const get = (id: HudId) => ({ ...DEFAULT_ITEM, ...useHudLayout.getState().items[id] });
    const down = (e: PointerEvent) => {
      if ((e.target as Element).closest('.hudedit')) return;
      e.preventDefault(); e.stopPropagation();       // nada do jogo reage enquanto edita
      const id = find(e.clientX, e.clientY); if (!id) { set({ sel: null }); return; }
      set({ sel: id }); const it = get(id); drag = { id, px: e.clientX, py: e.clientY, ox: it.x, oy: it.y };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return; e.preventDefault();
      patch(drag.id, { x: Math.round(drag.ox + e.clientX - drag.px), y: Math.round(drag.oy + e.clientY - drag.py) });
      const r = document.querySelector(HUD_ITEMS.find((i) => i.id === drag!.id)!.sel)?.getBoundingClientRect();
      if (r && (r.right < 24 || r.left > innerWidth - 24 || r.bottom < 24 || r.top > innerHeight - 24)) patch(drag.id, { x: drag.ox, y: drag.oy }); // não deixa sair da tela
    };
    const up = () => { drag = null; };
    const wheel = (e: WheelEvent) => { const id = useHudLayout.getState().sel; if (id) { patch(id, { s: Math.max(0.4, Math.min(2.2, +(get(id).s - Math.sign(e.deltaY) * 0.05).toFixed(2))) }); } };
    const block = (e: Event) => { if (!(e.target as Element).closest('.hudedit')) { e.preventDefault(); e.stopPropagation(); } };
    document.addEventListener('pointerdown', down, true); window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('wheel', wheel, { passive: true });
    for (const t of ['click', 'touchstart', 'mousedown', 'contextmenu']) document.addEventListener(t, block, true);
    return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('wheel', wheel); for (const t of ['click', 'touchstart', 'mousedown', 'contextmenu']) document.removeEventListener(t, block, true); };
  }, [editing, set, patch]);
  if (!editing) return null;
  const cur = sel ? { ...DEFAULT_ITEM, ...items[sel] } : null;
  return (
    <div className="hudedit">
      <b>Editar HUD</b>
      <small>{sel ? `Arraste "${HUD_ITEMS.find((i) => i.id === sel)!.label}" na tela.` : 'Toque num elemento para selecionar e arraste para mover.'}</small>
      <div className="chips">{HUD_ITEMS.map((i) => <button key={i.id} className={`${sel === i.id ? 'on' : ''} ${items[i.id]?.hide ? 'off' : ''}`} onClick={() => set({ sel: i.id })}>{i.label}</button>)}</div>
      {sel && cur && <div className="ctl">
        <button onClick={() => patch(sel, { s: Math.max(0.4, +(cur.s - 0.1).toFixed(2)) })}>− menor</button><span>{Math.round(cur.s * 100)}%</span><button onClick={() => patch(sel, { s: Math.min(2.2, +(cur.s + 0.1).toFixed(2)) })}>maior +</button>
        <button onClick={() => patch(sel, { o: cur.o <= 0.4 ? 1 : +(cur.o - 0.2).toFixed(1) })}>Transparência {Math.round((1 - cur.o) * 100)}%</button>
        <button onClick={() => patch(sel, { hide: !cur.hide })}>{cur.hide ? 'Mostrar' : 'Esconder'}</button><button onClick={() => reset(sel)}>Restaurar este</button>
      </div>}
      <div className="ctl"><button onClick={() => { if (confirm('Voltar todo o HUD ao padrão?')) reset(); }}>Restaurar tudo</button><button className="done" onClick={() => set({ editing: false, sel: null })}>Concluir</button></div>
    </div>
  );
}
