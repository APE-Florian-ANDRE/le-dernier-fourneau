/** Formes de fonderie : pièces tournées, enclumes coulées, lingots, châssis de moulage. Tout sort du Kit commun. */
import * as THREE from 'three';
import { boxGeo, cylGeo, place, type Kit } from '../build/kit';

/** Pièce tournée ; coordonnées de texture en mètres. */
export function lathe(pts: readonly (readonly [number, number])[], n = 28): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute, wide = Math.max(...pts.map((v) => v[0]));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wide * 6.28, p.getY(i));
  return g;
}
/** Profil d'enclume : 1,05 m de la corne au talon, 0,62 de haut, pied à l'origine. */
const PROFILE: readonly (readonly [number, number])[] = [[-0.33, 0], [0.33, 0], [0.31, 0.1], [0.15, 0.2], [0.13, 0.34], [0.28, 0.42], [0.46, 0.47], [0.63, 0.58], [0.61, 0.62], [-0.42, 0.62], [-0.42, 0.48], [-0.24, 0.43], [-0.13, 0.34], [-0.15, 0.2], [-0.31, 0.1]];
const outline = (s: number): THREE.Shape => { const o = new THREE.Shape(); PROFILE.forEach(([x, y], i) => { if (i) o.lineTo(x * s, y * s); else o.moveTo(x * s, y * s); }); o.closePath(); return o; };
/** Enclume debout, large de `w`, dans le plan XY, centrée en Z. */
export function anvilGeo(s: number, w: number): THREE.BufferGeometry {
  const b = 0.025 * s; return new THREE.ExtrudeGeometry(outline(s), { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 }).translate(0, 0, b - w / 2);
}
/** Empreinte plate, dans le plan XY, centrée sur son milieu. */
export const anvilPrint = (s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(outline(s)).translate(-0.1 * s, -0.31 * s, 0);
/** Lingot : une barre au dessus plus étroit que le pied. */
export function ingotGeo(l: number, h = 0.2, w = 0.3): THREE.BufferGeometry {
  const g = boxGeo(l, h, w), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (1 - 0.1 / l)); p.setZ(i, p.getZ(i) * 0.74); }
  g.computeVertexNormals(); return g;
}
/** Châssis de moulage debout, ouvert vers +Z : cadre de fer, sable tassé, l'enclume en creux. Pied en `y`. */
export function flask(k: Kit, x: number, y: number, z: number, lean = 0, turn = 0): void {
  const m = place(x, y, z, turn, -lean), at = (a: number, b: number, c: number): THREE.Matrix4 => new THREE.Matrix4().multiplyMatrices(m, place(a, b, c));
  k.add('sable_mur', boxGeo(1.56, 1.06, 0.3), at(0, 0.58, 0)).add('creux', anvilPrint(1.1), at(0, 0.58, 0.154));
  for (const s of [-1, 1]) k.add('fer', boxGeo(0.1, 1.16, 0.4), at(s * 0.8, 0.58, 0)).add('fer', boxGeo(1.7, 0.1, 0.4), at(0, 0.58 + s * 0.55, 0)).add('fer', cylGeo(0.045, 0.045, 0.2, 7).rotateZ(Math.PI / 2), at(s * 0.93, 0.72, 0));
}
/** Pile de lingots, couches croisées, dans une emprise de `w` sur `d`, haute de `h` environ. */
export function ingots(k: Kit, x: number, z: number, w: number, d: number, h: number, ry: number): void {
  const H = 0.2, base = place(x, 0, z, ry), rows = Math.round(h / H);
  for (let r = 0; r < rows; r++) {
    const cross = r & 1, along = cross ? d : w, across = cross ? w : d, cols = cross ? 1 : 2, n = Math.floor(across / 0.34), l = along / cols - 0.05;
    for (let c = 0; c < cols; c++) for (let i = 0; i < n; i++) {
      // Le dessus est entamé : la pile a servi.
      if (r >= rows - 2 && Math.sin(i * 12.9 + c * 7.1 + r * 3.7) > (r === rows - 1 ? -0.2 : 0.6)) continue;
      const u = (c + 0.5) * (along / cols) - along / 2, v = (i + 0.5) * (across / n) - across / 2, j = Math.sin(i * 5.3 + r * 2.1) * 0.03;
      k.add(r >= rows - 2 && (i + r) % 5 === 2 ? 'fer_bleu' : 'fer', ingotGeo(l, H, 0.3), new THREE.Matrix4().multiplyMatrices(base, cross ? place(v, (r + 0.5) * H, u + j, Math.PI / 2 + j) : place(u + j, (r + 0.5) * H, v, j)));
    }
  }
}
/** Lanterne d'applique : bras de fer, cage, flamme. `dx`, `dz` : vers où elle avance. */
export function lamp(k: Kit, x: number, y: number, z: number, dx: number, dz: number): void {
  const X = x + dx * 0.42, Z = z + dz * 0.42;
  k.beam('fer', [x, y + 0.34, z], [X, y + 0.3, Z], 0.05).beam('fer', [x, y - 0.02, z], [x + dx * 0.26, y + 0.3, z + dz * 0.26], 0.03).beam('fer', [X, y + 0.3, Z], [X, y + 0.14, Z], 0.025);
  k.box('lampe', 0.14, 0.2, 0.14, X, y, Z).box('fer', 0.22, 0.04, 0.22, X, y + 0.13, Z).box('fer', 0.18, 0.03, 0.18, X, y - 0.12, Z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('fer', 0.02, 0.24, 0.02, X + a * 0.08, y, Z + b * 0.08);
}
