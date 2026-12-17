import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useModel, type ModelName } from './assets';

/** Personagem GLB com esqueleto; `getAnim` devolve o clipe desejado a cada quadro. */
export function Character({ model, getAnim }: { model: ModelName; getAnim: () => string }) {
  const gltf = useModel(model);
  const scene = useMemo(() => {
    const s = clone(gltf.scene);
    s.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return s;
  }, [gltf]);
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const current = useRef<{ name: string; action: THREE.AnimationAction } | null>(null);
  useEffect(() => () => { mixer.stopAllAction(); current.current = null; }, [mixer]);
  useFrame((_, dt) => {
    const name = getAnim();
    if (current.current?.name !== name) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, name);
      if (clip) {
        const action = mixer.clipAction(clip).reset().fadeIn(0.18).play();
        current.current?.action.fadeOut(0.18);
        current.current = { name, action };
      }
    }
    mixer.update(Math.min(dt, 0.05));
  });
  return <primitive object={scene} scale={0.75} />;
}
