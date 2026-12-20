import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { COLORS, HAIR_COLORS, SETS, SIZE, type Appearance, type SetName } from '@engine/appearance';
import { useModel } from './assets';
import { detailify } from './detail';
import { accessory, hair, hat, outfit, weapon } from './parts';

type Gltfs = Record<SetName, THREE.Object3D>;
const PARTS = { Head: 'head', Body: 'body', ArmLeft: 'arms', ArmRight: 'arms', LegLeft: 'legs', LegRight: 'legs' } as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Monta o personagem misturando peças dos quatro modelos sobre um único esqueleto. */
function assemble(sources: Gltfs, look: Appearance, armed?: string) {
  const rig = clone(sources.knight);
  const donors = Object.fromEntries(SETS.map((s) => [s, s === 'knight' ? rig : clone(sources[s])])) as Gltfs;
  const found = new Map<string, THREE.Object3D>();
  for (const s of SETS) donors[s].traverse((o) => { if (o.name.startsWith(cap(s) + '_')) found.set(o.name, o); });
  const holder = found.get('Knight_Body')!.parent!;
  const made: THREE.Material[] = [];
  const tint = (mesh: THREE.Object3D, color: string) => mesh.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || color === '#ffffff') return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.color.set(color); m.material = mat; made.push(mat);
  });
  const clothes = COLORS[look.color as keyof typeof COLORS];
  const bone = (name: string) => rig.getObjectByName(name)!;
  const chosen: THREE.Object3D[] = [];
  for (const [part, key] of Object.entries(PARTS)) {
    const mesh = found.get(`${cap(look[key])}_${part}`) as THREE.SkinnedMesh;
    const bones = mesh.skeleton.bones.map((b) => bone(b.name) as THREE.Bone);
    mesh.bind(new THREE.Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix);
    if (part !== 'Head') tint(mesh, clothes);
    // detalhe de superfície: pele na cabeça, trama de tecido no corpo/braços/pernas (coordenadas locais: não "nada" na animação)
    const sm = mesh as THREE.Mesh;
    if (!made.includes(sm.material as THREE.Material)) { sm.material = (sm.material as THREE.Material).clone(); made.push(sm.material as THREE.Material); }
    detailify(sm.material as THREE.MeshStandardMaterial, part === 'Head' ? 'skin' : 'fabric', true);
    chosen.push(mesh);
  }
  const rigid: [THREE.Object3D, string][] = [];
  if (look.cape !== 'none') { const c = found.get(`${cap(look.cape)}_Cape`)!; tint(c, clothes); rigid.push([c, 'chest']); }
  const donorHat = found.get(`${cap(look.hat)}_Hat`) ?? (look.hat === 'knight' ? found.get('Knight_Helmet') : undefined);
  if (donorHat) rigid.push([donorHat, 'head']);
  for (const [name, o] of found) if (!chosen.includes(o) && !rigid.some(([r]) => r === o) && /_(Head|Body|Arm|Leg|Cape|Hat|Helmet)/.test(name)) o.removeFromParent();
  chosen.forEach((m) => holder.add(m));
  rigid.forEach(([o, b]) => bone(b).add(o));
  const head = bone('head'), chest = bone('chest');
  // cabelo fica escondido sob elmo/chapéu
  if (!donorHat) { const h = hair(look.hair, HAIR_COLORS[look.hairColor as keyof typeof HAIR_COLORS]); if (h) head.add(h); }
  const extra = hat(look.hat); if (extra) head.add(extra);
  const acc = accessory(look.accessory); if (acc) (look.accessory === 'oculos' || look.accessory === 'venda' ? head : chest).add(acc);
  const suit = outfit(look.outfit); if (suit) chest.add(suit);
  const wpn = armed ? weapon(armed) : null; if (wpn) bone('handslotr').add(wpn);
  rig.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return { rig, made };
}

import { VrmAvatar } from './VrmAvatar';
function Classic({ look, getAnim = () => 'Idle', armed }: { look: Appearance; getAnim?: () => string; armed?: string }) {
  const knight = useModel('knight'), mage = useModel('mage'), rogue = useModel('rogue'), barbarian = useModel('barbarian');
  const { rig, made } = useMemo(() => assemble({ knight: knight.scene, mage: mage.scene, rogue: rogue.scene, barbarian: barbarian.scene }, look, armed),
    [knight, mage, rogue, barbarian, look, armed]);
  const mixer = useMemo(() => new THREE.AnimationMixer(rig), [rig]);
  const current = useRef<{ name: string; action: THREE.AnimationAction } | null>(null);
  useEffect(() => () => { mixer.stopAllAction(); current.current = null; made.forEach((m) => m.dispose()); }, [mixer, made]);
  useFrame((_, dt) => {
    const name = getAnim();
    if (current.current?.name !== name) {
      const clip = THREE.AnimationClip.findByName(knight.animations, name);
      if (clip) {
        const action = mixer.clipAction(clip).reset().fadeIn(0.18).play();
        current.current?.action.fadeOut(0.18);
        current.current = { name, action };
      }
    }
    mixer.update(Math.min(dt, 0.05));
  });
  return <primitive object={rig} scale={SIZE[look.size]} />;
}

/** Escolhe entre o personagem anime (VRM) e o estilizado montado por peças. */
export function Avatar(props: { look: Appearance; getAnim?: () => string; armed?: string }) {
  const a = props.look.avatar;
  return a && a !== 'padrao' ? <VrmAvatar name={a} size={props.look.size} getAnim={props.getAnim} armed={props.armed} /> : <Classic {...props} />;
}
