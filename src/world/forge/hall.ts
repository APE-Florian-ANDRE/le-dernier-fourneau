/** La halle des forges : façade, nefs voûtées, fourneau, coulées, galerie. */
import * as THREE from 'three';
import { archWall, boxGeo, cylGeo, Kit, place, vaultGeo } from '../build/kit';
import { boulder } from '../build/terrain';
import { HOLES, PIERS } from './plan';

const H = 17.5;
/** Tourne un mur percé pour que son axe suive Z ; il occupe x - épaisseur … x. */
const alongZ = (x: number) => place(x, 0, 0, -Math.PI / 2);
const lathe = (pts: [number, number][], n = 28) => {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(...pts.map((v) => v[0])) * 6.28, p.getY(i));
  return g;
};
export function crucible(k: Kit, x: number, y: number, z: number, s: number): void {
  k.add('fer', lathe(([[0, 0], [0.5, 0.05], [0.72, 0.5], [0.8, 1.15], [0.86, 1.2], [0.78, 1.2], [0.66, 0.95], [0, 0.95]] as [number, number][]).map(([a, b]) => [a * s, b * s]), 20), place(x, y, z));
  k.add('metal_calme', new THREE.CircleGeometry(0.68 * s, 20), place(x, y + 0.98 * s, z, 0, -Math.PI / 2));
}

