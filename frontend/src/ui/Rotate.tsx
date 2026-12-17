import { useState } from 'react';

/** O jogo é em paisagem. Em pé, pede para girar; o botão tenta tela cheia e travar a orientação. */
export function Rotate() {
  const [skip, setSkip] = useState(false);
  const [failed, setFailed] = useState(false);
  if (skip) return null;
  const landscape = async () => {
    try {
      await document.documentElement.requestFullscreen();
      await (screen.orientation as ScreenOrientation & { lock(o: string): Promise<void> }).lock('landscape');
    } catch { setFailed(true); }
  };
  return (
    <div className="rotate">
      <b>Vire o celular</b>
      <p>LIFEVERSE: DESTINY é jogado deitado.</p>
      <button onClick={landscape}>Tela cheia deitada</button>
      {failed && <p>O navegador não permitiu. Ative a rotação automática e vire o aparelho.</p>}
      <button className="link" onClick={() => setSkip(true)}>Continuar em pé</button>
    </div>
  );
}
