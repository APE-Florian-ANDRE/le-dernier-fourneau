/** Le fond et les sols : terre battue, murs de soutien, rampes, trous, et la ruine du poste. */
import * as THREE from 'three';
import { boxGeo, cylGeo, place, type Kit } from '../build/kit';
import { polar } from '../build/round';
import { boulder } from '../build/terrain';
import type { Stage } from '../stage';
import { fbm3, noise3 } from '../tex/noise';
import { ARCS, FLOOR, HOLE, HOLE_AT, HOLES, KERBS, RAMP, RAMPS, RUBBLE, RUIN, SIDE, snowAt, TUNNEL, WALL } from './plan';

const RAD = Math.PI / 180;
/** Caillou : comme `boulder`, sans le grain fin que personne ne verrait à cette taille. */
export function pebble(k: Kit, mat: string, x: number, y: number, z: number, r: number, seed: number, squash = 0.8): void {
  const g = new THREE.SphereGeometry(r, 9, 6), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const n = 0.72 + noise3(p.getX(i) / r * 1.3 + seed, p.getY(i) / r * 1.3, p.getZ(i) / r * 1.3) * 0.5; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * squash, p.getZ(i) * n); }
  g.computeVertexNormals(); k.add(mat, g, place(x, y, z, seed * 2.1));
}
/** Nappe de sol : `f` rend x, z et la hauteur ; les textures suivent le terrain, pas la nappe. */
function sheet(st: Stage, nu: number, nv: number, f: (u: number, v: number) => readonly [number, number, number], snow: (x: number, z: number) => number, skip?: (x: number, z: number) => boolean): void {
  const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), sn = new Float32Array(n), idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, [x, z, y] = f(i / nu, j / nv); pos.set([x, y, z], k * 3); uv.set([x, -z], k * 2); sn[k] = snow(x, z); }
  const mid = (a: number, b: number, o: number): number => (pos[a * 3 + o]! + pos[b * 3 + o]!) / 2;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (skip?.(mid(a, d, 0), mid(a, d, 2))) continue;
    // Toujours la face au ciel, quel que soit le sens de la nappe.
    const up = (pos[c * 3]! - pos[a * 3]!) * (pos[d * 3 + 2]! - pos[a * 3 + 2]!) - (pos[c * 3 + 2]! - pos[a * 3 + 2]!) * (pos[d * 3]! - pos[a * 3]!) < 0;
    if (up) idx.push(a, c, d, a, d, b); else idx.push(a, d, c, a, b, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSnow', new THREE.BufferAttribute(sn, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, st.mats.get('sol')); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'sol'; st.ground.add(m);
}
/** Dans l'ouverture d'un trou : là, pas de sol. */
const inHole = (x: number, z: number): boolean => HOLE_AT.some((d, i) => { const [hx, hz] = HOLES[i]!, s = Math.sin(d * RAD), c = Math.cos(d * RAD), dx = x - hx, dz = z - hz; return Math.max(Math.abs(dx * s + dz * c), Math.abs(dx * c - dz * s)) < HOLE.half + 0.05; });
export function* buildGrounds(st: Stage): Generator<void> {
  const none = (): number => 0, at = (d: number, r: number, y: number): readonly [number, number, number] => { const [x, z] = polar(d, r); return [x, z, y]; };
  sheet(st, 60, 13, (u, v) => at(u * 360, v * 13.4, FLOOR), none); yield;
  sheet(st, 300, 9, (u, v) => at(u * 360, 13.25 + v * 3.1, FLOOR), none, inHole); yield;
  sheet(st, 8, 26, (u, v) => { const z = (u - 0.5) * 2 * (TUNNEL + 0.2), x0 = -Math.sqrt(16.3 ** 2 - z * z); return [x0 + (-37.5 - x0) * v, z, FLOOR]; }, none); yield;
  // La couronne s'arrête net au bord de chaque rampe et du tunnel : ses bords suivent leurs parois.
  const edge = (half: number, r: number): number => Math.asin(half / r) / RAD, cuts = [...RAMPS.map((d) => [d, RAMP.half - 0.02] as const), [270, TUNNEL + SIDE - 0.1] as const];
  for (let i = 0; i < cuts.length; i++) {
    const [a, p] = cuts[i]!, [b0, q] = cuts[(i + 1) % cuts.length]!, b = b0 < a ? b0 + 360 : b0;
    sheet(st, Math.ceil((b - a) / 2.4), 4, (u, v) => { const r = 17 + v * 3, from = a + edge(p, r), to = b - edge(q, r); return at(from + (to - from) * u, r, 0); }, snowAt);
  }
  yield;
  for (const [a, b] of [[-90, 90], [90, 270]] as const) { sheet(st, 100, 16, (u, v) => { const r = 19.9 + v * 11.7, w = edge(TUNNEL + SIDE - 0.1, r), from = a < 0 ? a + w : a, to = b > 90 ? b - w : b; return at(from + (to - from) * u, r, 0); }, snowAt); yield; }
  sheet(st, 14, 8, (u, v) => { const x = (u - 0.5) * 9.6, z0 = Math.sqrt(31.55 ** 2 - x * x); return [x, z0 + (36.1 - z0) * v, 0]; }, snowAt);
  for (const d of RAMPS) sheet(st, 8, 10, (u, v) => { const s = (u - 0.5) * 2 * (RAMP.half + 0.05), l = RAMP.from + v * RAMP.length, a = d * RAD; return [l * Math.sin(a) + s * Math.cos(a), l * Math.cos(a) - s * Math.sin(a), FLOOR * (1 - v)]; }, none);
  yield;
}

