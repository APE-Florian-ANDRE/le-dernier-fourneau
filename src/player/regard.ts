/** Le regard au combat : qui l'on frappe après qui, et ce que l'habitude apprise en fait. */
import { isChief } from '../core/chief';
import type { Foe, GazeWay } from '../core/types';
import { REGARD } from './tuning';

const firm = (f: Foe): boolean => f.kind === 'enclume' || isChief(f.kind);
type Spot = Pick<Foe['position'], 'x' | 'z'>;
const apart = (a: Foe, b: Spot): number => Math.hypot(a.position.x - b.x, a.position.z - b.z);
export interface Glance { /** Ce que ce coup dit du héros, s'il avait le choix. */ did: GazeWay | null; /** Ce que pèse le coup. */ weight: number; /** Le regard appris a joué. */ way: GazeWay | null }

export class Regard {
  private last: Foe | null = null; private run = 0; private fresh = 0; private wait = 0;
  clear(): void { this.last = null; this.run = this.fresh = this.wait = 0; }
  tick(dt: number): void { this.wait -= dt; if (this.last && (this.fresh -= dt) <= 0) { this.last = null; this.run = 0; } }
  /** Premier touché d'un coup, juste avant qu'il ne porte. */
  strike(f: Foe, at: Spot, list: readonly Foe[], own: GazeWay | undefined): Glance {
    const same = this.last === f, left = !same && this.last?.alive ? this.last : null, hurt = f.hp < f.maxHp * REGARD.blesse.below, whole = f.hp >= f.maxHp;
    this.last = f; this.run = same ? this.run + 1 : 1; this.fresh = REGARD.time;
    // Il y avait le choix : un autre tout près. Et l'on n'a cherché le blessé que si un plus vaillant se tenait devant.
    const reach = apart(f, at); let choice = false, sought = false; for (const o of list) if (o !== f && o.alive && !o.mild && apart(o, f.position) < REGARD.choice) { choice = true; if (hurt && o.hp >= o.maxHp * REGARD.blesse.below && apart(o, at) < reach + REGARD.blesse.beyond) sought = true; }
    const did = !choice ? null : same ? (this.run === REGARD.seul.from ? 'seul' : null) : sought ? 'blesse' : left ? 'tour' : null, out: Glance = { did, weight: 1, way: null };
    if (own === 'seul') { if (this.run >= REGARD.seul.from) { out.weight = REGARD.seul.more; out.way = 'seul'; } else if (left) out.weight = REGARD.seul.less; }
    else if (own === 'tour') { if (same) out.weight = REGARD.tour.less; else if (left && this.wait <= 0 && !firm(left)) { left.stagger(REGARD.tour.stagger); this.wait = REGARD.tour.wait; out.way = 'tour'; } }
    else if (own === 'blesse') {
      if (whole) out.weight = REGARD.blesse.less;
      else if (hurt && this.wait <= 0) { for (const o of list) if (o !== f && o.alive && !o.mild && !firm(o) && apart(o, f.position) < REGARD.blesse.near) { o.stagger(REGARD.blesse.stagger); out.way = 'blesse'; } if (out.way) this.wait = REGARD.blesse.wait; }
    }
    return out;
  }
}
