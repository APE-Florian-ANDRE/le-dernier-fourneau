/** Le sursaut au combat : quand un coup laisse le héros presque à terre, ce qu'il fait ensuite, et ce que sa réponse apprise lui rend. */
import type { BrinkWay } from '../core/types';
import { SURSAUT } from './tuning';

export class Sursaut {
  /** Secondes où l'on regarde sa première réaction. */ private watch = 0;
  /** Une fois par vague. */ private spent = false;
  /** Vie déjà rendue par celui-ci, en part du total. */ private given = 0;
  private left = 0; private way: BrinkWay | null = null;
  clear(): void { this.watch = this.left = this.given = 0; this.spent = false; this.way = null; }
  /** Une vague commence. */ rearm(): void { this.spent = false; }
  tick(dt: number): void { this.watch -= dt; if (this.left > 0 && (this.left -= dt) <= 0) this.way = null; }
  /** Celui-ci joue en ce moment. */ on(way: BrinkWay): boolean { return this.way === way; }
  /** Un coup vient de passer. Rend le sursaut qui part, s'il part. */
  struck(before: number, after: number, max: number, own: BrinkWay | undefined): BrinkWay | null {
    const line = max * SURSAUT.under; if (after <= 0 || before <= line || after > line) return null;
    this.watch = SURSAUT.watch; if (!own || this.spent) return null;
    this.spent = true; this.given = 0; this.way = own; this.left = SURSAUT[own].time; return own;
  }
  /** Sa première réaction : elle ne compte qu'une fois par chute. */
  react(): boolean { if (this.watch <= 0) return false; this.watch = 0; return true; }
  /** Part de vie rendue par un coup qui a touché. */
  drink(): number { if (this.way !== 'tete') return 0; const k = Math.min(SURSAUT.tete.each, SURSAUT.tete.most - this.given); this.given += k; return k; }
}
