/** La couronne : falaise, tunnel de roulage, portes des Sourds, treuil et chaîne commune, étais et lampes de mine. */
import * as THREE from 'three';
import { boxGeo, cylGeo, place, type Kit } from '../build/kit';
import { polar, type Spot } from '../build/round';
import { boulder, cliff } from '../build/terrain';
import { noise3 } from '../tex/noise';
import { pebble } from './pit';
import { LAMP_R, LAMP_TOP, PULLEY_R } from './hatches';
import { CART, FLOOR, HEAP, HOLE_AT, SIDE, TUNNEL, WINCH } from './plan';

const RAD = Math.PI / 180;
/** Lampes en haut des rampes, puis à l'entrée des deux portes de la couronne. */
export const RAMP_LAMPS: readonly Spot[] = [polar(-10.5, 20.6), polar(150.5, 20.6), polar(221.5, 20.6)];
const DOORS = [{ deg: 96, w: 5.4, h: 3.5, stone: false }, { deg: 205, w: 6, h: 3.8, stone: true }] as const;
export const GATE_LAMPS: readonly Spot[] = DOORS.map(({ deg, w }) => { const [x, z] = polar(deg, 29), a = deg * RAD; return [x + Math.cos(a) * (w / 2 + 0.2), z - Math.sin(a) * (w / 2 + 0.2)]; });

