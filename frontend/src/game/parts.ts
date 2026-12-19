import * as THREE from 'three';
import { detailify } from './detail';

/** Cabelos, chapéus e acessórios próprios, em coordenadas do osso (cabeça começa em y=0 no pescoço). */
const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => detailify(new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }), (extra.metalness ?? 0) >= 0.4 ? 'metal' : 'fabric', true);
const hairMat = (color: string) => detailify(new THREE.MeshStandardMaterial({ color, roughness: 0.55 }), 'hair', true);
const sphere = new THREE.SphereGeometry(1, 16, 12), cone = new THREE.ConeGeometry(1, 1, 8), box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), torus = new THREE.TorusGeometry(1, 0.12, 8, 28);
function add(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, pos: number[], scale: number[], rot: number[] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.fromArray(pos); mesh.scale.fromArray(scale); mesh.rotation.set(rot[0], rot[1], rot[2]);
  g.add(mesh); return mesh;
}
const TOP = 0.98;

export function hair(style: string, color: string) {
  if (style === 'natural') return null;
  const g = new THREE.Group(), m = hairMat(color);
  const scalp = () => add(g, sphere, m, [0, TOP - 0.22, -0.12], [0.56, 0.36, 0.52]);
  if (style === 'espetado') { scalp(); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.12 + (i % 3) * 0.13; add(g, cone, m, [Math.cos(a) * r, TOP + 0.12, Math.sin(a) * r - 0.1], [0.13, 0.36, 0.13], [Math.sin(a) * r * 1.6, 0, -Math.cos(a) * r * 1.6]); } }
  if (style === 'longo') { scalp(); add(g, sphere, m, [0, 0.35, -0.42], [0.55, 0.72, 0.24]); for (const s of [-1, 1]) add(g, sphere, m, [s * 0.5, 0.42, -0.08], [0.14, 0.55, 0.24]); }
  if (style === 'rabo') { scalp(); add(g, sphere, m, [0, 0.72, -0.66], [0.19, 0.19, 0.19]); add(g, cone, m, [0, 0.34, -0.82], [0.2, 0.7, 0.2], [Math.PI + 0.3, 0, 0]); }
  if (style === 'coque') { scalp(); add(g, sphere, m, [0, TOP + 0.16, -0.22], [0.24, 0.22, 0.24]); }
  if (style === 'moicano') for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.38; add(g, cone, m, [0, 0.55 + Math.cos(a) * 0.5, Math.sin(a) * 0.5 - 0.05], [0.09, 0.42, 0.14], [a, 0, 0]); }
  if (style === 'franja') { scalp(); for (let i = 0; i < 5; i++) add(g, cone, m, [-0.36 + i * 0.18, 0.8, 0.46], [0.13, 0.4, 0.08], [Math.PI - 0.15, 0, (i - 2) * 0.12]); for (const s of [-1, 1]) add(g, cone, m, [s * 0.53, 0.55, 0.1], [0.13, 0.55, 0.13], [Math.PI, 0, s * 0.1]); }
  if (style === 'heroi') { scalp(); for (let i = 0; i < 9; i++) { const a = -1.4 + i * 0.35; add(g, cone, m, [Math.sin(a) * 0.38, TOP + Math.cos(a) * 0.16, -0.14 - (i % 2) * 0.16], [0.17, 0.55, 0.17], [-0.35, 0, -a * 0.75]); } }
  if (style === 'black') { add(g, sphere, m, [0, TOP - 0.02, -0.16], [0.72, 0.58, 0.64]); for (const s of [-1, 1]) add(g, sphere, m, [s * 0.46, 0.66, -0.2], [0.32, 0.36, 0.34]); }
  return g;
}

export function hat(id: string) {
  const g = new THREE.Group();
  if (id === 'coroa') {
    const gold = mat('#ffcc33', { metalness: 0.8, roughness: 0.25, emissive: '#553800', side: THREE.DoubleSide });
    add(g, cyl, gold, [0, TOP + 0.1, -0.06], [0.34, 0.2, 0.34]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(g, cone, gold, [Math.cos(a) * 0.34, TOP + 0.3, Math.sin(a) * 0.34 - 0.06], [0.08, 0.22, 0.08]); }
  } else if (id === 'chifres') {
    const bone = mat('#e8dcc0');
    for (const s of [-1, 1]) add(g, cone, bone, [s * 0.46, TOP + 0.08, 0], [0.13, 0.56, 0.13], [0, 0, -s * 0.65]);
  } else if (id === 'aureola') add(g, torus, new THREE.MeshBasicMaterial({ color: '#fff2a8' }), [0, TOP + 0.45, -0.05], [0.34, 0.34, 0.34], [Math.PI / 2, 0, 0]);
  else return null;
  return g;
}