/** Mur de soutien d'un pan : face taillée, dessus, dos. */
function retaining(a: number, b: number): THREE.BufferGeometry {
  const row: readonly (readonly [number, number])[] = [[WALL.in, FLOOR - 0.15], [WALL.in, -1.25], [WALL.in, -0.8], [WALL.in, -0.35], [WALL.in + 0.02, 0.16], [WALL.in + 0.1, 0.24], [WALL.out - 0.1, 0.24], [WALL.out, 0.12], [WALL.out, -0.1]];
  const n = Math.max(6, Math.round((b - a) * 1.7)), pos: number[] = [], uv: number[] = [], idx: number[] = [], w = row.length;
  for (let i = 0; i <= n; i++) {
    const d = a + (b - a) * i / n, [sx, sz] = polar(d, 1); let v = 0;
    row.forEach(([r, y], j) => {
      if (j) v += Math.hypot(r - row[j - 1]![0], y - row[j - 1]![1]);
      const bump = i && i < n ? (fbm3(sx * 16 * 0.8, y * 1.1, sz * 16 * 0.8, 3) - 0.5) * 0.22 : 0, R = r + (j < 5 ? bump - 0.02 : 0); pos.push(sx * R, y + (j > 3 && j < 8 ? bump * 0.5 : 0), sz * R); uv.push(d * RAD * 16.7, v);
    });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const p = i * w + j, s = p + w; idx.push(p, p + 1, s, s, p + 1, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Vrai au droit d'une trappe levée : rien ne doit dépasser du mur. */
const leafAt = (d: number, m = 0): boolean => HOLE_AT.some((h) => Math.abs(((d - h + 540) % 360) - 180) < 3.4 + m);
export function* buildFloor(k: Kit): Generator<void> {
  for (const [i, [a, b]] of ARCS.entries()) {
    k.area(`mur${i >> 1}`).add('mur', retaining(a, b));
    // Couronnement de pierres inégales, puis le boisage : pieux, bastaings, quelques planches.
    for (let d = a + 1; d < b - 3.4;) { const w = 3.2 + noise3(d, 1, i) * 2.6, end = Math.min(b, d + w), [x, z] = polar((d + end) / 2, 16.74); k.add('mur', boxGeo((end - d) * RAD * 16.7 - 0.05, 0.2 + noise3(d, 4, i) * 0.12, 1.06, 0.045, 0.5), place(x, 0.26, z, (d + end) / 2 * RAD)); d = end; }
    const n = Math.round((b - a) / 5.4);
    for (let j = 0; j <= n; j++) {
      const d = a + 0.9 + (b - a - 1.8) * j / n, [x, z] = polar(d, 16.1), [tx, tz] = polar(d, 16.16); if (!leafAt(d, 0.6)) k.beam('etai', [x, FLOOR - 0.2, z], [tx, 0.42 + noise3(j, 2, i) * 0.3, tz], 0.2, 0.2, true);
      const e = a + 0.9 + (b - a - 1.8) * (j + 1) / n; if (j === n || leafAt((d + e) / 2, 2.6)) continue;
      for (const y of [-0.42, -1.12]) { const [p, r] = polar(d, 16.02), [u, v] = polar(e, 16.02); k.beam('ais', [p, y, r], [u, y + (noise3(j, y, i) - 0.5) * 0.1, v], 0.07, 0.24); }
    }
    yield;
  }
  k.area('rampes');
  for (const d of RAMPS) {
    const a = d * RAD, s = Math.sin(a), c = Math.cos(a), spot = (l: number, side: number): readonly [number, number] => [l * s + side * c, l * c - side * s];
    for (const e of [-1, 1]) {
      for (const [from, to, top] of KERBS) { const [x, z] = spot((from + to) / 2, e * RAMP.half); k.add('mur', boxGeo(0.42, top - FLOOR + 0.3, to - from + 0.04, 0.035, 0.5), place(x, (top + FLOOR - 0.3) / 2, z, a)); }
      const [x, z] = spot(13.62, e * RAMP.half); k.beam('etai', [x, FLOOR - 0.2, z], [x, -0.5, z], 0.26, 0.26, true);
    }
    // Rondins en travers : le pied y mord.
    for (let i = 0; i < 8; i++) { const l = RAMP.from + 0.5 + i * 0.75, y = FLOOR * (1 - (l - RAMP.from) / RAMP.length) - 0.03, [x, z] = spot(l, -2.6), [u, v] = spot(l + (i % 3 - 1) * 0.05, 2.6); k.beam('etai', [x, y, z], [u, y, v], 0.11, 0.11, true); }
  }
  yield; k.area('fond');
  for (const [i, d] of HOLE_AT.entries()) {
    const [x, z] = HOLES[i]!, a = d * RAD; k.from(place(x, FLOOR, z, a));
    // Dalle de terre damée et madriers autour de l'ouverture, puis un puits boisé qui se perd dans le noir.
    for (const s of [-1, 1]) { k.box('ais', 0.4, 0.06, 2.3, s * 0.97, 0.005, 0, 0, 0.012).box('ais', 1.7, 0.06, 0.34, 0, 0.005, s * 0.98, 0, 0.012); k.box('ais', 0.08, 1.5, 1.5, s * 0.74, -0.78, 0).box('ais', 1.5, 1.5, 0.08, 0, -0.78, s * 0.74); }
    const earth = new THREE.CircleGeometry(0.98, 20, 0).rotateX(-Math.PI / 2); k.add('trou', earth, place(0, -0.5, 0));
    for (let j = 0; j < 7; j++) pebble(k, 'trou', Math.cos(j * 2.4 + i) * 0.46, -0.5, Math.sin(j * 2.4 + i) * 0.46, 0.17 + (j % 3) * 0.05, i * 3 + j);
    k.from(null);
    // Déblais rejetés de chaque côté.
    for (let j = 0; j < 5; j++) { const [bx, bz] = polar(d + (j & 1 ? 1 : -1) * (5.2 + j * 0.5), 15.1 + (j % 3) * 0.3); pebble(k, j % 3 ? 'remblai' : 'eboulis', bx, FLOOR + 0.02, bz, 0.2 + noise3(i, j, 5) * 0.2, i * 7 + j, 0.6); }
  }
  yield;
  // Voie de roulage : elle sort du tunnel et se casse avant la ruine.
  for (const s of [-0.36, 0.36]) k.beam('fer', [-36.5, FLOOR + 0.06, s], [-9.2, FLOOR + 0.06, s], 0.05, 0.07);
  k.beam('fer', [-9.2, FLOOR + 0.06, -0.36], [-6.6, FLOOR + 0.12, -0.95], 0.05, 0.07).beam('fer', [-9.2, FLOOR + 0.06, 0.36], [-7.4, FLOOR + 0.42, 0.62], 0.05, 0.07);
  for (let i = 0; i < 34; i++) { const x = -36 + i * 0.82; k.box('ais', 0.2, 0.06, 1.25, x, FLOOR + 0.012, (noise3(i, 1, 1) - 0.5) * 0.12, (noise3(i, 3, 1) - 0.5) * 0.16); }
  for (let i = 0; i < 46; i++) { const [x, z] = polar(i * 137.5, 5 + noise3(i, 7, 2) * 10.4); if (Math.hypot(x - RUIN.x, z - RUIN.z) < 3 || inHole(x, z) || Math.abs(z) < 0.9 && x < 0 || Math.abs(x) < 2.6 && z > 9) continue; pebble(k, i % 4 ? 'remblai' : 'eboulis', x, FLOOR + 0.01, z, 0.06 + noise3(i, 9, 4) * 0.1, i, 0.6); }
  yield;
}

/** Le poste de guet : il est tombé debout, d'un seul étage. Son toit pend, sa lanterne est morte. */
export function* buildRuin(k: Kit): Generator<void> {
  const { x, z, ry, w, d } = RUIN; k.area('ruine').from(place(x, FLOOR, z, ry)); const X = w / 2, Z = d / 2;
  k.box('mur', w + 0.1, 0.34, d + 0.1, 0, 0.1, 0, 0, 0.05);
  // Murs : le fond tient, la façade garde sa porte, le côté est s'est ouvert.
  k.box('mur', w, 2.15, 0.42, 0, 1.1, -Z + 0.22, 0, 0.05).box('mur', 0.42, 1.95, d - 0.4, -X + 0.22, 1, 0.1, 0, 0.05).box('mur', 1.15, 1.75, 0.42, -X + 0.62, 0.9, Z - 0.22, 0, 0.05);
  k.box('mur', 1.2, 1.2, 0.42, X - 0.64, 0.62, Z - 0.22, 0, 0.07).box('mur', 0.7, 0.5, 0.4, X - 0.4, 1.4, Z - 0.22, 0.06, 0.08).box('mur', 0.42, 0.95, 1.2, X - 0.22, 0.5, -0.5, 0, 0.07);
  k.box('etai', 0.16, 1.9, 0.2, -0.92, 0.98, Z - 0.16).box('etai', 0.16, 1.8, 0.2, 0.34, 0.92, Z - 0.14, 0, 0, 0, 0.05).box('etai', 1.6, 0.18, 0.24, -0.3, 1.94, Z - 0.16, 0, 0, 0, 0.05);
  k.box('nuit', 1.12, 1.7, 0.04, -0.29, 0.98, Z - 0.42);
  yield;
  // Toiture : deux pans de planches, l'un encore posé, l'autre glissé dans la pièce.
  for (let i = 0; i < 8; i++) { const s = noise3(i, 2, 8); k.box('ais', 0.4, 0.05, 1.5 + s * 0.3, -X + 0.3 + i * 0.43, 2.2 - i * 0.045, -0.52 + s * 0.08, 0, 0, 0.22 + s * 0.05, -0.05); }
  for (let i = 0; i < 6; i++) { const s = noise3(i, 5, 8); k.box('ais', 0.38, 0.05, 1.9 + s * 0.3, -0.7 + i * 0.44, 1.42 - i * 0.07, 0.42 + s * 0.1, 0.05, 0, 0.72 + s * 0.08, -0.08); }
  for (const u of [-1.7, -0.4, 0.9]) k.beam('etai', [u, 2.3, -Z - 0.15], [u + 0.1, 1.86 - (u + 1.7) * 0.18, Z * 0.7], 0.14, 0.14, true);
  k.beam('etai', [-X - 0.2, 2.28, -0.1], [X - 0.5, 1.7, 0.1], 0.2, 0.2, true);
  for (let i = 0; i < 9; i++) pebble(k, i % 3 ? 'mur' : 'eboulis', X - 1.5 + noise3(i, 1, 3) * 1.5, 0.35 + noise3(i, 2, 3) * 0.4, -0.7 + noise3(i, 3, 3) * 1.3, 0.24 + noise3(i, 4, 3) * 0.16, i * 2.3);
  yield;
  // Mât de signal couché par la chute, sa lanterne vide, un reste de fanion.
  const top: [number, number, number] = [2.3, 5.5, -1.5]; k.beam('etai', [1.05, 0.2, -0.55], top, 0.19, 0.19, true).beam('etai', [1.55, 5, -1.9], [2.75, 4.86, -0.75], 0.1, 0.1, true).beam('fer', [1.05, 2.2, -1.05], [1.85, 4.3, -1.22], 0.03);
  k.chain('fer', 2.68, 4.84, 4.3, -0.8, 0.1); const cage = (cx: number, cy: number, cz: number): void => { k.box('fer', 0.32, 0.05, 0.32, cx, cy + 0.44, cz).box('fer', 0.28, 0.05, 0.28, cx, cy, cz).add('fer', cylGeo(0.17, 0.02, 0.16, 4), place(cx, cy + 0.54, cz, Math.PI / 4)); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box('fer', 0.03, 0.44, 0.03, cx + s * 0.12, cy + 0.22, cz + t * 0.12); };
  cage(2.68, 3.72, -0.8);
  const flag = new THREE.PlaneGeometry(0.95, 0.6, 8, 4), p = flag.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 0.475) / 0.95; p.setXYZ(i, p.getX(i) * 0.9, p.getY(i) * (1 - u * 0.45) - u * u * 0.34, Math.sin(u * 5) * 0.09 * u); } flag.computeVertexNormals(); k.add('toile', flag, place(2.62, 5.1, -1.5, 0.3));
  k.from(null);
  // Le coin qui s'est détaché.
  const [bx, bz, br] = RUBBLE; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.55 * br : 0; boulder(k, i % 2 ? 'mur' : 'eboulis', bx + Math.cos(a) * r, FLOOR + (i ? 0.18 : 0.6) + (i % 3) * 0.12, bz + Math.sin(a) * r, i ? 0.36 + (i % 3) * 0.08 : 0.72, i * 5.3); }
  k.beam('etai', [bx - 1, FLOOR + 0.1, bz + 0.5], [bx + 0.8, FLOOR + 1.35, bz - 0.35], 0.15, 0.15, true).box('ais', 0.3, 0.05, 1.7, bx + 0.45, FLOOR + 0.75, bz + 0.45, 0.8, 0, 0.6);
  yield;
}