/** Découpée fin : on y vient en marchant, et chaque étape se paie dans une seule image. */
export function* buildHall(k: Kit): Generator<void> {
  yield* facade(k); yield; yield* shell(k); yield; yield* works(k); yield; gallery(k); yield;
}
function* facade(k: Kit): Generator<void> {
  k.area('facade').add('roche', archWall(-35.5, 27, H, 3, HOLES), place(0, 0, -8));
  for (const h of HOLES) k.voussoirs('moellons', h, 0.7, h.w > 8 ? 0.95 : 0.7, place(0, 0, -4.95));
  k.voussoirs('moellons', HOLES[2], 0.6, 0.8, place(0, 0, -8.1));
  yield;
  // Contreforts, corniches, dents de pierre
  for (const x of [-24.6, -12, -7.3, 7.3, 12, 25.2]) {
    k.box('moellons', 1.7, 12.5, 1.1, x, 6.25, -4.7, 0, 0.09); k.box('moellons', 2.1, 0.8, 1.6, x, 12.8, -4.5, 0, 0.07); k.box('moellons', 2.2, 1, 1.5, x, 0.5, -4.5, 0, 0.06);
  }
  k.box('moellons', 62, 0.8, 1.5, -4, 13.6, -4.6, 0, 0.08).box('moellons', 63, 1, 2.2, -4, 17.2, -4.7, 0, 0.12);
  for (let x = -34; x < 27; x += 1.55) k.box('moellons', 0.6, 0.7, 0.8, x, 16.4, -4.5, 0, 0.05);
  // L'œil du fourneau : un disque de métal vif derrière une grille, visible de toute la terrasse
  k.add('metal_calme', new THREE.CircleGeometry(1.75, 36), place(0, 12.1, -4.86));
  const ring = new THREE.TorusGeometry(1.95, 0.3, 8, 36); k.add('fer', ring, place(0, 12.1, -4.8));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; k.beam('fer', [Math.cos(a) * 1.9, 12.1 + Math.sin(a) * 1.9, -4.62], [-Math.cos(a) * 1.9, 12.1 - Math.sin(a) * 1.9, -4.62], 0.13); }
  // Tentures, glaçons
  for (const x of [-12, 12]) {
    const g = new THREE.PlaneGeometry(1.5, 7, 6, 20), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, Math.sin(p.getX(i) * 4.5 + y * 0.4) * 0.09 + Math.sin(y * 0.9) * 0.05); uv.setXY(i, p.getX(i), y); if (y < -3.3) p.setY(i, y + Math.abs(p.getX(i)) * 0.7); }
    g.computeVertexNormals(); k.add('toile', g, place(x, 8.7, -3.9)); k.beam('fer', [x - 0.95, 12.2, -3.9], [x + 0.95, 12.2, -3.9], 0.09, 0.09, true);
  }
  for (let i = 0; i < 70; i++) { const x = -34 + i * 0.87 + Math.sin(i * 7.7) * 0.3, l = 0.35 + Math.abs(Math.sin(i * 3.1)) * 1.1; k.add('glace', new THREE.ConeGeometry(0.07 + l * 0.05, l, 6), place(x, 16.72 - l / 2, -3.72 + Math.sin(i * 2.3) * 0.08, 0, Math.PI)); }
  k.box('dalles', 62, 0.12, 3.4, -4, 0.0, -6.5);
}
function* shell(k: Kit): Generator<void> {
  const door = [{ x: -26, w: 4.4, spring: 2.4 }];
  k.area('halle').add('voute', archWall(-35, -7.5, H, 3, door), alongZ(-24)).add('voute', archWall(-35, -5.2, H, 3, door), alongZ(27));
  k.voussoirs('moellons', door[0], 0.5, 0.6, alongZ(-23.9)); k.voussoirs('moellons', door[0], 0.5, 0.6, alongZ(24.1));
  k.voussoirs('moellons', door[0], 0.5, 0.6, alongZ(27.15)); k.voussoirs('moellons', door[0], 0.5, 0.6, alongZ(-26.95));
  yield;
  k.add('voute', boxGeo(52, 18, 2.4, 0.55, 0.9), place(0, 8, -35.1));
  k.add('voute', vaultGeo(8.25, 27, 0.42, 3), place(0, 8, -34.6)); for (const x of [-17, 17]) k.add('voute', vaultGeo(7.15, 27, 0.4, 9 + x), place(x, 6.6, -34.6));
  k.add('voute', boxGeo(64, 0.5, 31), place(-4, 17.6, -21));
  yield;
  // Arcades entre les nefs
  const bays = [{ x: -31.2, w: 5, spring: 3.2 }, { x: -24.25, w: 4.2, spring: 3.4 }, { x: -17.75, w: 4.2, spring: 3.4 }, { x: -10.75, w: 5, spring: 3.2 }];
  for (const x of [-8, 10]) {
    k.add('voute', archWall(-34.5, -8, 8.6, 2, bays), alongZ(x)); yield;
    for (const b of bays) for (const s of [0.05, -2.05]) k.voussoirs('dalles', b, 0.24, 0.5, alongZ(x + s));
    for (const z of PIERS) { k.box('dalles', 2.5, 0.55, 2.8, x - 1, 0.27, z, 0, 0.03).box('dalles', 2.4, 0.4, 2.6, x - 1, 3.25, z, 0, 0.03); }
  }
  yield;
  // Nervures de la grande nef
  for (const z of PIERS) for (let i = 0; i < 17; i++) { const t = ((i + 0.5) / 17) * Math.PI, r = 7.95; k.add('dalles', boxGeo(1.58, 0.75, 0.9, 0.04, 0.6), place(Math.cos(t) * r, 8 + Math.sin(t) * r, z, 0, 0, t - Math.PI / 2)); }
}
function* works(k: Kit): Generator<void> {
  k.area('ateliers');
  // Canal de métal au fond, margelle, déversoirs
  k.box('moellons', 48, 0.95, 0.55, 0, 0.47, -30.9, 0, 0.05).box('fer', 48, 0.08, 0.7, 0, 0.97, -30.9);
  const canal = new THREE.PlaneGeometry(48, 3.2, 1, 1), cu = canal.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) cu.setXY(i, cu.getX(i) * 48, cu.getY(i) * 3.2);
  k.add('metal_coule', canal, place(0, 0.62, -32.6, 0, -Math.PI / 2));
  for (const x of [-16.5, 16.5]) {
    k.box('fer', 1.5, 0.35, 2, x, 7.35, -33.2, 0, 0.02).box('fer', 0.16, 0.7, 2, x - 0.72, 7.7, -33.2).box('fer', 0.16, 0.7, 2, x + 0.72, 7.7, -33.2);
    for (const [w, dz] of [[1.05, 0], [0.8, 0.14]] as const) {
      const g = new THREE.PlaneGeometry(w, 7.4, 3, 18), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 7.4; p.setX(i, p.getX(i) * (1 - t * 0.45) * (1 + Math.sin(t * 19 + dz * 30) * 0.05)); p.setZ(i, Math.pow(Math.max(0, t), 0.6) * 0.5 + dz + Math.cos(p.getX(i) * 2.5) * 0.12); uv.setXY(i, p.getX(i) * 1.6, p.getY(i) * 0.55); }
      g.computeVertexNormals(); k.add('metal_chute', g, place(x, 4.1, -32.2));
    }
    k.box('voute', 4.4, 2.4, 1.6, x, 9, -33.6, 0, 0.2);
  }
  yield;
  // Le fourneau
  k.add('moellons', lathe([[3.6, 0], [3.7, 0.8], [3.35, 1], [3.3, 4.6], [2.7, 6.4], [1.75, 8.2], [1.6, 16]], 32), place(0, 0, -31.2));
  for (const [r, y] of [[3.42, 1.4], [3.38, 4.4], [2.75, 6.35], [1.85, 8.1], [1.72, 11]] as const) k.add('fer', cylGeo(r + 0.02, r + 0.02, 0.26, 32), place(0, y, -31.2));
  k.add('metal_calme', new THREE.CircleGeometry(1.1, 24, 0, Math.PI), place(0, 1.55, -27.72)).box('metal_calme', 2.2, 0.9, 0.05, 0, 1.1, -27.72);
  k.voussoirs('dalles', { x: 0, w: 2.3, spring: 1.55 }, 0.9, 0.45, place(0, 0, -27.75));
  for (const s of [-1, 1]) { k.beam('fer', [s * 3, 5.6, -30], [s * 16.5, 8.4, -32.8], 0.62, 0.62, true); crucible(k, s * 12, 0, -29.5, 1.05); }
  yield;
  // Creusets suspendus, chaînes, crochets, poutres roulantes
  for (const x of [-4.4, 4.4]) {
    k.beam('fer', [x, 9.8, -33.5], [x, 9.8, -8.4], 0.28, 0.4); crucible(k, x, 5.6, -20.9, 1.15);
    for (const s of [-1, 1]) { k.chain('fer', x + s * 0.85, 9.7, 6.8, -20.9, 0.2); k.chain('fer', x + s * 0.6, 9.7, 5.2 + s * 0.5, -12.2, 0.15); }
    k.chain('fer', x, 9.7, 5, -29, 0.2); yield;
  }
  for (const [x, z, y] of [[-14, -16, 3.6], [-19, -23, 3.9], [14.5, -16.6, 3.4], [19, -24, 4], [16.4, -11, 4.2], [-16.8, -11.2, 3.8]] as const) { k.chain('fer', x, 12.4, y, z, 0.17); const g = new THREE.TorusGeometry(0.19, 0.045, 6, 12, 4.4); k.add('fer', g, place(x, y - 0.18, z, 1, 0, 2.2)); }
  yield;
  // Passerelles hautes
  for (const z of [-17.75, -24.3]) {
    k.box('bois', 16.4, 0.12, 1.9, 0, 6.72, z); for (const s of [-0.8, 0.8]) { k.beam('rondins', [-8.2, 6.52, z + s], [8.2, 6.52, z + s], 0.26, 0.3); k.beam('fer', [-8, 7.75, z + s], [8, 7.75, z + s], 0.05, 0.05, true); for (let x = -7.5; x <= 7.6; x += 2.5) k.beam('fer', [x, 6.75, z + s], [x, 7.78, z + s], 0.05); }
    for (const x of [-5.4, 0, 5.4]) k.chain('fer', x, 15, 7.8, z, 0.15);
  }
  for (const s of [-1, 1]) {
    k.box('bois', 1.7, 0.1, 14, s * 23.1, 5.2, -15.3); k.beam('fer', [s * 22.3, 6.2, -22.2], [s * 22.3, 6.2, -8.4], 0.05, 0.05, true);
    for (let z = -21.6; z < -8; z += 2.6) { k.beam('fer', [s * 22.3, 5.2, z], [s * 22.3, 6.22, z], 0.05); k.beam('rondins', [s * 24, 3.9, z], [s * 22.4, 5.12, z], 0.17); }
  }
  yield;
  // Râteliers, billots, charbon
  for (const s of [-1, 1]) {
    k.beam('rondins', [s * 23.7, 1.9, -12.9], [s * 23.7, 1.9, -9.2], 0.12); for (let i = 0; i < 6; i++) { const z = -12.5 + i * 0.6; k.beam('fer', [s * 23.62, 1.95, z], [s * 23.5, 0.75 + (i % 3) * 0.2, z], 0.04); k.box('fer', 0.1, 0.16, 0.26, s * 23.5, 0.8 + (i % 3) * 0.2, z); }
  }
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.25 + (i % 7) * 0.19; boulder(k, 'noir', -22 + Math.cos(a) * r, 0.62 - r * 0.42, -10.3 + Math.sin(a) * r, 0.26 + (i % 4) * 0.07, i * 1.7); if (i % 8 === 7) yield; }
}
function gallery(k: Kit): void {
  k.area('galerie').add('voute', vaultGeo(2.62, 25.5, 0.3, 21), place(-29.5, 2.3, -30.6));
  k.add('voute', boxGeo(2.4, 7, 27, 0.28, 0.6), place(-33.3, 2.5, -18.5)).add('voute', boxGeo(6, 7, 3, 0.35, 0.6), place(-29.5, 2.5, -31.6));
  for (let z = -28.6; z < -8; z += 3.1) {
    for (const s of [-1, 1]) k.beam('rondins', [-29.5 + s * 2.3, 0, z], [-29.5 + s * 2.12, 3.3, z], 0.3, 0.3, true);
    k.beam('rondins', [-32, 3.35, z], [-27, 3.4, z], 0.34, 0.34, true);
  }
  for (const s of [-0.5, 0.5]) k.beam('fer', [-29.5 + s, 0.05, -29.8], [-29.5 + s, 0.05, -5], 0.08, 0.1);
  for (let z = -29.4; z < -5; z += 0.95) k.box('bois', 1.6, 0.07, 0.22, -29.5, 0.02, z);
}

