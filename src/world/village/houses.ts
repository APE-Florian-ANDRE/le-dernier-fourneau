/** Maisons, forge de Maud, mobilier de la place, portail, sapins. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { archWall, boxGeo, cylGeo, Kit, place, roughen } from '../build/kit';
import { boulder, cliff } from '../build/terrain';
import { BENCHES, benchTurn, BOARD, CAVE, heightAt, HEARTH, HOUSES, PORCH, PORTAL, RING, SMITHY, WAGON, WELL, type House } from './plan';
import type { Revival } from './revival';

function gable(d: number, h: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
}
function roof(k: Kit, w: number, d: number, y: number, pitch: number, seed: number, over = 0.65, holed = false): number {
  const run = d / 2 + over, top = y + (d / 2) * Math.tan(pitch), L = run / Math.cos(pitch);
  for (const s of [-1, 1]) {
    const cy = top - (run / 2) * Math.tan(pitch), cz = (s * run) / 2;
    k.add('tavaillons', boxGeo(w + 1.1, 0.14, L), place(0, cy + 0.1, cz, 0, s * pitch));
    // La neige glisse un peu : elle déborde de l'égout et manque au faîte par endroits.
    if (holed && s > 0) hole(k, w, cy, cz, L, pitch, seed);
    else k.add('neige', roughen(new THREE.BoxGeometry(w + 1.15, 0.3, L * 0.97, Math.round(w * 2), 2, 9), 0.09, 0.9, seed + s), place(0, cy + 0.27, cz + s * 0.05, 0, s * pitch));
    for (let x = -w / 2; x <= w / 2; x += 1.15) k.beam('rondins', [x, top - 0.08, 0], [x, top - run * Math.tan(pitch) - 0.05, s * run], 0.13);
    const ey = top - run * Math.tan(pitch); for (let i = 0; i < w * 2.2; i++) { const l = 0.12 + Math.abs(Math.sin(i * 4.7 + seed)) * 0.42; k.add('glace', new THREE.ConeGeometry(0.03 + l * 0.04, l, 5), place(-w / 2 - 0.3 + i * 0.47, ey + 0.05 - l / 2, s * (run + 0.02), 0, Math.PI)); }
  }
  k.add('neige', roughen(new THREE.CylinderGeometry(0.24, 0.24, w + 1.1, 9, 12), 0.05, 1.1, seed), place(0, top + 0.3, 0, 0, 0, Math.PI / 2));
  return top;
}
/** Pan crevé : bardeaux à nu, chevrons sur le noir, une bâche lestée d'un côté et ce qu'il reste de neige à l'égout. */
function hole(k: Kit, w: number, cy: number, cz: number, L: number, pitch: number, seed: number): void {
  const at = place(0, cy + 0.17, cz, 0, pitch), put = (mat: string, g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0) => k.add(mat, g, new THREE.Matrix4().multiplyMatrices(at, place(x, y, z, ry)));
  put('ombre', boxGeo(2.3, 0.02, L * 0.52), -0.9, 0.012, -0.1); for (let i = 0; i < 4; i++) put('rondins', boxGeo(0.12, 0.09, L * 0.6), -1.8 + i * 0.6, 0.05, -0.1, Math.sin(i * 5 + seed) * 0.05);
  for (let i = 0; i < 9; i++) put('tavaillons', boxGeo(0.34, 0.05, 0.42), -2.15 + i * 0.31, 0.05, (i & 1 ? 1 : -1) * L * 0.27, Math.sin(i * 3.7 + seed) * 0.5);
  put('toile_ocre', roughen(new THREE.BoxGeometry(1.9, 0.05, L * 0.66, 10, 1, 12), 0.06, 1.6, seed), 0.75, 0.09, 0); for (const z of [-0.3, 0.3]) put('rondins', boxGeo(2.05, 0.09, 0.13), 0.75, 0.15, z * L * 0.8, 0.04);
  put('neige', roughen(new THREE.BoxGeometry(w + 1.1, 0.3, L * 0.24, Math.round(w * 2), 2, 4), 0.09, 0.9, seed), 0, 0.08, L * 0.375);
}
function windowAt(k: Kit, x: number, y: number, z: number, ry: number, lit = true): void {
  const m = place(x, y, z, ry), put = (mat: string, w: number, h: number, d: number, a: number, b: number, c: number) => k.add(mat, boxGeo(w, h, d), new THREE.Matrix4().multiplyMatrices(m, place(a, b, c)));
  // Sans feu : volets tirés, barre en travers.
  if (!lit) { for (const s of [-1, 1]) put('volet', 0.43, 0.98, 0.05, s * 0.22, 0, 0.12); put('rondins', 1.05, 0.09, 0.06, 0, 0.04, 0.17); }
  put(lit ? 'fenetre' : 'ombre', 0.74, 0.86, 0.04, 0, 0, 0.02); put('rondins', 0.98, 0.12, 0.16, 0, 0.5, 0.05); put('rondins', 1.05, 0.12, 0.24, 0, -0.5, 0.08); put('neige', 1.0, 0.07, 0.2, 0, -0.41, 0.09);
  for (const s of [-1, 1]) { put('rondins', 0.12, 1, 0.14, s * 0.43, 0, 0.05); if (lit) put('volet', 0.44, 0.98, 0.05, s * 0.74, 0, 0.05); } put('rondins', 0.05, 0.88, 0.07, 0, 0, 0.05); put('rondins', 0.76, 0.05, 0.07, 0, 0.05, 0.05);
}
function buildHouse(k: Kit, h: House, i: number, r: Revival): void {
  const { w, d, wall } = h, pitch = 0.72 + (i % 3) * 0.05, lit = r.lit(i), base = h.kind === 2 ? wall : 1.05, y0 = heightAt(h.x, h.z) - 0.1;
  k.area(`maison${i % 4}`).from(place(h.x, y0, h.z, h.ry));
  k.add('moellons', boxGeo(w + 0.16, base + 0.3, d + 0.16, 0.05, 0.5), place(0, base / 2 - 0.05, 0));
  const upper = h.kind === 0 ? 'bois' : 'crepi';
  if (h.kind !== 2) k.box(upper, w, wall - base, d, 0, (wall + base) / 2, 0);
  const rise = (d / 2) * Math.tan(pitch); for (const s of [-1, 1]) k.add(h.kind === 1 ? 'crepi' : 'bois', gable(d, rise, 0.12), new THREE.Matrix4().multiplyMatrices(place(s * (w / 2 - 0.06) - 0.06, wall, 0), place(0, 0, 0, Math.PI / 2)));
  // Pans de bois
  const px = w / 2 + 0.02, pz = d / 2 + 0.02;
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.beam('rondins', [a * px, base, b * pz], [a * px, wall, b * pz], 0.24);
  for (const b of [-1, 1]) { k.beam('rondins', [-px, wall, b * pz], [px, wall, b * pz], 0.24); k.beam('rondins', [-px, base + 0.06, b * pz], [px, base + 0.06, b * pz], 0.2); }
  for (const a of [-1, 1]) { k.beam('rondins', [a * px, wall, -pz], [a * px, wall, pz], 0.24); k.beam('rondins', [a * (px + 0.02), wall, 0], [a * (px + 0.02), wall + rise - 0.1, 0], 0.18); k.beam('rondins', [a * (px + 0.02), wall + 0.1, -d * 0.3], [a * (px + 0.02), wall + rise * 0.62, 0], 0.14).beam('rondins', [a * (px + 0.02), wall + 0.1, d * 0.3], [a * (px + 0.02), wall + rise * 0.62, 0], 0.14); }
  if (h.kind === 1) for (const x of [-w * 0.27, w * 0.27]) for (const b of [-1, 1]) k.beam('rondins', [x - 0.55, base, b * pz], [x + 0.25, wall, b * pz], 0.15);
  const top = roof(k, w, d, wall, pitch, i * 7.3, 0.65, r.holed(i));
  // Porte, marche, auvent
  const dx = (i & 1 ? 1 : -1) * w * 0.12;
  k.box('volet', 1.05, 2.05, 0.1, dx, 1.05, d / 2 + 0.1).box('rondins', 1.35, 0.18, 0.26, dx, 2.16, d / 2 + 0.12).box('moellons', 1.6, 0.24, 0.8, dx, 0.12, d / 2 + 0.45, 0, 0.03).box('fer', 0.7, 0.05, 0.04, dx - 0.12, 1.6, d / 2 + 0.17).box('fer', 0.7, 0.05, 0.04, dx - 0.12, 0.55, d / 2 + 0.17).box('fer', 0.06, 0.16, 0.08, dx + 0.36, 1.1, d / 2 + 0.18);
  for (const s of [-1, 1]) k.box('rondins', 0.16, 2.1, 0.22, dx + s * 0.6, 1.1, d / 2 + 0.12);
  k.box('tavaillons', 1.8, 0.08, 0.95, dx, 2.5, d / 2 + 0.55, 0, 0, 0.4).box('neige', 1.8, 0.16, 0.95, dx, 2.62, d / 2 + 0.56, 0, 0.04, 0.4); k.beam('fer', [dx + 0.95, 2.3, d / 2 + 0.1], [dx + 0.95, 2.3, d / 2 + 0.5], 0.04).box(lit ? 'lampe' : 'fer', 0.13, 0.2, 0.13, dx + 0.95, 2.08, d / 2 + 0.5).box('fer', 0.2, 0.05, 0.2, dx + 0.95, 2.21, d / 2 + 0.5);
  windowAt(k, dx - w * 0.3 * Math.sign(dx) * 1.45, 1.75, d / 2 + 0.05, 0, lit); windowAt(k, -w / 2 - 0.05, 1.8, 0.4, -Math.PI / 2, lit); windowAt(k, w / 2 + 0.05, wall + rise * 0.28, 0, Math.PI / 2, lit);
  if (i === 5 && r.candle) k.cyl('papier', 0.035, 0.04, 0.16, dx + 0.62, 0.33, d / 2 + 0.55, 8).box('lampe', 0.03, 0.06, 0.03, dx + 0.62, 0.44, d / 2 + 0.55);
  // Cheminée, tas de bois, congères
  const cx = w * 0.3; k.box('moellons', 0.95, top - wall + 1.7, 0.95, cx, wall + (top - wall + 1.7) / 2, -d * 0.16, 0, 0.05).box('dalles', 1.15, 0.14, 1.15, cx, top + 1.72, -d * 0.16).box('neige', 1.0, 0.14, 0.4, cx, top + 1.84, -d * 0.16 - 0.35, 0, 0.03);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9 - (r & 1); c++) k.add('rondins', cylGeo(0.13, 0.13, 0.95, 7), place(w / 2 + 0.75, 0.2 + r * 0.24, -1.55 + c * 0.27 + (r & 1) * 0.13, 0, 0, Math.PI / 2));
  k.box('neige', 1.15, 0.2, 2.5, w / 2 + 0.75, 1.12, -0.42, 0, 0.06);
  k.add('neige', roughen(new THREE.BoxGeometry(w + 0.9, 0.7, 0.9, 16, 3, 4), 0.16, 1, i), place(0, 0.08, -d / 2 - 0.35)); k.add('neige', roughen(new THREE.BoxGeometry(0.8, 0.6, d, 4, 3, 14), 0.16, 1, i + 9), place(-w / 2 - 0.3, 0.05, 0));
  k.from(null);
}
/** Position monde du haut de la cheminée. */
export function chimney(h: House, i: number): [number, number, number] {
  const top = h.wall + (h.d / 2) * Math.tan(0.72 + (i % 3) * 0.05), lx = h.w * 0.3, lz = -h.d * 0.16, c = Math.cos(h.ry), s = Math.sin(h.ry);
  return [h.x + lx * c + lz * s, top + 1.9, h.z - lx * s + lz * c];
}
function smithy(k: Kit): void {
  const { w, d } = SMITHY; k.area('forge_maud').from(place(SMITHY.x, 0, SMITHY.z, SMITHY.ry));
  k.box('dalles', w + 0.6, 0.14, d + 0.8, 0, 0.0, 0.2); k.box('moellons', w + 0.3, 3.4, 0.45, 0, 1.7, -d / 2, 0, 0.05);
  for (const s of [-1, 1]) { k.box('moellons', 0.45, 2.1, d - 1.2, (s * w) / 2, 1.05, -0.6, 0, 0.05).box('bois', 0.12, 1.3, d - 1.2, (s * w) / 2, 2.75, -0.6); k.beam('rondins', [(s * w) / 2, 0, d / 2], [(s * w) / 2, 3.35, d / 2], 0.3).beam('rondins', [(s * w) / 2, 2.5, d / 2], [(s * (w - 1.8)) / 2, 3.3, d / 2], 0.17); }
  k.beam('rondins', [-w / 2 - 0.3, 3.35, d / 2], [w / 2 + 0.3, 3.35, d / 2], 0.3); const top = roof(k, w, d, 3.35, 0.62, 77);
  // Foyer et hotte
  k.box('moellons', 2.1, 0.95, 1.6, 1.7, 0.47, -1.4, 0, 0.05).box('braise', 1.35, 0.05, 0.95, 1.7, 0.97, -1.3); k.add('fer', new THREE.CylinderGeometry(0.45, 1.15, 1.3, 4, 1, true), place(1.7, 2.75, -1.4, Math.PI / 4)); k.box('moellons', 0.95, top - 1.6, 0.95, 1.7, 3.4 + (top - 1.6) / 2, -1.5, 0, 0.05);
  // Établi, outils pendus, lames en attente, bac de trempe
  k.box('bois', 2.4, 0.1, 0.75, -1.9, 0.92, -2, 0).box('rondins', 0.12, 0.9, 0.6, -2.95, 0.45, -2).box('rondins', 0.12, 0.9, 0.6, -0.85, 0.45, -2); k.beam('rondins', [-3.1, 2.05, -2.2], [0.3, 2.05, -2.2], 0.09);
  for (let i = 0; i < 9; i++) { const x = -2.9 + i * 0.36, l = 0.45 + (i % 3) * 0.16; k.box('fer', 0.035, l, 0.035, x, 1.98 - l / 2, -2.14); k.box('fer', i % 2 ? 0.22 : 0.07, 0.1, 0.06, x, 1.98 - l, -2.14); }
  for (let i = 0; i < 5; i++) k.box('fer', 0.055, 0.95, 0.012, -2.6 + i * 0.4, 1.05, -1.62, 0, 0, -0.5);
  k.cyl('bois', 0.42, 0.46, 0.7, -2.6, 0.35, 0.4, 16).add('glace', new THREE.CircleGeometry(0.4, 16), place(-2.6, 0.64, 0.4, 0, -Math.PI / 2));
  k.beam('fer', [w / 2 + 0.1, 3, d / 2 + 0.1], [w / 2 + 0.1, 3, d / 2 + 1.1], 0.06).box('bois', 0.07, 0.6, 0.8, w / 2 + 0.1, 2.55, d / 2 + 0.65).box('fer', 0.09, 0.12, 0.42, w / 2 + 0.1, 2.65, d / 2 + 0.65).box('fer', 0.09, 0.28, 0.09, w / 2 + 0.1, 2.45, d / 2 + 0.65);
  k.from(null);
}
function square(k: Kit, r: Revival): void {
  k.area('place'); const { x, z } = HEARTH;
  k.add('dalles', cylGeo(3.3, 3.2, 0.16, 36), place(x, 0.05, z)); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.box('moellons', 0.74, 0.72, 0.5, x + Math.sin(a) * 2.05, 0.4, z + Math.cos(a) * 2.05, a, 0.07); }
  k.add('braise', new THREE.CircleGeometry(1.85, 28), place(x, 0.42, z, 0, -Math.PI / 2)); for (let i = 0; i < 9; i++) { const a = i * 0.698; k.beam('noir', [x + Math.cos(a) * 1.45, 0.42, z + Math.sin(a) * 1.45], [x - Math.cos(a) * 0.2, 1.5, z - Math.sin(a) * 0.2], 0.22, 0.22, true); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.beam('fer', [x + Math.cos(a) * 2.3, 0, z + Math.sin(a) * 2.3], [x, 4.4, z], 0.11); } k.chain('fer', x, 4.3, 2.9, z, 0.13); k.add('fer', new THREE.SphereGeometry(0.42, 18, 10, 0, 6.283, Math.PI * 0.42), place(x, 2.75, z)).add('fer', new THREE.TorusGeometry(0.41, 0.03, 6, 18), place(x, 2.85, z, 0, Math.PI / 2));
  for (const [bx, bz] of BENCHES) { k.from(place(bx, 0, bz, benchTurn(bx, bz))); k.box('bois', 1.8, 0.09, 0.42, 0, 0.46, 0).box('rondins', 0.14, 0.42, 0.36, -0.7, 0.21, 0).box('rondins', 0.14, 0.42, 0.36, 0.7, 0.21, 0).from(null); }
  // Puits
  k.add('moellons', cylGeo(1.12, 1.05, 0.95, 18, 0.04), place(WELL.x, 0.47, WELL.z)).add('ombre', new THREE.CircleGeometry(0.8, 18), place(WELL.x, 0.96, WELL.z, 0, -Math.PI / 2));
  for (const s of [-1, 1]) k.beam('rondins', [WELL.x + s * 0.95, 0.4, WELL.z], [WELL.x + s * 0.95, 2.6, WELL.z], 0.15); k.beam('rondins', [WELL.x - 1.05, 2, WELL.z], [WELL.x + 1.05, 2, WELL.z], 0.13, 0.13, true).beam('rondins', [WELL.x, 2, WELL.z], [WELL.x, 1.25, WELL.z], 0.03);
  k.cyl('bois', 0.14, 0.17, 0.28, WELL.x, 1.15, WELL.z, 12); k.from(place(WELL.x, 0, WELL.z)); for (const s of [-1, 1]) k.box('tavaillons', 2.5, 0.07, 1, 0, 2.75, s * 0.38, 0, 0, s * 0.7).box('neige', 2.5, 0.15, 0.95, 0, 2.88, s * 0.38, 0, 0.03, s * 0.7); k.from(null);
  // Fanions tendus au-dessus de la place
  const poles: [number, number][] = [[-7.4, 8.2], [6.6, 6.4], [7.6, -4.4], [-6.6, -6.2]];
  poles.forEach(([a, b], i) => {
    k.beam('rondins', [a, 0, b], [a, 4.7, b], 0.15, 0.15, true); if (!r.flags) return; const [c, e] = poles[(i + 1) % 4];
    const pt = (t: number): [number, number, number] => [a + (c - a) * t, 4.55 - Math.sin(t * Math.PI) * 0.75, b + (e - b) * t];
    for (let j = 0; j < 14; j++) { const p = pt(j / 14), q = pt((j + 1) / 14); k.beam('rondins', p, q, 0.025);
      if (r.lanterns && j % 4 === 2) k.box('fer', 0.16, 0.04, 0.16, p[0], p[1] - 0.09, p[2]).box('lampe', 0.12, 0.18, 0.12, p[0], p[1] - 0.2, p[2]).box('fer', 0.14, 0.03, 0.14, p[0], p[1] - 0.31, p[2]);
      if (j % 2) { const g = new THREE.PlaneGeometry(0.34, 0.5, 1, 1), pp = g.attributes.position as THREE.BufferAttribute; pp.setX(2, -0.04); pp.setX(3, 0.04); k.add(j % 4 === 1 ? 'toile' : 'toile_ocre', g, place(p[0], p[1] - 0.26, p[2], Math.atan2(-(e - b), c - a))); } }
  });
}
/** Bâche du chariot d'Anselin, à part : elle peut brûler. */
export function tarpaulin(mat: THREE.Material): THREE.Mesh {
  const g = roughen(new THREE.CylinderGeometry(0.95, 0.95, 2.4, 14, 5, true, -Math.PI / 2, Math.PI), 0.05, 2, 3); g.applyMatrix4(place(0, 1.45, 0, 0, -Math.PI / 2));
  const m = new THREE.Mesh(g, mat); m.position.set(WAGON.x, 0, WAGON.z); m.rotation.y = WAGON.ry; m.castShadow = m.receiveShadow = true; m.name = 'bache'; return m;
}
function boardAndWagon(k: Kit): void {
  k.area('place').from(place(BOARD.x, 0, BOARD.z, BOARD.ry));
  for (const s of [-1, 1]) k.beam('rondins', [s * 1.1, 0, 0], [s * 1.1, 2.6, 0], 0.17); k.box('bois', 2.1, 1.3, 0.08, 0, 1.55, 0); for (const s of [-1, 1]) k.box('tavaillons', 2.8, 0.07, 0.5, 0, 2.66, s * 0.2, 0, 0, s * 0.55).box('neige', 2.8, 0.14, 0.48, 0, 2.77, s * 0.2, 0, 0.03, s * 0.55);
  ([[-0.62, 1.75, 0.5, 0.62, 0.05], [0.02, 1.62, 0.55, 0.42, -0.04], [0.62, 1.8, 0.42, 0.55, 0.07], [-0.3, 1.18, 0.42, 0.3, -0.06], [0.5, 1.2, 0.5, 0.34, 0.03]] as const).forEach(([x, y, w, h, r]) => k.box('papier', w, h, 0.012, x, y, 0.05, 0, 0, 0, r).box('fer', 0.03, 0.03, 0.03, x, y + h * 0.42, 0.06));
  k.beam('toile', [-0.62, 1.75, 0.07], [0.02, 1.62, 0.07], 0.014).beam('toile', [0.02, 1.62, 0.07], [0.62, 1.85, 0.07], 0.014);
  // Arceaux du chariot d'Anselin
  k.from(place(WAGON.x, 0, WAGON.z, WAGON.ry)); for (const z of [-1.15, 0, 1.15]) k.add('rondins', new THREE.TorusGeometry(0.96, 0.03, 5, 16, Math.PI), place(0, 1.45, z)); k.from(null);
}
function portal(k: Kit): void {
  const y = heightAt(PORTAL.x, PORTAL.z); k.area('portail').from(place(PORTAL.x, y - 0.3, PORTAL.z));
  for (const s of [-1, 1]) { k.box('moellons', 1.7, 5.4, 1.7, s * 3.1, 2.7, 0, 0, 0.08).box('dalles', 2, 0.35, 2, s * 3.1, 5.5, 0, 0, 0.03).box('dalles', 2.05, 0.7, 2.05, s * 3.1, 0.4, 0, 0, 0.04); k.add('fer', cylGeo(0.25, 0.42, 0.4, 12), place(s * 3.1, 5.9, 0)); }
  k.add('moellons', archWall(-3, 3, 6.3, 1, [{ x: 0, w: 4.4, spring: 2.6 }]), place(0, 0, -0.5)); k.voussoirs('dalles', { x: 0, w: 4.4, spring: 2.6 }, 1.25, 0.5, place(0, 0, 0)); k.box('dalles', 5, 0.35, 1.4, 0, 6.4, 0, 0, 0.04);
  for (const s of [-1, 1]) { const m = place(s * 2.15, 0.3, -0.7, s * 1.15); for (let i = 0; i < 5; i++) k.add('bois', boxGeo(0.4, 3.1 + Math.sin(i) * 0.1, 0.1), new THREE.Matrix4().multiplyMatrices(m, place(-s * (0.2 + i * 0.41), 1.6, 0))); for (const h of [0.7, 2.5]) k.add('fer', boxGeo(2, 0.13, 0.13), new THREE.Matrix4().multiplyMatrices(m, place(-s * 1, h, 0))); }
  k.from(null); 
  // Deux épaules rocheuses, tournées vers la place ; entre elles, la bouche de la galerie.
  cliff(k, 'roche', [[-34, -30.5], [-13, -29.6], [CAVE.x + 0.2, -28.5]], { height: 10, back: 3.4, amp: 1.4, seed: 72, step: 1.2 });
  cliff(k, 'roche', [[CAVE.z - 0.2, -28.5], [14, -29.6], [34, -30.5]], { height: 9, back: 3.4, amp: 1.4, seed: 61, step: 1.2 });
}
function fence(k: Kit): void {
  k.area('cloture'); const n = 84, at = (i: number): [number, number, number] => { const a = (i / n) * Math.PI * 2, x = Math.sin(a) * (RING + 0.1), z = Math.cos(a) * (RING + 0.1); return [x, heightAt(x, z), z]; };
  for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); if (Math.abs(p[0]) < 5 && p[2] < 0) continue; k.beam('rondins', [p[0], p[1] - 0.3, p[2]], [p[0], p[1] + 1.2, p[2]], 0.16, 0.16, true); if (i % 11 === 4 || (Math.abs(q[0]) < 5 && q[2] < 0)) continue; for (const h of [0.5, 0.95]) k.beam('rondins', [p[0], p[1] + h, p[2]], [q[0], q[1] + h + Math.sin(i) * 0.05, q[2]], 0.09, 0.09, true); }
  for (let i = 0; i < 9; i++) { const a = i * 0.71 + 0.4, x = Math.sin(a) * (RING + 1.4), z = Math.cos(a) * (RING + 1.4); if (Math.abs(x) > 6) boulder(k, 'roche', x, heightAt(x, z) + 0.2, z, 1 + (i % 3) * 0.3, i * 3.3); }
}
/** Porche de la Fosse : une arche basse, un escalier qui plonge vers la lueur du métal. */
function porch(k: Kit): void {
  const { x, z, ry, w, h, depth, half } = PORCH, e = w / 2; k.area('porche').from(place(x, heightAt(x, z), z, ry));
  k.add('moellons', archWall(-e, e, h, 0.6, [{ x: 0, w: half * 2, spring: 1.35 }]), place(0, 0, -0.6)); k.voussoirs('dalles', { x: 0, w: half * 2, spring: 1.35 }, 0.42, 0.34, place(0, 0, -0.14));
  // Cage : joues, fond, plafond en pente, marches.
  for (const s of [-1, 1]) k.box('moellons', e - half, h + 1.9, depth - 0.6, s * (half + e) / 2, h / 2 - 0.95, -0.55 - (depth - 0.6) / 2, 0, 0.04); k.box('moellons', w, h + 1.9, 0.4, 0, h / 2 - 0.95, -depth + 0.2, 0, 0.05);
  for (let i = 0; i < 8; i++) k.box('dalles', half * 2, 0.2, 0.42, 0, -0.06 - i * 0.2, -0.36 - i * 0.38, 0, 0.012); k.box('braise', half * 2, 0.02, 0.5, 0, -1.66, -3.42); k.box('dalles', half * 2 + 0.3, 0.14, 0.75, 0, 0.03, 0.22, 0, 0.02);
  // Porte du bas : planches jointives, pentures et anneau de fer ; la lueur de la coulée passe dessous et par le judas.
  { const f = -depth + 0.4, y = -1.56, n = 5, dw = 1.5 / n; k.box('fer', 1.72, 2.16, 0.06, 0, y + 1.08, f + 0.03, 0, 0.01); for (let i = 0; i < n; i++) k.box('bois', dw - 0.014, 1.96, 0.07, (i - (n - 1) / 2) * dw, y + 1.06, f + 0.09, 0, 0.012);
    for (const h of [0.42, 1.72]) k.box('fer', 1.44, 0.09, 0.03, 0, y + h, f + 0.135, 0, 0.008); k.box('braise', 1.46, 0.05, 0.03, 0, y + 0.05, f + 0.08); k.box('fer', 0.42, 0.24, 0.03, 0, y + 1.42, f + 0.13, 0, 0.008); k.box('braise', 0.32, 0.14, 0.02, 0, y + 1.42, f + 0.142);
    for (const b of [-0.08, 0, 0.08]) k.box('fer', 0.022, 0.16, 0.02, b, y + 1.42, f + 0.156); k.add('laiton', new THREE.TorusGeometry(0.075, 0.014, 6, 18), place(0.52, y + 1, f + 0.15)); }
  // Toit bas à deux pans sous la neige, linteau peint d'étincelles de laiton.
  const L = depth + 0.7, run = e + 0.35, p = 0.5, l = run / Math.cos(p); for (const s of [-1, 1]) { const g = place((s * run) / 2, h + 0.36, -depth / 2 + 0.1, 0, 0, -s * p); k.add('tavaillons', boxGeo(l, 0.12, L), g); k.add('neige', roughen(new THREE.BoxGeometry(l * 0.96, 0.24, L * 0.97, 6, 2, 12), 0.07, 0.9, 40 + s), place((s * run) / 2, h + 0.52, -depth / 2 + 0.1, 0, 0, -s * p)); k.beam('rondins', [0, h + 0.82, 0.22], [s * run, h + 0.82 - Math.tan(p) * run, 0.22], 0.17); }
  { const s = new THREE.Shape(); s.moveTo(-e, 0); s.lineTo(e, 0); s.lineTo(0, e * Math.tan(p)); s.closePath(); k.add('bois', new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), place(0, h - 0.12, -0.2)); }
  k.add('laiton', new THREE.TorusGeometry(0.17, 0.026, 6, 24, 5).rotateZ(2.21), place(0, h + 0.27, -0.04)); for (const [a, b, r] of [[0, 0.17, 0.05], [-0.09, 0.32, 0.035], [0.09, 0.32, 0.035], [0, 0.44, 0.04]] as const) k.add('laiton', new THREE.OctahedronGeometry(r).scale(0.6, 1.2, 0.35), place(a, h + 0.24 + b * 0.85, -0.04));
  for (const s of [-1, 1]) k.beam('fer', [s * 1.38, 2.2, 0], [s * 1.38, 2.2, 0.32], 0.045).box('lampe', 0.13, 0.2, 0.13, s * 1.38, 2, 0.3).box('fer', 0.2, 0.05, 0.2, s * 1.38, 2.13, 0.3);
  k.from(null);
}
/** Une maison, puis un coin de la place par étape. */
export function* buildVillage(k: Kit, r: Revival): Generator<void> {
  for (let i = 0; i < HOUSES.length; i++) { buildHouse(k, HOUSES[i]!, i, r); yield; }
  smithy(k); yield; square(k, r); yield; boardAndWagon(k); yield; portal(k); yield; porch(k); yield; fence(k); yield;
}

/** Sapin : tronc et jupes tombantes irrégulières ; la neige vient du matériau. */
export function treeGeometry(seed: number): THREE.BufferGeometry {
  const r = mulberry32(seed), pos: number[] = [], uv: number[] = [], idx: number[] = [], layers = 7, sides = 13;
  for (let l = 0; l < layers; l++) {
    const t = l / layers, y = 1.1 + t * 5.6, R = (1 - t) * 1.75 + 0.3, h = 1.7 - t * 0.55, b = pos.length / 3;
    for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2 + l; pos.push(Math.cos(a) * 0.05, y + h, Math.sin(a) * 0.05); uv.push(i * 0.4, 1); }
    let first = 0; for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2 + l, j = i & 1, k = i === sides ? first : R * (j ? 0.66 : 1) * (0.85 + r() * 0.3); if (!i) first = k; pos.push(Math.cos(a) * k, y - (j ? -0.12 : 0.22) , Math.sin(a) * k); uv.push(i * 0.4, 0); }
    for (let i = 0; i < sides; i++) idx.push(b + i, b + i + 1 + sides + 1, b + i + sides + 1, b + i, b + i + 1, b + i + sides + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
