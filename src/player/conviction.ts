/** La conviction au combat : ce que l'aventure du héros change à ses coups. Une seule à la fois. */
import { isChief } from '../core/chief';
import type { ConvictionId, Foe } from '../core/types';
import { CONVICTION } from './tuning';

const plain = (f: Foe): boolean => f.alive && !f.mild && !f.yielded && !f.tag && !f.claims && !f.bearer && !f.elite && !f.duelist && f.kind !== 'enclume' && !isChief(f.kind);
type Spot = Pick<Foe['position'], 'x' | 'z'>;
export class Conviction {
  private hot = 0; private cold = 0; private readonly low = new Map<Foe, number>();
  constructor(private readonly own: () => ConvictionId | undefined) {}
  clear(): void { this.hot = this.cold = 0; this.low.clear(); }
  /** `busy` : des Sourds sont là. Rend celui qui s'en va, s'il y en a un. */
  tick(dt: number, busy: boolean): Foe | null {
    this.hot -= dt; if (busy) this.cold += dt; else this.cold = 0; if (!this.low.size) return null; if (this.own() !== 'merci') { this.low.clear(); return null; }
    for (const [f, t] of this.low) { if (!plain(f)) this.low.delete(f); else if (t + dt >= CONVICTION.merci.wait) { this.low.delete(f); return f; } else this.low.set(f, t + dt); }
    return null;
  }
  /** Un coup du héros a blessé celui-là : le compte repart. */
  hurt(f: Foe): void { if (this.own() === 'merci' && plain(f) && f.hp <= f.maxHp * CONVICTION.merci.below) this.low.set(f, 0); }
  /** Il en a abattu un. Rend la part de vie qui revient. */
  felled(at: Spot, fire: Spot | null): number {
    this.hot = CONVICTION.prise.time; this.cold = 0; return this.own() === 'don' && fire && Math.hypot(at.x - fire.x, at.z - fire.z) <= CONVICTION.don.near ? CONVICTION.don.back : 0;
  }
  /** Part de vie que prend une vague qui commence. */ get toll(): number { return this.own() === 'don' ? CONVICTION.don.toll : 0; }
  /** Poids des coups. */ get power(): number { return this.own() !== 'prise' ? 1 : this.hot > 0 ? CONVICTION.prise.more : this.cold > CONVICTION.prise.after ? CONVICTION.prise.less : 1; }
  /** Ce qu'une mise à mort rend de vie, en part. */ get finish(): number { return this.own() === 'merci' ? 0 : 1; }
}
