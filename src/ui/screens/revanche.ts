/** Dans le salon, la page d'une revanche : ce que l'on peut miser, ce qu'il y a en face, et le droit de refuser. */
import type { RivalView } from '../../core/duel';
import type { GrudgeView } from '../../core/types';
import { REVANCHE } from '../../game/revanche';
import { digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';

export interface GrudgePage { el: HTMLElement; focus: HTMLElement; onKey(code: string): boolean }
export function grudgePage(g: GrudgeView, r: RivalView, on: { stake(id: GrudgeView['stakes'][number]['id']): void; refuse(): void; close(): void }): GrudgePage {
  let sure = false;
  const picks = g.stakes.map((s, i) => h('button', { class: 'bet', type: 'button', onclick: () => on.stake(s.id) }, h('strong', null, key(String(i + 1)), s.name, h('small', null, s.title)), h('span', null, s.text)));
  const never = h('button', { class: 'plain', type: 'button', onclick: () => { if (sure) on.refuse(); else { sure = true; never.textContent = REVANCHE.sure; } } }, REVANCHE.never);
  const later = h('button', { class: 'iron', type: 'button', onclick: () => on.close() }, REVANCHE.later, key('Échap'));
  const el = h('div', { class: 'pit-bet' },
    h('header', null, icon(r.hero), h('div', null, h('h2', null, `${r.name}, ${r.title}`), h('p', null, REVANCHE.line))),
    h('div', { class: 'bet-his' }, h('h3', null, REVANCHE.his), h('strong', null, g.botte.name), h('span', null, g.botte.text), h('small', null, g.botte.cost), g.replaces ? h('small', null, REVANCHE.replaces) : null, h('p', null, REVANCHE.risk, ' ', REVANCHE.leave), h('div', { class: 'pit-row' }, later, never)),
    h('div', { class: 'bet-mine' }, h('h3', null, REVANCHE.yours), ...picks));
  return { el, focus: picks[0] ?? later, onKey(code) { const s = g.stakes[digit(code)]; if (s) { on.stake(s.id); return true; } if (code === 'Escape') { on.close(); return true; } return false; } };
}
