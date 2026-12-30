/** L'alliage au combat : la première habitude ouvre un instant, la seconde le referme et l'alliage répond. */
import type { Alloy } from '../core/types';
import { ALLIAGE } from './tuning';

export class Alliage {
  private open = 0; private rest = 0; private edge = 0;
  constructor(private readonly own: () => Alloy | undefined) {}
  clear(): void { this.open = this.rest = this.edge = 0; }
  tick(dt: number): void { this.open -= dt; this.rest -= dt; this.edge -= dt; }
  /** Une habitude vient de jouer. Vrai si l'alliage répond. */
  heard(id: string): boolean {
    const own = this.own(); if (!own) return false; const from = id.slice(0, id.indexOf('_'));
    if (from === own.b && this.open > 0 && this.rest <= 0) { this.open = 0; this.rest = ALLIAGE.rest; return true; }
    if (from === own.a) this.open = ALLIAGE.window; return false;
  }
  /** Le prochain coup portera plus. */ whet(): void { this.edge = ALLIAGE.fil.keep; }
  /** Ce que vaut ce coup-ci. */ bite(): number { if (this.edge <= 0) return 1; this.edge = 0; return ALLIAGE.fil.more; }
}
