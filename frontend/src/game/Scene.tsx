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
import { useFrame } from '@react-three/fiber';
import { useUi } from '../store';
import { Grass } from './Grass';
import { PhysProps } from './PhysProps';
import { Post } from './Post';
import { wind } from './shaders';

export function Scene() {
  const low = useUi((s) => s.quality === 'baixo');
  useEffect(() => { useUi.getState().set({ ready: true }); }, []);
  useFrame(({ clock }) => { wind.time.value = clock.elapsedTime; wind.strength.value = useUi.getState().rain ? 2.2 : 1; });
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
      <Grass />
      <PhysProps />
      <Post />
    </>
  );
}