export function accessory(id: string) {
  const g = new THREE.Group();
  if (id === 'oculos') {
    const frame = mat('#15151c', { metalness: 0.5 });
    for (const s of [-1, 1]) add(g, torus, frame, [s * 0.21, 0.46, 0.56], [0.14, 0.14, 0.14]);
    add(g, box, frame, [0, 0.47, 0.56], [0.14, 0.03, 0.03]);
  } else if (id === 'mochila') {
    add(g, box, mat('#8a5a32'), [0, 0, -0.45], [0.52, 0.55, 0.3]); add(g, box, mat('#6b4324'), [0, -0.1, -0.63], [0.38, 0.25, 0.1]);
  } else if (id === 'asas') {
    const white = mat('#eef3ff', { emissive: '#35406a' });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++)
      add(g, sphere, white, [s * (0.45 + i * 0.2), 0.35 - i * 0.02, -0.5], [0.13, 0.5 - i * 0.07, 0.05], [0, 0, s * (-0.5 - i * 0.2)]);
  } else if (id === 'cachecol') {
    const red = mat('#c4243a');
    add(g, torus, red, [0, 0.27, 0], [0.34, 0.3, 0.9], [Math.PI / 2, 0, 0]); add(g, box, red, [0.14, -0.02, -0.4], [0.16, 0.55, 0.07], [0.3, 0, 0.15]);
  } else if (id === 'katana') {
    add(g, box, mat('#17151f'), [0, 0, -0.46], [0.09, 1.25, 0.08], [0, 0, 0.7]);
    add(g, box, mat('#c9a227', { metalness: 0.8 }), [-0.42, 0.5, -0.46], [0.22, 0.05, 0.14], [0, 0, 0.7]);
    add(g, box, mat('#5b1220'), [-0.53, 0.63, -0.46], [0.08, 0.34, 0.08], [0, 0, 0.7]);
  } else if (id === 'aura') {
    const glow = new THREE.MeshBasicMaterial({ color: '#7a5cff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(g, cone, glow, [Math.cos(a) * 0.72, -0.35 + (i % 3) * 0.3, Math.sin(a) * 0.55], [0.08, 0.5 + (i % 4) * 0.12, 0.08]); }
  } else if (id === 'venda') {
    add(g, box, mat('#16161d'), [0, 0.27, 0.52], [0.66, 0.24, 0.12]);
  } else return null;
  return g;
}

const tube = (top: number, bottom: number, h: number) => new THREE.CylinderGeometry(top, bottom, h, 14, 1, true);
/** Trajes originais com clima de anime urbano, sobre o tronco (coordenadas do osso do peito). */
export function outfit(id: string) {
  const g = new THREE.Group(), double = { side: THREE.DoubleSide };
  const jacket = (color: string, top: number, bottom: number, h: number, y: number) => add(g, tube(top, bottom, h), mat(color, double), [0, y, 0], [1.08, 1, 0.82]);
  const gold = mat('#e0b23c', { metalness: 0.8, roughness: 0.3 });
  if (id === 'academia') {
    jacket('#1c2038', 0.36, 0.44, 0.62, -0.04); jacket('#1c2038', 0.3, 0.33, 0.2, 0.34);
    for (const y of [0.14, -0.08]) add(g, sphere, gold, [0.08, y, 0.37], [0.045, 0.045, 0.045]);
  } else if (id === 'sobretudo') {
    jacket('#23202a', 0.37, 0.62, 1.05, -0.24); jacket('#8d1f2f', 0.34, 0.39, 0.16, 0.32);
    add(g, box, gold, [0, -0.14, 0.45], [0.12, 0.08, 0.04]);
  } else if (id === 'capuz') {
    jacket('#d8485a', 0.37, 0.45, 0.66, -0.05); add(g, sphere, mat('#d8485a'), [0, 0.28, -0.32], [0.34, 0.24, 0.24]);
    for (const s of [-1, 1]) add(g, box, mat('#f4f1ea'), [s * 0.09, 0.06, 0.38], [0.025, 0.3, 0.02]);
  } else if (id === 'haori') {
    jacket('#2f6f63', 0.39, 0.6, 0.86, -0.16);
    for (const s of [-1, 1]) add(g, box, mat('#f1e7d0'), [s * 0.11, 0.06, 0.42], [0.08, 0.64, 0.05], [0, 0, s * 0.3]);
    add(g, box, mat('#1d1b22'), [0, -0.26, 0], [0.94, 0.14, 0.78]);
  } else if (id === 'ninja') {
    jacket('#2b3242', 0.36, 0.42, 0.6, -0.03); jacket('#1a1f2b', 0.31, 0.34, 0.24, 0.34);
    add(g, box, mat('#8a6a3f'), [0, 0, 0.37], [0.1, 0.82, 0.05], [0, 0, 0.8]); add(g, box, mat('#7b1f27'), [0, -0.3, 0], [0.9, 0.11, 0.72]);
  } else return null;
  return g;
}

/** Armas na mão direita (osso handslot.r). */
export function weapon(id: string) {
  const g = new THREE.Group(), steel = mat('#d7dde8', { metalness: 0.9, roughness: 0.2 }), wood = mat('#6b4324');
  if (id === 'espada') { add(g, box, steel, [0, 0.5, 0], [0.09, 0.95, 0.03]); add(g, box, mat('#c9a227', { metalness: 0.8 }), [0, 0.02, 0], [0.34, 0.06, 0.07]); add(g, box, wood, [0, -0.15, 0], [0.07, 0.3, 0.07]); }
  else if (id === 'adaga') { add(g, box, steel, [0, 0.28, 0], [0.07, 0.5, 0.025]); add(g, box, wood, [0, -0.06, 0], [0.06, 0.18, 0.06]); }
  else if (id === 'escudo') { add(g, cyl, mat('#4a7dc4', { metalness: 0.4 }), [0, 0.2, 0.1], [0.4, 0.07, 0.4], [Math.PI / 2, 0, 0]); add(g, sphere, steel, [0, 0.2, 0.17], [0.12, 0.12, 0.06]); add(g, box, steel, [0, 0.3, 0], [0.09, 0.8, 0.03]); }
  else if (id === 'cajado') { add(g, box, wood, [0, 0.35, 0], [0.06, 1.5, 0.06]); add(g, sphere, new THREE.MeshBasicMaterial({ color: '#8fd3ff' }), [0, 1.15, 0], [0.14, 0.14, 0.14]); }
  else if (id === 'arco') { add(g, torus, wood, [0, 0.3, 0], [0.55, 0.55, 0.55], [0, 0, Math.PI / 2 - 0.4]); add(g, box, mat('#eee'), [0, 0.3, 0], [0.01, 1.05, 0.01]); }
  else return null;
  return g;
}
