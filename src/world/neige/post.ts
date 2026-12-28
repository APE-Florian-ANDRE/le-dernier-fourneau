/** Le Deuxième Poste : une maison de guet en pierre, son fanal sur le toit, et le feu de veille devant sa porte. */
import * as THREE from 'three';
import { boxGeo, cylGeo, place, roughen, type Kit } from '../build/kit';
import { boulder } from '../build/terrain';
import { BRAZIERS, FIRE, POST, STORES } from './plan';

const { x: PX, z: PZ, w: W, d: D } = POST;
/** Toit plat : dessous de la dalle, dessus, et flamme du fanal. */
const EAVE = 3.2, DECK = 3.5;
export const FANAL = { x: PX, y: 5.35, z: PZ + 0.3 } as const;
const snow = (w: number, h: number, d: number, seed: number, amp = 0.06): THREE.BufferGeometry => roughen(new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w * 2.2)), 2, Math.max(2, Math.round(d * 2.2))), amp, 1, seed);

export function* buildPost(k: Kit): Generator<void> { house(k); yield; roof(k); yield; beacon(k); yield; stores(k); yield; hearth(k); yield; }

function house(k: Kit): void {
  k.area('poste').from(place(PX, 0, PZ)); const zf = D / 2, xf = W / 2;
  k.add('moellons', boxGeo(W - 0.1, EAVE + 0.3, D - 0.1, 0.05, 0.5), place(0, EAVE / 2 - 0.1, 0));
  // Chaînes d'angle et soubassement
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 7; i++) { const l = i & 1 ? 0.78 : 0.5, m = i & 1 ? 0.5 : 0.78; k.box('dalles', l, 0.43, m, a * (xf - l / 2 + 0.03), 0.2 + i * 0.455, b * (zf - m / 2 + 0.03), 0, 0.022); }
  for (const s of [-1, 1]) { k.box('moellons', W + 0.1, 0.5, 0.2, 0, 0.2, s * zf, 0, 0.04).box('moellons', 0.2, 0.5, D + 0.1, s * xf, 0.2, 0, 0, 0.04); }
  // Porte basse, linteau de fonte ; dessus, deux barres : le deuxième poste.
  k.box('ombre', 1.24, 2.1, 0.06, 0, 1.05, zf); for (let i = 0; i < 5; i++) k.box('bois', 0.225, 1.98, 0.08, -0.46 + i * 0.23, 1.04, zf + 0.03 + 0.006 * Math.sin(i * 4), 0, 0.004);
  for (const y of [0.42, 1.62]) { k.box('fer', 1.02, 0.09, 0.04, -0.03, y, zf + 0.09); for (let i = 0; i < 4; i++) k.add('fer', new THREE.SphereGeometry(0.028, 6, 5), place(-0.42 + i * 0.27, y, zf + 0.115)); }
  k.add('fer', new THREE.TorusGeometry(0.085, 0.017, 6, 14), place(0.38, 1.05, zf + 0.12)); k.box('fer', 0.1, 0.16, 0.03, 0.38, 1.13, zf + 0.09);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box('dalles', i & 1 ? 0.34 : 0.24, 0.5, 0.2, s * (0.62 + (i & 1 ? 0.17 : 0.12)), 0.27 + i * 0.52, zf + 0.05, 0, 0.016);
  k.box('fer', 1.75, 0.24, 0.2, 0, 2.24, zf + 0.06, 0, 0.006).box('dalles', 1.5, 0.16, 0.55, 0, 0.05, zf + 0.26, 0, 0.02);
  for (const s of [-1, 1]) k.box('laiton', 0.12, 0.52, 0.05, s * 0.15, 2.75, zf + 0.03, 0, 0.004); k.box('fer', 0.72, 0.74, 0.03, 0, 2.75, zf, 0, 0.004);
  // Fenêtres étroites, où l'on veille encore.
  for (const [x, z, ry] of [[-2.05, zf, 0], [2.05, zf, 0], [-xf, 0.5, -Math.PI / 2], [xf, 0.5, Math.PI / 2], [xf, -1.5, Math.PI / 2], [0.9, -zf, Math.PI]] as const) {
    const m = place(x, 1.78, z, ry), put = (mat: string, w: number, h: number, d: number, a: number, b: number, c: number): void => { k.add(mat, boxGeo(w, h, d, mat === 'dalles' ? 0.014 : 0, 0.3), new THREE.Matrix4().multiplyMatrices(m, place(a, b, c))); };
    put('fenetre', 0.42, 0.86, 0.04, 0, 0, 0.0); put('dalles', 0.86, 0.2, 0.2, 0, 0.55, 0.03); put('dalles', 0.94, 0.16, 0.3, 0, -0.52, 0.06); for (const s of [-1, 1]) put('dalles', 0.19, 0.92, 0.18, s * 0.32, 0, 0.03);
    for (const s of [-0.1, 0.1]) put('fer', 0.026, 0.9, 0.026, s, 0, 0.07); for (const y of [-0.2, 0.2]) put('fer', 0.44, 0.026, 0.026, 0, y, 0.075); put('neige', 0.84, 0.07, 0.24, 0, -0.42, 0.07);
  }
  // La lanterne de la porte
  k.beam('fer', [0.98, 2.42, zf], [0.98, 2.46, zf + 0.42], 0.045).box('lampe', 0.13, 0.2, 0.13, 0.98, 2.14, zf + 0.4).box('fer', 0.2, 0.05, 0.2, 0.98, 2.27, zf + 0.4).box('fer', 0.17, 0.03, 0.17, 0.98, 2.02, zf + 0.4).beam('fer', [0.98, 2.29, zf + 0.4], [0.98, 2.45, zf + 0.4], 0.02);
  // Congères : le vent vient du nord et de l'ouest.
  const drift = (w: number, h: number, d: number, x: number, z: number, seed: number): void => { const g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(w / 2, h, d / 2); k.add('neige', roughen(g, 0.09, 1.1, seed), place(x, -0.08, z)); };
  drift(W + 0.6, 1.15, 0.95, 0, -zf, 3); drift(0.8, 0.7, 2.2, -xf, 1.7, 7); drift(0.7, 0.5, 2, xf, 1.8, 9); drift(1.6, 0.34, 0.6, -2, zf, 12);
  k.from(null);
}
function roof(k: Kit): void {
  k.area('poste').from(place(PX, 0, PZ)); const w = W + 0.5, d = D + 0.5;
  k.box('dalles', w, 0.3, d, 0, EAVE + 0.15, 0, 0, 0.03);
  // Têtes de poutres sous la dalle, créneaux dessus.
  for (let x = -3; x <= 3.1; x += 1) for (const s of [-1, 1]) k.box('rondins', 0.2, 0.22, 0.5, x, EAVE - 0.12, s * (D / 2 + 0.08));
  const merlon = (x: number, z: number, a: number, b: number, i: number): void => { k.box('moellons', a, 0.62, b, x, DECK + 0.28, z, 0, 0.04); k.add('neige', snow(a + 0.05, 0.15, b + 0.05, i, 0.03), place(x, DECK + 0.65, z)); };
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) merlon(-3.15 + i * 1.575, s * (d / 2 - 0.24), 0.92, 0.42, i + s * 9);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) merlon(s * (w / 2 - 0.24), -1.45 + i * 1.45, 0.42, 0.85, i + s * 5 + 30);
  k.add('neige', snow(w - 0.5, 0.24, d - 0.5, 4), place(0, DECK + 0.08, 0));
  for (let i = 0; i < 26; i++) { const x = -3.65 + i * 0.292 + Math.sin(i * 7.7) * 0.08, l = 0.14 + Math.abs(Math.sin(i * 3.1)) * 0.5; k.add('glace', new THREE.ConeGeometry(0.03 + l * 0.05, l, 6), place(x, EAVE + 0.02 - l / 2, d / 2 - 0.06, 0, Math.PI)); }
  // Le conduit du poêle
  k.box('moellons', 0.7, 1.5, 0.7, -2.3, DECK + 0.7, -1.5, 0, 0.04).box('dalles', 0.9, 0.12, 0.9, -2.3, DECK + 1.48, -1.5, 0, 0.02); k.add('neige', snow(0.55, 0.12, 0.8, 8, 0.03), place(-2.5, DECK + 1.58, -1.5));
  // Échelle de fer, à l'est
  for (const s of [-1, 1]) k.beam('fer', [W / 2 + 0.16, 0.1, -2.05 + s * 0.22], [W / 2 + 0.3, DECK + 0.9, -2.05 + s * 0.22], 0.05); for (let i = 0; i < 12; i++) k.beam('fer', [W / 2 + 0.17 + i * 0.011, 0.35 + i * 0.33, -2.27], [W / 2 + 0.17 + i * 0.011, 0.35 + i * 0.33, -1.83], 0.03, 0.03, true);
  k.from(null);
}
/** Le fanal : une cage de fonte sur un socle, coiffée d'un chapeau. Il se voit de toute la crête. */
function beacon(k: Kit): void {
  k.area('poste').from(place(FANAL.x, DECK, FANAL.z));
  k.add('moellons', cylGeo(1.05, 0.9, 0.85, 14, 0.03), place(0, 0.4, 0)).add('dalles', cylGeo(1.05, 1.05, 0.14, 18), place(0, 0.88, 0));
  const pan = new THREE.LatheGeometry([[0, 0.95], [0.62, 0.98], [0.8, 1.22], [0.84, 1.34], [0.76, 1.34], [0.66, 1.16], [0, 1.12]].map(([a, b]) => new THREE.Vector2(a, b)), 20); k.add('fer', pan).add('braise', new THREE.CircleGeometry(0.68, 18), place(0, 1.2, 0, 0, -Math.PI / 2));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a); k.beam('fer', [c * 0.8, 1.2, s * 0.8], [c * 0.72, 2.95, s * 0.72], 0.06, 0.06, true); }
  for (const y of [1.75, 2.35, 2.93]) k.add('fer', new THREE.TorusGeometry(0.78 - (y - 1.2) * 0.04, 0.028, 6, 24), place(0, y, 0, 0, Math.PI / 2));
  k.add('fer', cylGeo(1.02, 0.16, 0.55, 16), place(0, 3.24, 0)).add('fer', cylGeo(0.05, 0.02, 0.5, 8), place(0, 3.72, 0)).add('neige', roughen(cylGeo(0.8, 0.2, 0.36, 16), 0.03, 2, 3), place(0, 3.38, 0));
  for (let i = 0; i < 5; i++) { const a = i * 1.26; k.beam('noir', [Math.cos(a) * 0.5, 1.18, Math.sin(a) * 0.5], [-Math.cos(a) * 0.1, 1.62, -Math.sin(a) * 0.1], 0.12, 0.12, true); }
  k.from(null);
}
/** Le bois du poêle à l'ouest, les caisses et une luge à l'est : ils tiennent dans leurs obstacles. */
function stores(k: Kit): void {
  k.area('poste'); const [a, b] = STORES;
  for (let r = 0; r < 5; r++) for (let i = 0; i < 11 - (r & 1); i++) k.add('rondins', cylGeo(0.125, 0.13, 0.86 + ((i * 5 + r) % 4) * 0.04, 7), place(a[0], 0.12 + r * 0.228, a[1] - 1.35 + i * 0.268 + (r & 1) * 0.134, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) k.beam('rondins', [a[0] - 0.36, -0.2, a[1] + s * 1.52], [a[0] - 0.4, 1.4, a[1] + s * 1.5], 0.1, 0.1, true); k.add('neige', snow(0.95, 0.2, 3, 21, 0.06), place(a[0], 1.27, a[1]));
  for (const [y, z, w, h, ry] of [[0.33, -0.42, 0.82, 0.66, 0.05], [0.29, 0.44, 0.76, 0.58, -0.1], [0.86, -0.34, 0.6, 0.4, 0.3]] as const) {
    const m = place(b[0], y, b[1] + z, ry), put = (mat: string, x0: number, y0: number, z0: number, x: number, yy: number, zz: number): void => { k.add(mat, boxGeo(x0, y0, z0), new THREE.Matrix4().multiplyMatrices(m, place(x, yy, zz))); };
    put('bois', w, h, w * 0.96, 0, 0, 0); for (const s of [-1, 1]) { put('rondins', 0.06, h + 0.02, w, s * w * 0.42, 0, 0.0); put('fer', w + 0.03, 0.045, w, 0, s * h * 0.33, 0); }
  }
  k.add('neige', snow(0.74, 0.12, 0.72, 25, 0.03), place(b[0], 0.64, b[1] + 0.46)); k.add('neige', snow(0.56, 0.1, 0.54, 26, 0.03), place(b[0], 1.1, b[1] - 0.34, 0.3));
  // Pelles à neige, appuyées contre la façade
  for (const [x, r] of [[-1.28, 0.07], [-1.5, -0.05]] as const) { const z = PZ + D / 2; k.beam('rondins', [x, 0.35, z + 0.42], [x + r, 1.72, z + 0.12], 0.036, 0.036, true).box('bois', 0.32, 0.42, 0.03, x - r * 0.2, 0.22, z + 0.45, 0, 0, -0.2); }
}
/** Le feu de veille : une couronne de pierres noircies, des bûches, une crémaillère. */
function hearth(k: Kit): void {
  k.area('poste'); const { x, z } = FIRE;
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; k.box('moellons', 0.4, 0.44 + (i % 3) * 0.05, 0.3, x + Math.sin(a) * 0.62, 0.17, z + Math.cos(a) * 0.62, a, 0.045); }
  k.add('braise', new THREE.CircleGeometry(0.52, 18), place(x, 0.27, z, 0, -Math.PI / 2));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; k.beam('noir', [x + Math.cos(a) * 0.5, 0.22, z + Math.sin(a) * 0.5], [x - Math.cos(a) * 0.12, 0.66, z - Math.sin(a) * 0.12], 0.13, 0.13, true); }
  // Pierres de siège tirées à l'écart ; assez basses pour qu'on les enjambe sans y penser.
  for (const [a, r] of [[0.9, 1.55], [2.3, 1.6], [4.1, 1.5]] as const) boulder(k, 'roche', x + Math.sin(a) * r, -0.05, z + Math.cos(a) * r, 0.2, a * 3, 0.6);
}
export const FIRES = BRAZIERS.map(([x, z]) => ({ x, y: 0, z }));
