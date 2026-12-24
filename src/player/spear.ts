/** Lance d'Ilse à la première personne : poses de la main arrière, prise de la main avant le long de la hampe, jet de la chaîne.
 * Les deux bras suivent ces poses d'un bout à l'autre ; les clips des autres armes n'y prennent aucune part. */
import * as THREE from 'three';
import type { Dir } from '../core/types';
import type { SwingMachine } from './swing';
import { FIST_ELBOW, IDLE, blade, type Pose, type SwingPoses } from './poses';

type V = readonly [number, number, number];
const e = new THREE.Vector3();
/** Pose de la hampe : `p` poing arrière, `along` vers la pointe. Les phalanges prolongent l'avant-bras autant que la hampe le permet. */
export function haft(p: V, along: V, turn: V = [p[0] - FIST_ELBOW[0], p[1] - FIST_ELBOW[1], p[2] - FIST_ELBOW[2]]): Pose { e.set(...turn); return blade(p, along, [e.x, e.y, e.z]); }

/** Au repos : la pointe sous le point de visée, à droite. */
export const SPEAR_IDLE = IDLE.ilse;
export const SPEAR_CUTS: Record<Dir, SwingPoses> = {
  left: { windup: haft([0.36, -0.26, -0.42], [0.72, 0.2, -0.66]), mid: haft([0.16, -0.32, -0.56], [0.02, 0.06, -1]), end: haft([0.02, -0.34, -0.46], [-0.8, 0.02, -0.6]) },
  right: { windup: haft([0.04, -0.32, -0.44], [-0.76, 0.16, -0.62]), mid: haft([0.14, -0.32, -0.56], [0.02, 0.06, -1]), end: haft([0.38, -0.3, -0.42], [0.8, 0.02, -0.6]) },
  down: { windup: haft([0.34, -0.34, -0.44], [0.16, 0.76, -0.63]), mid: haft([0.18, -0.26, -0.58], [0.02, 0.16, -1]), end: haft([0.14, -0.4, -0.52], [-0.02, -0.26, -0.96]) },
  up: { windup: haft([0.28, -0.44, -0.44], [0.02, -0.26, -0.96]), mid: haft([0.18, -0.36, -0.56], [0.02, 0.1, -1]), end: haft([0.2, -0.26, -0.46], [0.06, 0.7, -0.7]) },
};
export const SPEAR_THRUST: SwingPoses = {
  windup: haft([0.31, -0.33, -0.24], [-0.07, 0.09, -0.99]),
  mid: haft([0.2, -0.3, -0.6], [-0.04, 0.07, -1]),
  end: haft([0.17, -0.28, -0.8], [-0.03, 0.06, -1]),
};
export const SPEAR_GUARDS: Record<Dir, Pose> = {
  up: haft([0.4, 0.2, -0.6], [-1, 0.08, -0.1]),
  down: haft([0.4, -0.3, -0.58], [-0.99, -0.1, -0.1]),
  left: haft([-0.2, -0.46, -0.58], [-0.07, 0.99, -0.1]),
  right: haft([0.36, -0.46, -0.58], [0.07, 0.99, -0.1]),
};
/** Pendant le jet, la main droite plante la lance à droite. */
export const SPEAR_PLANTED = haft([0.42, -0.42, -0.56], [0.12, 0.97, -0.2]);

/** Où se ferme la main avant, du poing arrière vers la pointe. */
const GRIP = { idle: 0.44, cut: 0.34, back: 0.45, out: 0.24, side: 0.34, across: 0.5, run: 0.38 };
export function frontGrip(w: SwingMachine, guard: Dir | null, running: boolean): number {
  if (w.busy) {
    if (w.kind !== 'thrust') return GRIP.cut;
    // L'estoc : la hampe file dans la main avant.
    return w.phase === 'windup' ? GRIP.back : w.phase === 'active' ? GRIP.back + (GRIP.out - GRIP.back) * w.to : w.k < 0.3 ? GRIP.out : GRIP.idle;
  }
  return guard ? (guard === 'up' || guard === 'down' ? GRIP.across : GRIP.side) : running ? GRIP.run : GRIP.idle;
}
/** Bras de la main avant. Main haute ou lointaine, le coude passe dessous et l'épaule sort par le bas : sans cela, le bout de la manche entre dans l'image. */
const ELBOW = { at: new THREE.Vector3(-0.3, -0.6, -0.36), low: new THREE.Vector3(0, -0.95, -0.42) }, SHOULDER = { at: new THREE.Vector3(0.12, -0.3, -0.9), low: new THREE.Vector3(0.05, 0.86, -0.5) };
export function frontArm(hand: THREE.Vector3, elbow: THREE.Vector3, upper: THREE.Vector3): void {
  const k = Math.min(1, Math.max(0, (hand.y + 0.24) / 0.2, (-hand.z - 0.92) / 0.12));
  elbow.copy(ELBOW.at).lerp(e.copy(ELBOW.low).setX(hand.x - 0.16), k); upper.copy(SHOULDER.at).lerp(SHOULDER.low, k).normalize();
}

const palmAt = new THREE.Vector3(), elbowAt = new THREE.Vector3(), upperDir = new THREE.Vector3(), up = new THREE.Vector3();
/** Poing fermé dans le prolongement de l'avant-bras, pouce vers `thumb` : la chaîne en sort, le poignet ne se casse pas. */
function fistAt(p: V, thumb: V): Pose {
  frontArm(palmAt.set(...p), elbowAt, upperDir); palmAt.sub(elbowAt).normalize();
  up.set(...thumb).addScaledVector(palmAt, -up.dot(palmAt)).normalize();
  return blade(p, [up.x, up.y, up.z], [palmAt.x, palmAt.y, palmAt.z]);
}
/** Main gauche pendant le Halage, en secondes depuis l'appui : elle arme, jette, tient la chaîne, puis tire. */
const THUMB: V = [0.45, 0.85, 0.1], out = fistAt([-0.13, -0.2, -0.8], THUMB), pulled = fistAt([-0.34, -0.36, -0.36], THUMB);
export const THROW: readonly (readonly [number, Pose])[] = [
  [0, fistAt([-0.3, -0.34, -0.5], THUMB)], [0.17, fistAt([-0.36, -0.2, -0.3], THUMB)], [0.3, out], [0.52, out], [0.74, pulled], [0.86, pulled],
];
/** Temps du geste, et moment où la main avant revient sur la hampe. */
export const THROW_TIME = 0.95, THROW_BACK = 0.82;
