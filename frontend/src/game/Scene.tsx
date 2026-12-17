import { useEffect } from 'react';
import { City } from './City';
import { Player } from './Player';
import { Npcs } from './Npcs';
import { Atmosphere } from './Atmosphere';
import { Interactions } from './Interactions';
import { useUi } from '../store';

export function Scene() {
  const low = useUi((s) => s.lowQuality);
  useEffect(() => { useUi.getState().set({ ready: true }); }, []);
  return (
    <>
      <Atmosphere />
      <City low={low} />
      {/* Player antes de Interactions: o gesto de interagir é lido antes de o evento ser consumido */}
      <Player />
      <Npcs />
      <Interactions />
    </>
  );
}
