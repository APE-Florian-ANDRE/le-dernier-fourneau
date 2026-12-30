/** Annonces : une seule à la fois, la plus importante d'abord. */
import type { Ctx, Foe } from '../../core/types';
import { FlagCell, h, OpacityCell, ScaleCell, TextCell } from '../dom';

interface Msg { rank: number; title: string; line: string; time: number; wait: number; keep: boolean }
/** Une annonce qui a attendu plus longtemps n'a plus de sens : elle est jetée. */
const STALE = 5;
const IN = 0.18, OUT = 0.35;

export class Announcer {
  readonly el: HTMLElement;
  private title = h('strong', null); private line = h('span', null);
  private queue: Msg[] = []; private cur: Msg | null = null; private age = 0; private alpha: OpacityCell;
  constructor(private say: (t: string) => void) {
    this.el = h('div', { class: 'announce' }, this.title, this.line);
    this.alpha = new OpacityCell(this.el);
    this.alpha.set(0);
  }
  /** rank : 0 information, 1 répit, 2 vague, 3 nuit ou pièce unique, 4 chef ou aube. `keep` : attend son tour sans se périmer. */
  push(rank: number, title: string, line = '', time = 2.6, keep = false): void {
    this.queue.push({ rank, title, line, time, wait: 0, keep });
    this.queue.sort((a, b) => b.rank - a.rank);
    // Un message plus important coupe l'actuel sans attendre.
    if (this.cur && rank > this.cur.rank) this.age = Math.max(this.age, this.cur.time - OUT);
  }
  clear(): void { this.queue.length = 0; this.cur = null; this.alpha.set(0); }
  update(dt: number): void {
    for (const m of this.queue) m.wait += dt;
    if (!this.cur) {
      let m = this.queue.shift();
      while (m && m.wait > STALE && m.rank < 3 && !m.keep) m = this.queue.shift();
      if (!m) return;
      this.cur = m; this.age = 0;
      this.title.textContent = m.title; this.line.textContent = m.line;
      this.el.dataset['rank'] = String(m.rank);
      this.say(m.line ? `${m.title}. ${m.line}` : m.title);
    }
    this.age += dt;
    const left = this.cur.time - this.age;
    this.alpha.set(Math.min(this.age / IN, left / OUT));
    if (left <= 0) this.cur = null;
  }
}

/** Bandeau de chef, avec les deux seuils où il sonne l'appel (66 % et 33 %). */
export class BossBar {
  readonly el: HTMLElement;
  private state: TextCell; private gauge: ScaleCell; private mode: FlagCell; private open: FlagCell;
  private left = 0; private span = 1; private broken = 0; private exposed = false;
  private name: TextCell; private hp: ScaleCell; private trail: ScaleCell; private on: FlagCell;
  private foe: Foe | null = null; private shown = 1; private gone = 0;
  constructor(ctx: Ctx) {
    const n = h('strong', null), f = h('i', { class: 'fill' }), t = h('i', { class: 'trail' }), s = h('span', null), g = h('i', null);
    this.el = h('div', { class: 'boss' }, n, h('div', { class: 'bar' }, t, f, h('i', { class: 'notch', style: 'left:33%' }), h('i', { class: 'notch', style: 'left:66%' })), h('div', { class: 'boss-s' }, s, h('div', { class: 'gauge' }, g)));
    this.state = new TextCell(s); this.gauge = new ScaleCell(g); this.mode = new FlagCell(this.el, 'tell'); this.open = new FlagCell(this.el, 'open');
    this.name = new TextCell(n); this.hp = new ScaleCell(f); this.trail = new ScaleCell(t); this.on = new FlagCell(this.el, 'on');
    ctx.bus.on('boss:start', (e) => { this.foe = e.foe; this.shown = 1; this.gone = 0; this.name.set(e.name); this.left = 0; });
    ctx.bus.on('night:kneel', (e) => { if (e.state === 'parti') this.clear(); });
    ctx.bus.on('boss:bell', (e) => { this.state.set(e.foe.kind === 'fondeuse' ? 'Renversez sa poche' : 'Brisez la cloche'); this.exposed = false; this.broken = e.k; this.left = e.left; });
    ctx.bus.on('boss:open', (e) => { this.state.set('À découvert'); this.exposed = true; this.left = this.span = Math.max(0.1, e.time); });
  }
  clear(): void { this.foe = null; this.on.set(false); }
  update(dt: number): void {
    const f = this.foe;
    if (!f) return;
    const k = f.alive ? f.hp / f.maxHp : 0;
    this.hp.set(k);
    this.shown = Math.max(k, this.shown - dt * 0.25);
    this.trail.set(this.shown);
    this.left = f.alive ? this.left - dt : 0;
    this.mode.set(this.left > 0); this.open.set(this.exposed && this.left > 0);
    if (this.left > 0) this.gauge.set(this.exposed ? this.left / this.span : this.broken);
    if (!f.alive) this.gone += dt;
    this.on.set(this.gone < 1.6);
    if (this.gone >= 1.6) this.foe = null;
  }
}
