/** La crête : neige battue, parois du sud, fente de l'est, arête de l'ouest, vide au nord. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { place, roughen, type Kit } from '../build/kit';
import { boulder, cliff, groundMesh } from '../build/terrain';
import type { Stage } from '../stage';
import { fbm3, mix, ridge3, smooth } from '../tex/noise';
import { BENCH, heightAt, ROCKS, X, Z } from './plan';

/** Distance d'un point à un segment, en XZ. */
const track = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
/** Sentiers battus : du défilé au feu, puis vers les deux bouts de la crête et la rampe. */
const TRACKS = [[0, 34, 0, 0], [-2, 2, -34, 4], [2, 3, 34, 7], [5, -13.5, 0.5, -1.5], [-5, -13, -2, -1]] as const;
/** Couverture neigeuse : pleine partout, usée sur les sentiers, fondue autour du feu. */
export function snowAt(x: number, z: number): number {
  let path = 0; for (const [a, b, c, d] of TRACKS) path = Math.max(path, 1 - smooth(0.4, 1.7, track(x, z, a, b, c, d) + (fbm3(x * 0.4, 7, z * 0.4, 2) - 0.5) * 1.6));
  return 1.05 - path * 0.52 - Math.exp(-(x * x + z * z) / 5.5) * 1.3;
}
/** Hors du terrain de jeu, la crête tombe : à pic au nord, en arête à l'ouest. En face, d'autres pentes remontent et cachent le pied des montagnes. */
function beyond(x: number, z: number): number {
  const edge = heightAt(Math.min(X + 1, Math.max(-X - 1, x)), Math.min(Z + 1, Math.max(-Z - 1, z))) - 0.12, north = Math.max(0, -Z - 1.1 - z), west = Math.max(0, -X - 1.1 - x), rough = ridge3(x * 0.075 + 3, 0, z * 0.075, 4) - 0.45;
  const side = Math.max(0, Math.abs(z - 3 - west * 0.12) - 13 + west * 0.36), fall = Math.max(24 * smooth(0, 17, north) + Math.min(1.6, north * 0.45), west > 0 ? west * 0.2 + 24 * smooth(0, 17, side) : 0);
  const across = smooth(36, 62, Math.hypot(x, z)), floor = edge - fall + rough * 8 * smooth(4, 16, north + side + west * 0.3);
  return mix(floor, Math.max(floor, -5 + rough * 13), across);
}
const cleft = (x: number, z: number): number => mix(heightAt(X, z), -0.6, smooth(35.4, 45, x)) + (fbm3(x * 0.5, 4, z * 0.5, 2) - 0.5) * 0.5 * smooth(35, 36.5, x);

