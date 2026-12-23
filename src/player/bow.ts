/** Bander, tenir, relâcher. Pur : ni DOM ni WebGL. */
import { BOW } from './tuning';

export class BowMachine {
  drawing = false;
  time = 0;
  /** Le clic est déjà lâché : le trait part dès l'encoche atteinte. */
  private released = false;
  private wait = 0;
  private full = BOW.drawTime;

  get ready(): boolean { return !this.drawing && this.wait <= 0; }
  /** 0 → 1, avec une résistance croissante en fin de course. */
  get draw(): number {
    if (!this.drawing) return 0;
    const k = Math.min(1, this.time / this.full);
    return 1 - (1 - k) * (1 - k);
  }
  begin(drawTime: number): void { this.drawing = true; this.time = 0; this.released = false; this.full = drawTime; }
  /** Avance ; renvoie la tension (0 à 1) à l'image du tir, sinon -1. */
  update(dt: number, held: boolean): number {
    this.wait = Math.max(0, this.wait - dt);
    if (!this.drawing) return -1;
    this.time += dt;
    if (!held) this.released = true;
    if (!this.released || this.time < Math.min(BOW.minDraw, this.full)) return -1;
    const power = this.draw;
    this.drawing = false; this.wait = BOW.recover;
    return power;
  }
  cancel(): void { this.drawing = false; this.released = false; this.time = 0; }
}
export const arrowSpeed = (power: number): number => BOW.speedMin + (BOW.speedMax - BOW.speedMin) * power;
/** Ce que l'allonge change à l'arc : la vitesse du trait, donc sa tension. Exactement 1 sans bonus. */
export const arrowReach = (reach: number): number => reach > 0 ? reach / BOW.reach : 1;
export const arrowDamage = (power: number): number => BOW.damageMin + (BOW.damageMax - BOW.damageMin) * power * power;
