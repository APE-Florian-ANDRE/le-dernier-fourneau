/** Élites : ce que chaque trait change, et l'attribut (modèle Blender) qui le fait reconnaître de loin. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Assets, EliteId, FoeKind, ModelId } from '../core/types';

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
/** Taille, et lueur infime ajoutée au corps : le trait se lit à la silhouette. */
export const LOOK: Record<EliteId, { size: number; glow: THREE.Color }> = {
  cuirasse: { size: 1.1, glow: new THREE.Color(0, 0, 0) },
  enrage: { size: 1.06, glow: new THREE.Color(0.01, 0.0012, 0.001) },
  ardent: { size: 1.08, glow: new THREE.Color(0.012, 0.004, 0.0008) },
  meneur: { size: 1.14, glow: new THREE.Color(0, 0, 0) },
};
const MODEL: Record<EliteId, ModelId> = { cuirasse: 'e_plaque', enrage: 'e_fers', ardent: 'e_hotte', meneur: 'e_fanion' };

/** Port d'un attribut : décalage (m, repère du corps), bascule vers l'avant (rad), échelle ; `flip` le retourne ventre sur le dos. */
interface Fit { p?: readonly [number, number, number]; r: number; s?: readonly [number, number, number]; flip?: true }
/** Les modèles supposent un buste droit : la bascule rattrape la voussure de chacun. Relevé sur les poses des GLB. */
const FIT: Partial<Record<FoeKind, Fit & Partial<Record<EliteId, Partial<Fit>>>>> = {
  piocheur: { r: 0.576 },
  rodeur: { r: 0.663 },
  arbaletrier: { r: 0.314, enrage: { r: 0.12, p: [0, 0.05, 0.055] }, ardent: { p: [0, -0.03, -0.05] } },
  bouclier: { r: 0.576 }, lanterne: { r: 0.6 },
  enclume: { r: 0.611, s: [1.5, 1.35, 1.35], enrage: { s: [1.45, 1.4, 1.4] } },
  // La bête marche à plat : la plaque lui couvre l'échine, le reste s'y dresse.
  fouisseur: { r: 1.64, cuirasse: { r: 1.56, flip: true, p: [0, 0.05, -0.1], s: [1.12, 1, 1] }, enrage: { r: 1, p: [0, 0.03, -0.12] }, ardent: { r: 1.2, p: [0, -0.05, -0.12] }, meneur: { r: 0.8, p: [0, -0.05, -0.12] } },
};
/** Les braises éclairent la nuit sans la crever. */
const EMBERS = 3;
const tuned = new WeakMap<THREE.Material, THREE.Material>();
/** Même éclaircissement que le corps des Sourds, sans toucher à la matière de la bibliothèque ; une seule copie par modèle. */
function tune(m: THREE.Material): THREE.Material {
  let c = tuned.get(m);
  if (!c) {
    c = m.clone(); tuned.set(m, c);
    if (c instanceof THREE.MeshStandardMaterial) { c.color.setScalar(1.6); if (c.emissiveMap) c.emissiveIntensity = EMBERS; }
  }
  return c;
}
/** Donne à ce corps ses propres braises : la copie de `tune` sert à tous les ardents. Même programme, rien à recompiler. */
export function coalsOf(g: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const out: THREE.MeshStandardMaterial[] = [];
  const own = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial) || !(m.emissiveMap || m.emissive.r > 0)) return m;
    const c = m.clone(); c.userData.embers = c.emissiveIntensity; out.push(c);
    return c;
  };
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material); });
  return out;
}

type Geo = THREE.BufferGeometry;
let mats: { iron: THREE.Material; cloth: THREE.Material; hot: THREE.Material } | null = null;
const shapes = new Map<EliteId, { iron: Geo; hot?: Geo; cloth?: Geo }>();
const at = (g: Geo, x: number, y: number, z: number, rx = 0, rz = 0): Geo => g.rotateX(rx).rotateZ(rz).translate(x, y, z);
const bar = (r: number, h: number): Geo => new THREE.CylinderGeometry(r, r, h, 6);