const arc = (from: number, to: number, r = 30): Spot[] => { const n = Math.ceil(Math.abs(to - from) / 6); return Array.from({ length: n + 1 }, (_, i) => polar(from + (to - from) * i / n, r)); };
export function* buildRock(k: Kit): Generator<void> {
  // La face d'une falaise regarde à droite du parcours : on tourne par l'ouest.
  const wall = { height: 12.5, back: 3.6, amp: 2.3, seed: 21, step: 0.8 };
  k.area('falaise_so'); cliff(k, 'roche', [[-2.9, 37.4], [-2.95, 33], [-3.5, 31], [-5, 29.9], ...arc(348, 278)], wall); yield;
  k.area('falaise_ne'); cliff(k, 'roche', [...arc(262, 12), [5, 29.9], [3.5, 31], [2.95, 33], [2.9, 37.4]], wall); yield;
  // Au-dessus du tunnel, la paroi se referme ; des contreforts rompent le cercle.
  k.area('falaise_o'); cliff(k, 'roche', arc(280, 260, 30.2), { ...wall, base: 2 });
  for (const [d, r, y, q] of [[25, 3.6, 2.4, 1.7], [63, 4, 2, 1.5], [121, 4.2, 2.6, 1.6], [136, 3.4, 1.6, 1.3], [160, 4.4, 1.8, 1.4], [184, 3.4, 1.8, 1.5], [226, 4.2, 2.4, 1.7], [246, 3.4, 3, 1.4], [288, 3.6, 2.6, 1.6], [303, 3.2, 1.8, 1.3], [322, 4.3, 2.2, 1.5], [341, 3.2, 2, 1.6]] as const) { const [x, z] = polar(d, 30.4 + r * 0.62); boulder(k, 'roche', x, y, z, r, d * 0.37, q); }
  yield;
  k.box('roche', 6.6, 3.2, 1.6, 0, 5.2, 36.2, 0, 0.14); for (const q of [-1, 1]) k.box('roche', 2.6, 6, 0.9, q * 3.6, 2.6, 36.8, 0, 0.12); for (const q of [-1, 1]) for (const [y, r] of [[1, 2], [4.2, 2.1]] as const) boulder(k, 'roche', q * 5, y, 36.8, r, 11 + q + y, 1.4);
  k.area('pied'); for (let i = 0; i < 40; i++) {
    const d = i * 9 + noise3(i, 3, 1) * 6; if ([0, 270].some((c) => Math.abs(((d - c + 540) % 360) - 180) < 11) || DOORS.some((g) => Math.abs(d - g.deg) < 11)) continue;
    const [x, z] = polar(d, 29.9 + noise3(i, 5, 1) * 0.5); pebble(k, i % 5 ? 'roche' : 'remblai', x, 0.05, z, 0.45 + noise3(i, 8, 1) * 0.65, i * 1.9, 0.75);
  }
  yield;
}
/** Cadre de mine : deux jambes, un chapeau, repère local posé au sol. */
function frame(k: Kit, w: number, h: number, t = 0.26): void { for (const s of [-1, 1]) k.beam('etai', [s * w / 2, -0.15, 0], [s * (w / 2 - 0.12), h, 0], t, t, true); k.beam('etai', [-w / 2 - 0.3, h + 0.05, 0], [w / 2 + 0.3, h + 0.02, 0], t * 1.15, t * 1.15, true); }
const lantern = (k: Kit, x: number, y: number, z: number): void => { k.box('lampe', 0.13, 0.2, 0.13, x, y, z); lampCage(k, x, y, z); };
const lampCage = (k: Kit, x: number, y: number, z: number): void => { k.box('fer', 0.2, 0.04, 0.2, x, y + 0.13, z).box('fer', 0.17, 0.03, 0.17, x, y - 0.12, z).beam('fer', [x, y + 0.14, z], [x, y + 0.3, z], 0.02); };
export function* buildTunnel(k: Kit): Generator<void> {
  // Un dos de rocher traverse la couronne ; dessous, le roulage reste de plain-pied avec le fond.
  k.area('tunnel'); const half = TUNNEL + SIDE;
  for (const s of [-1, 1]) k.add('voute', boxGeo(21.4, 5.4, SIDE, 0.08), place(-26.6, 0.4, s * (TUNNEL + SIDE / 2 + 0.04)));
  k.add('voute', boxGeo(21.3, 1.4, 2 * half - 0.3, 0.12), place(-26.75, 2.45, 0)); k.box('nuit', 0.1, 5, 2 * half, -36.95, 0, 0);
  cliff(k, 'roche', [[-31.5, half + 0.12], [-17, half + 0.12], [-15.8, half - 0.6], [-15.8, 0.6 - half], [-17, -half - 0.12], [-31.5, -half - 0.12]], { height: 6.2, back: 3, amp: 0.7, seed: 5, step: 0.6, base: 1.72 });
  yield;
  for (let i = 0; i < 9; i++) boulder(k, 'roche', -18.7 - i * 1.4, 4.7 + noise3(i, 1, 6) * 0.6, (noise3(i, 2, 6) - 0.5) * 2, 2.2 + noise3(i, 3, 6) * 0.8, i * 3.7, 0.7);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) boulder(k, i % 2 ? 'remblai' : 'roche', -18.6 - i * 2.5, 0.1, s * (half + 0.15), 0.55 + noise3(i, s, 6) * 0.4, i * 2.1 + s);
  for (let i = 0; i < 6; i++) { k.from(place(-15.95 - i * 3.6, FLOOR, 0, Math.PI / 2)); frame(k, 2 * TUNNEL - 0.35, 3.1, i ? 0.26 : 0.36); }
  k.from(null); for (const z of [-2.2, -1.1, 0.2, 1.3, 2.3]) k.box('bois', 20, 0.06, 0.34, -26.2, FLOOR + 3.36, z);
  k.box('bois', 0.08, 0.42, 1.9, -15.72, FLOOR + 3.5, 0.2, 0, 0, 0.04); lantern(k, -23.15, FLOOR + 2.7, 0.2); lantern(k, -15.5, FLOOR + 2.65, -2.2);
  yield;
}
function door(k: Kit, { deg, w, h, stone }: typeof DOORS[number]): void {
  const [x, z] = polar(deg, 29.15), a = deg * RAD; k.from(place(x, 0, z, a));
  k.box('nuit', w - 0.1, h, 0.1, 0, h / 2, 0.28); frame(k, w, h, 0.34); k.from(place(x - Math.sin(a) * 0.5, 0, z - Math.cos(a) * 0.5, a));
  if (stone) { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box('mur', 0.95 - i * 0.06, 0.62, 0.8, s * (w / 2 + 0.55), 0.3 + i * 0.6, 0.35, i * 0.12 * s, 0.05); k.box('mur', w + 2.4, 0.55, 0.9, 0, h + 0.15, 0.4, 0, 0.06); }
  else { for (const s of [-1, 1]) k.beam('etai', [s * (w / 2 + 1), -0.1, 0.1], [s * (w / 2 - 0.1), h * 0.86, 0.3], 0.2, 0.2, true); for (let i = 0; i < 6; i++) k.box('bois', 0.3, 0.06, 1.2 + (i % 2) * 0.3, -w / 2 + 0.3 + i * 0.95, h + 0.28, 0.1, 0, 0, 0.12); }
  for (let i = 0; i < 6; i++) pebble(k, i % 2 ? 'roche' : 'remblai', (i % 2 ? 1 : -1) * (w / 2 + 0.7 + i * 0.22), 0.1, 0.35, 0.4 + (i % 3) * 0.2, deg + i);
  k.from(null);
}
/** Lampe de mine sur son poteau penché. */
function post(k: Kit, [x, z]: Spot, lean: number): void { const t: [number, number, number] = [x + lean, 2.55, z]; k.beam('etai', [x, -0.3, z], t, 0.13, 0.13, true).beam('etai', [t[0], 2.42, z], [t[0] * 0.97, 2.46, z * 0.97], 0.08); lantern(k, t[0] * 0.973, 2.08, z * 0.973); }
export function* buildCrown(k: Kit): Generator<void> {
  k.area('portes'); for (const d of DOORS) door(k, d);
  for (const [i, s] of GATE_LAMPS.entries()) post(k, s, i ? -0.1 : 0.1);
  for (const [i, s] of RAMP_LAMPS.entries()) post(k, s, 0.12 - i * 0.1);
  yield;
  // Potences des trappes, et la chaîne qui les relie toutes au treuil.
  const TOP = LAMP_TOP + 0.12, poles = [324, 342, 18, 36, 54, 72, 90, 108, 126, 154, 167, 180, 198, 218, 246, 252];
  // Au-dessus d'une rampe, la chaîne passe haut : personne ne se baisse.
  const high = (d: number): number => ([342, 18, 126, 154, 218, 246].includes(d) ? 2.75 : 1.33);
  for (const d of HOLE_AT) {
    const [bx, bz] = polar(d, 16.75), [ax, az] = polar(d, PULLEY_R - 0.1), [lx, lz] = polar(d + 2.6, LAMP_R - 0.35), [mx, mz] = polar(d + 1.5, 16.6);
    k.beam('etai', [bx, 0.1, bz], [bx, TOP + 0.25, bz], 0.2, 0.2, true).beam('etai', [bx, TOP, bz], [ax, TOP, az], 0.14, 0.14);
    { const [ux, uz] = polar(d, 16.1); k.beam('etai', [bx, 0.85, bz], [ux, TOP - 0.04, uz], 0.1); }
    k.add('fer', new THREE.TorusGeometry(0.12, 0.035, 6, 14), place(...pulley(d), d * RAD + Math.PI / 2)); k.beam('fer', [bx, TOP - 0.02, bz], [mx, TOP - 0.02, mz], 0.03).beam('fer', [mx, TOP - 0.02, mz], [lx, TOP - 0.02, lz], 0.03); lampCage(k, lx, LAMP_TOP - 0.45, lz);
    k.beam('fer', [lx, LAMP_TOP - 0.18, lz], [lx, TOP - 0.02, lz], 0.02);
  }
  for (const d of poles) if (!(HOLE_AT as readonly number[]).includes(d)) { const [x, z] = polar(d, 16.75); k.beam('fer', [x, 0.2, z], [x, high(d) + 0.02, z], 0.07, 0.07, true); }
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i]!, b = poles[i + 1]!, span = (b - a + 360) % 360, y = (d: number): number => ((HOLE_AT as readonly number[]).includes(d) ? TOP : high(d)); let last: [number, number, number] | null = null;
    for (let j = 0; j <= 4; j++) { const q = j / 4, [x0, z0] = polar(a, 16.75), [x1, z1] = polar(a + span, 16.75), p: [number, number, number] = [x0 + (x1 - x0) * q, y(a) + (y(b) - y(a)) * q - Math.sin(q * Math.PI) * 0.3, z0 + (z1 - z0) * q]; if (last) k.beam('fer', last, p, 0.045, 0.045, true); last = p; }
  }
  yield;
  // Le treuil : tambour, joues, manivelle.
   const [wx, wz] = WINCH, wa = Math.atan2(wx, wz); k.from(place(wx, 0, wz, wa));
  for (const s of [-1, 1]) { k.box('etai', 0.16, 0.16, 1.9, s * 0.72, 0.08, 0).beam('etai', [s * 0.72, 0.1, -0.7], [s * 0.72, 1.35, 0], 0.15).beam('etai', [s * 0.72, 0.1, 0.7], [s * 0.72, 1.35, 0], 0.15).add('bois', cylGeo(0.5, 0.5, 0.07, 18), place(s * 0.55, 1.1, 0, 0, 0, Math.PI / 2)); }
  k.add('etai', cylGeo(0.24, 0.24, 1.5, 14), place(0, 1.1, 0, 0, 0, Math.PI / 2)); for (let i = 0; i < 8; i++) k.add('fer', new THREE.TorusGeometry(0.29, 0.045, 5, 16), place(-0.38 + i * 0.11, 1.1, 0, Math.PI / 2));
  k.beam('fer', [0.75, 1.1, 0], [1, 1.1, 0], 0.06).beam('fer', [1, 1.1, 0], [1, 0.72, 0.3], 0.05).beam('etai', [1, 0.72, 0.3], [1.3, 0.72, 0.3], 0.06, 0.06, true); k.from(null);
  { const [ex, ez] = polar(36, 16.75); k.beam('fer', [wx - Math.sin(wa) * 0.25, 1.3, wz - Math.cos(wa) * 0.25], [ex, LAMP_TOP + 0.12, ez], 0.045, 0.045, true); }
  // Tas de minerai, wagonnet couché contre son butoir, bois en attente.
  const [hx, hz, hr] = HEAP; for (let i = 0; i < 13; i++) { const a = i * 2.4, r = i ? Math.sqrt(i / 13) * hr * 0.85 : 0; boulder(k, i % 3 ? 'roche' : 'remblai', hx + Math.cos(a) * r, 0.75 * (1 - r / hr) + 0.15, hz + Math.sin(a) * r, 0.5 - r * 0.14, i * 1.7); }
  const [cx, cz] = CART; k.from(place(cx, 0.42, cz, 0.7, 0, 0.5)); k.box('fer', 1.5, 0.06, 0.95, 0, 0.12, 0); for (const s of [-1, 1]) { k.box('bois', 1.5, 0.62, 0.06, 0, 0.45, s * 0.48).box('bois', 0.06, 0.62, 0.95, s * 0.74, 0.45, 0).box('fer', 1.56, 0.07, 0.09, 0, 0.76, s * 0.48); for (const t of [-1, 1]) k.add('fer', cylGeo(0.2, 0.2, 0.07, 14), place(s * 0.45, 0, t * 0.4, 0, Math.PI / 2)).box('fer', 0.06, 0.66, 0.09, s * 0.38, 0.44, t * 0.5); } k.from(null);
  for (let i = 0; i < 5; i++) pebble(k, 'roche', cx + 0.9 + i * 0.16, 0.12, cz - 0.4 + (i % 3) * 0.35, 0.22, i * 6.1);
  yield;
  // Étais dressés contre la paroi : ce qui reste de la charpente du poste, là-haut.
  k.area('etais'); for (const [d, h] of [[30, 5.2], [52, 6.1], [70, 4.8], [122, 5.6], [146, 6.4], [172, 5], [236, 6], [292, 5.4], [312, 4.6], [334, 5.8]] as const) {
    const [x, z] = polar(d, 29.45); k.from(place(x, 0, z, d * RAD));
    for (const s of [-1, 1]) k.beam('etai', [s * 1.2, -0.2, 0], [s * 1.05, h, 0.5], 0.25, 0.25, true); k.beam('etai', [-1.8, h * 0.82, 0.3], [1.8, h * 0.8, 0.36], 0.22, 0.22, true).beam('etai', [-1.15, 0.4, 0], [1, h * 0.78, 0.3], 0.15, 0.15, true);
    if (d % 4) for (let i = 0; i < 4; i++) k.box('bois', 2.5 - i * 0.2, 0.24, 0.06, 0.05 * i, 0.8 + i * 0.62, 0.14 + i * 0.06, 0, 0, 0.08, (noise3(d, i, 1) - 0.5) * 0.08);
  }
  k.from(null); yield;
}
const pulley = (d: number): [number, number, number] => { const [x, z] = polar(d, PULLEY_R); return [x, LAMP_TOP - 0.02, z]; };
