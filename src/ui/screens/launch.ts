/** Premier écran, avant le titre. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function launchScreen(env: ScreenEnv): ScreenView {
  const out = gate('Commencer', '', () => env.actions.toTitle());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'Le Dernier Fourneau' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Le Dernier Fourneau'), h('nav', { class: 'spine' }, out)))), focus: out };
}
