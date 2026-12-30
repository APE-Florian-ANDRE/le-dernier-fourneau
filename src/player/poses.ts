/** Poses des mains dans le repère caméra (-Z devant, +Y haut). La lame suit +Y de l'arme, le tranchant +X. */
import * as THREE from 'three';
import type { Dir, HeroId } from '../core/types';

export interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
type V = readonly [number, number, number];

const m = new THREE.Matrix4();
export const newPose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() });
export function copyPose(a: Pose, b: Pose): void { a.p.copy(b.p); a.q.copy(b.q); }
export function mixPose(out: Pose, a: Pose, b: Pose, k: number): void { out.p.lerpVectors(a.p, b.p, k); out.q.slerpQuaternions(a.q, b.q, k); }

/** `edge` : sens de déplacement du tranchant, redressé perpendiculairement à la lame. */
export function blade(p: V, along: V, edge: V): Pose {
  const y = new THREE.Vector3(...along).normalize();
  const x = new THREE.Vector3(...edge);
  x.addScaledVector(y, -x.dot(y)).normalize();
  return { p: new THREE.Vector3(...p), q: new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))) };
}
/** Objet tenu dont la face (+Z) regarde `face`. */
export function facing(p: V, face: V, up: V): Pose {
  const z = new THREE.Vector3(...face).normalize();
  const y = new THREE.Vector3(...up);
  y.addScaledVector(z, -y.dot(z)).normalize();
  return { p: new THREE.Vector3(...p), q: new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)) };
}

export interface SwingPoses { windup: Pose; mid: Pose; end: Pose }
export const CUTS: Record<Dir, SwingPoses> = {
  left: {
    windup: blade([0.46, -0.13, -0.52], [0.78, 0.55, -0.4], [-0.6, 0.2, -0.8]),
    mid: blade([0.12, -0.15, -0.7], [0.05, 0.14, -1], [-1, 0, 0]),
    end: blade([-0.3, -0.24, -0.55], [-0.86, -0.1, -0.5], [-0.5, -0.1, 0.85]),
  },
  right: {
    windup: blade([-0.24, -0.1, -0.55], [-0.8, 0.5, -0.42], [0.6, 0.2, -0.8]),
    mid: blade([0.06, -0.14, -0.7], [0, 0.12, -1], [1, 0, 0]),
    end: blade([0.44, -0.22, -0.55], [0.86, -0.1, -0.5], [0.5, -0.1, 0.85]),
  },
  down: {
    windup: blade([0.2, 0.1, -0.5], [0.16, 0.94, 0.28], [0, 0.3, -1]),
    mid: blade([0.1, -0.04, -0.7], [0, 0.32, -1], [0, -1, -0.2]),
    end: blade([0.02, -0.33, -0.6], [-0.1, -0.42, -0.9], [0, -0.9, 0.4]),
  },
  up: {
    windup: blade([0.3, -0.36, -0.55], [0.3, -0.35, -0.88], [0, 1, -0.3]),
    mid: blade([0.12, -0.17, -0.7], [0, 0.16, -1], [0, 1, 0.2]),
    end: blade([0.02, 0.06, -0.56], [-0.2, 0.92, -0.25], [0, 0.2, 1]),
  },
};
export const THRUST: SwingPoses = {
  windup: blade([0.27, -0.17, -0.36], [-0.12, 0.06, -1], [0, -1, 0]),
  mid: blade([0.1, -0.13, -0.78], [-0.04, 0.07, -1], [0, -1, 0]),
  end: blade([0.07, -0.13, -0.92], [-0.02, 0.05, -1], [0, -1, 0]),
};
/** Arme levée au-dessus du front : cri, coup d'enclume. */
export const RAISED = blade([0.17, 0.08, -0.62], [-0.12, 0.97, -0.12], [0, -0.1, -1]);
/** Main droite de Sifa, qui lance la chaîne d'Ilse. */
export const HURL = blade([0.16, -0.18, -0.74], [0.1, 0.5, -0.86], [0, -0.86, -0.5]);
export const SLAMMED = blade([0.04, -0.4, -0.66], [0, -0.32, -0.95], [0, -0.95, 0.3]);
export const IDLE: Record<HeroId, Pose> = {
  brenna: blade([0.31, -0.3, -0.6], [-0.26, 0.7, -0.66], [-0.4, -0.5, -0.7]),
  oric: blade([0.27, -0.36, -0.56], [-0.42, 0.72, -0.55], [-0.5, -0.4, -0.7]),
  sifa: blade([0.2, -0.32, -0.5], [-0.2, 0.55, -0.8], [0, -0.8, -0.6]),
  // La même que SPEAR_IDLE (spear.ts), où vivent toutes les poses de la lance.
  ilse: blade([0.3, -0.36, -0.46], [-0.06, 0.1, -0.99], [-0.06, 0.2, -0.38]),
};
/** Garde à l'arme seule : la lame barre le côté menacé. */
export const GUARDS: Record<Dir, Pose> = {
  up: blade([0.32, 0.12, -0.62], [-1, 0.12, -0.12], [0, 0.6, -0.8]),
  down: blade([0.3, -0.24, -0.6], [-0.95, -0.24, -0.2], [0, -0.6, -0.8]),
  left: blade([-0.2, -0.32, -0.62], [-0.16, 1, -0.16], [-0.7, 0, -0.7]),
  right: blade([0.34, -0.32, -0.62], [0.12, 1, -0.16], [0.7, 0, -0.7]),
};
/**
 * Objets tenus de la main gauche. Règle : rien ne passe devant le point de visée, ni la planche, ni le bras.
 * Bouclier : 0,62 m sur 0,83 m, poignée au centre.
 */
