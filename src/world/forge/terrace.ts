/** Terrasse, remparts, chemin de ronde, corniche, col et abîme. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import { footprint, within } from '../build/body';
import { archWall, boxGeo, cylGeo, Kit, place } from '../build/kit';
import { boulder, cliff, groundMesh } from '../build/terrain';
import type { Stage } from '../stage';
import { mix, ridge3, smooth } from '../tex/noise';
import { crucible } from './hall';
import { BOULDERS, CRANE, deck, ground, heightAt, snowAt, STACK, VASQUE, WALK, WALLS } from './plan';

/** Sous la galerie, le terrain passe plus bas : le sol du passage est le seul que l'on voie. */
const UNDER = footprint(PASSAGES.forge, ORIGIN.forge, -0.1);
const climb = (x: number, z: number): number => { const y = z > 35 ? mix(ground(x, z), ground(x, 35) + (z - 35) * 0.36, smooth(2.2, 5, Math.abs(x))) : ground(x, z); return within(UNDER, x, z) ? Math.min(y, 1.9) : y; };
/** Le même terrain, découpé : on ne bâtit pas tout dans la même image. */
export function* buildGrounds(st: Stage): Generator<void> {
  const g = st.ground, m = st.mats, zero = () => 0;
  g.add(groundMesh(-35, 35, -6.5, 9, 0.7, (x, z) => ground(x, z), snowAt, m.get('sol'))); yield;
  g.add(groundMesh(-35, 35, 9, 25, 0.7, (x, z) => ground(x, z), snowAt, m.get('sol'))); yield;
  g.add(groundMesh(-25, 28, -35, -6.5, 1.5, zero, zero, m.get('sol_halle')), groundMesh(-33, -25, -31, -6.5, 0.7, (x, z) => (ridge3(x, 0, z, 2) - 0.6) * 0.06, zero, m.get('sol_terre'))); yield;
  g.add(groundMesh(26.4, 34.4, -31, -6.5, 0.8, () => 0.012, (x, z) => snowAt(x, z) + 0.1, m.get('sol'))); yield;
  g.add(groundMesh(-36, 0.4, 25, 53, 0.7, climb, snowAt, m.get('sol_terre'))); yield;
  g.add(groundMesh(0.4, 36, 25, 53, 0.7, climb, snowAt, m.get('sol_terre'))); yield;
  g.add(groundMesh(6, 33.6, 16.7, 22.1, 0.45, (x, z) => deck(x, Math.min(22, Math.max(16.75, z))) + 0.015, (x, z) => snowAt(x, z) - 0.15, m.get('sol'))); yield;
  g.add(groundMesh(27.8, 33.6, 10.9, 16.75, 0.45, (x, z) => deck(x, Math.min(16.69, Math.max(10.7, z))) + 0.015, (x, z) => snowAt(x, z) - 0.15, m.get('sol'))); yield;
  g.add(groundMesh(34, 74, -64, 60, 2.5, (x, z) => -1.5 - 21 * smooth(33, 58, x) + ridge3(x * 0.07, 0, z * 0.07, 4) * 7 * smooth(34, 46, x), () => 0.75, m.get('sol_roche'))); yield;
}
export function* buildTerrace(k: Kit): Generator<void> {
  // Rochers du pourtour
  k.area('falaise_o'); cliff(k, 'roche', [[-34.2, 27], [-34.2, -4.4]], { height: 13, back: 4, amp: 1.6, seed: 4 });
  k.add('roche', boxGeo(22, 19, 16, 0.9, 1.4), place(-46.2, 8, -12.6)); yield;
  k.area('mont'); cliff(k, 'roche', [[-62, -5.8], [-17, -5.8]], { height: 44, back: 24, amp: 4.5, seed: 12, base: 17, step: 1.5 }); yield;
  cliff(k, 'roche', [[-17, -5.8], [27.2, -5.8], [27.2, -44]], { height: 44, back: 24, amp: 4.5, seed: 12, base: 17, step: 1.5 }); yield;
  // Le col se resserre jusqu'à la bouche de la galerie.
  k.area('col'); cliff(k, 'roche', [[31.4, 24.6], [31.4, 34.6], [10.5, 35], [2.7, 34.9]], { height: 10, back: 4, amp: 1.7, seed: 31 }); yield;
  cliff(k, 'roche', [[-2.7, 34.9], [-10.5, 35], [-31, 34.6], [-31, 24.6]], { height: 11, back: 4, amp: 1.7, seed: 47 }); yield;
  for (const [x, z, r] of BOULDERS) boulder(k, 'roche', x, ground(x, z) + r * 0.25, z, r * 1.22, x + z);
  // Éboulis du haut du col, ouvert sur le passage
  for (let i = 0; i < 9; i++) { const x = -9 + i * 2.25; if (Math.abs(x) > 3.2) boulder(k, 'roche', x, ground(i, 35) + 0.35, 36.1 + Math.sin(i * 2.7) * 0.7, 1.15 + (i % 3) * 0.35, i * 4.1); }
  // Deux piliers sous le linteau : ils ferment le joint entre la falaise et le massif de la galerie, sinon on voit le ciel à côté de la bouche.
  for (const s of [-1, 1]) k.add('roche', boxGeo(2.6, 11, 1.9, 0.3, 0.8), place(s * 3.4, 3.4, 35.95));
  k.box('roche', 5.4, 3, 1.8, 0, 7.4, 35.4, 0, 0.12);
  yield;
  for (const [x, z] of [[-3.6, 28], [3.4, 29.6], [-3.4, 31.4], [3.9, 33.2]] as const) { const y = ground(x, z); k.beam('rondins', [x, y - 0.3, z], [x + 0.06, y + 2.3, z], 0.12, 0.12, true).beam('rondins', [x, y + 2.15, z], [x * 0.86, y + 2.2, z], 0.07).box('lampe', 0.13, 0.2, 0.13, x * 0.88, y + 1.95, z).box('fer', 0.18, 0.04, 0.18, x * 0.88, y + 2.07, z); }
  yield* rampart(k); balcony(k); yield; yield* landmarks(k);
}
function merlons(k: Kit, x0: number, x1: number, z: number, y: number, d = 0.75): void { for (let x = x0 + 0.65; x < x1 - 0.3; x += 1.9) k.box('moellons', 1.15, 1, d, x, y + 0.5, z, 0, 0.06); }
function* rampart(k: Kit): Generator<void> {
  k.area('rempart_o').box('moellons', 7.6, 3.6, 3.2, -31.3, 1.8, 23.6, 0, 0.11).box('moellons', 12.5, 3.6, 3.2, -14.6, 1.8, 23.6, 0, 0.1);
  merlons(k, -35, -27.6, 24.9, 3.55); merlons(k, -20.8, -8.4, 24.9, 3.55);
  k.box('moellons', 12.3, 0.35, 3.6, -14.6, 3.5, 23.6, 0, 0.05);
  // Brèche : pierres effondrées sur les bords seulement, le passage reste franc
  for (let i = 0; i < 16; i++) { const s = i & 1 ? 1 : -1, t = Math.abs(Math.sin(i * 5.1)); boulder(k, 'moellons', -24.15 + s * (3.35 + t * 0.55), 0.12 + (1 - t) * 0.2, 21.9 + (i / 16) * 3.6, 0.3 + t * 0.35, i * 2.3); }
  yield; k.area('porte').box('moellons', 3.4, 9, 4.2, -6.7, 4.5, 23.7, 0, 0.1).box('moellons', 3.4, 9, 4, 6.7, 4.5, 23.8, 0, 0.1);
  k.add('moellons', archWall(-5.4, 5.4, 8.4, 1.7, [{ x: 0, w: 9.9, spring: 1.6 }]), place(0, 0, 22.9));
  k.voussoirs('dalles', { x: 0, w: 9.9, spring: 1.6 }, 2, 0.6, place(0, 0, 23.75));
  for (const x of [-6.7, 6.7]) { k.box('moellons', 4, 0.5, 4.7, x, 9.1, 23.75, 0, 0.06); for (const a of [-1.4, 1.4]) for (const b of [-1.7, 0, 1.7]) k.box('moellons', 0.95, 1, 0.8, x + a, 9.8, 23.75 + b, 0, 0.05); k.add('fer', cylGeo(0.45, 0.75, 0.5, 14), place(x, 9.6, 23.75)); }
  // Le hourd au-dessus de l'arche : la herse levée s'y range.
  k.box('bois', 10.6, 3.5, 0.12, 0, 10.05, 23.1, 0, 0.02).box('bois', 10.6, 3.5, 0.12, 0, 10.05, 24.5, 0, 0.02).box('rondins', 11, 0.3, 1.9, 0, 8.5, 23.8, 0, 0.05).box('neige', 11.1, 0.16, 2, 0, 11.98, 23.8, 0, 0.05).box('bois', 11, 0.14, 1.9, 0, 11.85, 23.8, 0, 0.02);
  for (let x = -5; x <= 5.1; x += 2.5) for (const z of [23, 24.6]) k.beam('rondins', [x, 8.4, z], [x, 11.8, z], 0.2, 0.2);
  yield; k.area('ronde').box('moellons', 25.8, 3.4, 3.2, 21.3, 1.7, 23.6, 0, 0.1); merlons(k, 8.4, 34, 22.6, 3.35, 0.8);
  k.box('moellons', 21.6, WALK + 0.75, 0.55, 17.35, (WALK + 0.75) / 2 - 0.02, 16.65, 0, 0.05).box('moellons', 0.55, WALK + 0.75, 5.8, 27.85, (WALK + 0.75) / 2 - 0.02, 14.05, 0, 0.05);
  k.box('dalles', 21.8, 0.14, 0.75, 17.35, WALK + 0.78, 16.65, 0, 0.02).box('dalles', 0.75, 0.14, 5.9, 27.85, WALK + 0.78, 14.05, 0, 0.02);
}
function balcony(k: Kit): void {
  k.area('corniche').box('moellons', 0.8, 1.4, 52.2, 33.8, 0.5, -4, 0, 0.06).box('dalles', 1, 0.16, 52.2, 33.8, 1.22, -4, 0, 0.03);
  for (let z = -29; z < 22; z += 4.25) k.box('moellons', 1.15, 2, 1, 33.8, 0.75, z, 0, 0.06);
  k.box('moellons', 0.8, 2.1, 12, 33.8, 1.9, 16, 0, 0.06);
  k.add('roche', boxGeo(9, 15, 6, 0.7, 0.9), place(31.2, 6, -33.1));
  // Auvent rompu et étais, pour donner un visage au balcon
  for (const z of [-28.3, -22.8, -17.5, -12.2]) { k.beam('rondins', [27, 5, z], [31.4, 4.1, z], 0.24, 0.28).beam('rondins', [27, 2.7, z], [29.6, 4.4, z], 0.18); }
  for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) k.box('bois', 0.52, 0.06, 5.3 + Math.sin(i * 3) * 0.4, 27.5 + i * 0.48, 5.03 - i * 0.1, i < 4 ? -25.6 : -14.9, 0, 0, 0, -0.2);
  for (const z of [-22.8, -17.5]) k.beam('fer', [27, 5.6, z], [27, 3.2, z], 0.2);
}
function* landmarks(k: Kit): Generator<void> {
  // La vasque : feu de signal au centre de la terrasse
  k.area('vasque'); const { x, z } = VASQUE;
  k.add('dalles', cylGeo(2.7, 2.6, 0.24, 28), place(x, 0.12, z)).add('moellons', cylGeo(1.35, 1.1, 0.8, 20), place(x, 0.6, z));
  const bowl = new THREE.LatheGeometry([[0.2, 0.9], [1.5, 1], [2.1, 1.4], [2.25, 1.72], [2.05, 1.74], [1.85, 1.5], [0, 1.3]].map(([a, b]) => new THREE.Vector2(a, b)), 32), uv = bowl.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 13, uv.getY(i) * 3);
  k.add('fer', bowl, place(x, 0, z)); k.add('braise', new THREE.CircleGeometry(1.85, 26), place(x, 1.5, z, 0, -Math.PI / 2));
  for (let i = 0; i < 9; i++) { const a = i * 0.7; k.beam('noir', [x + Math.cos(a) * 1.5, 1.55, z + Math.sin(a) * 1.5], [x - Math.cos(a) * 0.25, 2.25, z - Math.sin(a) * 0.25], 0.2, 0.2, true); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box('fer', 0.16, 0.62, 0.3, x + Math.cos(a) * 1.75, 1.05, z + Math.sin(a) * 1.75, -a, 0, 0, -0.5); }
  // La cheminée de fonte
  yield; k.area('cheminee').add('moellons', cylGeo(2.15, 1.9, 3, 20, 0.08), place(STACK.x, 1.5, STACK.z)).add('fer', cylGeo(1.5, 1.05, 9.5, 20), place(STACK.x, 7.6, STACK.z)).add('fer', cylGeo(1.1, 1.4, 0.7, 20), place(STACK.x, 12.6, STACK.z));
  for (const [y, r] of [[3.1, 1.85], [5.4, 1.47], [7.8, 1.32], [10.2, 1.2]] as const) k.add('fer', cylGeo(r, r, 0.22, 20), place(STACK.x, y, STACK.z));
  for (const a of [0.2, 1.9, 4]) { const c = Math.cos(a), s = Math.sin(a); k.box('metal_calme', 0.75, 0.6, 0.12, STACK.x + s * 1.98, 1.15, STACK.z + c * 1.98, a); for (let i = -1; i <= 1; i++) k.box('fer', 0.07, 0.7, 0.08, STACK.x + s * 2.07 + c * i * 0.22, 1.15, STACK.z + c * 2.07 - s * i * 0.22, a); k.box('dalles', 1.1, 0.22, 0.4, STACK.x + s * 2, 1.6, STACK.z + c * 2, a); }
  // La grue à roue
  yield; k.area('grue'); const cx = CRANE.x, cz = CRANE.z, tip: [number, number, number] = [cx - 5.2, 9.2, cz - 3.4];
  k.box('bois', 2.5, 0.5, 2.5, cx, 0.25, cz, 0.3).beam('rondins', [cx, 0.3, cz], [cx, 9.6, cz], 0.5, 0.5);
  for (const [a, b] of [[1.1, 0.4], [-1.1, -0.4], [-0.4, 1.1], [0.4, -1.1]]) k.beam('rondins', [cx + a, 0.5, cz + b], [cx, 3.6, cz], 0.24);
  k.beam('rondins', [cx + 1.6, 6.9, cz + 1.05], tip, 0.32, 0.36).beam('rondins', [cx, 4.6, cz], [cx - 3.1, 8.2, cz - 2], 0.22).beam('fer', [cx, 9.5, cz], tip, 0.05, 0.05, true).beam('fer', [cx, 9.5, cz], [cx + 1.6, 6.9, cz + 1.05], 0.05, 0.05, true);
  for (const s of [-0.35, 0.35]) k.add('bois', new THREE.TorusGeometry(1.25, 0.09, 6, 26), place(cx + 0.55 * s, 2.1, cz + 0.8 * s, 1.0)); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.add('bois', boxGeo(0.12, 0.05, 0.75), new THREE.Matrix4().multiplyMatrices(place(cx, 2.1, cz, 1.0), place(Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0, 0, 0, a))); }
  k.chain('fer', tip[0], 9, 5.6, tip[2], 0.2); crucible(k, tip[0], 4.3, tip[2], 1.05);
  // Murets de couvert
  yield; k.area('murets'); for (const [wx, wz, w, ry] of WALLS) { k.box('moellons', w, 1.05, 0.85, wx, 0.5, wz, ry, 0.12); k.box('moellons', w * 0.35, 0.5, 0.75, wx + Math.cos(ry) * w * 0.28, 1.1, wz - Math.sin(ry) * w * 0.28, ry, 0.13); }
}
/** Pose un objet au sol réel. */
export const on = (x: number, z: number, ry = 0) => ({ x, y: heightAt(x, z), z, ry });
