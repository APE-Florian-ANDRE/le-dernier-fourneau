/** Le feu de l'expédition, en haut de l'écran : ce qu'il en reste. Il ne s'affiche que s'il est en jeu. */
import type { Ctx } from '../../core/types';
import { FlagCell, h, TextCell } from '../dom';

export class FireBar {
  readonly el: HTMLElement; private readonly bar: HTMLElement; private readonly on: FlagCell; private readonly low: FlagCell; private readonly text: TextCell; private dead = false;
  constructor(ctx: Ctx) {
    this.bar = h('i', null); const t = h('span', null); this.text = new TextCell(t);
    this.el = h('div', { class: 'fire' }, t, h('div', { class: 'fire-b' }, this.bar)); this.on = new FlagCell(this.el, 'on'); this.low = new FlagCell(this.el, 'low');
    ctx.bus.on('fire:heat', ({ k, turn }) => {
      if (turn === 'mort') this.dead = true; else if (turn === 'repris' || k > 0.2) this.dead = false;
      this.bar.style.transform = `scaleX(${k.toFixed(3)})`; this.low.set(k < 0.35); this.text.set(this.dead ? 'Le feu est mort' : 'Le feu'); this.on.set(true);
    });
    ctx.bus.on('night:dawn', () => this.clear()); ctx.bus.on('player:death', () => this.clear());
  }
  clear(): void { this.dead = false; this.on.set(false); }
}
