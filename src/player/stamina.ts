/** Endurance et épuisement. Pur. */
import { STAMINA } from './tuning';

export class Stamina {
  value = 100;
  max = 100;
  exhausted = false;
  /** Cri de ralliement : aucune dépense. */
  free = false;
  private idle = 0;

  reset(max: number): void { this.max = max; this.value = max; this.exhausted = false; this.idle = 0; this.free = false; }
  setMax(max: number): void {
    if (max > this.max) this.value += max - this.max;
    this.max = max;
    this.value = Math.min(this.value, max);
  }
  get canAct(): boolean { return this.free || !this.exhausted; }
  /** Dépense ; renvoie vrai si elle vient d'épuiser le héros. */
  spend(n: number): boolean {
    if (this.free || n <= 0) return false;
    this.idle = 0;
    this.value = Math.max(0, this.value - n);
    if (this.value > 0 || this.exhausted) return false;
    this.exhausted = true;
    return true;
  }
  refund(n: number): void { this.value = Math.min(this.max, this.value + n); }
  /** `busy` : garde levée, coup ou course en cours. */
  update(dt: number, regen: number, busy: boolean): void {
    this.idle = busy ? 0 : this.idle + dt;
    if (this.idle >= STAMINA.regenDelay) this.value = Math.min(this.max, this.value + regen * dt);
    if (this.exhausted && this.value >= Math.min(STAMINA.recoverAt, this.max)) this.exhausted = false;
  }
}
