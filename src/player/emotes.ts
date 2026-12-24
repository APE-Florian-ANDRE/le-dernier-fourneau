/** Gestes arme en main : dégainer, inspecter, saluer, victoire, défaite, mises à mort. Poses seules, sans effet sur les règles. */
import type { HeroEmote, HeroId } from '../core/types';
import { haft } from './spear';
import { BOW_IDLE, IDLE, SHIELD_IDLE, blade, copyPose, facing, mixPose, newPose, type Pose } from './poses';

/** [instant, pose], du plus tôt au plus tard. */
export type Track = readonly (readonly [number, Pose])[];
export interface Motion {
  time: number; r?: Track; l?: Track;
  /** Tenu jusqu'à nouvel ordre. */
  hold?: boolean;
  /** Oric lâche le manche de la main gauche. */
  free?: boolean;
  /** Corde pincée : début, lâcher, tension. */
  pluck?: readonly [number, number, number];
}
export type Finish = 'epee' | 'marteau' | 'dague' | 'arc' | 'lance';

const S = SHIELD_IDLE, B = BOW_IDLE;
const low = facing([-0.6, -0.72, -0.6], [-0.9, 0.16, -0.4], [0.16, 1, 0.12]), wide = facing([-0.64, -0.42, -0.6], [-0.95, 0.12, -0.3], [0.1, 1, 0.1]);
const under = facing([-0.58, -1.05, -0.5], [-0.9, 0.16, -0.4], [0.16, 1, 0.12]);
/** Par où l'arme remonte sans croiser le point de visée. */
const ahead = blade([0.36, -0.36, -0.5], [0.4, -0.12, -0.9], [0, 0.95, -0.15]);
const aside = blade([0.4, -0.33, -0.54], [0.3, 0.8, -0.52], [-0.4, -0.3, -0.8]);
/** Arme couchée en travers du bas de l'image, un plat puis l'autre, puis relevée à droite. */
const look = (id: 'brenna' | 'oric', a: Pose, b: Pose, c: Pose): Track => [[0, IDLE[id]], [0.18, aside], [0.38, ahead], [0.66, a], [1.15, a], [1.5, b], [1.95, b], [2.22, ahead], [2.5, c], [2.8, c], [3.2, IDLE[id]]];

