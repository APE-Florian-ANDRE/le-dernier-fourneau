/** Élites : ce que chaque trait change, et l'accessoire qui le fait reconnaître de loin. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EliteId, FoeKind } from '../core/types';

export const ELITE_IDS: readonly EliteId[] = ['cuirasse', 'enrage', 'ardent', 'meneur'];
export const ELITE = {
  hp: 1.8,
  /** Cuirassé : part des dégâts reçus de face tant que la plaque tient. */
  plate: 0.4,
  /** Enragé : allure, durée des annonces (jamais sous `floor`), et chancellement plus long après une parade ou une bourrade. */
  pace: 1.25, windup: 0.92, floor: 0.8, frail: 1.5,
  /** Ardent : délai et rayon annoncés, dégâts au héros et aux Sourds. */
  fuse: 1.3, burst: 3, burstHero: 16, burstFoes: 35,
  /** Meneur : portée, dégâts des voisins, part du recul et de l'ébranlement qu'ils subissent. */
  lead: 7, might: 1.15, firm: 0.6,
};
/** Taille, et lueur ajoutée au corps. */
export const LOOK: Record<EliteId, { size: number; glow: THREE.Color }> = {
  cuirasse: { size: 1.1, glow: new THREE.Color(0.02, 0.035, 0.05) },
  enrage: { size: 1.06, glow: new THREE.Color(0.16, 0.012, 0.01) },
  ardent: { size: 1.08, glow: new THREE.Color(0.2, 0.065, 0.012) },
  meneur: { size: 1.14, glow: new THREE.Color(0.09, 0.075, 0.035) },
};

type Geo = THREE.BufferGeometry;
let mats: { iron: THREE.Material; cloth: THREE.Material; hot: THREE.Material } | null = null;
const shapes = new Map<EliteId, { iron: Geo; hot?: Geo; cloth?: Geo }>();
const at = (g: Geo, x: number, y: number, z: number, rx = 0, rz = 0): Geo => g.rotateX(rx).rotateZ(rz).translate(x, y, z);
const bar = (r: number, h: number): Geo => new THREE.CylinderGeometry(r, r, h, 6);
const join = (...g: Geo[]): Geo => mergeGeometries(g);

/** Repère de l'accessoire : origine au buste, Y vers le haut, Z vers l'avant. Une forme par trait, partagée par tous les corps. */
function shape(id: EliteId): { iron: Geo; hot?: Geo; cloth?: Geo } {
  let s = shapes.get(id);
  if (s) return s;
  if (id === 'cuirasse') {
    // Grande plaque bombée et deux épaulières carrées.
    const plate = (y: number, r0: number, r1: number, h: number): Geo => at(new THREE.CylinderGeometry(r0, r1, h, 14, 1, true, -1.25, 2.5), 0, y, 0.06);
    s = { iron: join(plate(0.12, 0.43, 0.41, 0.3), plate(-0.14, 0.4, 0.34, 0.26), at(new THREE.CylinderGeometry(0.1, 0.19, 0.16, 4), 0.33, 0.3, 0.14, 0, -0.35), at(new THREE.CylinderGeometry(0.1, 0.19, 0.16, 4), -0.33, 0.3, 0.14, 0, 0.35)) };
  } else if (id === 'enrage') {
    // Fers brisés plantés dans le dos, en éventail.
    const spike = (x: number, h: number, rz: number): Geo => at(new THREE.ConeGeometry(0.05, h, 5).translate(0, h / 2, 0), x, 0.08, -0.08, -0.6, rz);
    s = { iron: join(spike(0, 0.75, 0), spike(0.12, 0.66, -0.5), spike(-0.12, 0.66, 0.5), spike(0.17, 0.5, -1), spike(-0.17, 0.5, 1)), hot: join(spike(0.06, 0.46, -0.25), spike(-0.06, 0.46, 0.25)) };
  } else if (id === 'ardent') {
    // Hotte de braises portée sur le dos.
    const cage: Geo[] = [-0.22, 0.02, 0.26].map((y) => at(new THREE.TorusGeometry(0.21, 0.018, 5, 14), 0, 0.12 + y, -0.42, Math.PI / 2));
    for (let i = 0; i < 6; i++) cage.push(at(bar(0.016, 0.52), Math.sin(i * Math.PI / 3) * 0.21, 0.14, -0.42 + Math.cos(i * Math.PI / 3) * 0.21));
    s = { iron: join(...cage), hot: join(new THREE.IcosahedronGeometry(0.17, 0).translate(0, 0.06, -0.42), new THREE.IcosahedronGeometry(0.12, 0).translate(0.04, 0.27, -0.44)) };
  } else {
    // Hampe haute, traverse et fanion déchiré.
    const flag = new THREE.BufferGeometry();
    const v = [-0.3, 1.34, -0.24, 0.3, 1.34, -0.24, 0.26, 0.78, -0.27, 0.08, 0.92, -0.26, -0.06, 0.66, -0.28, -0.27, 0.86, -0.26];
    flag.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); flag.setIndex([0, 5, 3, 0, 3, 1, 1, 3, 2, 5, 4, 3]); flag.computeVertexNormals();
    s = { iron: join(at(bar(0.022, 1.7), 0, 0.6, -0.25), at(bar(0.018, 0.68), 0, 1.35, -0.25, 0, Math.PI / 2)), cloth: flag, hot: new THREE.SphereGeometry(0.07, 8, 6).translate(0, 1.5, -0.25) };
  }
  shapes.set(id, s);
  return s;
}

/** Accessoire prêt à suivre l'os du buste ; géométries et matières partagées, rien à libérer. */
export function regalia(id: EliteId, kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number): THREE.Object3D {
  mats ??= {
    iron: new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x7a5a24, roughness: 0.95, side: THREE.DoubleSide, emissive: 0x2a1c08 }),
    hot: new THREE.MeshStandardMaterial({ color: 0x3a1408, roughness: 0.8, emissive: 0xff5a18, emissiveIntensity: 2.2 }),
  };
  const g = new THREE.Group(), s = shape(id);
  g.name = `elite_${id}`;
  for (const k of ['iron', 'cloth', 'hot'] as const) {
    const geo = s[k];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mats[k]);
    m.castShadow = k !== 'hot'; g.add(m);
  }
  // Placé dans le repère du modèle, puis exprimé dans celui de l'os, quelle que soit son orientation.
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), host = chest ?? root;
  if (chest) g.position.setFromMatrixPosition(chest.matrixWorld).applyMatrix4(inv); else g.position.y = height * 0.74;
  if (kind === 'fouisseur') {
    // La bête marche à plat : la plaque lui couvre l'échine, le reste s'y dresse.
    if (id === 'cuirasse') { g.rotation.x = -Math.PI / 2; g.position.y -= 0.06; } else { g.position.y += 0.12; g.position.z += 0.2; }
  } else if (kind === 'enclume') g.scale.setScalar(1.4);
  g.updateMatrix();
  g.matrix.premultiply(root.matrixWorld).premultiply(host.matrixWorld.clone().invert()).decompose(g.position, g.quaternion, g.scale);
  host.add(g);
  return g;
}
