import { EffectComposer, Bloom, SMAA, ToneMapping, Vignette, N8AO } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useQ } from '../store';

/** Pós-processamento conforme o perfil gráfico. Em BAIXO não existe (o render vai direto à tela). */
export function Post() {
  const q = useQ();
  if (!q.post) return null;
  return (
    <EffectComposer multisampling={q.smaa ? 0 : q.antialias ? 4 : 0} enableNormalPass={false}>
      {q.ao ? <N8AO aoRadius={2.2} intensity={2.2} distanceFalloff={1.2} quality="medium" halfRes /> : <></>}
      {q.bloom ? <Bloom intensity={0.55} luminanceThreshold={0.88} luminanceSmoothing={0.25} mipmapBlur /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {q.vignette ? <Vignette offset={0.32} darkness={0.55} /> : <></>}
      {q.smaa ? <SMAA /> : <></>}
    </EffectComposer>
  );
}
