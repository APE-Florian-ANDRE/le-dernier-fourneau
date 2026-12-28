/** Les six murs de neige : blocs taillés à la pelle entre deux piquets. Debout, fendu, tassé : trois aspects prêts d'avance, un seul montré. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { boxGeo, cylGeo, Kit, place, roughen } from '../build/kit';
import type { Stage } from '../stage';
import { heightAt, WALLS } from './plan';
import { CRACKED, FULL, LOW, SLUMPED, STANDING, THICK, WIDE } from './rule';

const ROWS = 5, HIGH = FULL / ROWS;
/** Secondes que met un mur à s'affaisser. */
const FALL = 0.32;
const block = (w: number, h: number, d: number, seed: number, amp = 0.045): THREE.BufferGeometry => roughen(boxGeo(w, h, d, 0.001, 0.3), amp, 2.1, seed);

/** Assises de blocs à joints croisés. `split` : la fente court en biais, les blocs s'en écartent. */
function courses(k: Kit, seed: number, split: boolean): void {
  const r = mulberry32(seed), wide = 0.8;
  for (let j = 0; j < ROWS; j++) {
    const shift = j & 1 ? wide / 2 : 0, cut = -0.55 + j * 0.3;
    for (let x = -WIDE / 2 - shift; x < WIDE / 2 - 0.01; x += wide) {
      const a = Math.max(-WIDE / 2, x), b = Math.min(WIDE / 2, x + wide), w = b - a; if (w < 0.12) continue;
      const c = (a + b) / 2, near = split ? Math.max(0, 1 - Math.abs(c - cut) / 0.75) : 0, push = Math.sign(c - cut || 1) * near * 0.07;
      // Le dernier rang, fendu, a perdu des morceaux ; ceux qui restent gardent la hauteur du mur.
      const h = HIGH * (split && j === ROWS - 1 && near > 0.35 ? 0.62 : 1), lean = split ? (r() - 0.5) * 0.24 * (0.4 + near) : (r() - 0.5) * 0.03;
      k.add('neige_bloc', block(w - (split ? 0.07 + near * 0.1 : 0.035), h - 0.03, THICK - 0.06 - r() * 0.07, seed + j * 7 + a * 3), place(c + push, j * HIGH + h / 2, (r() - 0.5) * (split ? 0.1 : 0.05), (r() - 0.5) * 0.05, 0, lean));
    }
  }
  // Une claie de rondins au cœur : elle se devine dans les joints et dans la fente, et le jour ne passe pas.
  for (let y = 0.1; y < FULL - 0.08; y += 0.165) k.beam('rondins', [-WIDE / 2 + 0.1, y, 0], [WIDE / 2 - 0.1, y, 0], 0.19, 0.19, true);
  // Neige fraîche sur le dessus
  if (!split) k.add('neige_bloc', roughen(new THREE.BoxGeometry(WIDE + 0.04, 0.13, THICK, 12, 2, 4), 0.045, 1.6, seed), place(0, FULL - 0.02, 0));
}
/** Neige que le vent a poussée au pied : elle reste quand le mur tombe. */
function foot(k: Kit, seed: number, high: number): void {
  const g = new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(WIDE / 2 + 0.28, high, THICK / 2 + 0.3); k.add('neige_bloc', roughen(g, 0.05, 1.7, seed), place(0, -0.06, 0));
}
function stakes(k: Kit, fallen: boolean, seed: number): void {
  for (const s of [-1, 1]) {
    const x = s * (WIDE / 2 - 0.06), z = THICK / 2 + 0.02, tilt = fallen ? s * 1.49 : -s * 0.04 + Math.sin(seed) * 0.03, m = place(x, fallen ? 0.04 : -0.1, z, 0, fallen ? 0.12 : 0, -tilt);
    const put = (mat: string, g: THREE.BufferGeometry, y: number, z0 = 0, rx = 0): void => { k.add(mat, g, new THREE.Matrix4().multiplyMatrices(m, place(0, y, z0, 0, rx))); };
    put('rondins', cylGeo(0.055, 0.04, 2.3, 7), 1.15);
    // Une bande de laine rouge : de loin, elle dit où est l'abri.
    put('toile', cylGeo(0.066, 0.062, 0.2, 8), 2.02); put('toile', new THREE.PlaneGeometry(0.16, 0.42, 1, 3), 1.78, 0.075);
  }
}
function build(at: number, state: number): Kit {
  const k = new Kit(), seed = 11 + at * 5.3;
  if (state === SLUMPED) {
    const r = mulberry32(90 + at), g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(WIDE / 2 + 0.12, LOW * 0.82, THICK / 2 + 0.16); k.add('neige_bloc', roughen(g, 0.06, 1.9, seed), place(0, -0.02, 0));
    for (let i = 0; i < 9; i++) { const x = -1.35 + i * 0.34, s = 0.28 + r() * 0.2; k.add('neige_bloc', block(s * 1.35, s, s, seed + i, 0.05), place(x, 0.2 + r() * 0.08, (r() - 0.5) * 0.62, r() * 3, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7)); }
  } else { courses(k, 40 + at, state === CRACKED); foot(k, seed, 0.36); }
  stakes(k, state === SLUMPED, seed);
  return k;
}

export class SnowWalls {
  /** Par mur : debout, fendu, tassé. */ private readonly looks: THREE.Group[][] = []; private readonly state = WALLS.map(() => STANDING); private readonly fall = WALLS.map(() => 0);
  /** Un mur par étape. */
  *build(st: Stage): Generator<void> {
    for (const [i, [x, z, ry]] of WALLS.entries()) {
      this.looks.push([STANDING, CRACKED, SLUMPED].map((state) => {
        const g = new THREE.Group(); g.name = `mur${i}:${state}`; build(i, state).build(g, st.mats); g.position.set(x, heightAt(x, z), z); g.rotation.y = ry; g.visible = state === STANDING; st.ground.add(g); return g;
      }));
      yield;
    }
  }
  show(piece: string, state: number): void {
    const i = piece.startsWith('mur') ? Number(piece.slice(3)) : -1, looks = this.looks[i]; if (!looks) return;
    this.fall[i] = state === SLUMPED && this.state[i] !== SLUMPED ? FALL : 0; this.state[i] = state; this.pose(i);
  }
  /** Le mur descend dans son propre tas, sans s'effacer d'un coup. */
  update(dt: number): void { for (let i = 0; i < this.fall.length; i++) if (this.fall[i]! > 0) { this.fall[i] = Math.max(0, this.fall[i]! - dt); this.pose(i); } }
  private pose(i: number): void {
    const looks = this.looks[i]!, left = this.fall[i]! / FALL, state = this.state[i]!;
    for (let s = 0; s < looks.length; s++) looks[s]!.visible = s === state || (s === CRACKED && left > 0);
    looks[CRACKED]!.scale.y = left > 0 ? 0.15 + 0.85 * left : 1; looks[CRACKED]!.updateMatrixWorld(true);
  }
}