/** Le terrain, découpé : on ne bâtit pas tout dans la même image. */
export function* buildSnowfield(st: Stage): Generator<void> {
  const g = st.ground, sol = st.mats.get('sol'), far = st.mats.get('sol_loin');
  for (let z = -19; z < 18; z += 9.5) { g.add(groundMesh(-36, 36, z, z + 9.5, 0.6, heightAt, snowAt, sol)); yield; }
  g.add(groundMesh(-5, 5, 19, 37, 0.6, heightAt, snowAt, sol)); yield;
  g.add(groundMesh(34.6, 48.2, 0, 15.2, 0.8, cleft, () => 0.75, sol)); yield;
  // L'autre versant est hors de portée des ombres de la lune : il n'en reçoit pas.
  for (const m of [groundMesh(-74, 74, -67, -18.7, 2.3, beyond, (x, z) => 0.55 + fbm3(x * 0.12, 5, z * 0.12, 2) * 0.6, far), groundMesh(-74, -35.6, -18.8, 46, 1.9, beyond, () => 0.9, far)]) { m.receiveShadow = false; g.add(m); yield; }
}
export function* buildRidge(k: Kit): Generator<void> {
  // Parois du sud, ouvertes sur le défilé.
  k.area('sud_e'); cliff(k, 'roche', [[X + 6, Z], [5.4, Z], [4, 18.3], [3.3, 19], [3, 20.4], [3, 34.8], [2.1, 35], [2.1, 37]], { height: 9.5, back: 2.8, amp: 1.7, seed: 14, step: 1 }); yield;
  k.area('sud_o'); cliff(k, 'roche', [[-2.1, 37], [-2.1, 35], [-3, 34.8], [-3, 20.4], [-3.3, 19], [-4, 18.3], [-5.4, Z], [-24, Z]], { height: 10, back: 2.8, amp: 1.7, seed: 52, step: 1 }); yield;
  cliff(k, 'roche', [[-23, Z], [-36, Z], [-46, Z + 9], [-52, Z + 24]], { height: 6.5, back: 5, amp: 1.9, seed: 66, step: 1.1 }); yield;
  // L'est : une seule paroi, repliée dans la fente.
  k.area('est'); cliff(k, 'roche', [[X + 9, -44], [X, -24], [X, -1], [X + 0.5, 0.9], [X + 1.7, 2.5], [40, 4.4], [45, 5.6], [47, 6.6], [47.5, 7.6], [47, 8.7], [45, 9.7], [40, 10.9], [X + 1.7, 12.6], [X + 0.5, 14], [X, 16], [X, Z + 2]], { height: 11.5, back: 2.9, amp: 1.4, seed: 23, step: 0.85 }); yield;
  // Blocs : ceux qui abritent, ceux de la fente, ceux du bout de la crête.
  k.area('blocs'); for (const [x, z, r, top] of ROCKS) { boulder(k, 'roche', x, heightAt(x, z) + top * 0.3, z, r * 1.25, x + z * 1.3, (top * 0.86) / r); }
  for (let i = 0; i < 9; i++) { const z = 1.6 + i * 1.5; boulder(k, 'roche', 36.2 + Math.sin(i * 2.4) * 0.5, 0.05, z, 0.8 + (i % 3) * 0.24, i * 3.7); } yield;
  for (const [x, z, r] of [[-37, -14.5, 1.9], [-37.6, -9, 1.2], [-37.4, 14, 2.1], [-38, 10.8, 1.1], [-40, -17, 2.4]] as const) boulder(k, 'roche', x, beyond(x, z) + r * 0.3, z, r * 1.2, x * 0.7 + z); yield;
  lip(k); yield; rail(k); yield; adit(k); yield;
}
/** Bourrelet de neige soufflée : une crête irrégulière qui s'éteint aux deux bouts. */
function swell(k: Kit, x0: number, z0: number, x1: number, z1: number, high: number, deep: number, seed: number, low = 0.72): void {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.55), m = 9, pos: number[] = [], uv: number[] = [], idx: number[] = [], ax = (x1 - x0) / l, az = (z1 - z0) / l;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = mix(x0, x1, t), z = mix(z0, z1, t), end = smooth(0, 1.6, t * l) * smooth(0, 1.6, (1 - t) * l), h = high * end * mix(low, 1.12, fbm3(x * 0.4 + seed, 1, z * 0.4, 2)), d = deep * (0.35 + 0.65 * end), y = heightAt(Math.min(X, Math.max(-X, x)), Math.min(Z, Math.max(-Z, z))) - 0.06;
    for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI, c = Math.cos(a) * d, w = (fbm3(x * 0.9 + seed, j * 0.6, z * 0.9, 2) - 0.5) * 0.4 * end; pos.push(x - az * (c + w), y + Math.sin(a) * h + w * 0.5 * Math.sin(a), z + ax * (c + w)); uv.push(t * l, j * 0.25); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j, q = p + m + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add('neige', g);
}
/** Ce qui ferme se voit, à la hauteur où cela ferme. */
function lip(k: Kit): void {
  k.area('levres'); swell(k, -35.95, -20, -35.95, 2.5, 1.25, 0.95, 3, 0.8); swell(k, -35.95, 0.5, -35.95, 20, 1.25, 0.95, 8, 0.8);
  swell(k, -37, -19, -17, -19, 0.75, 0.95, 12); swell(k, -19, -19, 7.5, -19, 0.7, 0.95, 17); swell(k, 9, -19, 36, -19, 0.7, 0.95, 21);
  // Au pied des parois, la neige s'amasse.
  for (const [x0, x1, s] of [[-36, -19, 1], [-21, -3.2, 2], [3.2, 19, 3], [17, 36, 4]] as const) swell(k, x0, 18.4, x1, 18.4, 0.85, 0.8, 30 + s, 0.35);
  swell(k, 35.4, -9.6, 35.4, 1.6, 0.8, 0.7, 37, 0.4);
  // Le bout de la crête : piquets croisés, laine rouge, corde rompue.
  k.area('garde'); const r = mulberry32(8);
  for (let i = 0; i < 9; i++) {
    const z = -12 + i * 3 + r() * 0.8, y = heightAt(-X, z), a = 0.5 + r() * 0.25; for (const s of [-1, 1]) k.beam('rondins', [-36.1, y - 0.1, z - s * a], [-36.1 + s * 0.12, y + 1.5 + r() * 0.2, z + s * a * 0.7], 0.12, 0.12, true);
    if (i % 2 === 0) k.box('toile', 0.02, 0.5, 0.17, -36.0, y + 1.15, z + a * 0.45, 0, 0, 0, 0.1);
  }
}
/** Garde-corps du vide : piquets, corde, et un fanal de poche tous les douze mètres. */
function rail(k: Kit): void {
  const r = mulberry32(5), at = (x: number): [number, number, number] => [x, heightAt(x, -Z), -18.45];
  for (let i = 0; i <= 28; i++) {
    const x = -35 + i * 2.5, [px, y, z] = at(x), tilt = (r() - 0.5) * 0.12; k.area('garde');
    k.beam('rondins', [px, y - 0.4, z], [px + tilt, y + 1.25, z + tilt * 0.6], 0.11, 0.11, true); k.add('neige_bloc', new THREE.SphereGeometry(0.1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), place(px + tilt, y + 1.23, z + tilt * 0.6));
    if (i === 28) continue; const [qx, qy] = at(x + 2.5);
    for (const [h, sag] of [[1.08, 0.13], [0.72, 0.16]] as const) for (let j = 0; j < 4; j++) { const a = j / 4, b = (j + 1) / 4, down = (t: number): number => Math.sin(t * Math.PI) * sag; k.beam('corde', [mix(px, qx, a), mix(y, qy, a) + h - down(a), z], [mix(px, qx, b), mix(y, qy, b) + h - down(b), z], 0.035, 0.035, true); }
  }
}
export const RAIL_LAMPS = [-27.5, -15, -5, 12.5, 25] as const;
/** Au bout de la banquette, une descenderie étayée : c'est par là que les tireurs sortent. */
function adit(k: Kit): void {
  k.area('descenderie').from(place(X - 0.1, BENCH, -14.6, -Math.PI / 2));
  for (const s of [-1, 1]) k.beam('rondins', [s * 1.55, -0.3, 0.2], [s * 1.36, 2.75, 0.2], 0.34, 0.34, true).beam('rondins', [s * 1.42, 1.9, 0.24], [s * 0.7, 2.68, 0.24], 0.17, 0.17, true);
  k.beam('rondins', [-2, 2.86, 0.2], [2, 2.92, 0.2], 0.38, 0.38, true).box('ombre', 2.7, 2.8, 0.06, 0, 1.36, 0.1);
  for (let i = 0; i < 7; i++) k.box('bois', 0.52, 0.07, 0.75, -1.65 + i * 0.55, 3.12, 0.35, 0, 0, 0.22);
  k.add('neige', roughen(new THREE.BoxGeometry(4.1, 0.26, 0.95, 12, 2, 4), 0.07, 1.2, 6), place(0, 3.3, 0.32, 0, 0.2));
  for (let i = 0; i < 6; i++) { const l = 0.18 + ((i * 7) % 5) * 0.07; k.add('glace', new THREE.ConeGeometry(0.045, l, 5), place(-1.2 + i * 0.47, 2.68 - l / 2, 0.36, 0, Math.PI)); }
  for (const s of [-1, 1]) boulder(k, 'roche', s * 2.2, 0.3, 0.3, 0.9, 5 + s);
  k.from(null);
}
/** Soutènement de la banquette et flanc de sa rampe : pierre sèche, dalles de couvrement, neige par-dessus. */
export function* buildBench(k: Kit): Generator<void> {
  const run = (x0: number, x1: number, z0: number, z1: number, n: number): void => {
    const w = x1 - x0, d = z1 - z0, along = w > d, l = along ? w : d;
    k.box('moellons', w, 2.35, d, (x0 + x1) / 2, 1.0, (z0 + z1) / 2, 0, 0.055);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * l, s = l / n, x = (x0 + x1) / 2 + (along ? t : 0), z = (z0 + z1) / 2 + (along ? 0 : t);
      k.box('dalles', along ? s - 0.03 : 0.66, 0.15, along ? 0.66 : s - 0.03, x, 2.22 + Math.sin(i * 2.9) * 0.012, z, 0, 0.025);
      if (i % 3 !== 1) k.add('neige', roughen(new THREE.BoxGeometry(along ? s * 1.05 : 0.56, 0.14, along ? 0.56 : s * 1.05, 5, 1, 5), 0.045, 1.5, i * 3.1), place(x, 2.33, z));
    }
  };
  k.area('banquette'); run(6.6, 17.5, -10.6, -10.1, 9); yield;
  run(17.5, 28.4, -10.6, -10.1, 9); run(27.9, 28.4, -10.1, -5, 5);
  // Contreforts, côté cour : ils tiennent dans l'épaisseur que le pied ne peut pas prendre.
  for (let x = 8.4; x < 28; x += 3.2) k.box('moellons', 0.6, 1.5, 0.3, x, 0.7, -10.05, 0, 0.04, -0.12);
  // Neige poussée contre le mur.
  for (const [x, w] of [[12, 7], [21.5, 9]] as const) k.add('neige', roughen(new THREE.CylinderGeometry(0.42, 0.42, w, 10, Math.round(w / 0.5), false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), 0.09, 1, x), place(x, -0.05, -10.05)); yield;
}
