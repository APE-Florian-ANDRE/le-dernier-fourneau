/** La grande cloche pendant la nuit : pendue, elle sonne une fois quand le héros va tomber ; rendue, on dit seulement qui n'est pas monté (`foes/director.ts` les retient). */
import { isChief } from '../core/chief';
import type { Ctx } from '../core/types';
import { GLAS, sinks } from '../foes/specs';
import { GLAS_SAID } from './glas';

export class Knell {
  private readonly off: (() => void)[] = []; /** Elle n'a pas encore sonné cette nuit. */ private armed = false;
  constructor(private readonly ctx: Ctx, private readonly answer: () => 0 | 1 | undefined) {}

  /** `fresh` : une nuit neuve ; d'un feu d'expédition à l'autre, c'est la même nuit. `vigil` : aucune vague n'est la dernière. */
  start(fresh: boolean, vigil: boolean): void {
    this.stop(); const a = this.answer(), { bus } = this.ctx; if (a === undefined) return;
    if (a === 1) { this.off.push(bus.on('wave:start', (e) => { if (sinks(e.index, e.total, vigil)) this.say(GLAS_SAID.down); })); return; }
    if (fresh) this.armed = true;
    this.off.push(bus.on('player:hurt', (e) => { const hero = this.ctx.player(); if (this.armed && e.amount > 0 && hero.alive && hero.hp > 0 && hero.hp < this.ctx.stats().maxHp * GLAS.low) this.ring(); }));
  }
  stop(): void { for (const f of this.off) f(); this.off.length = 0; }
  private ring(): void {
    this.armed = false; const { bus } = this.ctx, { list } = this.ctx.foes(), at = this.ctx.player().position.clone(); at.y += 4;
    for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && !isChief(f.kind)) f.stagger(GLAS.hold); }
    bus.emit('place:act', { what: 'cloche', at, k: 1 }); bus.emit('shake', { power: 0.25 }); this.say(GLAS_SAID.up);
  }
  private say([title, line]: readonly [string, string]): void { this.ctx.bus.emit('village:note', { title, line, time: 5 }); }
}
