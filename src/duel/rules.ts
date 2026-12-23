/** Ce que les deux duellistes ont en commun, joueur, champion ou visiteur en ligne. Pur. */
import type { DuelHit, DuelPose } from '../core/duel';
import type { Dir, HitResult, OutgoingHit } from '../core/types';
import { SHOVE } from '../player/tuning';

export const RULES = {
  /** PV de base multipliés, pour que le duel dure. */ hp: 2,
  radius: 0.36, height: 1.8,
  /** Manches au plus, égalités comprises (même plafond que le serveur). */ rounds: 5,
  /** Déséquilibre le plus long hors parade, et répit avant le suivant : pas de coups en chaîne sans réponse. */ stun: 0.9, steady: 1.3,
} as const;

/** Un coup lancé vers la gauche arrive par la gauche de qui fait face ; un coup qui descend arrive d'en haut. */
export const facing = (d: Dir): Dir => (d === 'up' ? 'down' : d === 'down' ? 'up' : d);
/** La bourrade du héros ne blesse pas et n'a pas de tranchant : elle ne se pare pas, elle s'esquive. */
export const isShove = (h: Pick<DuelHit, 'kind' | 'amount'>): boolean => h.kind === 'area' && h.amount === 0;
/** Secondes de déséquilibre. `since` : temps écoulé depuis le précédent. */
export const reel = (h: DuelHit, result: HitResult, since: number): number => (result !== 'hit' || !h.stagger || since < RULES.steady ? 0 : Math.min(RULES.stun, h.stagger));

export const toBlow = (n: number, h: OutgoingHit, x: number, y: number, z: number): DuelHit => ({
  n, amount: h.amount, dir: h.dir, kind: h.kind, from: [x, y, z], push: [h.push.x, h.push.y, h.push.z], crit: h.crit ?? false,
  ...(isShove(h) ? { stagger: SHOVE.stagger } : h.stagger ? { stagger: h.stagger } : null),
});

export const newPose = (): DuelPose => ({ t: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: 1, maxHp: 1, stamina: 100, anim: 'idle', dir: 'left', guard: false, draw: 0 });
export const copyPose = (to: DuelPose, p: DuelPose): DuelPose => {
  to.t = p.t; to.x = p.x; to.y = p.y; to.z = p.z; to.yaw = p.yaw; to.pitch = p.pitch; to.vx = p.vx; to.vz = p.vz;
  to.hp = p.hp; to.maxHp = p.maxHp; to.stamina = p.stamina; to.anim = p.anim; to.dir = p.dir; to.guard = p.guard; to.draw = p.draw;
  return to;
};
