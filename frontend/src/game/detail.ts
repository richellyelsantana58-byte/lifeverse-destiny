import * as THREE from 'three';

/**
 * Detalhe procedural de superfície por shader (sem baixar texturas): granulação, sujeira, trama de tecido,
 * fios de cabelo, riscos em metal e relevo calculado por gradiente do ruído. Liga/desliga por qualidade.
 */
export type DetailKind = 'wall' | 'road' | 'prop' | 'fabric' | 'skin' | 'hair' | 'metal';
export const detail = { amount: { value: 1 }, bump: { value: 1 } };
const KIND: Record<DetailKind, number> = { wall: 0, road: 1, prop: 2, fabric: 3, skin: 4, hair: 5, metal: 6 };

const NOISE = `
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb3(vec3 p){ return 0.55 * vn3(p) + 0.3 * vn3(p * 2.1) + 0.15 * vn3(p * 4.3); }
float dH(vec3 p){
  #if DKIND == 0
    float bw = fb3(p * 2.0) * 0.5 + fb3(p * 11.0) * 0.5;
    float row = floor(p.y * 3.6), off = mod(row, 2.0) * 0.5, u = fract((p.x + p.z) * 1.1 + off), v = fract(p.y * 3.6);
    float mortar = max(step(u, 0.035), step(v, 0.07));
    return bw * 0.8 - mortar * 0.35;
  #elif DKIND == 1
    return fb3(p * 16.0) * 0.7 + vn3(p * 60.0) * 0.3;
  #elif DKIND == 2
    return fb3(p * 5.0) * 0.6 + fb3(p * 22.0) * 0.4;
  #elif DKIND == 3
    return 0.5 + 0.22 * sin(p.x * 150.0 + p.z * 40.0) * sin(p.y * 150.0 + p.z * 90.0) + (vn3(p * 40.0) - 0.5) * 0.3;
  #elif DKIND == 4
    return fb3(p * 90.0) * 0.5 + vn3(p * 260.0) * 0.5;
  #elif DKIND == 5
    return vn3(vec3(p.x * 150.0, p.y * 7.0, p.z * 150.0)) * 0.7 + vn3(vec3(p.x * 55.0, p.y * 3.0, p.z * 55.0)) * 0.3;
  #else
    return vn3(vec3(p.x * 70.0, p.y * 4.0, p.z * 70.0)) * 0.6 + vn3(p * 30.0) * 0.4;
  #endif
}`;

export function detailify<T extends THREE.Material>(m: T, kind: DetailKind, local = false): T {
  const k = KIND[kind], strength = { wall: 0.36, road: 0.6, prop: 0.45, fabric: 0.35, skin: 0.12, hair: 0.45, metal: 0.25 }[kind];
  const rough = { wall: 0.3, road: 0.25, prop: 0.25, fabric: 0.25, skin: 0.12, hair: -0.25, metal: 0.4 }[kind];
  const bump = { wall: 0.7, road: 0.5, prop: 0.5, fabric: 0.35, skin: 0.1, hair: 0.3, metal: 0.18 }[kind];
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dAmt = detail.amount; shader.uniforms.dBump = detail.bump;
    shader.vertexShader = 'varying vec3 vWP; varying mat3 vM;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      ${local ? 'vWP = position; vM = mat3(modelMatrix);' : `#ifdef USE_INSTANCING
        vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`}`);
    shader.fragmentShader = `#define DKIND ${k}\nvarying vec3 vWP; varying mat3 vM; uniform float dAmt; uniform float dBump; float dh_ = 0.5;\n${NOISE}\n` + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        dh_ = dH(vWP);
        { float a = dAmt * ${strength.toFixed(2)};
          diffuseColor.rgb *= 1.0 + (dh_ - 0.5) * 2.0 * a;
          ${kind === 'wall' || kind === 'prop' || kind === 'road' ? 'diffuseColor.rgb *= mix(1.0 - 0.22 * dAmt, 1.0, smoothstep(0.0, 2.6, vWP.y));' : ''} }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (dh_ - 0.5) * ${rough.toFixed(2)} * dAmt, 0.04, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${kind === 'metal' ? 'metalnessFactor = clamp(metalnessFactor + 0.25 * dAmt, 0.0, 1.0);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (dBump > 0.5 && dAmt > 0.0) {
          float e = 0.012; float h0 = dH(vWP);
          vec3 g = vec3(dH(vWP + vec3(e, 0.0, 0.0)) - h0, dH(vWP + vec3(0.0, e, 0.0)) - h0, dH(vWP + vec3(0.0, 0.0, e)) - h0) / e;
          vec3 gv = (viewMatrix * vec4(${local ? 'vM * g' : 'g'}, 0.0)).xyz;
          normal = normalize(normal - ${bump.toFixed(2)} * 0.03 * (gv - dot(gv, normal) * normal) * dAmt);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${kind === 'skin' ? 'totalEmissiveRadiance += vec3(0.9, 0.38, 0.28) * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0) * 0.14 * dAmt;' : ''}
        ${kind === 'hair' ? 'totalEmissiveRadiance += diffuseColor.rgb * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5) * 0.18 * dAmt;' : ''}`);
  };
  m.customProgramCacheKey = () => `detail${kind}${local}`;
  m.needsUpdate = true;
  return m;
}
