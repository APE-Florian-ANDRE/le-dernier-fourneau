/** Vie, endurance, renommée, or. */
import type { Ctx, Progress } from '../../core/types';
import { damp } from '../../core/math';
import { FlagCell, h, markup, OpacityCell, ScaleCell, TextCell } from '../dom';
import { icon } from '../icons';

const SHARD = '<span class="ic shard" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 2 17 8 15 21 6 17 4 9zM10 2l1 9 6-3M11 11l-7-2M11 11l4 10"/></svg></span>';

const LOW_HP = 0.3;
/** Seuil de reprise après épuisement (docs/DESIGN.md). */
export const RECOVER_AT = 25;

export class Vitals {
  readonly el: HTMLElement; readonly purse: HTMLElement; readonly fame: HTMLElement; readonly edge: HTMLElement;
  private hp: ScaleCell; private trail: ScaleCell; private hpText: TextCell; private maxText: TextCell;
  private st: ScaleCell; private mark: HTMLElement; private markAt = -1;
  private tired: FlagCell; private low: FlagCell; private xp: ScaleCell; private lvl: TextCell; private gold: TextCell; private shards: TextCell; private rich: FlagCell; private danger: OpacityCell;
  private shownHp = 1; private trailHold = 0; private shownXp = 0; private pulse = 0; private lastLevel = 1;

  constructor(private ctx: Ctx, private progress: Progress) {
    const hp = h('i', { class: 'fill' }), trail = h('i', { class: 'trail' }), st = h('i', { class: 'fill' }), xp = h('i', { class: 'fill' });
    const now = h('strong', null), max = h('small', null), lvl = h('span', null), gold = h('span', null), shards = h('span', { class: 'shard-n' });
    this.mark = h('i', { class: 'mark' });
    this.el = h('div', { class: 'vitals' },
      h('div', { class: 'hp-n' }, now, max),
      h('div', { class: 'bar hp' }, trail, hp),
      h('div', { class: 'bar st' }, st, this.mark),
      h('div', { class: 'tired' }, 'À bout de souffle : ni coup ni garde'));
    this.fame = h('div', { class: 'fame' }, h('span', { class: 'fame-l' }, 'Niveau ', lvl), h('div', { class: 'bar xp' }, xp));
    this.purse = h('div', { class: 'purse-h' }, icon('coin'), gold, markup(SHARD), shards);
    this.edge = h('div', { class: 'edge' });
    this.hp = new ScaleCell(hp); this.trail = new ScaleCell(trail); this.st = new ScaleCell(st); this.xp = new ScaleCell(xp);
    this.hpText = new TextCell(now); this.maxText = new TextCell(max); this.lvl = new TextCell(lvl); this.gold = new TextCell(gold); this.shards = new TextCell(shards); this.rich = new FlagCell(this.purse, 'has-shards');
    this.tired = new FlagCell(this.el, 'is-tired'); this.low = new FlagCell(this.el, 'is-low'); this.danger = new OpacityCell(this.edge);
  }

  hurt(share: number): void { this.pulse = Math.min(1, this.pulse + 0.35 + share * 2); }
  reset(): void { this.shownHp = 1; this.pulse = 0; this.shownXp = 0; }

  update(dt: number, night: boolean): void {
    const run = this.progress.run;
    if (!night) {
      const p = this.progress.profile, n = p.shards || 0;
      this.gold.set(p.gold); this.shards.set(n); this.rich.set(n > 0); this.danger.set(0);
      return;
    }
    const p = this.ctx.player(), s = this.ctx.stats();
    const k = s.maxHp > 0 ? p.hp / s.maxHp : 0;
    this.hp.set(k);
    // La trace claire attend, puis rejoint la vie réelle.
    if (k >= this.shownHp) { this.shownHp = k; this.trailHold = 0.35; }
    else if (this.trailHold > 0) this.trailHold -= dt;
    else { this.shownHp = Math.max(k, damp(this.shownHp, k, 7, dt)); if (this.shownHp - k < 0.004) { this.shownHp = k; this.trailHold = 0.35; } }
    this.trail.set(this.shownHp);
    this.hpText.set(Math.max(0, Math.ceil(p.hp)));
    this.maxText.set(Math.round(s.maxHp));
    this.low.set(k < LOW_HP);
    this.st.set(p.stamina / s.maxStamina);
    this.tired.set(p.exhausted);
    const m = Math.round((RECOVER_AT / s.maxStamina) * 100);
    if (m !== this.markAt) { this.markAt = m; this.mark.style.left = `${m}%`; }
    if (run.level !== this.lastLevel) { this.lastLevel = run.level; this.shownXp = 0; }
    this.shownXp = damp(this.shownXp, run.xpNext > 0 ? run.xp / run.xpNext : 0, 10, dt);
    this.xp.set(this.shownXp); this.lvl.set(run.level);
    this.pulse = Math.max(0, this.pulse - dt * 1.8);
    this.danger.set(Math.max(this.pulse, k < LOW_HP && p.alive ? 0.35 + (LOW_HP - k) : 0));
  }
}
