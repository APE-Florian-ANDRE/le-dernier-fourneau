/** Repères au-dessus des Sourds : « Achever » sur un ennemi chancelant, trait des élites proches. Bassin fixe. */
import type { Ctx, Foe } from '../../core/types';
import { h, markup, TextCell } from '../dom';
import type { Projector } from './project';
import { ELITES } from './texts';

const POOL = 8, FINISH_RANGE = 8, ELITE_RANGE = 14;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const TRAITS = { cuirasse: cap(ELITES.cuirasse.trait), enrage: cap(ELITES.enrage.trait), ardent: cap(ELITES.ardent.trait), meneur: cap(ELITES.meneur.trait) };
interface Mark { el: HTMLElement; label: TextCell; on: boolean; kill: boolean }

export class FoeMarks {
  readonly el = h('div', { class: 'marks' });
  private pool: Mark[] = [];
  constructor(private ctx: Ctx, private pj: Projector) {
    for (let i = 0; i < POOL; i++) {
      const t = h('span', null), el = h('div', { class: 'mark-f' }, t, markup('<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 5 16 16 27 5M16 12V29M10 23l6 6 6-6"/></svg>'));
      this.el.append(el);
      this.pool.push({ el, label: new TextCell(t), on: false, kill: false });
    }
  }
  update(): void {
    // Les mises à mort passent d’abord : elles ne durent qu’un instant.
    let n = this.pass(0, true);
    n = this.pass(n, false);
    this.hide(n);
  }
  private pass(n: number, kill: boolean): number {
    const p = this.ctx.player().position, r = kill ? FINISH_RANGE : ELITE_RANGE;
    for (const f of this.ctx.foes().list) {
      if (n >= POOL) break;
      if (!f.alive || (kill ? !f.finishable : f.finishable || !f.elite) || f.position.distanceToSquared(p) > r * r) continue;
      if (this.place(this.pool[n]!, f, kill)) n++;
    }
    return n;
  }
  private place(m: Mark, f: Foe, kill: boolean): boolean {
    const s = this.pj.at(f.position, f.height + 0.22);
    if (!s.on) return false;
    if (m.kill !== kill) { m.kill = kill; m.el.classList.toggle('kill', kill); }
    m.label.set(kill ? 'Achever' : f.elite ? TRAITS[f.elite] : '');
    m.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`;
    if (!m.on) { m.on = true; m.el.style.opacity = '1'; }
    return true;
  }
  private hide(from: number): void { for (let i = from; i < POOL; i++) { const m = this.pool[i]!; if (m.on) { m.on = false; m.el.style.opacity = '0'; } } }
  clear(): void { this.hide(0); }
}
