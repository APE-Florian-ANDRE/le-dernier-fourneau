/** Suivi des quêtes : deux lignes au répit, et un bref rappel quand l’une d’elles avance. */
import type { Ctx, Progress } from '../../core/types';
import { FlagCell, h, TextCell } from '../dom';
import { milestone, tracked } from './texts';

const REMIND = 4;

export class QuestTrack {
  readonly el: HTMLElement;
  private rows = [0, 1].map(() => {
    const t = h('span', null), n = h('strong', null), el = h('div', { class: 'quest' }, t, n);
    return { el, text: new TextCell(t), count: new TextCell(n), on: new FlagCell(el, 'on'), ready: new FlagCell(el, 'ready') };
  });
  private on: FlagCell; private resting = false; private left = 0; private stale = true; private any = false; private last: string | null = null;

  constructor(ctx: Ctx, private progress: Progress) {
    this.el = h('div', { class: 'quests' }, ...this.rows.map((r) => r.el));
    this.on = new FlagCell(this.el, 'on');
    const b = ctx.bus, rest = (on: boolean) => () => { this.resting = on; this.stale = true; };
    b.on('wave:end', rest(true)); b.on('night:dawn', rest(true));
    b.on('wave:start', rest(false)); b.on('boss:start', rest(false));
    b.on('quest:progress', (e) => { this.last = e.id; this.stale = true; if (milestone(e.count, e.goal, e.ready)) this.left = REMIND; });
  }
  /** Mise en place d’une nuit : appelé par le HUD après sa remise à zéro. */
  rest(): void { this.resting = true; this.stale = true; }
  clear(): void { this.resting = false; this.left = 0; this.stale = true; this.on.set(false); }
  update(dt: number): void {
    this.left = Math.max(0, this.left - dt);
    const show = this.resting || this.left > 0;
    if (show && this.stale) this.fill();
    this.on.set(show && this.any);
  }
  private fill(): void {
    this.stale = false;
    const list = tracked(this.progress.quests(), this.last);
    this.any = list.length > 0;
    this.rows.forEach((r, i) => {
      const q = list[i];
      r.on.set(!!q);
      if (!q) return;
      r.text.set(q.goalText); r.ready.set(q.state === 'prete');
      r.count.set(q.state === 'prete' ? 'à rendre' : `${Math.min(q.count, q.goal)} / ${q.goal}`);
    });
  }
}