/** Soufflet géant animé : le cuir est une cale linéaire en Y, l'ouvrir revient à l'étirer. */
export class GreatBellows {
  readonly group = new THREE.Group(); private leather: THREE.Mesh; private lid = new THREE.Group();
  constructor(x: number, z: number, side: 1 | -1, private phase: number, leather: THREE.Material, wood: THREE.Material, iron: THREE.Material) {
    const L = 5, W = 3.4, P = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= P * 2; j++) {
      const t = j / (P * 2), puff = j & 1 ? 0.2 : -0.04, w = W / 2 - 0.12 + puff, l = L + puff - 0.12;
      ([[-w, 0], [-w, l * 0.5], [-w, l], [0, l], [w, l], [w, l * 0.5], [w, 0]] as const).forEach(([a, b], i) => { pos.push(a, t * (b / L), b); uv.push(i * 0.9, t * 2.4); });
    }
    for (let j = 0; j < P * 2; j++) for (let i = 0; i < 6; i++) { const p = j * 7 + i, s = p + 7; idx.push(p, p + 1, s, s, p + 1, s + 1); }
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g0.setIndex(idx);
    const g = g0.toNonIndexed(); g.computeVertexNormals(); g0.dispose();
    this.leather = new THREE.Mesh(g, leather); this.leather.position.y = 0.55;
    const board = new THREE.Mesh(boxGeo(W, 0.16, L), wood); board.position.set(0, 0.08, L / 2); this.lid.add(board); this.lid.position.y = 0.55;
    const arm = new THREE.Mesh(boxGeo(0.26, 0.22, L + 1.1), wood); arm.position.set(0, 0.26, L / 2 + 0.4); this.lid.add(arm);
    for (const z0 of [0.8, 2.5, 4.3]) { const b = new THREE.Mesh(boxGeo(W + 0.06, 0.05, 0.16), iron); b.position.set(0, 0.18, z0); this.lid.add(b); }
    const base = new THREE.Mesh(boxGeo(W + 0.2, 0.55, L + 0.2), wood); base.position.set(0, 0.27, L / 2); const nose = new THREE.Mesh(cylGeo(0.42, 0.2, 1.7, 12), iron); nose.position.set(0, 0.6, -0.75); nose.rotation.x = -Math.PI / 2;
    this.group.add(base, nose, this.leather, this.lid); this.group.position.set(x, 0, z - L / 2); this.group.rotation.y = side * 0.0;
    this.group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  }
  update(time: number): void {
    // Longue aspiration, chasse brusque.
    const c = (time * 0.19 + this.phase) % 1, k = c < 0.68 ? c / 0.68 : 1 - (c - 0.68) / 0.32, open = 0.5 + 1.75 * k * k * (3 - 2 * k);
    this.leather.scale.y = open; this.lid.rotation.x = -Math.atan2(open, 5);
  }
}