export const EMOTES: Record<HeroId, Record<HeroEmote, Motion>> = {
  brenna: {
    unsheathe: {
      time: 1.05,
      r: [[0, blade([-0.12, -0.72, -0.42], [-0.3, -0.7, 0.6], [0.4, 0.4, -0.8])], [0.28, blade([0.18, -0.36, -0.5], [-0.85, -0.42, 0.1], [0.2, 0.4, -0.9])],
        [0.44, blade([0.34, -0.29, -0.55], [-0.75, 0.02, -0.65], [0, 1, -0.2])], [0.6, ahead], [0.78, blade([0.37, -0.22, -0.56], [0.12, 0.95, -0.25], [-0.4, -0.1, -0.9])], [1.05, IDLE.brenna]],
      l: [[0, under], [0.4, under], [0.7, facing([-0.5, -0.46, -0.62], [-0.8, 0.12, -0.6], [0.14, 1, 0.1])], [1.05, S]],
    },
    inspect: {
      time: 3.2, l: [[0, S], [0.5, low], [2.7, low], [3.2, S]],
      r: look('brenna', blade([0.3, -0.29, -0.52], [-0.95, 0.14, -0.25], [0, 0.75, -0.65]), blade([0.31, -0.28, -0.52], [-0.95, 0.12, -0.25], [0.1, 0.98, 0.25]), blade([0.3, -0.25, -0.46], [0.2, 0.66, -0.72], [-0.4, -0.4, -0.75])),
    },
    salute: {
      time: 1.6, l: [[0, S], [0.4, facing([-0.46, -0.44, -0.58], [-0.75, 0.14, -0.6], [0.14, 1, 0.1])], [0.85, facing([-0.46, -0.44, -0.58], [-0.75, 0.14, -0.6], [0.14, 1, 0.1])], [1.6, S]],
      r: [[0, IDLE.brenna], [0.38, blade([0.2, -0.22, -0.46], [0, 0.99, 0.06], [-0.4, 0, -0.9])], [0.85, blade([0.2, -0.21, -0.46], [0, 0.99, 0.06], [-0.4, 0, -0.9])],
        [1.12, blade([0.42, -0.34, -0.55], [0.72, -0.2, -0.66], [0.3, 0.9, -0.1])], [1.6, IDLE.brenna]],
    },
    victory: {
      time: 2.6, l: [[0, S], [0.7, wide], [2, wide], [2.6, S]],
      r: [[0, IDLE.brenna], [0.3, blade([0.33, -0.38, -0.5], [0.2, 0.75, -0.6], [-0.4, -0.3, -0.8])], [0.65, blade([0.32, 0.1, -0.6], [0.06, 0.99, -0.05], [-0.3, 0, -0.95])],
        [1, blade([0.32, 0.03, -0.6], [0.1, 0.98, -0.12], [-0.3, 0, -0.95])], [1.3, blade([0.32, 0.12, -0.6], [0.06, 0.99, -0.02], [-0.3, 0, -0.95])], [1.95, blade([0.32, 0.1, -0.6], [0.06, 0.99, -0.05], [-0.3, 0, -0.95])], [2.6, IDLE.brenna]],
    },
    defeat: { time: 1.5, hold: true, l: [[0, S], [0.9, low]], r: [[0, IDLE.brenna], [0.55, blade([0.32, -0.4, -0.52], [0.2, -0.3, -0.93], [0, 0.88, -0.35])], [1.5, blade([0.32, -0.52, -0.5], [0.2, -0.45, -0.87], [0, 0.88, -0.45])]] },
  },
  oric: {
    unsheathe: {
      time: 1.15,
      r: [[0, blade([0.3, -0.72, -0.5], [0.2, -0.3, -0.93], [0, 0.9, -0.3])], [0.38, blade([0.32, -0.44, -0.5], [0.5, 0.05, -0.86], [0, 0.95, -0.2])], [0.72, blade([0.34, -0.28, -0.54], [0.2, 0.93, -0.3], [-0.5, -0.1, -0.85])],
        [0.92, blade([0.3, -0.42, -0.55], [0, 0.85, -0.5], [-0.5, -0.3, -0.8])], [1.15, IDLE.oric]],
    },
    inspect: {
      time: 3.2,
      r: look('oric', blade([0.3, -0.38, -0.52], [-0.92, 0.06, -0.38], [0, 0.8, -0.6]), blade([0.31, -0.37, -0.52], [-0.92, 0.05, -0.38], [0.1, 0.98, 0.2]), blade([0.33, -0.31, -0.5], [0.2, 0.92, -0.33], [-0.5, -0.1, -0.85])),
    },
    salute: {
      time: 1.6,
      r: [[0, IDLE.oric], [0.4, blade([0.3, -0.24, -0.52], [0.08, 0.98, -0.15], [-0.4, 0, -0.9])], [0.6, blade([0.3, -0.38, -0.52], [0.08, 0.98, -0.18], [-0.4, 0, -0.9])],
        [0.72, blade([0.3, -0.35, -0.52], [0.08, 0.98, -0.17], [-0.4, 0, -0.9])], [1.05, blade([0.3, -0.35, -0.52], [0.08, 0.98, -0.17], [-0.4, 0, -0.9])], [1.6, IDLE.oric]],
    },
    victory: {
      time: 2.6, free: true,
      r: [[0, IDLE.oric], [0.35, blade([0.34, -0.42, -0.5], [0.25, 0.8, -0.5], [-0.4, -0.3, -0.8])], [0.8, blade([0.36, 0.04, -0.6], [0.12, 0.98, -0.05], [-0.3, 0, -0.95])],
        [1.1, blade([0.36, -0.04, -0.6], [0.16, 0.97, -0.12], [-0.3, 0, -0.95])], [1.45, blade([0.36, 0.06, -0.6], [0.12, 0.98, -0.03], [-0.3, 0, -0.95])], [1.95, blade([0.36, 0.04, -0.6], [0.12, 0.98, -0.05], [-0.3, 0, -0.95])], [2.6, IDLE.oric]],
    },
    defeat: { time: 1.6, hold: true, r: [[0, IDLE.oric], [0.45, blade([0.32, -0.42, -0.52], [0.4, -0.15, -0.9], [0, 0.95, -0.2])], [1.6, blade([0.32, -0.56, -0.5], [0.3, -0.4, -0.87], [0, 0.9, -0.4])]] },
  },
  sifa: {
    unsheathe: {
      time: 1.1, pluck: [0.55, 0.82, 0.26],
      l: [[0, facing([-0.55, -1.15, -0.5], [0.3, 0.1, 0.95], [-0.5, 0.85, -0.2])], [0.4, facing([-0.28, -0.25, -0.62], [0.14, 0.05, 1], [-0.18, 0.97, -0.1])], [0.85, facing([-0.28, -0.25, -0.62], [0.14, 0.05, 1], [-0.18, 0.97, -0.1])], [1.1, B]],
    },
    inspect: {
      time: 3.2, pluck: [1.95, 2.3, 0.3],
      l: [[0, B], [0.55, facing([-0.24, -0.33, -0.56], [0.05, 0.55, 0.83], [-0.97, 0.2, 0])], [1.2, facing([-0.24, -0.33, -0.56], [0.05, 0.25, 0.95], [-0.97, 0.2, 0])],
        [1.7, facing([-0.3, -0.29, -0.6], [0.1, 0.1, 0.98], [-0.45, 0.88, -0.05])], [2.4, facing([-0.3, -0.29, -0.6], [0.1, 0.1, 0.98], [-0.45, 0.88, -0.05])], [3.2, B]],
    },
    salute: {
      time: 1.6,
      r: [[0.15, IDLE.sifa], [0.45, blade([0.14, -0.33, -0.42], [-0.5, 0.8, 0.3], [-0.7, -0.1, -0.7])], [1, blade([0.14, -0.33, -0.42], [-0.5, 0.8, 0.3], [-0.7, -0.1, -0.7])], [1.6, IDLE.sifa]],
      l: [[0, B], [0.4, facing([-0.32, -0.24, -0.6], [0.14, 0, 0.99], [-0.12, 0.99, 0])], [0.8, facing([-0.32, -0.24, -0.6], [0.14, 0, 0.99], [-0.12, 0.99, 0])], [1.1, facing([-0.42, -0.36, -0.6], [0.3, 0.1, 0.95], [-0.65, 0.75, -0.1])], [1.6, B]],
    },
    victory: {
      time: 2.6,
      l: [[0, B], [0.3, facing([-0.36, -0.42, -0.56], [0.22, 0.1, 0.95], [-0.4, 0.9, -0.2])], [0.7, facing([-0.38, 0.06, -0.62], [0.3, 0, 0.95], [-0.2, 0.98, 0])], [1, facing([-0.38, 0, -0.62], [0.3, 0, 0.95], [-0.26, 0.96, 0])],
        [1.3, facing([-0.38, 0.08, -0.62], [0.3, 0, 0.95], [-0.18, 0.98, 0])], [1.95, facing([-0.38, 0.06, -0.62], [0.3, 0, 0.95], [-0.2, 0.98, 0])], [2.6, B]],
    },
    defeat: { time: 1.5, hold: true, l: [[0, B], [0.6, facing([-0.38, -0.46, -0.58], [0.3, 0.2, 0.9], [-0.7, 0.7, -0.15])], [1.5, facing([-0.42, -0.62, -0.56], [0.35, 0.25, 0.9], [-0.85, 0.5, -0.15])]] },
  },
  ilse: {
    unsheathe: {
      time: 1.1,
      r: [[0, haft([0.4, -0.95, -0.5], [0.1, 0.98, -0.15])], [0.36, haft([0.42, -0.42, -0.54], [0.12, 0.97, -0.2])], [0.62, haft([0.42, -0.4, -0.54], [0.14, 0.95, -0.26])], [0.86, haft([0.36, -0.36, -0.5], [0.16, 0.5, -0.85])], [1.1, IDLE.ilse]],
    },
    inspect: {
      time: 3.2, free: true,
      r: [[0, IDLE.ilse], [0.35, haft([0.36, -0.42, -0.5], [0.14, 0.5, -0.86])], [0.75, haft([0.32, -0.5, -0.5], [0.05, 0.96, -0.28])], [1.5, haft([0.31, -0.48, -0.5], [0.03, 0.96, -0.28])], [2.3, haft([0.32, -0.5, -0.5], [0.07, 0.96, -0.28])], [2.75, haft([0.36, -0.42, -0.5], [0.14, 0.5, -0.86])], [3.2, IDLE.ilse]],
      l: [[0, haft([-0.24, -0.42, -0.6], [0.2, 0.4, -0.9])], [0.8, haft([-0.2, -0.34, -0.56], [0.3, 0.9, -0.3])], [1.5, haft([-0.18, -0.28, -0.56], [0.2, 0.95, -0.25])], [2.3, haft([-0.2, -0.34, -0.56], [0.35, 0.88, -0.3])], [3, haft([-0.1, -0.36, -0.7], [0.1, 0.3, -0.95])]],
    },
    salute: {
      time: 1.6, free: true,
      r: [[0, IDLE.ilse], [0.42, haft([0.36, -0.4, -0.52], [0.05, 0.98, -0.16])], [0.6, haft([0.36, -0.46, -0.52], [0.05, 0.98, -0.16])], [1.05, haft([0.36, -0.44, -0.52], [0.05, 0.98, -0.16])], [1.6, IDLE.ilse]],
      l: [[0, haft([-0.22, -0.42, -0.6], [0.2, 0.4, -0.9])], [0.5, haft([-0.14, -0.36, -0.44], [0.8, 0.5, -0.2])], [1.05, haft([-0.14, -0.36, -0.44], [0.8, 0.5, -0.2])], [1.5, haft([-0.06, -0.38, -0.7], [0.1, 0.3, -0.95])]],
    },
    victory: {
      time: 2.6, free: true,
      r: [[0, IDLE.ilse], [0.35, haft([0.38, -0.46, -0.5], [0.14, 0.8, -0.58])], [0.8, haft([0.4, -0.04, -0.58], [0.1, 0.98, -0.12])], [1.1, haft([0.4, -0.14, -0.58], [0.13, 0.97, -0.16])], [1.45, haft([0.4, -0.02, -0.58], [0.1, 0.98, -0.1])], [1.95, haft([0.4, -0.04, -0.58], [0.1, 0.98, -0.12])], [2.6, IDLE.ilse]],
      l: [[0, haft([-0.24, -0.44, -0.58], [0.2, 0.4, -0.9])], [0.8, haft([-0.32, -0.4, -0.52], [0.2, 0.8, -0.5])], [1.95, haft([-0.32, -0.4, -0.52], [0.2, 0.8, -0.5])], [2.5, haft([-0.06, -0.38, -0.7], [0.1, 0.3, -0.95])]],
    },
    defeat: { time: 1.6, hold: true, r: [[0, IDLE.ilse], [0.5, haft([0.32, -0.44, -0.48], [0.1, -0.12, -0.98])], [1.6, haft([0.32, -0.58, -0.46], [0.1, -0.3, -0.95])]] },
  },
};
/** Partent quand la lame a fini sa course, dans le retour du coup : ils ne le prolongent pas et le coup suivant les efface. */
export const FINISHES: Record<Finish, Motion> = {
  // Fer retiré d'un coup sec vers la hanche, puis remis en ligne.
  lance: { time: 0.5, r: [[0.08, haft([0.18, -0.32, -0.74], [-0.04, 0.05, -1])], [0.2, haft([0.34, -0.36, -0.26], [-0.04, 0.02, -1])], [0.32, haft([0.34, -0.38, -0.34], [0.12, 0, -0.99])], [0.5, IDLE.ilse]] },
  // Lame arrachée vers la hanche, puis secouée d'un coup sec.
  epee: { time: 0.46, r: [[0.09, blade([0.24, -0.38, -0.46], [-0.1, -0.12, -0.98], [0.3, 0.9, -0.2])], [0.18, blade([0.4, -0.3, -0.58], [0.93, 0.02, -0.36], [0, 0.95, -0.3])], [0.27, blade([0.4, -0.32, -0.56], [0.75, 0.15, -0.64], [0, 0.95, -0.2])], [0.46, IDLE.brenna]] },
  // Tête du marteau enfoncée de tout le poids, puis dégagée lourdement.
  marteau: { time: 0.6, r: [[0.08, blade([0.12, -0.46, -0.66], [0.06, -0.3, -0.95], [0, 0.9, -0.3])], [0.22, blade([0.13, -0.5, -0.64], [0.08, -0.32, -0.94], [0, 0.9, -0.3])], [0.38, blade([0.32, -0.44, -0.5], [0.45, 0.2, -0.86], [0, 0.95, 0.2])], [0.6, IDLE.oric]] },
  // Dague tournée dans le poing, puis rengainée sous l'image.
  dague: { time: 0.44, r: [[0.09, blade([0.2, -0.3, -0.44], [-0.35, 0.05, -0.93], [0.3, 0.9, 0])], [0.19, blade([0.32, -0.34, -0.46], [0.75, 0.2, -0.6], [0.2, 0.9, 0.3])], [0.44, blade([0.34, -0.72, -0.4], [0.2, -0.5, -0.8], [0, 0.85, -0.5])]] },
  // Arc qui bascule vers l'avant une fois le trait au but.
  arc: { time: 0.55, l: [[0.13, facing([-0.24, -0.28, -0.7], [0.12, -0.22, 0.97], [-0.45, 0.88, 0.2])], [0.26, facing([-0.26, -0.3, -0.68], [0.14, -0.16, 0.97], [-0.42, 0.89, 0.15])], [0.55, B]] },
};

