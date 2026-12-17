import { Component, Suspense, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Scene } from './game/Scene';
import { Hud } from './ui/Hud';
import { Rotate } from './ui/Rotate';
import { AccountGate } from './account/AccountGate';
import { useUi } from './store';

class Boundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {};
  static getDerivedStateFromError(e: Error) { return { error: e.message }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="fatal"><h1>Não foi possível iniciar o 3D</h1><p>{this.state.error}</p><p>Atualize o Chrome e tente de novo.</p></div>;
  }
}

export function App() {
  return <Boundary><AccountGate><Game /></AccountGate></Boundary>;
}

function Game() {
  const low = useUi((s) => s.lowQuality);
  const ready = useUi((s) => s.ready);
  return (
    <>
      <Canvas shadows dpr={low ? 0.8 : [1, 1.5]} camera={{ fov: 60, near: 0.2, far: 260 }} gl={{ antialias: !low, powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <Physics timeStep={1 / 60}>
            <Scene />
          </Physics>
        </Suspense>
      </Canvas>
      {!ready && <div className="loading"><b>LIFEVERSE: DESTINY</b><span>Carregando a Vila Aurora…</span></div>}
      <Hud />
      <Rotate />
    </>
  );
}
