import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';
import shino from '../assets/vrm/Sendagaya_Shino.vrm?url';
import shibu from '../assets/vrm/Sendagaya_Shibu.vrm?url';
import fumiriya from '../assets/vrm/Sakurada_Fumiriya.vrm?url';
import darkness from '../assets/vrm/Darkness_Shibu.vrm?url';
import { useModel } from './assets';
import { weapon } from './parts';
import { SIZE } from '@engine/appearance';

const URLS: Record<string, string> = { shino, shibu, fumiriya, darkness };
const bytes = new Map<string, Promise<ArrayBuffer>>();
const fetchBytes = (name: string) => {
  if (!bytes.has(name)) {
    const url = URLS[name];
    bytes.set(name, url.startsWith('data:')
      ? Promise.resolve(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer)
      : fetch(url).then((r) => { if (!r.ok) throw new Error(`Falha ao baixar personagem (${r.status})`); return r.arrayBuffer(); }));
  }
  return bytes.get(name)!;
};
const loadVrm = async (name: string): Promise<VRM> => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.parseAsync((await fetchBytes(name)).slice(0), '');
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene);
  if (vrm.meta?.metaVersion === '0') VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return vrm;
};
/** Cada personagem na tela precisa da própria instância (esqueleto e cabelo animados à parte). */
function useVrm(name: string): VRM | null {
  const [vrm, setVrm] = useState<VRM | null>(null);
  useEffect(() => {
    let dead = false, mine: VRM | null = null;
    loadVrm(name).then((v) => { if (dead) VRMUtils.deepDispose(v.scene); else { mine = v; setVrm(v); } }).catch((e) => console.error('VRM', e));
    return () => { dead = true; if (mine) VRMUtils.deepDispose(mine.scene); setVrm(null); };
  }, [name]);
  return vrm;
}

const MAP: Record<string, VRMHumanBoneName> = {
  hips: 'hips', spine: 'spine', chest: 'chest', head: 'head',
  upperarml: 'leftUpperArm', lowerarml: 'leftLowerArm', handl: 'leftHand', upperarmr: 'rightUpperArm', lowerarmr: 'rightLowerArm', handr: 'rightHand',
  upperlegl: 'leftUpperLeg', lowerlegl: 'leftLowerLeg', footl: 'leftFoot', toesl: 'leftToes', upperlegr: 'rightUpperLeg', lowerlegr: 'rightLowerLeg', footr: 'rightFoot', toesr: 'rightToes',
};
/** Reaproveita os clipes do esqueleto KayKit no esqueleto VRM (rotações em espaço de repouso → espaço normalizado). */
export function retargetClip(vrm: VRM, source: THREE.Object3D, clip: THREE.AnimationClip): THREE.AnimationClip {
  const q = new THREE.Quaternion(), rest = new THREE.Quaternion(), parentRest = new THREE.Quaternion(), tracks: THREE.KeyframeTrack[] = [];
  const hipsSrc = source.getObjectByName('hips'), hipsVrm = vrm.humanoid.getNormalizedBoneNode('hips');
  const scale = hipsSrc && hipsVrm ? hipsVrm.getWorldPosition(new THREE.Vector3()).y / Math.max(0.01, hipsSrc.getWorldPosition(new THREE.Vector3()).y) : 1;
  const flip = vrm.meta?.metaVersion === '0';
  for (const track of clip.tracks) {
    const [boneName, prop] = track.name.split('.');
    const node = source.getObjectByName(boneName), vrmBone = MAP[boneName];
    const target = vrmBone ? vrm.humanoid.getNormalizedBoneNode(vrmBone) : null;
    if (!node || !target) continue;
    if (prop === 'quaternion') {
      node.getWorldQuaternion(rest).invert(); node.parent!.getWorldQuaternion(parentRest);
      const v = track.values.slice();
      for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(parentRest).multiply(rest); if (flip) { q.x *= -1; q.z *= -1; } q.toArray(v, i); }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${target.name}.quaternion`, Array.from(track.times), Array.from(v)));
    } else if (prop === 'position' && boneName === 'hips') {
      const v = Array.from(track.values, (x, i) => (flip && i % 3 !== 1 ? -x : x) * scale);
      tracks.push(new THREE.VectorKeyframeTrack(`${target.name}.position`, Array.from(track.times), v));
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

export function VrmAvatar({ name, size = 'medio', getAnim = () => 'Idle', armed }: { name: string; size?: string; getAnim?: () => string; armed?: string }) {
  const vrm = useVrm(name);
  return vrm ? <Rigged vrm={vrm} size={size} getAnim={getAnim} armed={armed} /> : null;
}
function Rigged({ vrm, size, getAnim, armed }: { vrm: VRM; size: string; getAnim: () => string; armed?: string }) {
  const knight = useModel('knight');
  const mixer = useMemo(() => new THREE.AnimationMixer(vrm.scene), [vrm]);
  const clips = useMemo(() => new Map<string, THREE.AnimationClip>(), [vrm]);
  const current = useRef<{ name: string; action: THREE.AnimationAction } | null>(null);
  useEffect(() => {
    const wpn = armed ? weapon(armed) : null; const hand = vrm.humanoid.getNormalizedBoneNode('rightHand');
    if (wpn && hand) { wpn.position.set(-0.04, 0.0, 0.03); wpn.rotation.set(0, 0, -Math.PI / 2); wpn.scale.setScalar(0.7); hand.add(wpn); }
    return () => { wpn?.removeFromParent(); };
  }, [vrm, armed]);
  useEffect(() => () => { mixer.stopAllAction(); current.current = null; }, [mixer]);
  useFrame((_, dt) => {
    const n = getAnim();
    if (current.current?.name !== n) {
      let clip = clips.get(n);
      if (!clip) { const src = THREE.AnimationClip.findByName(knight.animations, n); if (src) { clip = retargetClip(vrm, knight.scene, src); clips.set(n, clip); } }
      if (clip) { const action = mixer.clipAction(clip).reset().fadeIn(0.18).play(); current.current?.action.fadeOut(0.18); current.current = { name: n, action }; }
    }
    const d = Math.min(dt, 0.05); mixer.update(d);
    // Braços do KayKit partem abertos (T); abaixa-os sobre a pose animada para o corpo ficar natural.
    const al = vrm.humanoid.getNormalizedBoneNode('leftUpperArm'), ar = vrm.humanoid.getNormalizedBoneNode('rightUpperArm');
    const flip = vrm.meta.metaVersion === '0' ? -1 : 1;
    if (al) al.rotateZ(-1.0 * flip); if (ar) ar.rotateZ(1.0 * flip);
    vrm.update(d);
  });
  return <primitive object={vrm.scene} scale={SIZE[size] * 1.45} />;
}
