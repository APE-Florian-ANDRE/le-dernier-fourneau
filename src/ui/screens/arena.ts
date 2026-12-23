/** Choix du combat, puis salon et recherche. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function arenaScreen(env: ScreenEnv): ScreenView {
  const out = gate('Revenir', '', () => env.actions.closePanel());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'La Fosse aux étincelles' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'La Fosse aux étincelles'), h('nav', { class: 'spine' }, out)))), focus: out };
}
