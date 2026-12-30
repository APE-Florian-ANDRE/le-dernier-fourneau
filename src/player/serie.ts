/** L'enchaînement au combat : quel coup vient de toucher, quel coup le suit, et ce que la paire apprise y gagne ou y perd. */
import type { SerieWay, StrikeWay } from '../core/types';
import { SERIE } from './tuning';

/** La paire que forment deux coups, s'il y en a une. */
export function pairOf(first: StrikeWay | null, then: StrikeWay): SerieWay | null {
  if (first === 'cote') return then === 'cote' ? 'va' : then === 'haut' ? 'croix' : then === 'estoc' ? 'pointe' : null;
  if (first === 'haut') return then === 'estoc' ? 'pointe' : null;
  if (first === 'estoc') return then === 'cote' || then === 'haut' ? 'retrait' : null;
  if (first === 'plein' && then === 'vif') return 'relais';
  return (first === 'plein' || first === 'vif') && then === 'estoc' ? 'dague' : null;
}

export class Serie {
  /** Dernier coup qui a touché, et dernier coup porté. */ private hit: StrikeWay | null = null; private hitFor = 0; private last: StrikeWay | null = null; private lastFor = 0;
  private wait = 0;
  /** Paire que le coup en cours vient de former. */ link: SerieWay | null = null;
  /** Elle est apprise, et elle joue. */ won = false;
  /** Ce que le coup coûte, en part de son prix. */ toll = 1;
  clear(): void { this.hit = this.last = this.link = null; this.hitFor = this.lastFor = this.wait = 0; this.won = false; this.toll = 1; }
  tick(dt: number): void { this.hitFor -= dt; this.lastFor -= dt; this.wait -= dt; }
  touched(way: StrikeWay): void { this.hit = way; this.hitFor = way === 'plein' || way === 'vif' ? SERIE.arrow : SERIE.blade; }
  /** Un coup part. */
  next(way: StrikeWay, own: SerieWay | undefined): void {
    const before = this.lastFor > 0 ? this.last : null, link = this.link = pairOf(this.hitFor > 0 ? this.hit : null, way), linked = own !== undefined && link === own, slow = own === 'croix' || own === 'pointe' || own === 'relais' || own === 'dague';
    this.won = linked && !(slow && this.wait > 0); if (this.won && slow) this.wait = SERIE.wait;
    this.toll = !own ? 1 : own === 'va' ? (this.won ? SERIE.va.toll : 1) : own === 'retrait' ? (this.won ? 0 : way === 'estoc' && before === 'estoc' ? SERIE.retrait : 1)
      : own === 'croix' ? (way === 'haut' && !linked ? SERIE.croix.toll : 1) : own === 'pointe' ? (way === 'estoc' && !linked ? SERIE.pointe : 1)
        : own === 'relais' ? (way === 'plein' && before === 'plein' ? SERIE.relais.toll : 1) : way === 'estoc' && !linked ? SERIE.dague : 1;
    this.hit = null; this.last = way; this.lastFor = SERIE.arrow;
  }
}
