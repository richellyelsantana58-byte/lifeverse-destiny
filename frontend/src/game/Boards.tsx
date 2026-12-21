import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLAZA } from '@engine/world';
import { CLASSES, type ClassId } from '@engine/classes';
import { player, useUi } from '../store';
import { BOARDS, fetchBoard, fetchGuilds, type Row } from '../ui/ranking';

const W = 512, H = 640;
/** Placas de madeira na praça. Cada uma mostra um ranking vindo do servidor e, quando uma placa tem vários rankings (classes), troca a cada 8 s. */
const SIGNS: { title: string; boards: string[] }[] = [
  { title: 'MAIS FORTES', boards: ['nivel'] }, { title: 'FORÇA', boards: ['forca'] }, { title: 'CAÇADORES', boards: ['abates'] },
  { title: 'CLASSES', boards: ['classe:mago', 'classe:arqueiro', 'classe:guerreiro', 'classe:assassino', 'classe:guardiao', 'classe:curandeiro'] }, { title: 'GUILDAS', boards: ['guildas'] },
];

function paint(ctx: CanvasRenderingContext2D, title: string, sub: string, lines: [string, string][], note?: string) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a3b21'); g.addColorStop(1, '#3a2514');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center'; ctx.font = 'bold 46px Georgia, serif'; ctx.fillText(title, W / 2, 80);
  ctx.fillStyle = '#e0c38a'; ctx.font = '26px Georgia, serif'; ctx.fillText(sub, W / 2, 118);
  ctx.textAlign = 'left';
  lines.slice(0, 8).forEach(([a, b], i) => {
    const y = 175 + i * 56; ctx.fillStyle = i === 0 ? '#ffd24a' : i === 1 ? '#dfe6f2' : i === 2 ? '#d99a6a' : '#f3e6c8'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(`${i + 1}. ${a.slice(0, 17)}`, 40, y); ctx.textAlign = 'right'; ctx.fillText(b, W - 40, y); ctx.textAlign = 'left';
  });
  if (note) { ctx.fillStyle = '#e0c38a'; ctx.font = 'italic 26px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(note, W / 2, 330); }
}

function Sign({ def, pos, ry }: { def: (typeof SIGNS)[number]; pos: [number, number, number]; ry: number }) {
  const { canvas, tex } = useMemo(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { canvas: c, tex: t }; }, []);
  const rows = useRef<Row[] | null>(null), idx = useRef(0), shown = useRef(''), near = useRef(false);
  const draw = () => {
    const ctx = canvas.getContext('2d')!, id = def.boards[idx.current % def.boards.length], logged = !!useUi.getState().character;
    const label = id === 'guildas' ? 'Poder da guilda' : BOARDS.find((b) => b.id === id)?.label ?? '';
    if (!logged) paint(ctx, def.title, label, [], 'Entre numa conta para ver o ranking');
    else if (!rows.current) paint(ctx, def.title, label, [], 'Carregando…');
    else if (!rows.current.length) paint(ctx, def.title, label, [], 'Ninguém ainda. Seja o primeiro!');
    else paint(ctx, def.title, label, rows.current.map((r) => [`${r.guild ? `[${r.guild}] ` : ''}${r.name}`, r.value.toLocaleString('pt-BR')] as [string, string]));
    tex.needsUpdate = true;
  };
  const load = async () => {
    if (!useUi.getState().character) { rows.current = null; return draw(); }
    const id = def.boards[idx.current % def.boards.length];
    if (id === 'guildas') { const d = await fetchGuilds(); rows.current = d ? d.list.slice(0, 8).map((g, i) => ({ rank: i + 1, name: `[${g.tag}] ${g.name}`, class: null, level: 0, value: g.power, guild: null })).map((r) => ({ ...r, name: r.name })) : null; }
    else rows.current = await fetchBoard(id, 8);
    draw();
  };
  useEffect(() => { draw(); const a = setInterval(() => { if (near.current) void load(); }, 45_000); return () => clearInterval(a); }, []);
  useEffect(() => { const u = useUi.subscribe((s, p) => { if (s.character !== p.character) void load(); }); return u; }, []);
  useFrame(({ clock }) => {
    const d = Math.hypot(player.x - pos[0], player.z - pos[2]), n = d < 45;
    if (n && !near.current) void load();
    near.current = n;
    if (n && def.boards.length > 1) { const k = Math.floor(clock.elapsedTime / 8); if (k !== idx.current) { idx.current = k; rows.current = null; draw(); void load(); } }
    shown.current = '';
  });
  return (
    <group position={pos} rotation-y={ry}>
      {[-1.15, 1.15].map((x) => <mesh key={x} position={[x, 1.5, -0.12]} castShadow><boxGeometry args={[0.16, 3, 0.16]} /><meshStandardMaterial color="#3a2514" roughness={0.9} /></mesh>)}
      <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[2.6, 3.2, 0.14]} /><meshStandardMaterial color="#2a190c" roughness={0.9} /></mesh>
      <mesh position={[0, 2.2, 0.08]}><planeGeometry args={[2.4, 3]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <mesh position={[0, 3.95, 0.05]} castShadow><boxGeometry args={[2.9, 0.18, 0.4]} /><meshStandardMaterial color="#4a2f18" /></mesh>
    </group>
  );
}

export function Boards() {
  const spots = SIGNS.map((_, i) => { const a = (-70 + i * 35) * (Math.PI / 180), r = 13; return { x: PLAZA.x + Math.sin(a) * r, z: PLAZA.z - 3 + Math.cos(a) * r, ry: Math.atan2(PLAZA.x - (PLAZA.x + Math.sin(a) * r), PLAZA.z - (PLAZA.z - 3 + Math.cos(a) * r)) }; });
  return <>{SIGNS.map((d, i) => <Sign key={d.title} def={d} pos={[spots[i].x, 0, spots[i].z]} ry={spots[i].ry} />)}</>;
}
