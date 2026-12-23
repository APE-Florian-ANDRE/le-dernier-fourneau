/** Maçonnerie de la Fosse : dallage, rigole, mur, portes, cubilot, potence. */
import * as THREE from 'three';
import { archWall, cylGeo, Kit, place } from '../build/kit';
import { boulder, cliff } from '../build/terrain';
import { CUPOLA, CURB, EYE, FREE, GATE, GUTTER, heightAt, inward, LEDGE, MOLTEN, polar, RING, snowAt, SPOKE, SPOKES, SPOUTS, WALL } from './plan';

const TAU = Math.PI * 2;
/** Couronne de sol : `snow` donne la couverture, comme `groundMesh`. */
export function ringGround(radii: readonly number[], n: number, height: (x: number, z: number) => number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], sn: number[] = [], idx: number[] = [];
  for (const r of radii) for (let i = 0; i <= n; i++) { const [x, z] = polar((i / n) * TAU, r); pos.push(x, height(x, z), z); uv.push(x, -z); sn.push(snowAt(x, z)); }
  for (let j = 0; j < radii.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, s = p + n + 1; idx.push(p, s, p + 1, p + 1, s, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'sol'; return m;
}
/** Couronne plate, coordonnées de texture en mètres : le long du cercle, ou à plat. */
function flatRing(r0: number, r1: number, n: number, along: boolean, a0 = 0, a1 = TAU): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], mid = (r0 + r1) / 2;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; for (const r of [r0, r1]) { const [x, z] = polar(a, r); pos.push(x, 0, z); nor.push(0, 1, 0); if (along) uv.push(a * mid, r); else uv.push(x, z); } }
  for (let i = 0; i < n; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const inGate = (a: number, r: number, half = GATE.w / 2): boolean => Math.abs(Math.sin(a)) * r < half;

/** Fonte affleurante : un demi-centimètre, rien qui accroche le pied. */
function plates(k: Kit): void {
  k.area('sol').add('fonte', flatRing(0, EYE, 40, false), place(0, 0.007, 0)); k.add('fonte', flatRing(RING[0], RING[1], 72, false), place(0, 0.007, 0));
  // Au centre, la marque de la Fosse : un anneau ouvert d'où montent trois étincelles.
  k.add('laiton', flatRing(0.98, 1.2, 44, false, Math.PI + 0.42, Math.PI * 3 - 0.42), place(0, 0.011, 0)).add('laiton', flatRing(0.7, 0.76, 36, false, Math.PI + 0.42, Math.PI * 3 - 0.42), place(0, 0.011, 0));
  for (const [x, z, s] of [[0, -0.62, 0.2], [-0.24, -1.12, 0.14], [0.24, -1.12, 0.14], [0, -1.4, 0.15]] as const) k.add('laiton', new THREE.CircleGeometry(s, 4).scale(0.6, 1, 1), place(x, 0.011, z, 0, -Math.PI / 2));
  for (let i = 0; i < SPOKES; i++) {
    const a = ((i + 0.5) / SPOKES) * TAU;
    for (const [r0, r1] of [[EYE + 0.06, RING[0] - 0.06], [RING[1] + 0.06, 10.6]] as const) { const n = Math.round((r1 - r0) / 1.15), l = (r1 - r0) / n; for (let j = 0; j < n; j++) { const [x, z] = polar(a, r0 + (j + 0.5) * l); k.box('fonte', SPOKE * 2, 0.03, l - 0.035, x, -0.008, z, a); for (const s of [-1, 1]) { const [bx, bz] = polar(a, r0 + j * l + 0.12); k.add('fonte', cylGeo(0.028, 0.022, 0.012, 7), place(bx + Math.cos(a) * s * 0.17, 0.011, bz - Math.sin(a) * s * 0.17)); } } }
  }
  for (let i = 0; i < 32; i++) { const [x, z] = polar((i / 32) * TAU, 6.575); k.add('fonte', cylGeo(0.05, 0.04, 0.014, 8), place(x, 0.012, z)); }
}
function rim(k: Kit): void {
  const n = 58;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, w = (r: number) => (TAU * r) / n;
    k.area(`bord${Math.floor((i / n) * 4)}`);
    if (!inGate(a, FREE + 0.25)) { const [x, z] = polar(a, FREE + 0.25); k.box('moellons', w(FREE + 0.4) - 0.02, CURB + 0.3, 0.46, x, CURB / 2 - 0.15 + 0.012 * Math.sin(i * 3.7), z, a, 0.025); }
    if (inGate(a, WALL, 1.6)) continue;
    const [x, z] = polar(a, WALL + 0.33), [cx, cz] = polar(a, WALL + 0.3); k.box('moellons', w(WALL + 0.5) + 0.06, LEDGE, 0.62, x, LEDGE / 2, z, a, 0.05); k.box('dalles', w(WALL + 0.5) - 0.02, 0.17, 0.92, cx, LEDGE + 0.03 + 0.012 * Math.sin(i * 2.9), cz, a, 0.03);
  }
  k.area('sol').add('fonte', flatRing(FREE + 0.12, FREE + 0.3, 72, false), place(0, CURB + 0.022, 0));
  // La rigole passe sous les portes : elle s'arrête dans l'épaisseur de leurs murs.
  for (const s of [0, Math.PI]) k.add('metal_coule', flatRing(GUTTER[0] - 0.06, GUTTER[1] + 0.06, 48, true, s + 0.154, s + Math.PI - 0.154), place(0, MOLTEN, 0)).add('fonte', new THREE.CylinderGeometry(GUTTER[0] + 0.02, GUTTER[0] + 0.02, 0.4, 36, 1, true, s + 0.154, Math.PI - 0.308), place(0, 0.36, 0));
  // Garde-corps de rondins devant le public.
  for (const s of [-1, 1]) { const N = 9, at = (i: number, y: number): [number, number, number] => { const [x, z] = polar(s * (0.8 + (i / N) * 1.54), 14.35); return [x, LEDGE + y, z]; }; for (let i = 0; i <= N; i++) { k.area(`bord${s}`).beam('rondins', at(i, -0.2), at(i, 1), 0.12, 0.12, true); if (i < N) for (const y of [0.5, 0.92]) k.beam('rondins', at(i, y), at(i + 1, y + Math.sin(i * 5) * 0.03), 0.085, 0.085, true); } }
}
/** Becs de fonte : le métal tombe du mur dans la rigole. */
function spouts(k: Kit): void {
  k.area('becs');
  for (const a of SPOUTS) {
    const [x, z] = polar(a, WALL); k.from(place(x, 0, z, inward(a)));
    k.box('dalles', 1.35, 1.05, 0.5, 0, 1.42, 0.02, 0, 0.04).box('fonte', 0.62, 0.09, 0.95, 0, 1.24, 0.42); for (const s of [-1, 1]) k.box('fonte', 0.09, 0.24, 0.95, s * 0.29, 1.34, 0.42);
    k.box('metal_calme', 0.46, 0.05, 0.92, 0, 1.31, 0.42);
    for (const [w, dz] of [[0.42, 0], [0.32, 0.05]] as const) {
      const g = new THREE.PlaneGeometry(w, 0.92, 3, 8), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 0.92; p.setX(i, p.getX(i) * (1 - t * 0.35)); p.setZ(i, Math.sqrt(Math.max(0, t)) * 0.12 + dz + Math.cos(p.getX(i) * 6) * 0.05); uv.setXY(i, p.getX(i) * 2.4, p.getY(i) * 0.9); }
      g.computeVertexNormals(); k.add('metal_chute', g, place(0, 0.87, 0.88));
    }
    k.from(null);
  }
}
/** Une porte basse sous une plate-forme : le repère local regarde le centre. */
function gate(k: Kit, a: number): void {
  const [x, z] = polar(a, GATE.r0), h = GATE.h, w = GATE.w / 2; k.area(a ? 'porte_n' : 'porte_s').from(place(x, 0, z, inward(a)));
  k.add('moellons', archWall(-w, w, h, 0.7, [{ x: 0, w: 2.3, spring: 1.3 }]), place(0, 0, -0.7)); k.voussoirs('dalles', { x: 0, w: 2.3, spring: 1.3 }, 0.5, 0.36, place(0, 0, -0.18));
  for (const s of [-1, 1]) { k.box('moellons', 0.55, h, 2.1, s * (w - 0.28), h / 2, -1.7, 0, 0.05).box('dalles', 0.75, 0.32, 0.5, s * (w - 0.3), 0.16, 0.02, 0, 0.03); k.beam('fer', [s * 1.72, 2.36, -0.02], [s * 1.72, 2.36, 0.26], 0.045).box('lampe', 0.14, 0.21, 0.14, s * 1.72, 2.16, 0.24).box('fer', 0.2, 0.05, 0.2, s * 1.72, 2.29, 0.24); }
  for (let i = 0; i < 6; i++) k.box('bois', 0.39, 2.5, 0.09, -1 + i * 0.4, 1.25, -0.56 + 0.008 * Math.sin(i * 5)); for (const y of [0.4, 1.15, 1.9]) k.box('fer', 2.3, 0.12, 0.05, 0, y, -0.49); for (const s of [-1, 1]) k.add('fer', new THREE.TorusGeometry(0.1, 0.018, 6, 16), place(s * 0.22, 1.05, -0.44));
  k.box('dalles', w * 2 + 1.2, 0.3, 1.4, 0, -0.17, -0.62); for (const s of [-1, 1]) k.box('moellons', 0.62, CURB + 0.3, 0.5, s * (w + 0.22), CURB / 2 - 0.15, -0.3, s * 0.2, 0.025);
  k.box('noir', 2.6, 2.7, 0.04, 0, 1.35, -0.66);
  k.box('dalles', GATE.w + 0.5, 0.26, 3, 0, h + 0.13, -1.35, 0, 0.04); for (const s of [-1, 1]) k.box('moellons', 0.4, 0.42, 2.9, s * (w + 0.02), h + 0.45, -1.35, 0, 0.05);
  k.from(null);
}
const lathe = (pts: readonly [number, number][], n: number): THREE.BufferGeometry => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 13, p.getY(i)); return g; };
/** Le vieux cubilot et sa goulotte, qui descend jusqu'au bec du nord-est. */
function cupola(k: Kit): void {
  const { x, z, r, h } = CUPOLA, [sx, sz] = polar(SPOUTS[1]!, WALL + 0.3), dx = sx - x, dz = sz - z, l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), y = heightAt(x, z) - 0.4;
  k.area('cubilot').add('moellons', lathe([[r + 0.5, 0], [r + 0.5, 1], [r + 0.1, 1.2], [r, 4.8], [r * 0.78, 6.4], [r * 0.6, h], [r * 0.7, h + 0.25], [r * 0.45, h + 0.25], [r * 0.4, h - 1]], 28), place(x, y, z));
  for (const [q, v] of [[r + 0.09, 1.9], [r + 0.03, 4.5], [r * 0.8, 6.3], [r * 0.64, 8]] as const) k.add('fer', cylGeo(q, q, 0.2, 28), place(x, y + v, z));
  k.from(place(x, y, z, ry)); k.box('metal_calme', 0.8, 0.75, 0.2, 0, 3.05, r - 0.05); k.voussoirs('dalles', { x: 0, w: 0.9, spring: 0.5 }, 0.5, 0.3, place(0, 2.7, r - 0.05)); k.from(null);
  const y0 = y + 2.75, y1 = 1.55, z0 = r - 0.2, run = l - z0, tilt = Math.atan2(y0 - y1, run), len = Math.hypot(y0 - y1, run), m = place(x + (dx / l) * (z0 + run / 2), (y0 + y1) / 2, z + (dz / l) * (z0 + run / 2), ry, tilt);
  k.from(m).box('fonte', 0.62, 0.09, len, 0, -0.06, 0); for (const s of [-1, 1]) k.box('fonte', 0.09, 0.26, len, s * 0.29, 0.04, 0);
  const flow = new THREE.PlaneGeometry(0.48, len), uv = flow.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getY(i) * len, uv.getX(i) * 0.48); k.add('metal_coule', flow, place(0, 0.02, 0, 0, -Math.PI / 2)); k.from(null);
  for (const t of [0.3, 0.62]) { const d = z0 + run * t, px = x + (dx / l) * d, pz = z + (dz / l) * d, top = y0 + (y1 - y0) * t - 0.1; for (const s of [-1, 1]) k.beam('rondins', [px + (dz / l) * s * 0.7, heightAt(px, pz) - 0.3, pz - (dx / l) * s * 0.7], [px + (dz / l) * s * 0.26, top, pz - (dx / l) * s * 0.26], 0.17, 0.17, true); }
}
/** Potence au nord-ouest : une poche froide y pend encore. */
function crane(k: Kit): void {
  const [x, z] = polar(-2.62, 19), [tx, tz] = polar(-2.56, 15.4), y = LEDGE; k.area('potence').box('bois', 1.7, 0.4, 1.7, x, y + 0.15, z, 0.4).beam('rondins', [x, y, z], [x, y + 6.4, z], 0.38, 0.38);
  const ex = tx + (tx - x) * 0.12, ez = tz + (tz - z) * 0.12; k.beam('rondins', [x - (tx - x) * 0.2, y + 6, z - (tz - z) * 0.2], [ex, y + 6, ez], 0.28, 0.32).beam('rondins', [x, y + 3.9, z], [x + (tx - x) * 0.6, y + 5.9, z + (tz - z) * 0.6], 0.2);
  k.chain('fer', tx, y + 5.85, y + 4.55, tz, 0.17); k.add('fer', lathe([[0, 3.2], [0.42, 3.24], [0.6, 3.6], [0.66, 4.1], [0.71, 4.14], [0.64, 4.15], [0.54, 3.9], [0, 3.9]], 20), place(tx, y, tz)); k.add('fer', new THREE.TorusGeometry(0.62, 0.04, 6, 18, Math.PI), place(tx, y + 4.05, tz, 0.6));
}
function edges(k: Kit): void {
  k.area('falaise'); const line: [number, number][] = []; for (let i = 0; i <= 9; i++) line.push(polar(4.45 - i * 0.29, 27 + Math.sin(i * 2.1) * 1.2)); cliff(k, 'roche', line, { height: 12, back: 6, amp: 2.4, seed: 23, base: 1, step: 1.2 });
  for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.37 + Math.sin(i * 4) * 0.08, r = 21.5 + (i % 3) * 1.4, [x, z] = polar(a, r); boulder(k, 'roche', x, heightAt(x, z) + 0.15, z, 0.9 + (i % 3) * 0.35, i * 3.7); }
}
export function buildArena(k: Kit): void { plates(k); rim(k); spouts(k); gate(k, 0); gate(k, Math.PI); cupola(k); crane(k); edges(k); }
