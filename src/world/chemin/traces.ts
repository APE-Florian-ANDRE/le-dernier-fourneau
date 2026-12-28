/** Ce que les gens ont laissé le long du sentier : lavoir, linge raidi, murets, voie des wagonnets, portillons, broussailles. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { boxGeo, cylGeo, Kit, place, roughen } from '../build/kit';
import { noise3 } from '../tex/noise';
import { BANKS, heightAt, KEEP, LINE, LOW, RAILS, snowAt, TREES, WASH, WICKETS } from './plan';
import { drift } from './relief';

export function* traces(k: Kit): Generator<void> {
  wash(k); linen(k); yield; low(k); yield; rails(k); yield; brush(k); yield; k.area('');
}
/** Le lavoir : bassin pris par la glace, planches à battre, toit bas. */
function wash(k: Kit): void {
  const { x, z, ry, w, d } = WASH, y = heightAt(x, z), hx = w / 2, hz = d / 2; k.area('lavoir').from(place(x, y, z, ry));
  for (const s of [-1, 1]) k.box('moellons', w, 1.1, 0.42, 0, 0.15, s * (hz - 0.21), 0, 0.05).box('moellons', 0.42, 1.1, d - 0.6, s * (hx - 0.21), 0.15, 0, 0, 0.05).box('dalles', w + 0.14, 0.1, 0.52, 0, 0.74, s * (hz - 0.21), 0, 0.02).box('dalles', 0.52, 0.1, d - 0.8, s * (hx - 0.21), 0.735, 0, 0, 0.02);
  k.box('glace', w - 0.7, 0.06, d - 0.7, 0, 0.56, 0); drift(k, -1.3, 0.55, -0.5, 1.8, 0.16, 1, 0.3, 21); drift(k, 0.4, 0, hz + 0.2, 4.2, 0.5, 1.2, 0, 22);
  // Un trou battu dans la glace, et la goulotte qui a gelé en tombant.
  k.add('noir', new THREE.CircleGeometry(0.32, 9), place(1.1, 0.6, 0.25, 0, -Math.PI / 2)); k.box('dalles', 0.3, 1.5, 0.34, -hx + 0.2, 1.1, 0, 0, 0.03).box('rondins', 0.7, 0.14, 0.18, -hx + 0.6, 1.62, 0); k.add('glace', cylGeo(0.09, 0.05, 1, 7, 0.01), place(-hx + 0.88, 1.08, 0));
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.beam('rondins', [a * (hx - 0.2), 0.7, b * (hz - 0.2)], [a * (hx - 0.2), 2.6, b * (hz - 0.2)], 0.18).beam('rondins', [a * (hx - 0.2), 2, b * (hz - 0.2)], [a * (hx - 0.9), 2.58, b * (hz - 0.2)], 0.11);
  for (const b of [-1, 1]) k.beam('rondins', [-hx - 0.2, 2.6, b * (hz - 0.2)], [hx + 0.2, 2.6, b * (hz - 0.2)], 0.18);
  const run = hz + 0.45, p = 0.5, l = run / Math.cos(p); k.beam('rondins', [-hx - 0.3, 2.6 + Math.tan(p) * (hz - 0.2), 0], [hx + 0.3, 2.6 + Math.tan(p) * (hz - 0.2), 0], 0.17);
  for (const s of [-1, 1]) { const cy = 2.72 + Math.tan(p) * (hz - 0.2) - (run / 2) * Math.tan(p); k.box('bois', w + 0.7, 0.09, l, 0, cy, (s * run) / 2, 0, 0, s * p); k.add('neige', roughen(new THREE.BoxGeometry(w + 0.74, 0.26, l * 0.97, 12, 2, 6), 0.07, 0.9, 31 + s), place(0, cy + 0.2, (s * run) / 2, 0, s * p)); }
  for (const a of [-1, 1]) k.beam('rondins', [a * (hx + 0.1), 2.6, 0], [a * (hx + 0.1), 2.6 + Math.tan(p) * (hz - 0.2), 0], 0.14);
  for (const [a, r] of [[0.4, 0.2], [1.5, -0.12]] as const) k.box('bois', 0.42, 0.05, 0.95, a, 0.86, hz - 0.1, r, 0, 0.32); k.from(null);
}
/** Des draps oubliés sur la corde, durs comme des planches. */
function linen(k: Kit): void {
  const [[ax, az], [bx, bz]] = LINE, ya = heightAt(ax, az), yb = heightAt(bx, bz), dx = bx - ax, dz = bz - az, ry = -Math.atan2(dz, dx); k.area('lavoir');
  for (const [x, y, z] of [[ax, ya, az], [bx, yb, bz]] as const) k.beam('rondins', [x, y - 0.3, z], [x, y + 2.35, z], 0.15, 0.15, true);
  const at = (t: number): [number, number, number] => [ax + dx * t, ya + (yb - ya) * t + 2.2 - Math.sin(t * Math.PI) * 0.16, az + dz * t]; for (let i = 0; i < 10; i++) k.beam('rondins', at(i / 10), at((i + 1) / 10), 0.028);
  for (const [t, w, h, s] of [[0.24, 1.25, 1.5, 1], [0.55, 1.5, 1.25, 2], [0.83, 0.8, 1, 3]] as const) { const [x, y, z] = at(t), g = new THREE.PlaneGeometry(w, h, 10, 8), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, (noise3(p.getX(i) * 2.2 + s, p.getY(i) * 0.7, s * 3) - 0.5) * 0.3 * (0.5 - p.getY(i) / h)); g.computeVertexNormals(); k.add('drap', g, place(x, y - h / 2, z, ry)); }
}
/** Murets : deux lits de pierres et leur couronne, jamais une boîte. */
function low(k: Kit): void {
  k.area('murets');
  for (const [i, [x, z, w, ry]] of LOW.entries()) {
    k.from(place(x, heightAt(x, z), z, ry)); k.box('moellons', w, 1.05, 0.62, 0, 0.28, 0, 0, 0.09);
    const n = Math.round(w / 0.55); for (let j = 0; j < n; j++) { const r = noise3(i * 3.1 + j, 2, 5); if (r < 0.24) continue; k.box('dalles', 0.5 + r * 0.16, 0.24 + r * 0.12, 0.66, -w / 2 + (j + 0.5) * (w / n), 0.86 + r * 0.05, (r - 0.5) * 0.08, (r - 0.5) * 0.3, 0.03, 0, (r - 0.5) * 0.12); }
    drift(k, 0.2, -0.08, 0.5, w * 0.9, 0.46, 1.1, 0, 90 + i); drift(k, -w * 0.2, -0.08, -0.5, w * 0.5, 0.34, 0.9, 0, 95 + i); k.from(null);
  }
}
/** Rails et traverses, à demi repris par la neige. */
function rails(k: Kit): void {
  k.area('voie'); const line = new THREE.CatmullRomCurve3(RAILS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.round(line.getLength() / 0.62), pts = line.getSpacedPoints(n), side = (i: number, s: number, up: number): [number, number, number] => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z), p = pts[i]!; return [p.x - ((b.z - a.z) / l) * s, heightAt(p.x, p.z) + up, p.z + ((b.x - a.x) / l) * s]; };
  for (let i = 0; i <= n; i++) {
    if (noise3(i * 0.31, 8, 1) > 0.3) k.beam('rondins', side(i, -0.56, 0.035), side(i, 0.56, 0.035), 0.09, 0.2);
    if (i < n) for (const s of [-0.33, 0.33]) k.beam('fer', side(i, s, 0.13), side(i + 1, s, 0.13), 0.06, 0.1);
  }
  for (const x of [-0.7, 0.7]) for (const i of [Math.round(n * 0.3), Math.round(n * 0.72)]) { const [a, y, b] = side(i, x, 0.02); drift(k, a, y - 0.1, b, 2.2, 0.24, 0.9, i, i + x); }
}
/** Broussailles sèches qui percent la neige. */
function brush(k: Kit): void {
  k.area('broussailles'); let made = 0; const dice = mulberry32(77);
  for (let i = 0; i < 400 && made < 54; i++) {
    const x = (dice() - 0.5) * 85, z = (dice() - 0.5) * 60; if (snowAt(x, z) < 0.8 || BANKS.some(([a, b, c, d]) => x > a - 0.4 && x < b + 0.4 && z > c - 0.4 && z < d + 0.4) || KEEP.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2]) || TREES.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1)) continue;
    made++; const y = heightAt(x, z), h = 0.35 + noise3(i, 2, 7) * 0.65;
    for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, r = h * (0.35 + noise3(i, j, 3) * 0.5), tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r, up = y + h * (0.6 + noise3(j, i, 1) * 0.6); stem(k, [x, y - 0.06, z], [tx, up, tz], 0.022); stem(k, [(x + tx) / 2, (y + up) / 2, (z + tz) / 2], [tx + Math.cos(a + 1) * 0.14, up - 0.04, tz + Math.sin(a + 1) * 0.14], 0.014); }
  }
}
const UP = new THREE.Vector3(0, 1, 0);
function stem(k: Kit, a: readonly [number, number, number], b: readonly [number, number, number], r: number): void {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), l = dir.length(); k.add('brindille', new THREE.CylinderGeometry(r * 0.35, r, l, 3, 1, true), new THREE.Matrix4().compose(from.addScaledVector(dir, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1)));
}
/** Portillon : ses montants restent, son vantail barre le passage ou s'efface le long du talus. */
export function wicket(k: Kit, i: number, part: 'montants' | 'ferme' | 'ouvert'): void {
  const [x0, x1, z0, z1] = WICKETS[i]!, z = (z0 + z1) / 2, y = heightAt((x0 + x1) / 2, z), w = x1 - x0 - 0.34;
  if (part === 'montants') { for (const x of [x0 + 0.08, x1 - 0.08]) k.beam('rondins', [x, y - 0.5, z], [x, y + 2.75, z], 0.26, 0.26, true).box('neige', 0.3, 0.1, 0.3, x, y + 2.78, z, 0.3, 0.03); k.beam('rondins', [x0 - 0.2, y + 2.62, z], [x1 + 0.2, y + 2.62, z], 0.2, 0.2, true); return; }
  k.from(place(x0 + 0.2, y, z, part === 'ferme' ? 0 : -1.72));
  for (let j = 0; j < 9; j++) k.box('bois', w / 9 - 0.035, 2.1 + noise3(j, i, 2) * 0.2, 0.06, (j + 0.5) * (w / 9), 1.2, 0); for (const h of [0.45, 1.85]) k.box('rondins', w, 0.15, 0.1, w / 2, h, 0.08).box('fer', 0.8, 0.07, 0.03, 0.4, h, 0.145); k.beam('rondins', [0.1, 0.5, 0.08], [w - 0.1, 1.8, 0.08], 0.13, 0.08);
  k.add('fer', boxGeo(0.26, 0.2, 0.08), place(w - 0.18, 1.15, 0.12)); k.from(null);
}
