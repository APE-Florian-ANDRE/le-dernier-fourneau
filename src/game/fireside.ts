/** Le feu d'une expédition a besoin de quelqu'un. Près de lui, le héros le nourrit ; seul, il baisse, et les Sourds qui l'approchent l'étouffent.
 * Tout près, le souffle revient plus vite. Éteint, le froid coupe le souffle ; tenu, il paie et soigne selon ce qu'il en reste. Il ne bouge que pendant une vague, et au répit il ne fait que reprendre. */
import type * as THREE from 'three';
import type { Ctx } from '../core/types';

/** `fade` : secondes pour s'éteindre, seul. `feed` : secondes pour le refaire. `near`, `smother` : mètres. `choke` : secondes qu'un seul Sourd mettrait à l'étouffer, `crowd` au plus.
 * `low` : il inquiète. `back` : éteint, il ne repart qu'à ce point. `cold`, `warm` : part du souffle retrouvé quand il est mort, et tout près d'un feu vif. `rest` : part de vie rendue à la halte, feu mort puis feu plein. `spare` : ce que rend la braise emportée de la place. */
export const FIRESIDE = { fade: 70, feed: 7, near: 4.2, smother: 5, choke: 50, crowd: 4, low: 0.35, back: 0.15, cold: 0.6, warm: 1.4, rest: [0.2, 0.65], spare: 0.55 } as const;
export const restOf = (heat: number): number => FIRESIDE.rest[0] + (FIRESIDE.rest[1] - FIRESIDE.rest[0]) * Math.min(1, Math.max(0, heat));

/** Or d'un feu tenu : entier s'il est vif, moitié s'il est mort. */
export const payOf = (gold: number, heat: number): number => Math.round(gold * (0.5 + 0.5 * Math.min(1, Math.max(0, heat))));

export class Fireside {
  /** 1 : plein ; 0 : éteint. */ heat = 1;
  private at: THREE.Vector3 | null = null; private wave = false; private out = false; private low = false; private shown = 1; private close = false; private felt: -1 | 0 | 1 = 0; private readonly off: (() => void)[] = [];
  constructor(private readonly ctx: Ctx, private readonly warmth: (k: -1 | 0 | 1) => void, /** La poche d'Ysaure est sur la place : on part avec de la braise. */ private readonly carries: () => boolean = () => false) {}
  /** Braise en réserve : une fois par expédition. */ private spare = false;

  /** `first` : premier feu de l'expédition, on explique. */
  start(first: boolean): void {
    this.stop(); const { ctx } = this, { bus } = ctx; this.at = ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null; if (!this.at) return;
    if (first) this.spare = this.carries();
    this.off.push(bus.on('wave:start', (e) => { this.wave = true; if (first && e.index === 0) this.say('Le feu a besoin de vous', 'Restez près de lui et il reprend. Plus il est vif à la fin, mieux il paie et soigne.'); }),
      bus.on('wave:end', () => { this.wave = false; }), bus.on('boss:start', () => { this.wave = true; }),
      bus.on('fire:drawn', (e) => { this.heat = Math.max(0, this.heat - e.k); this.turn(); }), bus.on('night:dawn', () => { this.wave = false; this.at = null; }));
    this.show();
  }
  /** Le feu reste comme il a fini, jusqu'à ce qu'on le rallume. */
  stop(): void {
    for (const f of this.off) f(); this.off.length = 0; this.feel(0);
    this.heat = this.shown = 1; this.wave = this.out = this.low = false; this.at = null;
  }
  step(dt: number): void {
    const { at } = this; if (!at) return;
    const hero = this.ctx.player(), near = hero.alive && Math.hypot(hero.position.x - at.x, hero.position.z - at.z) < FIRESIDE.near + (this.close ? 0.4 : 0); let k = near ? 1 / FIRESIDE.feed : 0;
    if (this.wave) {
      if (!near) k -= 1 / FIRESIDE.fade;
      let n = 0; const { list } = this.ctx.foes(); for (let i = 0; i < list.length && n < FIRESIDE.crowd; i++) { const f = list[i]!; if (f.alive && Math.hypot(f.position.x - at.x, f.position.z - at.z) < FIRESIDE.smother) n++; }
      k -= n / FIRESIDE.choke;
    }
    this.close = near; this.feel(this.out ? -1 : near && this.heat >= FIRESIDE.low ? 1 : 0);
    if (k === 0) return;
    this.heat = Math.min(1, Math.max(0, this.heat + k * dt)); this.turn();
  }
  /** Annonce ce qui a changé. */
  private turn(): void {
    if (!this.out && this.heat === 0 && this.spare) { this.spare = false; this.heat = FIRESIDE.spare; this.say('La braise d’Ysaure', 'Votre pelletée fait repartir le feu. Il n’y en aura pas d’autre.'); this.show('repris'); }
    else if (!this.out && this.heat === 0) { this.out = true; this.say('Le feu s’éteint', 'Le froid vous coupe le souffle. Revenez le ranimer.'); this.show('mort'); }
    else if (this.out && this.heat >= FIRESIDE.back) { this.out = false; this.show('repris'); }
    else if (!this.low && this.heat < FIRESIDE.low) { this.low = true; this.show('bas'); }
    else if (Math.abs(this.heat - this.shown) >= 0.01 || (this.heat === 1 && this.shown !== 1)) this.show();
    if (this.heat > FIRESIDE.low + 0.15) this.low = false;
  }
  private feel(k: -1 | 0 | 1): void { if (k !== this.felt) { this.felt = k; this.warmth(k); } }
  private show(turn?: 'bas' | 'mort' | 'repris'): void { this.shown = this.heat; this.ctx.level().hearth?.(this.heat); this.ctx.bus.emit('fire:heat', turn ? { k: this.heat, turn } : { k: this.heat }); }
  private say(title: string, line: string): void { this.ctx.bus.emit('village:note', { title, line, time: 5 }); }
}