export const SHIELD_IDLE = facing([-0.52, -0.52, -0.62], [-0.9, 0.16, -0.4], [0.16, 1, 0.12]);
export const SHIELD_AWAY = facing([-0.5, -0.47, -0.5], [-0.95, 0.1, -0.28], [0.15, 1, 0.2]);
export const SHIELD_GUARDS: Record<Dir, Pose> = {
  up: facing([-0.1, 0.25, -0.5], [0, 0.95, -0.3], [0, 0.3, 0.95]),
  down: facing([-0.05, -0.46, -0.66], [0, -0.14, -1], [0, 1, 0]),
  left: facing([-0.36, -0.2, -0.66], [-0.5, 0.04, -0.86], [0.05, 1, 0]),
  right: facing([0.36, -0.22, -0.68], [0.5, 0.04, -0.86], [-0.05, 1, 0]),
};
/** Points de passage du bouclier : il change de garde en contournant le point de visée, par le bas ou par la gauche. */
export const SHIELD_VIA = { below: new THREE.Vector3(-0.75, -0.9, -0.62), side: new THREE.Vector3(-0.75, 0.1, -0.55), above: new THREE.Vector3(-0.75, 0.3, -0.55) };
/**
 * Du poing au coude, repère du bouclier : l'avant-bras passe toujours dans la même sangle, à plat contre le revers.
 * Doit suivre la sangle de tools/blender/models/w_bouclier.py.
 */
export const SHIELD_FOREARM = new THREE.Vector3(0.9, -0.42, 0).normalize();
/** Épaule vers coude, repère caméra : le haut du bras quitte toujours l'image par le bord le plus proche. */
export const SHIELD_UPPER: Record<Dir | 'idle', THREE.Vector3> = {
  idle: new THREE.Vector3(0.12, -0.3, -0.9), up: new THREE.Vector3(0.75, 0.45, -0.5), down: new THREE.Vector3(0.25, 0.3, -0.9),
  left: new THREE.Vector3(0.35, 0.5, -0.8), right: new THREE.Vector3(0.1, 0.8, -0.6),
};
/** Arc : la corde (+Z du modèle) revient vers l'épaule. Incliné, il laisse le centre libre. */
export const BOW_IDLE = facing([-0.3, -0.33, -0.6], [0.22, 0.12, 0.95], [-0.3, 0.9, -0.32]);
export const BOW_AIM = facing([-0.05, -0.21, -0.66], [0.02, 0.02, 1], [0.66, 0.75, 0]);
export const BOW_AWAY = facing([-0.42, -0.4, -0.56], [0.5, 0.1, 0.85], [-0.5, 0.85, -0.2]);
export const BOW_ELBOW: V = [-0.36, -0.56, -0.24];
export const STRING_ELBOW: V = [0.36, -0.42, 0.1];
/** Mains nues, au village : poing droit ; le gauche est son miroir. */
export const FIST = {
  rest: facing([0.25, -0.3, -0.5], [-0.25, 0, -1], [-0.18, 1, -0.2]), reach: facing([0.07, -0.13, -0.64], [-0.2, 0, -1], [-0.75, 0.6, -0.1]),
  warm: facing([0.13, -0.15, -0.56], [-0.1, 0, -1], [-0.85, 0.5, 0]), drink: facing([0.055, -0.15, -0.36], [-0.3, 0, -1], [-0.1, 1, 0.25]),
  /** Anse d'un seau plein : bras tendu devant, paume en dedans. */ pail: facing([0.29, -0.25, -0.68], [-0.15, -0.1, -1], [-0.18, 1, -0.2]),
  // Marteau de l'enclume : tenu comme une arme, il descend d'arrière en avant, sans balayer l'écran.
  forge: blade([0.24, -0.2, -0.5], [0.1, 0.85, -0.5], [0, -0.5, -0.85]), raised: blade([0.24, 0.06, -0.48], [0.12, 0.95, 0.3], [0, 0.3, -0.95]), struck: blade([0.12, -0.3, -0.58], [-0.12, 0.05, -1], [0, -1, 0]),
};
export const FIST_ELBOW: V = [0.36, -0.56, -0.08];
/** Deuxième main sur le manche du marteau, le long de la poignée. */
export const HAFT_GRIP = 0.21;
