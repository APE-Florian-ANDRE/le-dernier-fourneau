/** Présentation des duellistes ; données : VersusData. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function versusScreen(env: ScreenEnv): ScreenView {
  const out = gate('Revenir', '', () => env.actions.arena.leave());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'Face à face' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Face à face'), h('nav', { class: 'spine' }, out)))), focus: out };
}
