/** Ce que les passants ont posé près d'eux, et les petites choses de la route : assemblées avec l'atelier du décor. */
import * as THREE from 'three';
import { cylGeo, Kit, place, roughen } from '../build/kit';
import type { Materials } from '../build/materials';

const built = (kit: Kit, mats: Materials): THREE.Group => { const g = new THREE.Group(); kit.build(g, mats, ['lampe']); return g; };
/** Anneau ou rouleau à plat, d'axe vertical. */
const ring = (r: number, t: number, sides = 18): THREE.BufferGeometry => { const g = new THREE.TorusGeometry(r, t, 6, sides); g.rotateX(Math.PI / 2); return g; };

export type Bundle = 'bat' | 'echelle';
export function bundle(what: Bundle, mats: Materials): THREE.Group {
  const k = new Kit();
  if (what === 'bat') {
    // Le bât de la mule, et ce qu'elle a laissé tomber en rentrant.
    k.from(place(-1.35, 0, -0.7, 0.5));
    k.box('bois', 0.72, 0.42, 0.46, 0, 0.2, 0, 0, 0.012).box('bois', 0.6, 0.36, 0.42, 0.1, 0.59, 0.02, 0.22, 0.012);
    for (const x of [-0.24, 0.24]) k.box('fer', 0.05, 0.43, 0.48, x, 0.205, 0);
    k.beam('cuir', [-0.22, 0.79, -0.21], [-0.22, 0.79, 0.25], 0.055, 0.018).beam('cuir', [0.36, 0.79, -0.22], [0.36, 0.79, 0.2], 0.055, 0.018);
    k.beam('rondins', [-0.52, 0.02, 0.62], [-0.06, 0.62, 0.34], 0.07, 0.07, true).beam('rondins', [0.4, 0.02, 0.66], [-0.1, 0.62, 0.34], 0.07, 0.07, true).beam('rondins', [-0.3, 0.3, 0.52], [0.18, 0.3, 0.55], 0.06, 0.06, true);
    for (let i = 0; i < 3; i++) k.add('cuir', ring(0.17 - i * 0.012, 0.03), place(0.72, 0.03 + i * 0.05, 0.3, i * 0.7));
  } else {
    // L'échelle d'allumeuse, couchée dans la neige, et sa jarre.
    k.from(place(-1.5, 0, 0.9, 0.35));
    for (const z of [-0.2, 0.2]) k.beam('rondins', [-1.15, 0.07, z], [1.15, 0.12, z * 0.8], 0.065, 0.065, true);
    for (let i = 0; i < 7; i++) { const x = -0.96 + i * 0.32; k.beam('bois', [x, 0.09, -0.2], [x, 0.09, 0.2], 0.04, 0.04, true); }
    k.cyl('fer', 0.12, 0.15, 0.26, 0.2, 0.13, 0.62, 12).cyl('fer', 0.15, 0.07, 0.1, 0.2, 0.31, 0.62, 12).cyl('bois', 0.05, 0.05, 0.07, 0.2, 0.39, 0.62, 8);
  }
  return built(k, mats);
}
/** Une cache : le coin d'une caisse et sa sangle, sous une bosse de neige qu'on n'a pas faite ici par hasard. */
export function hoard(mats: Materials): THREE.Group {
  const k = new Kit(), heap = new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); heap.scale(1.15, 0.52, 0.95);
  k.add('neige', roughen(heap, 0.05, 2.2, 17), place(0, -0.03, 0)); k.from(place(0.24, 0.1, 0.16, 0.6, 0.32, 0.24));
  k.box('bois', 0.52, 0.34, 0.4, 0, 0.06, 0, 0, 0.012).box('fer', 0.05, 0.36, 0.42, -0.18, 0.06, 0).box('fer', 0.05, 0.36, 0.42, 0.18, 0.06, 0).box('cuir', 0.09, 0.355, 0.415, 0, 0.06, 0);
  return built(k, mats);
}
/** Un jeton de descente, pendu à un clou sur un piquet de galerie. */
export function token(mats: Materials): THREE.Group {
  const k = new Kit(), disc = new THREE.CylinderGeometry(0.085, 0.085, 0.014, 18); disc.rotateX(Math.PI / 2);
  k.beam('rondins', [0.02, -0.25, -0.02], [0, 0.98, 0], 0.12, 0.12, true).beam('rondins', [-0.2, 0.84, -0.015], [0.2, 0.89, 0.01], 0.07, 0.07, true);
  k.beam('fer', [0, 0.8, 0.05], [0, 0.81, 0.14], 0.018).beam('cuir', [0, 0.8, 0.115], [0, 0.66, 0.115], 0.012);
  k.add('fer', disc, place(0, 0.59, 0.115, 0.12)).add('lampe', new THREE.TorusGeometry(0.076, 0.007, 5, 20), place(0, 0.59, 0.123, 0.12)).add('lampe', new THREE.TorusGeometry(0.026, 0.006, 5, 12), place(0, 0.59, 0.123, 0.12));
  return built(k, mats);
}
/** La pierre où s'appuie un masque dressé. */
export function prop(mats: Materials, i: number): THREE.Group {
  const k = new Kit(), g = new THREE.IcosahedronGeometry(0.2, 2); g.scale(1 + i * 0.08, 0.95 - i * 0.07, 0.7);
  k.add('roche', roughen(g, 0.05, 5, 31 + i), place(0, 0.08, -0.13, i)); return built(k, mats);
}
/** La petite flamme de Thècle, à hauteur de hanche : un repère, pas un éclairage. */
export function lumignon(mats: Materials): THREE.Group {
  const k = new Kit();
  k.beam('rondins', [0.03, -0.25, 0], [0, 1.1, 0], 0.07, 0.07, true).add('fer', cylGeo(0.1, 0.1, 0.025, 10), place(0, 1.11, 0)).add('fer', cylGeo(0.12, 0.02, 0.1, 10), place(0, 1.4, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; k.beam('fer', [Math.cos(a) * 0.09, 1.11, Math.sin(a) * 0.09], [Math.cos(a) * 0.09, 1.36, Math.sin(a) * 0.09], 0.014); }
  k.add('lampe', cylGeo(0.065, 0.055, 0.2, 10), place(0, 1.235, 0));
  return built(k, mats);
}
/** Un disque qui s'efface vers le bord : la lueur d'une petite flamme, vue de loin. Une seule image pour toutes, gardée d'un lieu à l'autre. */
let disc: THREE.DataTexture | null = null;
function bloom(): THREE.DataTexture {
  if (disc) return disc; const n = 32, px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const d = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5, k = Math.max(0, 1 - d), v = Math.round(255 * k * k); px.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(px, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return (disc = t);
}
/** La flamme d'une lampe à main, au milieu de son verre (`C` dans tools/blender/models/p_lampe_mine.py), et sa lueur. `full` : ranimée ; sinon, un reste de mèche. */
export function wick(mats: Materials, full: boolean): THREE.Group {
  const k = new Kit(), h = full ? 0.15 : 0.075; k.add('lampe', cylGeo(full ? 0.012 : 0.008, full ? 0.04 : 0.026, h, 10), place(0, 0.725 + h / 2, 0.17)); const g = built(k, mats);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: bloom(), color: full ? 0xffa850 : 0xff7a30, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.set(0, 0.79, 0.17); glow.scale.setScalar(full ? 1.9 : 1.5); g.add(glow); return g;
}
