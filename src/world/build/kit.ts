/** Atelier de géométrie : on empile des pièces par matériau, puis tout est fusionné en quelques maillages. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm3, noise3 } from '../tex/noise';
import type { Materials } from './materials';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(1, 1, 1);
export const place = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): THREE.Matrix4 => new THREE.Matrix4().compose(pv.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), sv.set(1, 1, 1));

/** Déplace les sommets selon leur position : les arêtes partagées restent jointes. */
export function roughen(g: THREE.BufferGeometry, amp: number, freq: number, seed = 0): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * freq + seed, y = p.getY(i) * freq + seed * 1.7, z = p.getZ(i) * freq - seed;
    p.setXYZ(i, p.getX(i) + (noise3(x, y, z) - 0.5) * 2 * amp, p.getY(i) + (noise3(x + 31, y, z) - 0.5) * 2 * amp, p.getZ(i) + (noise3(x, y + 57, z) - 0.5) * 2 * amp);
  }
  g.computeVertexNormals(); return g;
}
/** Boîte aux coordonnées de texture en mètres ; `rough` casse les arêtes droites. */
export function boxGeo(w: number, h: number, d: number, rough = 0, seg = 0.6): THREE.BufferGeometry {
  const s = (v: number) => (rough > 0 ? Math.min(40, Math.max(1, Math.round(v / seg))) : 1);
  const g = new THREE.BoxGeometry(w, h, d, s(w), s(h), s(d)), uv = g.attributes.uv as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, uv.getX(i) * (ax ? d : w), uv.getY(i) * (ay ? d : h));
  }
  return rough > 0 ? roughen(g, rough, 0.9, w + h * 3 + d * 7) : g;
}
/** Poutre : fil du bois dans la longueur (axe Y local). */
export function cylGeo(r0: number, r1: number, h: number, sides = 10, rough = 0, open = false): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r1, r0, h, sides, rough > 0 ? Math.max(1, Math.round(h / 0.6)) : 1, open), uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(r0, r1) * 6.28, uv.getY(i) * h);
  if (rough > 0) {
    // Le raccord du cylindre partage ses positions : le bruit le garde fermé.
    const nrm = (g.attributes.normal as THREE.BufferAttribute).clone(); roughen(g, rough, 1.3, r0 * 9 + h); g.setAttribute('normal', nrm);
  }
  return g;
}
export interface Hole { x: number; w: number; spring: number }
/** Mur percé d'arches, dans le plan XY, épaisseur vers +Z. Les trous partent du sol. */
export function archWall(x0: number, x1: number, h: number, depth: number, holes: readonly Hole[]): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(x0, 0);
  for (const o of [...holes].sort((a, b) => a.x - b.x)) {
    const r = o.w / 2; s.lineTo(o.x - r, 0); s.lineTo(o.x - r, o.spring); s.absarc(o.x, o.spring, r, Math.PI, 0, true); s.lineTo(o.x + r, 0);
  }
  s.lineTo(x1, 0); s.lineTo(x1, h); s.lineTo(x0, h); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
}
/** Voûte en berceau le long de Z, taillée au pic : intrados tourné vers l'intérieur. */
export function vaultGeo(r: number, len: number, rough: number, seed: number): THREE.BufferGeometry {
  const a = Math.max(14, Math.round(r * 4)), b = Math.max(4, Math.round(len / 0.7)), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) {
    const t = (i / a) * Math.PI, z = (j / b) * len, edge = Math.min(1, Math.sin(t) * 4);
    const k = r + (Math.abs(fbm3(Math.cos(t) * r * 0.6 + seed, Math.sin(t) * r * 0.6, z * 0.6, 3) * 2 - 1) * rough * 2) * edge;
    pos.push(Math.cos(t) * k, Math.sin(t) * k, z); uv.push(t * r, z);
  }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const p = j * (a + 1) + i, s = p + a + 1; idx.push(p, s, p + 1, p + 1, s, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class Kit {
  private parts = new Map<string, THREE.BufferGeometry[]>(); private zone = '';
  readonly meshes: THREE.Mesh[] = []; private base: THREE.Matrix4 | null = null;
  /** Repère local des pièces suivantes ; null revient au monde. */
  from(m: THREE.Matrix4 | null): this { this.base = m; return this; }
  /** Pièces regroupées par zone, pour que ce qui est hors champ ne soit pas dessiné. */
  area(name: string): this { this.zone = name; return this; }
  add(mat: string, g: THREE.BufferGeometry, m?: THREE.Matrix4): this {
    const o = new THREE.BufferGeometry(), n = g.attributes.position.count;
    o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal);
    o.setAttribute('uv', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (g.index) o.setIndex(g.index); else { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; o.setIndex(new THREE.BufferAttribute(a, 1)); }
    // Copie : les attributs de la pièce d'origine peuvent resservir.
    if (m || this.base) { for (const a of ['position', 'normal']) o.setAttribute(a, o.attributes[a].clone()); if (m) o.applyMatrix4(m); if (this.base) o.applyMatrix4(this.base); }
    const k = `${this.zone}|${mat}`, l = this.parts.get(k); if (l) l.push(o); else this.parts.set(k, [o]);
    return this;
  }
  box(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rough = 0, rx = 0, rz = 0): this { return this.add(mat, boxGeo(w, h, d, rough), place(x, y, z, ry, rx, rz)); }
  cyl(mat: string, r0: number, r1: number, h: number, x: number, y: number, z: number, sides = 10, rough = 0): this { return this.add(mat, cylGeo(r0, r1, h, sides, rough), place(x, y, z)); }
  /** Pièce longue entre deux points : poutres, barres, câbles. */
  beam(mat: string, a: readonly [number, number, number], b: readonly [number, number, number], w: number, d = w, round = false): this {
    const va = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(va), l = dir.length();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    m4.compose(va.addScaledVector(dir, 0.5), rot, new THREE.Vector3(1, 1, 1));
    return this.add(mat, round ? cylGeo(w / 2, w / 2, l, 8) : boxGeo(w, l, d), m4);
  }
  /** Chaîne à maillons : anneaux alternés, du haut vers le bas. */
  chain(mat: string, x: number, y0: number, y1: number, z: number, size = 0.16): this {
    const n = Math.max(2, Math.round((y0 - y1) / (size * 1.35)));
    for (let i = 0; i < n; i++) {
      const g = new THREE.TorusGeometry(size * 0.42, size * 0.12, 4, 8); g.scale(0.72, 1.18, 1);
      this.add(mat, g, place(x, y0 - ((i + 0.5) / n) * (y0 - y1), z, (i & 1) * Math.PI / 2));
    }
    return this;
  }
  /** Claveaux autour d'une arche, dans le plan XY avant déplacement. */
  voussoirs(mat: string, o: Hole, depth: number, size: number, m: THREE.Matrix4): this {
    const r = o.w / 2 + size * 0.42, n = Math.max(7, Math.round((Math.PI * r) / (size * 1.15)) | 1);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI, key = i === (n >> 1) ? 1.3 : 1;
      const g = boxGeo((Math.PI * r) / n * 0.96, size * key, depth, 0.03, 0.4);
      this.add(mat, g, new THREE.Matrix4().multiplyMatrices(m, place(o.x + Math.cos(t) * r, o.spring + Math.sin(t) * r, 0, 0, 0, t - Math.PI / 2)));
    }
    for (const s of [-1, 1]) for (let y = 0; y < o.spring - 0.1; y += size * 1.3) {
      const h = Math.min(size * 1.26, o.spring - y);
      this.add(mat, boxGeo(size * ((Math.round(y / size) & 1) ? 1.15 : 0.85), h, depth, 0.03, 0.4), new THREE.Matrix4().multiplyMatrices(m, place(o.x + s * r, y + h / 2, 0)));
    }
    return this;
  }
  build(group: THREE.Group, mats: Materials, noCast: readonly string[] = []): void { for (const _ of this.steps(group, mats, noCast)) { /* d'un trait */ } }
  /** Un maillage fusionné par étape. */
  *steps(group: THREE.Group, mats: Materials, noCast: readonly string[] = []): Generator<void> {
    for (const [k, l] of this.parts) {
      const key = k.slice(k.indexOf('|') + 1), g = mergeGeometries(l);
      if (!g) throw new Error(`fusion impossible : ${k}`);
      for (const p of l) p.dispose();
      const m = new THREE.Mesh(g, mats.get(key)); m.name = k; m.castShadow = !noCast.includes(key); m.receiveShadow = true;
      m.matrixAutoUpdate = false; group.add(m); this.meshes.push(m); yield;
    }
    this.parts.clear();
  }
}
