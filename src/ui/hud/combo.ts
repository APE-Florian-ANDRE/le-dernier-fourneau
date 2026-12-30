/** Élan : compte, trois crans, temps restant. À côté des vitales, jamais sur la visée. */
import type { Ctx } from '../../core/types';
import { burst, FlagCell, h, ScaleCell, TextCell } from '../dom';

/** En deçà, un simple échange de coups n’affiche rien. */
const SHOW_AT = 3;

export class ComboGauge {
  readonly el: HTMLElement;
  private count: TextCell; private left: ScaleCell; private on: FlagCell; private tier = 0; private word: TextCell;
  constructor(private ctx: Ctx) {
    const n = h('strong', null), w = h('span', null, 'élan'), f = h('i', { class: 'fill' });
    this.el = h('div', { class: 'combo', 'data-tier': 0 }, h('div', { class: 'combo-n' }, n, w),
      h('div', { class: 'combo-t' }, h('i', null), h('i', null), h('i', null)), h('div', { class: 'bar' }, f));
    this.count = new TextCell(n); this.word = new TextCell(w); this.left = new ScaleCell(f); this.on = new FlagCell(this.el, 'on');
    ctx.bus.on('player:combo', (e) => {
      // Jauge déjà masquée : l'animer la ferait réapparaître un instant.
      if (e.count < SHOW_AT) return;
      if (e.lost) burst(this.el, [{ transform: 'translateY(.3rem)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], 260);
      else if (e.tier > 0) burst(this.el, [{ transform: 'scale(1.14)', opacity: 1 }, { transform: 'none', opacity: 1 }], 260);
    });
  }
  update(): void {
    const c = this.ctx.player().combo, on = !!c && c.count >= SHOW_AT;
    this.on.set(on);
    if (!c || !on) return;
    this.count.set(c.count); this.word.set(c.tier === 3 && this.ctx.stats().elan === 'sommet' ? 'à verser' : 'élan'); this.left.set(c.left);
    if (c.tier !== this.tier) { this.tier = c.tier; this.el.dataset['tier'] = String(c.tier); }
  }
}
