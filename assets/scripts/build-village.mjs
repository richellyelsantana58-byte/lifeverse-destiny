// Uso: node build-village.mjs <pasta glTF do Medieval Village MegaKit (Quaternius, CC0)> <saida.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, textureCompress, mergeDocuments, unpartition } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'node:fs';

const [dir, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const names = fs.readdirSync(dir).filter((f) => f.endsWith('.gltf')).map((f) => f.replace('.gltf', ''));
let base;
for (const n of names) {
  const doc = await io.read(`${dir}/${n}.gltf`);
  const scene = doc.getRoot().listScenes()[0];
  const wrap = doc.createNode(n);
  for (const c of scene.listChildren()) wrap.addChild(c);
  scene.addChild(wrap);
  if (!base) base = doc; else mergeDocuments(base, doc);
}
const scenes = base.getRoot().listScenes();
for (const s of scenes.slice(1)) { for (const c of s.listChildren()) scenes[0].addChild(c); s.dispose(); }
await base.transform(unpartition(), dedup(), prune(), textureCompress({ encoder: sharp, resize: [1024, 1024], targetFormat: 'webp', quality: 82 }), quantize({ quantizeNormal: 10 }));
await io.write(out, base);
console.log(names.length, 'peças ->', out, (fs.statSync(out).size / 1048576).toFixed(1), 'MB');
