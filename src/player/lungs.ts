/** Respiration du héros : un seul rythme, que le son et la buée suivent ensemble. Elle ne change aucune règle et ne bouge ni la vue ni l'arme. */
import type { EventBus } from '../core/events';

/** Endurance sous laquelle on l'entend souffler. */
export const SHORT = 25;
const REST = { in: 1.9, out: 1.7, force: 0.2 }, RUN = { in: 0.8, out: 0.7, force: 0.35 };

export class Lungs {
  private left = 1; private out = false; private spent = false;
  private readonly event = { out: false, force: 0 };
  constructor(private readonly bus: EventBus) {}
  reset(): void { this.left = 1; this.out = false; this.spent = false; }

  /** `force` : 0,2 au repos, 0,35 à la course, 0,55 à court d'endurance, 1 à bout de souffle. */
  update(dt: number, stamina: number, exhausted: boolean, running: boolean): void {
    // Vidé : l'expiration part avec « player:exhausted », l'air rentre aussitôt après.
    if (exhausted && !this.spent) { this.out = false; this.left = 0.55; }
    this.spent = exhausted;
    const low = exhausted ? 1 : stamina < SHORT ? 0.55 : 0, calm = running ? RUN : REST;
    // L'effort n'attend pas la fin d'une longue respiration de repos.
    if (low > 0) this.left = Math.min(this.left, 0.62);
    if ((this.left -= dt) > 0) return;
    this.event.out = this.out; this.event.force = low || calm.force;
    this.bus.emit('player:breath', this.event);
    this.left = low > 0 ? (this.out ? 0.62 : 0.5) / (0.75 + low * 0.35) : this.out ? calm.out : calm.in;
    this.out = !this.out;
  }
}
