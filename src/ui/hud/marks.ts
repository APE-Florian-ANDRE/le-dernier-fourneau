/** Repères au-dessus des Sourds : « Achever » sur un ennemi chancelant, trait des élites proches. Bassin fixe. */
import { Vector3 } from 'three';
import type { Ctx, Foe } from '../../core/types';
import { h, markup, TextCell } from '../dom';
import type { Projector } from './project';
import { ELITES } from './texts';

const POOL = 8, FINISH_RANGE = 8, ELITE_RANGE = 14, PREY_RANGE = 45;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const TRAITS = { cuirasse: cap(ELITES.cuirasse.trait), enrage: cap(ELITES.enrage.trait), ardent: cap(ELITES.ardent.trait), meneur: cap(ELITES.meneur.trait) };
/** Encombrement d’une marque, en rem : demi-largeur et hauteur, mise à mort puis trait. Écart laissé au bord du guide. */
const HALF_KILL = 2.4, TALL_KILL = 3.6, HALF_TRAIT = 2.6, TALL_TRAIT = 1.5, GAP = 0.6;
/** Le guide, tel que les marques le voient. */
interface Panel { readonly shown: boolean; readonly box: { left: number; top: number; right: number; bottom: number; rem: number } }
/** Les murs sont relus sept fois par seconde, pas à chaque image. */
const LOOK_EVERY = 0.15;
interface Mark { el: HTMLElement; label: TextCell; on: boolean; kill: boolean }

const TAGS = { jumeau: 'Jumeau', presse: 'Vite', temoin: 'Témoin', duel: 'Seul à seul', geolier: 'Il tient Hughes', eleve: 'Il vous regarde', cloche: 'Il porte une cloche' } as const;
export class FoeMarks {
  readonly el = h('div', { class: 'marks' });
  private pool: Mark[] = [];
  /** Ce que le dernier regard a donné, par Sourd. */
  private seen = new Map<number, boolean>(); private look = 0; private foot = new Vector3();
  constructor(private ctx: Ctx, private pj: Projector, private guide: Panel) {
    for (let i = 0; i < POOL; i++) {
      const t = h('span', null), el = h('div', { class: 'mark-f' }, t, markup('<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 5 16 16 27 5M16 12V29M10 23l6 6 6-6"/></svg>'));
      this.el.append(el);
      this.pool.push({ el, label: new TextCell(t), on: false, kill: false });
    }
  }
  update(dt: number): void {
    if ((this.look -= dt) <= 0) { this.look = LOOK_EVERY; this.seen.clear(); }
    // Les mises à mort passent d’abord : elles ne durent qu’un instant.
    let n = this.pass(0, true);
    n = this.pass(n, false);
    this.hide(n);
  }
  /** Aucun mur entre les yeux du héros et sa tête ? Un muret ne masque pas celui qui dépasse. */
  private sighted(f: Foe): boolean {
    let ok = this.seen.get(f.id);
    if (ok === undefined) { this.foot.copy(f.position).y += f.height * 0.9; ok = this.ctx.level().lineOfSight(this.ctx.player().eye, this.foot); this.seen.set(f.id, ok); }
    return ok;
  }
  private pass(n: number, kill: boolean): number {
    const p = this.ctx.player().position, near = kill ? FINISH_RANGE : ELITE_RANGE;
    for (const f of this.ctx.foes().list) {
      if (n >= POOL) break;
      if (!f.alive || (kill ? !f.finishable : f.finishable || !(f.elite || f.bearer || f.claims || f.tag || f.polite) || (f.elite === 'cuirasse' && f.plated === false)) || f.position.distanceToSquared(p) > (f.bearer || f.claims || f.tag ? PREY_RANGE : near) ** 2 || !this.sighted(f)) continue;
      if (this.place(this.pool[n]!, f, kill)) n++;
    }
    return n;
  }
  private place(m: Mark, f: Foe, kill: boolean): boolean {
    const s = this.pj.at(f.position, f.height + 0.22);
    if (!s.on) return false;
    let x = s.x;
    if (this.guide.shown) {
      const b = this.guide.box, half = (kill ? HALF_KILL : HALF_TRAIT) * b.rem, tall = (kill ? TALL_KILL : TALL_TRAIT) * b.rem;
      if (x + half > b.left && x - half < b.right && s.y > b.top && s.y - tall < b.bottom) {
        // Un trait peut attendre ; la mise à mort, non : elle se range juste à droite du panneau.
        if (!kill) return false;
        x = b.right + half + GAP * b.rem;
      }
    }
    if (m.kill !== kill) { m.kill = kill; m.el.classList.toggle('kill', kill); }
    m.label.set(kill ? 'Achever' : f.tag === 'geolier' || f.tag === 'cloche' ? TAGS[f.tag] : f.bearer ? 'Pillard' : f.claims ? 'Votre arme' : f.tag ? TAGS[f.tag] : f.polite ? 'Il attend' : f.elite ? TRAITS[f.elite] : '');
    m.el.style.transform = `translate(${x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`;
    if (!m.on) { m.on = true; m.el.style.opacity = '1'; }
    return true;
  }
  private hide(from: number): void { for (let i = from; i < POOL; i++) { const m = this.pool[i]!; if (m.on) { m.on = false; m.el.style.opacity = '0'; } } }
  clear(): void { this.hide(0); }
}
