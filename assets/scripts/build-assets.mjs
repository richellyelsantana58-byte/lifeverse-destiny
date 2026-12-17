// Uso: node build-assets.mjs <pasta KayKit Adventurers> <pasta KayKit City> <saida>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize, textureCompress, mergeDocuments, unpartition, getBounds } from '@gltf-transform/functions';
import sharp from 'sharp';

const [kk, city, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const CLIPS = ['Idle', 'Walking_A', 'Running_A', 'Jump_Idle', 'Interact', 'Cheer', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop', '1H_Ranged_Shoot', 'Spellcast_Shoot', 'Spellcast_Raise', 'Dodge_Forward', 'Hit_A', 'Death_A'];
const PROPS = /Sword|Shield|Knife|Crossbow|Axe|Mug|Staff|Wand|Spellbook|Throwable/i;
const optimize = () => [resample(), prune(), dedup(),
  textureCompress({ encoder: sharp, resize: [256, 256], targetFormat: 'png' }),
  quantize({ quantizeNormal: 8 })];

for (const name of ['Knight', 'Mage', 'Rogue', 'Barbarian']) {
  const doc = await io.read(`${kk}/addons/kaykit_character_pack_adventures/Characters/gltf/${name}.glb`);
  for (const a of doc.getRoot().listAnimations()) {
    if (CLIPS.includes(a.getName())) continue;
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  for (const n of doc.getRoot().listNodes()) if (n.getMesh() && PROPS.test(n.getName())) n.dispose();
  await doc.transform(...optimize());
  await io.write(`${out}/${name.toLowerCase()}.glb`, doc);
}

const names = ['building_A','building_B','building_C','building_D','building_E','building_F','building_G','building_H',
  'bench','streetlight','bush','car_sedan','car_taxi','road_straight','road_junction','firehydrant','box_A'];
const dir = `${city}/addons/kaykit_city_builder_bits/Assets/gltf`;
let base;
for (const n of names) {
  const doc = await io.read(`${dir}/${n}.gltf`);
  const scene = doc.getRoot().listScenes()[0];
  const wrap = doc.createNode(n);
  for (const c of scene.listChildren()) wrap.addChild(c);
  scene.addChild(wrap);
  const b = getBounds(wrap);
  console.log(n, b.max.map((v, i) => +(v - b.min[i]).toFixed(2)).join(' x '), 'minY', b.min[1].toFixed(2));
  if (!base) base = doc; else mergeDocuments(base, doc);
}
const scenes = base.getRoot().listScenes();
for (const s of scenes.slice(1)) { for (const c of s.listChildren()) scenes[0].addChild(c); s.dispose(); }
await base.transform(unpartition(), ...optimize());
await io.write(`${out}/city.glb`, base);
