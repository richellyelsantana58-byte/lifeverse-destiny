import * as THREE from 'three';

/** Tempo e força do vento compartilhados por todos os materiais balançantes. */
export const wind = { time: { value: 0 }, strength: { value: 1 } };

/** Faz o material balançar com o vento: a ponta (y alto) mexe mais que a base. Funciona com instâncias. */
export function windify<T extends THREE.Material>(m: T, amount = 1, tip = 3): T {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = wind.time; shader.uniforms.windStrength = wind.strength;
    shader.vertexShader = `uniform float windTime; uniform float windStrength;\n` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wp_ = instanceMatrix * vec4(position, 1.0);
      #else
        vec4 wp_ = vec4(position, 1.0);
      #endif
      float hh_ = clamp(position.y / ${tip.toFixed(1)}, 0.0, 1.5);
      float sw_ = (sin(windTime * 1.7 + wp_.x * 0.31 + wp_.z * 0.27) + 0.5 * sin(windTime * 2.9 + wp_.z * 0.53)) * windStrength * ${amount.toFixed(3)} * hh_ * hh_ * 0.35;
      transformed.x += sw_; transformed.z += sw_ * 0.6;`);
  };
  m.customProgramCacheKey = () => `wind${amount}${tip}`;
  return m;
}
