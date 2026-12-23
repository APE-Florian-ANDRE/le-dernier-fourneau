/** Bilan de duel ; données : DuelReport. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function duelScreen(env: ScreenEnv): ScreenView {
  const out = gate('Rentrer à Val-Tison', '', () => env.actions.toVillage());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'Bilan du duel' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Bilan du duel'), h('nav', { class: 'spine' }, out)))), focus: out };
}