/** Montée du geste, retour à son terme, et retour quand un ordre le coupe. */
const RISE = 0.12, BACK = 0.24, CUT = 0.06;
export function sampleTrack(t: Track, at: number, out: Pose): void {
  let i = 0;
  while (i < t.length - 1 && t[i + 1]![0] <= at) i++;
  const [a, p] = t[i]!, n = t[i + 1];
  if (!n || at <= a) copyPose(out, p); else mixPose(out, p, n[1], (at - a) / (n[0] - a));
}

/** Où en est le geste. `k` : sa part à l'écran face aux clips ; elle seule survit un instant à la fin du geste. */
export class EmoteState {
  what: HeroEmote | Finish | null = null;
  age = 0; k = 0;
  /** Le dernier geste commencé conduit aussi la main droite. */
  right = false;
  readonly goal = newPose();
  private motion: Motion | null = null;
  private due: HeroEmote | Finish | null = null;
  private dueMotion: Motion | null = null;
  private wait = 0;
  private fade = BACK;

  get now(): Motion | null { return this.motion; }
  get pending(): HeroEmote | Finish | null { return this.due; }
  /** `wait` : temps laissé aux mains pour se libérer ; passé ce délai, le geste n'aura pas lieu. */
  ask(what: HeroEmote | Finish, motion: Motion, wait: number): void { this.due = what; this.dueMotion = motion; this.wait = wait; }
  /** Rien ne subsiste du geste, sinon un bref retour des bras. */
  cut(): void { this.motion = this.dueMotion = this.what = this.due = null; this.fade = CUT; }
  reset(): void { this.cut(); this.k = 0; }
  /** Rend vrai à l'image où un geste commence. */
  update(dt: number, ready: boolean): boolean {
    let begun = false;
    if (this.motion) { this.age += dt; if (!this.motion.hold && this.age >= this.motion.time) { this.motion = this.what = null; this.fade = BACK; } }
    if (this.dueMotion) {
      if (ready) { this.motion = this.dueMotion; this.what = this.due; this.dueMotion = this.due = null; this.right = !!this.motion.r; this.age = 0; begun = true; }
      else if ((this.wait -= dt) < 0) this.dueMotion = this.due = null;
    }
    this.k = this.motion ? Math.min(1, this.k + dt / RISE) : Math.max(0, this.k - dt / this.fade);
    return begun;
  }
  /** Part de tension de la corde pincée, ou -1 quand la main n'y est pas. */
  get pull(): number {
    const p = this.motion?.pluck;
    if (!p || this.age < p[0] - 0.2 || this.age > p[1] + 0.08) return -1;
    return this.age >= p[1] ? 0 : Math.max(0, (this.age - p[0]) / (p[1] - p[0])) * p[2];
  }
}
