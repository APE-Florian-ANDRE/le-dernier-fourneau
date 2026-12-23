/** Bandeau du duel : deux vies, manches gagnées, temps, liaison. Vit des seuls événements duel:* et de ctx.foes() ; muet hors de l'arène. */
import { DUEL } from '../../core/duel';
import type { Ctx, Foe } from '../../core/types';
import { FlagCell, h, ScaleCell, TextCell } from '../dom';

/** Dernières secondes signalées, et liaison jugée lente (ms). */
const LATE = 10, SLOW = 150;
const side = (cls: string): { el: HTMLElement; name: TextCell; hp: ScaleCell; trail: ScaleCell; pips: HTMLElement[]; shown: number } => {
  const n = h('strong', null), f = h('i', { class: 'fill' }), t = h('i', { class: 'trail' }), pips = Array.from({ length: DUEL.wins }, () => h('i', null));
  return { el: h('div', { class: `du-side ${cls}` }, h('div', { class: 'du-n' }, n, h('span', { class: 'du-pips' }, ...pips)), h('div', { class: 'bar' }, t, f)), name: new TextCell(n), hp: new ScaleCell(f), trail: new ScaleCell(t), pips, shown: 1 };
};
type Side = ReturnType<typeof side>;

export class DuelBar {
  readonly el: HTMLElement;
  private readonly me = side('me'); private readonly foe = side('foe');
  private readonly clock: TextCell; private readonly link: TextCell; private readonly late: FlagCell; private readonly slow: FlagCell; private readonly on: FlagCell;
  private left: number = DUEL.roundTime; private running = false; private online = false; private cut = false; private poll = 0;

  /** `ping` : aller-retour en millisecondes, si l'interface sait le demander à l'arène. */
  constructor(private readonly ctx: Ctx, private readonly ping: () => number = () => 0) {
    const c = h('span', { class: 'du-t' }), l = h('span', { class: 'du-l' });
    this.el = h('div', { class: 'duel' }, this.me.el, h('div', { class: 'du-c' }, c, l), this.foe.el);
    this.clock = new TextCell(c); this.link = new TextCell(l); this.late = new FlagCell(c, 'late'); this.slow = new FlagCell(l, 'slow'); this.on = new FlagCell(this.el, 'on');
    this.me.name.set('Vous');
    const b = ctx.bus;
    b.on('duel:start', (e) => { this.foe.name.set(e.rival); this.online = e.mode === 'ligne'; this.cut = false; this.fresh([0, 0]); this.on.set(true); });
    b.on('duel:round', (e) => this.fresh(e.score));
    b.on('duel:go', () => { this.running = true; });
    b.on('duel:end', (e) => { this.running = false; this.score(e.score); });
    b.on('duel:net', (e) => { this.cut = e.state === 'coupe'; this.poll = 0; });
  }
  clear(): void { this.running = false; this.on.set(false); }

  update(dt: number): void {
    const f: Foe | undefined = this.ctx.foes().list[0], p = this.ctx.player();
    this.life(this.me, p.hp / Math.max(1, this.ctx.stats().maxHp), dt);
    if (f) this.life(this.foe, f.alive ? f.hp / Math.max(1, f.maxHp) : 0, dt);
    if (this.running && !this.cut) this.left = Math.max(0, this.left - dt);
    this.clock.set(Math.ceil(this.left)); this.late.set(this.running && this.left <= LATE);
    if ((this.poll -= dt) > 0) return;
    this.poll = 0.5;
    const ms = Math.round(this.ping());
    this.link.set(!this.online ? '' : this.cut ? 'Liaison coupée' : ms > 0 ? `${ms} ms` : ''); this.slow.set(this.cut || ms > SLOW);
  }
  /** La trace claire rejoint la vie réelle, comme pour le chef. */
  private life(s: Side, k: number, dt: number): void { s.hp.set(k); s.shown = Math.max(k, s.shown - dt * 0.3); s.trail.set(s.shown); }
  private fresh(score: readonly [number, number]): void { this.left = DUEL.roundTime; this.running = false; this.me.shown = this.foe.shown = 1; this.score(score); }
  private score(s: readonly [number, number]): void { this.me.pips.forEach((e, i) => e.classList.toggle('on', i < s[0])); this.foe.pips.forEach((e, i) => e.classList.toggle('on', i < s[1])); }
}
