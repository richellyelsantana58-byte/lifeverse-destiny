import { useMemo } from 'react';
import * as THREE from 'three';
import { buildCastle, grassTufts } from '@engine/decor';
import { buildingBoxes, ROADS, TILE } from '@engine/world';
import type { Piece } from '@engine/houses';
import { useModel } from './assets';
import { windify } from './shaders';

/** Peças estáticas do MegaKit (muralhas, torres) como instâncias: uma draw call por malha. */
function StaticPieces({ pieces, shadow }: { pieces: Piece[]; shadow: boolean }) {
  const { scene } = useModel('village');
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const by = new Map<string, Piece[]>();
    for (const p of pieces) by.set(p.name, [...(by.get(p.name) ?? []), p]);
    const out: THREE.InstancedMesh[] = [], up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const [name, list] of by) {
      const node = scene.getObjectByName(name); if (!node) { console.warn('peça ausente', name); continue; }
      node.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const im = new THREE.InstancedMesh(m.geometry, m.material, list.length);
        list.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(up, p.rot), one).multiply(m.matrixWorld)));
        im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; out.push(im);
      });
    }
    return out;
  }, [scene, pieces, shadow]);
  return <>{meshes.map((m) => <primitive key={m.uuid} object={m} />)}</>;
}

const roadAt = (x: number, z: number) => ROADS.some((r) => Math.abs(x - r * TILE) < 5.2 || Math.abs(z - r * TILE) < 5.2) && (Math.abs(x) < 56 && Math.abs(z) < 56);
const bladeGeo = (() => { const g = new THREE.ConeGeometry(0.07, 0.75, 3, 1); g.translate(0, 0.375, 0); return g; })();
const grassMat = windify(new THREE.MeshLambertMaterial({ color: '#ffffff' }), 0.35, 0.75);

function Grass() {
  const mesh = useMemo(() => {
    const boxes = buildingBoxes.map((b) => ({ x: b.x, z: b.z, hx: b.hx, hz: b.hz }));
    const t = grassTufts(boxes, (x, z) => { const cx = x / TILE, cz = z / TILE; return ROADS.some((r) => Math.abs(cx - r) < 0.5 || Math.abs(cz - r) < 0.5); });
    const BL = 5, im = new THREE.InstancedMesh(bladeGeo, grassMat, t.length * BL), m = new THREE.Matrix4(), c = new THREE.Color();
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    t.forEach((g, i) => {
      for (let b = 0; b < BL; b++) {
        const k = i * BL + b, a = b * 1.26 + g.h * 6;
        m.compose(new THREE.Vector3(g.x + Math.cos(a) * 0.18, 0, g.z + Math.sin(a) * 0.18), q.setFromEuler(e.set(Math.sin(a) * 0.25, a, Math.cos(a) * 0.25)), new THREE.Vector3(g.s, g.s * (0.8 + (b % 3) * 0.25), g.s));
        im.setMatrixAt(k, m); im.setColorAt(k, c.setHSL(0.26 + g.h * 0.07, 0.55, 0.3 + (b % 3) * 0.06));
      }
    });
    im.frustumCulled = false; return im;
  }, []);
  return <primitive object={mesh} />;
}

export function Decor({ low }: { low: boolean }) {
  const castle = useMemo(buildCastle, []);
  return <><StaticPieces pieces={castle} shadow={!low} />{!low && <Grass />}</>;
}
