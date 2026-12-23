/** Connexion perdue pendant un duel. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function offlineScreen(env: ScreenEnv): ScreenView {
  const out = gate('Rentrer à Val-Tison', '', () => env.actions.toVillage());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'Connexion perdue' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Connexion perdue'), h('nav', { class: 'spine' }, out)))), focus: out };
}
