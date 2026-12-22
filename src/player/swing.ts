/** Machine à états du coup et arc balayé par le tranchant. Pur. */
import type { Dir } from '../core/types';
import { AIM, RECOVERY, type WeaponTuning } from './tuning';
import { wrap } from './guard';

export type SwingKind = 'cut' | 'thrust';
export type SwingPhase = 'idle' | 'windup' | 'active' | 'recover';

/** Départ retenu puis accélération : la lame est au plus vite après le milieu de l'arc. */
const ease = (k: number) => { const q = Math.pow(k, 1.35); return q * q * (3 - 2 * q); };

export class SwingMachine {
  phase: SwingPhase = 'idle';
  dir: Dir = 'left';
  kind: SwingKind = 'cut';
  chain = 0;
  time = 0;
  duration = 0.55;
  /** Avancement du tranchant avant et après cette image (0 → 1, adouci). */
  from = 0;
  to = 0;
  committed = false;
  private tWindup = 0.18;
  private tActive = 0.16;
  private bitten = 0;
  private biteRate = 1;
  private landed = false;
  /** Vitesse du geste à cette image : l'animation des bras suit la lame quand elle mord. */
  rate = 1;

  get busy(): boolean { return this.phase !== 'idle'; }
  /** Avancement linéaire dans la phase courante, pour l'animation. */
  get k(): number {
    if (this.phase === 'windup') return this.time / this.tWindup;
    if (this.phase === 'active') return (this.time - this.tWindup) / this.tActive;
    const r = this.duration - this.tWindup - this.tActive;
    return this.phase === 'recover' ? (this.time - this.tWindup - this.tActive) / r : 0;
  }
  get windupTime(): number { return this.tWindup; }

  begin(kind: SwingKind, dir: Dir, duration: number, w: WeaponTuning, chained: boolean): void {
    this.kind = kind; this.dir = dir; this.duration = duration;
    this.tWindup = duration * w.windup; this.tActive = duration * w.active;
    this.chain = chained ? this.chain + 1 : 0;
    this.time = 0; this.from = 0; this.to = 0; this.committed = false;
    this.bitten = 0; this.landed = false; this.rate = 1;
    this.phase = 'windup';
  }
  /** Tant que le coup n'est pas engagé, la souris peut encore corriger sa direction. */
  redirect(dir: Dir): void { if (!this.committed) this.dir = dir; }
  /** La lame rencontre un corps : elle ralentit dedans. */
  bite(seconds: number, rate: number): void {
    this.landed = true;
    if (seconds > this.bitten) { this.bitten = seconds; this.biteRate = rate; }
  }
  /** Avance ; renvoie vrai à l'image où le coup s'engage (dépense, son). */
  advance(dt: number): boolean {
    if (this.phase === 'idle') return false;
    const slow = Math.min(this.bitten, dt), step = slow * this.biteRate + (dt - slow);
    this.bitten -= slow; this.rate = dt > 0 ? step / dt : 1;
    this.time += step;
    const engaged = !this.committed && this.time >= AIM.afterClick;
    if (engaged) this.committed = true;
    this.from = this.to;
    this.to = ease(Math.min(1, Math.max(0, (this.time - this.tWindup) / this.tActive)));
    if (this.time >= this.duration) this.phase = 'idle';
    else if (this.time >= this.tWindup + this.tActive) {
      if (this.phase !== 'recover') this.duration = this.tWindup + this.tActive + (this.duration - this.tWindup - this.tActive) * (this.landed ? RECOVERY.hit : RECOVERY.miss);
      this.phase = 'recover';
    }
    else if (this.time >= this.tWindup) this.phase = 'active';
    return engaged;
  }
  get sweeping(): boolean { return this.to > this.from; }
  cancel(): void { this.phase = 'idle'; this.bitten = 0; this.rate = 1; this.from = this.to = 0; this.committed = false; this.chain = 0; }
}

/** Ce que le tranchant balaie pendant une image, dans le repère du regard. */
export interface Sweep {
  kind: SwingKind; dir: Dir; from: number; to: number;
  /** Lacet précédent moins lacet courant : la lame est entraînée par la caméra. */
  yawDelta: number;
  pitch: number; reach: number; sideArc: number; verticalArc: number;
}
/** Cible vue par le héros : distance horizontale, angle (positif à gauche), pieds et tête par rapport à l'œil. */
export interface Target { distance: number; angle: number; radius: number; feet: number; head: number }

/** Angle de la lame : horizontal (positif à gauche) pour un coup latéral, vertical (positif en haut) sinon. */
export function bladeAngle(dir: Dir, k: number, sideArc: number, verticalArc: number): number {
  if (dir === 'left') return -sideArc + 2 * sideArc * k;
  if (dir === 'right') return sideArc - 2 * sideArc * k;
  return dir === 'down' ? verticalArc - 1.8 * verticalArc * k : -0.8 * verticalArc + 1.8 * verticalArc * k;
}

export function sweepHits(s: Sweep, t: Target): boolean {
  const gap = t.distance - t.radius;
  const half = t.distance <= t.radius ? Math.PI : Math.asin(Math.min(1, t.radius / t.distance));
  const near = Math.max(0.25, t.distance);
  const level = Math.tan(s.pitch) * near - 0.2;
  if (s.kind === 'thrust') {
    const tip = 0.6 + (s.reach * 1.12 - 0.6) * s.to;
    return gap <= tip && Math.abs(t.angle) <= half + 0.1 && level >= t.feet - 0.45 && level <= t.head + 0.45;
  }
  if (gap > s.reach) return false;
  const a = bladeAngle(s.dir, s.from, s.sideArc, s.verticalArc);
  const b = bladeAngle(s.dir, s.to, s.sideArc, s.verticalArc);
  if (s.dir === 'left' || s.dir === 'right') {
    const a2 = a + wrap(s.yawDelta);
    const lo = Math.min(a2, b), hi = Math.max(a2, b);
    // Tolérance verticale large : un coup à plat atteint aussi une bête basse et proche.
    return t.angle + half >= lo && t.angle - half <= hi && level >= t.feet - 0.6 && level <= t.head + 0.75;
  }
  if (Math.abs(t.angle) > half + 0.2) return false;
  const top = Math.atan2(t.head, near) - s.pitch, bottom = Math.atan2(t.feet, near) - s.pitch;
  return top >= Math.min(a, b) && bottom <= Math.max(a, b);
}