/** Repli si le modèle manque : une forme sobre par trait, dans le même repère que les GLB (buste, Y vers le cou, Z devant). */
function shape(id: EliteId): { iron: Geo; hot?: Geo; cloth?: Geo } {
  let s = shapes.get(id);
  if (s) return s;
  if (id === 'cuirasse') s = { iron: at(new THREE.CylinderGeometry(0.27, 0.29, 0.52, 14, 1, true, -1.25, 2.5), 0, -0.02, 0) };
  else if (id === 'enrage') {
    const spike = (x: number, h: number, rz: number): Geo => at(new THREE.ConeGeometry(0.02, h, 5).translate(0, h / 2, 0), x, 0.08, -0.1, -0.7, rz);
    s = { iron: mergeGeometries([spike(0, 0.7, 0), spike(0.1, 0.62, -0.5), spike(-0.1, 0.62, 0.5), spike(0.15, 0.5, -1), spike(-0.15, 0.5, 1)]) };
  } else if (id === 'ardent') s = { iron: at(new THREE.CylinderGeometry(0.2, 0.16, 0.6, 12, 1, true), 0, 0, -0.37), hot: at(new THREE.CylinderGeometry(0.185, 0.185, 0.02, 12), 0, 0.26, -0.37) };
  else s = { iron: at(bar(0.018, 1.5), 0, 0.5, -0.22), cloth: at(new THREE.PlaneGeometry(0.56, 0.6), 0, 0.9, -0.2) };
  shapes.set(id, s);
  return s;
}
function fallback(id: EliteId): THREE.Object3D {
  mats ??= {
    iron: new THREE.MeshStandardMaterial({ color: 0x4a4742, roughness: 0.7, metalness: 0.5, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x6a4a1e, roughness: 0.95, side: THREE.DoubleSide }),
    hot: new THREE.MeshStandardMaterial({ color: 0x2a0f06, roughness: 0.9, emissive: 0xff5a18, emissiveIntensity: 0.8 }),
  };
  const g = new THREE.Group(), s = shape(id);
  for (const k of ['iron', 'cloth', 'hot'] as const) {
    const geo = s[k];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mats[k]);
    m.castShadow = k !== 'hot'; g.add(m);
  }
  return g;
}

/** Le sac d'un pillard, sanglé dans le dos ; mêmes règles qu'un attribut d'élite. */
export function sack(kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number, assets: Assets): THREE.Object3D {
  const g = new THREE.Group(); g.name = 'sac'; g.add(assets.spawn('p_sac').root);
  return strap(g, kind, root, chest, height, { r: FIT[kind]?.r ?? 0, p: [0, -0.12, -0.3], s: [1.15, 1.15, 1.15] });
}

/** Une cloche, sanglée comme un sac. */
export function clapper(kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number, assets: Assets): THREE.Object3D {
  const g = new THREE.Group(); g.name = 'cloche'; g.add(assets.spawn('p_clarine').root);
  return strap(g, kind, root, chest, height, { r: FIT[kind]?.r ?? 0, p: [0, -0.2, -0.45], s: [0.95, 0.95, 0.95] });
}

/** L'arme du héros, en travers du dos, poignée vers l'épaule. */
export function trophy(arm: ModelId, kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number, assets: Assets): THREE.Object3D {
  const g = new THREE.Group(), tilt = new THREE.Group(), { root: w } = assets.spawn(arm); g.name = 'arme_prise';
  w.updateWorldMatrix(true, true); w.position.sub(new THREE.Box3().setFromObject(w).getCenter(new THREE.Vector3()));
  tilt.add(w); tilt.rotation.z = arm === 'w_arc' ? 0.5 : Math.PI - 0.6; g.add(tilt);
  // Assez haut pour que la poignée dépasse de l'épaule : il fait toujours face.
  return strap(g, kind, root, chest, height, { r: FIT[kind]?.r ?? 0, p: [0.06, arm === 'w_epee' ? 0.24 : 0.14, -0.3] });
}

/** Attribut prêt à suivre l'os du buste ; géométries et matières partagées, rien à libérer. */
export function regalia(id: EliteId, kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number, assets: Assets): THREE.Object3D {
  const g = new THREE.Group(), model = assets.spawn(MODEL[id]);
  g.name = `elite_${id}`;
  if (model.placeholder) g.add(fallback(id));
  else {
    model.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(tune) : tune(m.material); });
    g.add(model.root);
  }
  const all = FIT[kind]; return strap(g, kind, root, chest, height, { r: 0, ...all, ...all?.[id] });
}
function strap(g: THREE.Object3D, kind: FoeKind, root: THREE.Object3D, chest: THREE.Object3D | null, height: number, f: Fit): THREE.Object3D {
  // Placé dans le repère du corps, puis exprimé dans celui de l'os, quelle que soit son orientation.
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), host = chest ?? root;
  if (chest) g.position.setFromMatrixPosition(chest.matrixWorld).applyMatrix4(inv); else g.position.y = height * 0.74;
  if (f.p) g.position.add(new THREE.Vector3(...f.p));
  // Un corps de remplacement se tient droit : seule la bête y garde sa bascule.
  g.rotation.set(chest || kind === 'fouisseur' ? f.r : 0, f.flip ? Math.PI : 0, 0);
  if (f.s) g.scale.set(...f.s);
  g.updateMatrix();
  g.matrix.premultiply(root.matrixWorld).premultiply(host.matrixWorld.clone().invert()).decompose(g.position, g.quaternion, g.scale);
  host.add(g);
  return g;
}
