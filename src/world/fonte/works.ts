/** Le cœur de la fonderie : la poche de coulée sous sa grue, la rigole grillagée, le four à manche, les piles de lingots. */
import * as THREE from 'three';
import { boxGeo, cylGeo, place, type Kit } from '../build/kit';
import { LADLE } from './plan';
import { ingots, lathe } from './shapes';

/** Hauteur du bain, et pied de la rigole. */
export const BATH = 2.96, SPOUT = 3.36;

export function buildLadle(k: Kit): void {
  const { x, z, top } = LADLE; k.area('coeur');
  k.add('moellons', cylGeo(2.02, 1.86, 0.5, 26, 0.03), place(x, 0.25, z)).add('dalles', cylGeo(2.08, 2.08, 0.12, 26), place(x, 0.06, z));
  k.add('fer', lathe([[0, 0.5], [1.3, 0.52], [1.55, 0.72], [1.78, 1.7], [1.95, 2.9], [2.08, top - 0.06], [2.06, top], [1.9, top], [1.84, BATH - 0.1]], 36), place(x, 0, z));
  for (const [y, r] of [[1.12, 1.67], [1.95, 1.84], [2.72, 1.95]] as const) k.add('fer_bleu', cylGeo(r, r, 0.15, 36), place(x, y, z));
  for (const [y, r] of [[1.12, 1.68], [1.95, 1.85], [2.72, 1.96]] as const) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.box('fer', 0.06, 0.06, 0.05, x + Math.sin(a) * r, y, z + Math.cos(a) * r, a); }
  k.add('metal_calme', new THREE.CircleGeometry(1.86, 36), place(x, BATH, z, 0, -Math.PI / 2));
  // Regards : le métal se voit de toute la cour, à hauteur d'homme.
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6, s = Math.sin(a), c = Math.cos(a), r = 1.76; k.box('metal_calme', 0.36, 0.2, 0.08, x + s * r, 1.54, z + c * r, a); k.box('fer', 0.52, 0.07, 0.2, x + s * (r + 0.06), 1.69, z + c * (r + 0.06), a).box('fer', 0.5, 0.05, 0.12, x + s * (r + 0.03), 1.41, z + c * (r + 0.03), a); for (const u of [-0.09, 0.09]) k.box('fer', 0.03, 0.22, 0.04, x + s * (r + 0.05) + c * u, 1.54, z + c * (r + 0.05) - s * u, a); }
  // Tourillons, anse, chaînes, chariot de la grue.
  for (const s of [-1, 1]) {
    k.add('fer', cylGeo(0.2, 0.2, 0.34, 12).rotateZ(Math.PI / 2), place(x + s * 2.02, 2.42, z)).box('fer', 0.12, 0.5, 0.42, x + s * 2.04, 2.42, z);
    k.beam('fer', [x + s * 2.06, 2.3, z], [x + s * 2.0, 4.9, z], 0.13, 0.26).beam('fer', [x + s * 2.0, 4.85, z], [x + s * 0.2, 5.9, z], 0.15, 0.26); k.chain('fer', x + s * 0.42, 8.9, 6.1, z, 0.24);
  }
  k.box('fer', 1.3, 0.34, 0.4, x, 5.95, z).add('fer', cylGeo(0.36, 0.36, 0.2, 16).rotateX(Math.PI / 2), place(x, 9, z)).box('fer_bleu', 2, 0.6, 1.3, x, 9.35, z);
  for (const s of [-0.42, 0.42]) k.beam('fer', [-18.6, 9.75, z + s], [18.6, 9.75, z + s], 0.2, 0.36); for (let u = -17; u < 18; u += 2.1) k.box('fer', 0.08, 0.1, 0.9, u, 9.72, z);
  // Bec, filet de métal, rigole sous sa grille : le feu de veille s'allume au bout.
  k.box('fer', 0.62, 0.1, 0.66, x, 2.98, z + 2.12, 0, 0, 0.12); for (const s of [-1, 1]) k.box('fer', 0.08, 0.26, 0.66, x + s * 0.27, 3.06, z + 2.12, 0, 0, 0.12); k.box('metal_calme', 0.44, 0.04, 0.62, x, 3.05, z + 2.1, 0, 0, 0.12);
  for (const w of [0.24, 0.15]) {
    const g = new THREE.PlaneGeometry(w, 2.95, 2, 12), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 2.95; p.setX(i, p.getX(i) * (1 - t * 0.4)); p.setZ(i, Math.sqrt(Math.max(0, t)) * 0.12); uv.setXY(i, p.getX(i) * 2, p.getY(i) * 0.55); }
    k.add('metal_chute', g, place(x, 1.5, SPOUT - 0.08, w > 0.2 ? 0 : 0.9));
  }
  const len = 2.02, mid = SPOUT + len / 2 - 0.12, run = new THREE.PlaneGeometry(0.34, len), uv = run.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 0.34, uv.getY(i) * len);
  k.add('metal_coule', run, place(x, 0.012, mid, 0, -Math.PI / 2)); for (const s of [-1, 1]) k.box('fer', 0.12, 0.09, len + 0.1, x + s * 0.23, 0.02, mid); for (let i = 0; i <= 10; i++) k.box('fer', 0.4, 0.03, 0.05, x, 0.04, SPOUT - 0.1 + (i / 10) * len);
}
export function buildFurnace(k: Kit): void {
  k.area('ouest'); const x = -24.5, z = 1;
  k.box('brique', 2.1, 2.5, 4.9, x, 1.25, z, 0, 0.04).box('dalles', 2.2, 0.24, 5, x, 0.12, z, 0, 0.02).box('fer', 2.24, 0.14, 5.04, x, 2.5, z);
  k.add('brique', cylGeo(1.65, 0.72, 1.9, 4).rotateY(Math.PI / 4).scale(0.9, 1, 1.9), place(x, 3.5, z)).add('brique', cylGeo(0.95, 0.78, 8.4, 14, 0.03), place(x, 8.2, z)); for (const y of [4.6, 7, 9.6, 12.2]) k.add('fer', cylGeo(0.96, 0.96, 0.14, 14), place(x, y, z));
  for (const s of [-1, 1]) {
    const Z = z + s * 1.25, X = x + 1.05; k.box('metal_calme', 0.05, 0.86, 1.2, X + 0.012, 1.06, Z); k.voussoirs('dalles', { x: 0, w: 1.24, spring: 1.1 }, 0.16, 0.24, place(X + 0.06, 0.12, Z, Math.PI / 2));
    k.box('fer', 0.16, 0.07, 1.4, X + 0.06, 0.6, Z); for (let i = -2; i <= 2; i++) k.box('fer', 0.05, 1.0, 0.05, X + 0.08, 1.08, Z + i * 0.23);
    k.beam('fer', [x - 1.02, 0, z + s * 2.3], [x - 1.02, 2.5, z + s * 2.3], 0.12).beam('fer', [x + 1.08, 0, z + s * 2.36], [x + 1.08, 2.5, z + s * 2.36], 0.12);
  }
  k.box('fer', 0.06, 1.9, 0.16, x + 1.08, 1.3, z).add('fer', new THREE.TorusGeometry(0.34, 0.035, 6, 18), place(x + 1.16, 1.5, z, Math.PI / 2)); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; k.add('fer', boxGeo(0.03, 0.66, 0.04), new THREE.Matrix4().multiplyMatrices(place(x + 1.16, 1.5, z), place(0, 0, 0, 0, a))); }
}
export function buildHeaps(k: Kit): void { k.area('coeur'); ingots(k, 8.5, 18.6, 3, 1.6, 1.2, 0.3); ingots(k, -7.5, -14.6, 3, 1.6, 1.2, -0.4); }
