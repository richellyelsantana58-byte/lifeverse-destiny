import { useEffect } from 'react';
import { City } from './City';
import { Archipelago } from './Archipelago';
import { Player } from './Player';
import { Npcs } from './Npcs';
import { Sky } from './Sky';
import { Atmosphere } from './Atmosphere';
import { Meteor } from './Meteor';
import { Boards } from './Boards';
import { Interactions } from './Interactions';
import { Combat } from './Combat';
import { ArtsFx } from './ArtsFx';
import { Effects } from './Effects';
import { useFrame } from '@react-three/fiber';
import { useUi } from '../store';
import { Grass } from './Grass';
import { PhysProps } from './PhysProps';
import { NetLoop, Remotes } from './Remotes';
import { Boats } from './Boats';
import { Landmarks } from './Landmarks';
import { Post } from './Post';
import { wind } from './shaders';
import { detail } from './detail';
import { useQ } from '../store';

export function Scene() {
  const low = useUi((s) => s.quality === 'baixo');
  useEffect(() => { useUi.getState().set({ ready: true }); }, []);
  const q = useQ();
  useEffect(() => { detail.amount.value = q.proceduralTextures ? 1 : 0; detail.bump.value = q.normalMaps ? 1 : 0; }, [q.proceduralTextures, q.normalMaps]);
  useFrame(({ clock }) => { wind.time.value = clock.elapsedTime; wind.strength.value = useUi.getState().rain ? 2.2 : 1; });
  return (
    <>
      <Sky />
      <Atmosphere />
      <Meteor />
      <Boards />
      <City low={low} />
      <Landmarks />
      <Archipelago low={low} />
      {/* Player antes de Interactions: o gesto de interagir é lido antes de o evento ser consumido */}
      <Player />
      <Npcs />
      <Interactions />
      <Boats low={low} />
      <NetLoop />
      <Remotes />
      <Combat />
      <ArtsFx />
      <Effects />
      <Grass />
      <PhysProps />
      <Post />
    </>
  );
}
