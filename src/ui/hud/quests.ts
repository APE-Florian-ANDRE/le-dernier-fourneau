/** Suivi des quêtes : deux lignes au répit et un bref rappel quand l’une d’elles avance ; au village, qui aller voir. */
import type { Ctx, Progress } from '../../core/types';
import { FlagCell, h, live, TextCell } from '../dom';
import { SURPRISE } from '../../game/surprises';
import { REVANCHE } from '../../game/revanche';
import { errands, milestone, tracked } from './texts';

const REMIND = 4;

export class QuestTrack {
  readonly el: HTMLElement;
  private rows = [0, 1].map(() => {
    const t = h('span', null), n = h('strong', null), el = h('div', { class: 'quest' }, t, n);
    return { el, text: new TextCell(t), count: new TextCell(n), on: new FlagCell(el, 'on'), ready: new FlagCell(el, 'ready') };
  });
  /** Quête surprise en cours : elle passe devant, et reste affichée jusqu'à la fin de la vague. */ private chance: { text: string; count: number; goal: number; hold?: boolean } | null = null;
  private on: FlagCell; private resting = false; private left = 0; private stale = true; private any = false; private last: string | null = null;

  constructor(ctx: Ctx, private progress: Progress) {
    this.el = h('div', { class: 'quests' }, ...this.rows.map((r) => r.el));
    this.on = new FlagCell(this.el, 'on');
    const b = ctx.bus, rest = (on: boolean) => () => { this.resting = on; this.stale = true; };
    b.on('wave:end', rest(true)); b.on('night:dawn', rest(true));
    b.on('wave:start', rest(false)); b.on('boss:start', rest(false));
    b.on('quest:surprise', (e) => { this.chance = e.state === 'offre' ? { text: e.text, count: 0, goal: e.goal, ...(e.hold && { hold: true }) } : null; this.stale = true; });
    b.on('quest:progress', (e) => { if (e.id === SURPRISE) { if (this.chance) this.chance.count = e.count; this.stale = true; return; } this.last = e.id; this.stale = true; if (milestone(e.count, e.goal, e.ready)) this.left = REMIND; });
  }
  /** Mise en place d’une nuit : appelé par le HUD après sa remise à zéro. */
  rest(): void { this.chance = null; this.resting = true; this.stale = true; }
  clear(): void { this.chance = null; this.resting = false; this.left = 0; this.stale = true; this.on.set(false); }
  update(dt: number): void {
    this.left = Math.max(0, this.left - dt);
    const show = this.resting || this.left > 0 || !!this.chance;
    if (show && this.stale) this.fill();
    this.on.set(show && this.any);
  }
  private fill(): void {
    this.stale = false;
    // Seule à l'écran : les quêtes du village attendent le répit.
    const c = this.chance; if (c) {
      this.any = true;
      this.rows.forEach((r, i) => { r.on.set(i === 0); r.ready.set(false); if (i === 0) { r.text.set(c.text); r.count.set(c.hold ? '' : `${Math.min(c.count, c.goal)} / ${c.goal}`); } });
      return;
    }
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

/** Au village : à qui rendre une quête, qui en propose une, la touche du journal tant qu’il n’a pas servi, et par où partir tant qu’aucune nuit n’a été vécue. */
export class Errands {
  readonly el: HTMLElement;
  private rows = [0, 1].map(() => { const el = h('div', { class: 'errand' }); return { text: new TextCell(el), on: new FlagCell(el, 'on') }; });
  private tip: FlagCell; private way: FlagCell; private stale = true; private opened = false;
  constructor(ctx: Ctx, private progress: Progress) {
    const tip = live(h('div', { class: 'errand tip' }), '{journal} : journal');
    const way = h('div', { class: 'errand' }, 'Au-delà du grand feu, le portail : l’arène est au bout du chemin, à pied');
    this.el = h('div', { class: 'errands' }, way, ...this.rows.map((r) => r.text.el), tip);
    this.tip = new FlagCell(tip, 'on'); this.way = new FlagCell(way, 'on');
    ctx.bus.on('quest:accepted', () => this.refresh()); ctx.bus.on('quest:claimed', () => this.refresh());
    // Quel que soit le chemin qui y mène, on ne quitte le journal que par une touche ou un clic : c’est là qu’on constate qu’il a servi.
    // Au salon, on a pu refuser une revanche ou changer de héros.
    const look = (): void => { const on = this.el.parentElement?.parentElement?.dataset['screen']; if (on === 'journal') this.opened = true; else if (on === 'arena') this.refresh(); };
    window.addEventListener('keydown', look, true); window.addEventListener('click', look, true);
  }
  /** À l’arrivée, et quand une quête change de main : les quêtes ne sont jamais relues à chaque image. */
  refresh(): void { this.stale = true; }
  update(): void {
    this.tip.set(!this.opened);
    if (!this.stale) return;
    this.stale = false;
    const { nightsWon, seenGuide } = this.progress.profile; this.way.set(nightsWon === 0 && !seenGuide);
    const due = this.progress.grudge?.() ? [REVANCHE.call] : [], list = [...due, ...errands(this.progress.quests(), 2 - due.length)];
    this.rows.forEach((r, i) => { const t = list[i]; r.on.set(!!t); if (t) r.text.set(t); });
  }
}
