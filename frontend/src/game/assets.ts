import { use } from 'react';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import knight from '../assets/knight.glb?url';
import mage from '../assets/mage.glb?url';
import rogue from '../assets/rogue.glb?url';
import barbarian from '../assets/barbarian.glb?url';
import city from '../assets/city.glb?url';
import village from '../assets/village.glb?url';

const urls = { knight, mage, rogue, barbarian, city, village };
export type ModelName = keyof typeof urls;

async function load(url: string) {
  // Na build de arquivo único a URL é data:, decodificada aqui sem requisição de rede.
  const buffer = url.startsWith('data:')
    ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
    : await fetch(url).then((r) => { if (!r.ok) throw new Error(`Falha ao baixar modelo (${r.status})`); return r.arrayBuffer(); });
  return new GLTFLoader().parseAsync(buffer, '');
}
const cache = new Map<ModelName, Promise<GLTF>>();
export function useModel(name: ModelName): GLTF {
  if (!cache.has(name)) cache.set(name, load(urls[name]));
  return use(cache.get(name)!);
}
