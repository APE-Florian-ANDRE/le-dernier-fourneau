/** Ils écoutent (`ecoute.ts` en tient les règles) : en pleine vague, les Sourds s'arrêtent, tournés vers la montagne. Le jeu ne s'arrête pas : c'est ce que fait le héros qui compte. */
import type { Ctx } from '../core/types';
import type { Foes } from '../foes/system';
import { HARK, HARK_SAID, type HarkEnd } from './ecoute';

/** Ce que la partie en sait. */
export interface HarkBook { harkens(night: number): boolean; settleHark(did: HarkEnd): void }

export class Oreille {
  /** `finit` : on a entendu, ils vont repartir. */
  private mood: 'calme' | 'attend' | 'ecoutent' | 'finit' = 'calme'; private readonly off: (() => void)[] = []; private wait = 0; private left = 0; private still = 0; private toll = 0;
  constructor(private readonly ctx: Ctx, private readonly book: HarkBook) {}
  private get foes(): Partial<Foes> { return this.ctx.foes() as Partial<Foes>; }

  start(night: number): void {
    this.stop(); const { bus } = this.ctx; if (night <= 0 || !this.book.harkens(night)) return; this.mood = 'attend';
    this.off.push(
      bus.on('wave:start', (e) => { this.wait = this.mood === 'attend' && e.index >= HARK.from && e.index < e.total - 1 ? HARK.after : 0; }),
      bus.on('wave:end', () => { this.wait = 0; if (this.mood === 'ecoutent') this.end('repos'); else if (this.mood === 'finit') this.wake(); }),
      bus.on('player:swing', () => { this.still = 0; }),
      bus.on('foe:hit', (e) => { if (e.source === 'hero' && e.amount > 0 && (this.mood === 'ecoutent' || this.mood === 'finit')) { if (this.mood === 'ecoutent') this.end('frappe'); else this.wake(); } }));
  }
  stop(): void { if (this.mood === 'ecoutent' || this.mood === 'finit') this.foes.rouse?.(); for (const f of this.off) f(); this.off.length = 0; this.mood = 'calme'; this.wait = this.left = this.still = this.toll = 0; }
  step(dt: number): void {
    if (dt <= 0) return; const hero = this.ctx.player();
    // Tant qu'ils ne sont pas assez autour du héros, on attend encore un peu.
    if (this.mood === 'attend') { if (this.wait > 0 && (this.wait -= dt) <= 0) { if (hero.alive && (this.foes.ready?.(HARK.near) ?? 0) >= HARK.least) this.begin(); else this.wait = 0.5; } return; }
    if (this.mood !== 'ecoutent' && this.mood !== 'finit') return; this.left -= dt; if (this.left > 0) this.foes.harken?.(this.left);
    if ((this.toll -= dt) <= 0) { this.toll = HARK.toll; this.ring(); }
    if (this.mood === 'finit') { if (this.left <= 0) this.wake(); return; }
    this.still = hero.alive && this.left < HARK.time - HARK.grace && Math.hypot(hero.velocity.x, hero.velocity.z) < HARK.pace ? this.still + dt : 0;
    if (this.still >= HARK.still) { this.tell('ecoute'); this.mood = 'finit'; this.left = Math.min(this.left, HARK.last); } else if (this.left <= 0) this.end('repos');
  }
  private begin(): void { this.mood = 'ecoutent'; this.left = HARK.time; this.still = 0; this.toll = HARK.toll; this.foes.harken?.(this.left); this.ring(); this.ctx.bus.emit('village:note', { title: HARK_SAID.title, line: HARK_SAID.seen, time: 7 }); }
  private ring(): void { const at = this.foes.mouth?.(); if (at) this.ctx.bus.emit('night:hark', { at }); }
  private tell(did: HarkEnd): void { this.book.settleHark(did); this.ctx.bus.emit('village:note', { title: HARK_SAID.end[did], line: HARK_SAID.endLine[did], time: 8 }); }
  private end(did: HarkEnd): void { this.tell(did); this.wake(); }
  private wake(): void { this.mood = 'calme'; this.foes.rouse?.(); }
}
