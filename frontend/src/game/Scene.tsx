import { useEffect } from 'react';
import { City } from './City';
import { Archipelago } from './Archipelago';
import { Player } from './Player';
import { Npcs } from './Npcs';
import { Sky } from './Sky';
import { Atmosphere } from './Atmosphere';
import { Interactions } from './Interactions';
import { Combat } from './Combat';
import { Effects } from './Effects';
import { useUi } from '../store';

export function Scene() {
  const low = useUi((s) => s.lowQuality);
  useEffect(() => { useUi.getState().set({ ready: true }); }, []);
  return (
    <>
      <Sky />
      <Atmosphere />
      <City low={low} />
      <Archipelago low={low} />
      {/* Player antes de Interactions: o gesto de interagir é lido antes de o evento ser consumido */}
      <Player />
      <Npcs />
      <Interactions />
      <Combat />
      <Effects />
    </>
  );
}
