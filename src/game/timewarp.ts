/** Écoulement du temps de jeu : arrêt sur image, ralenti, reprise en douceur. Pur. */
const FROZEN = 0.03;
const HITSTOP_MAX = 0.11;

export class TimeWarp {
  private stop = 0;
  private scale = 1;
  private hold = 0;
  private ease = 0;
  private easeLeft = 0;
  /** Temps volé à la dernière image par l'arrêt sur image, ralenti compris. */
  stolen = 0;

  /** Les demandes simultanées ne s'additionnent pas : la plus longue l'emporte. */
  hitstop(ms: number): void { if (ms > 0) this.stop = Math.max(this.stop, Math.min(HITSTOP_MAX, ms / 1000)); }
  /** Ralentit à `scale` pendant `hold` secondes réelles, puis revient à la normale en `ease` secondes. */
  slow(scale: number, hold: number, ease: number): void { this.scale = scale; this.hold = hold; this.ease = this.easeLeft = Math.max(0.001, ease); }
  reset(): void { this.stop = 0; this.hold = this.easeLeft = 0; this.scale = 1; }

  /** Durée de jeu correspondant à `real` secondes réelles. Jamais nulle : la caméra doit continuer de tourner. */
  step(real: number): number {
    const frozen = Math.min(this.stop, real);
    this.stop -= frozen;
    const k = this.factor(real);
    this.stolen = frozen * (1 - FROZEN) * k;
    return (frozen * FROZEN + (real - frozen)) * k;
  }
  private factor(real: number): number {
    if (this.hold > 0) { this.hold -= real; return this.scale; }
    if (this.easeLeft <= 0) return 1;
    this.easeLeft -= real;
    const k = 1 - Math.max(0, this.easeLeft) / this.ease;
    return this.scale + (1 - this.scale) * k * k;
  }
}

/** Découpe une durée en pas égaux d'au plus `max` secondes. */
export const stepsFor = (dt: number, max: number): number => (dt <= 0 ? 0 : Math.ceil(dt / max - 1e-6));
