/** Ligne « corps » de la maîtrise : les attributs changés, et le prochain changement, en deux choix puis une confirmation. */
import type { AttrId, HeroId } from '../../core/types';
import { APT_FROM, aptsOf, ATTR_IDS, ATTRS, canRaise, canYield, CORPS, corpsDue, rankOf, shiftsOf } from '../../game/corps';
import type { ScreenEnv } from '../data';
import { h } from '../dom';

export function corpsLine(env: ScreenEnv, still: boolean, refresh: (sel: string) => void): { el: HTMLElement; paint(hero: HeroId): void; clear(): void } {
  const p = env.progress.profile, el = h('p', { class: 'ar-fold', 'data-corps': '' }); let up: AttrId | null = null, down: AttrId | null = null;
  const button = (id: string, label: string, hint: string, go: () => void): HTMLElement => h('button', { class: 'ink', type: 'button', 'data-attr': id, title: hint, onclick: go }, label);
  /** Ce que l'on demande et ses réponses restent sur leur ligne. */
  const row = (ask: string, list: HTMLElement[]): HTMLElement => h('span', { class: 'ar-way' }, ask, ...list.flatMap((b) => [' ', b]));
  const clear = (): void => { up = down = null; };
  return {
    el, clear,
    paint(hero) {
      const due = !still && corpsDue(p, hero), mine = ATTR_IDS.filter((id) => rankOf(p, hero, id) !== 0).sort((a, b) => rankOf(p, hero, b) - rankOf(p, hero, a)); el.hidden = !due && !shiftsOf(p, hero).length; if (el.hidden) return;
      if (!due) {
        el.replaceChildren(h('strong', null, CORPS.worn), ...mine.map((id) => { const n = rankOf(p, hero, id), a = ATTRS[id]; return h('span', { class: n < 0 ? 'ar-cost' : '', title: n > 0 ? a.up : a.down }, a.name, n > 0 ? ` +${n}` : ` −${-n}`); }),
          ...aptsOf(p, hero).map((id) => h('span', null, h('strong', null, ATTRS[id].apt.name), ' ', ATTRS[id].apt.text))); return;
      }
      if (up === null) { el.replaceChildren(h('strong', null, CORPS.title), h('span', null, CORPS.ask), h('span', null, CORPS.up), ...ATTR_IDS.filter((id) => canRaise(p, hero, id)).map((id) => button(id, ATTRS[id].name, ATTRS[id].up, () => { up = id; refresh('[data-attr]'); }))); return; }
      const a = ATTRS[up], opens = rankOf(p, hero, up) + 1 === APT_FROM, first = rankOf(p, hero, up) + 1 < APT_FROM, undo = button('reprendre', CORPS.undo, CORPS.ask, () => { clear(); refresh('[data-attr]'); }), chosen = up;
      const gain = [h('strong', null, a.name), h('span', null, a.up), ...(opens || first ? [h('span', { title: a.apt.text }, opens ? CORPS.now : CORPS.later, ' ', h('strong', null, a.apt.name), ' ', a.apt.text)] : [])];
      if (down === null) { el.replaceChildren(...gain, row(CORPS.down, [...ATTR_IDS.filter((id) => canYield(p, hero, id, chosen)).map((id) => button(id, ATTRS[id].name, ATTRS[id].down, () => { down = id; refresh('[data-attr="garder"]'); })), undo])); return; }
      const lost = down;
      el.replaceChildren(...gain, h('strong', null, ATTRS[lost].name), h('span', { class: 'ar-cost' }, ATTRS[lost].down), button('garder', CORPS.sure, ATTRS[lost].down, () => { clear(); if (env.progress.setCorps(hero, chosen, lost)) refresh(`[data-hero="${hero}"]`); }), undo);
    },
  };
}
