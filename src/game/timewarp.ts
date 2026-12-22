/** Écoulement du temps de jeu : arrêt sur image, ralenti, reprise en douceur. Pur. */
const FROZEN = 0.03;
const HITSTOP_MAX = 0.11;
/** Ralenti bref (esquive parfaite) : durée totale au plus, retour compris, et vitesse la plus basse permise. */
const BRIEF = { max: 0.3, ease: 0.08, floor: 0.22 };

export class TimeWarp {
  private stop = 0;
  private scale = 1;
  private hold = 0;
  private ease = 0;
  private easeLeft = 0;
  private brief = 1;
  private briefLeft = 0;
  private briefEase = 0;
  /** Temps volé à la dernière image par l'arrêt sur image, ralenti compris. */
  stolen = 0;

  /** Les demandes simultanées ne s'additionnent pas : la plus longue l'emporte. */
  hitstop(ms: number): void { if (ms > 0) this.stop = Math.max(this.stop, Math.min(HITSTOP_MAX, ms / 1000)); }
  /** Ralentit à `scale` pendant `hold` secondes réelles, puis revient à la normale en `ease` secondes. */
  slow(scale: number, hold: number, ease: number): void { this.scale = scale; this.hold = hold; this.ease = this.easeLeft = Math.max(0.001, ease); }
  /** Ralenti bref, à côté du grand : les deux ne se multiplient pas, et une demande n'en prolonge jamais une autre. */
  slowmo(rate: number, time: number): void {
    if (this.briefLeft > 0 || !(rate < 1) || !(time > 0)) return;
    this.brief = Math.max(BRIEF.floor, rate);
    const hold = Math.min(BRIEF.max, time);
    this.briefEase = Math.max(0.001, Math.min(BRIEF.ease, BRIEF.max - hold));
    this.briefLeft = hold + this.briefEase;
    // Une demande déjà au plafond garde une fin nette plutôt que de déborder.
    if (this.briefLeft > BRIEF.max) this.briefLeft = BRIEF.max;
  }
  reset(): void { this.stop = 0; this.hold = this.easeLeft = this.briefLeft = 0; this.scale = 1; }

  /** Durée de jeu correspondant à `real` secondes réelles. Jamais nulle : la caméra doit continuer de tourner. */
  step(real: number): number {
    const frozen = Math.min(this.stop, real);
    this.stop -= frozen;
    const big = this.hold > 0 || this.easeLeft > 0, main = this.factor(real), quick = this.quick(real);
    // Pendant un grand ralenti, le bref ne descend jamais sous sa vitesse.
    const k = Math.min(main, big ? Math.max(quick, this.scale) : quick);
    this.stolen = frozen * (1 - FROZEN) * k;
    return (frozen * FROZEN + (real - frozen)) * k;
  }
  private quick(real: number): number {
    if (this.briefLeft <= 0) return 1;
    this.briefLeft -= real;
    if (this.briefLeft >= this.briefEase) return this.brief;
    return this.brief + (1 - this.brief) * (1 - Math.max(0, this.briefLeft) / this.briefEase);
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
