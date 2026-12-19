import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useUi } from '../store';

interface Life { name: string; level: number; class: string | null; cause: string; died_at: string }
const CAUSE: Record<string, string> = { combate: 'Morreu em combate', 'renascimento pago': 'Renasceu pagando o preço' };

/** Fim de uma vida: o personagem não volta. A única saída é nascer de novo (nova roleta). */
export function DeathScreen({ onReborn }: { onReborn: () => void }) {
  const dead = useUi((s) => s.dead)!;
  const [lives, setLives] = useState<Life[]>([]);
  useEffect(() => { void supabase!.rpc('my_past_lives').then(({ data }) => setLives((data ?? []) as Life[])); }, []);
  return (
    <div className="screen">
      <div className="card">
        <h2>{dead.name} chegou ao fim</h2>
        <p>Nível {dead.level}. O destino fecha este capítulo. Seu poder, seus itens e suas moedas ficam com ele.</p>
        <p>Uma nova vida começa com uma nova roleta: família, riqueza e poder serão sorteados de novo.</p>
        {lives.length > 0 && <small>Vidas anteriores: {lives.map((l) => `${l.name} (nível ${l.level}${l.cause ? ', ' + (CAUSE[l.cause] ?? l.cause) : ''})`).join(' · ')}</small>}
        <button className="primary" onClick={onReborn}>Nascer de novo</button>
      </div>
    </div>
  );
}
