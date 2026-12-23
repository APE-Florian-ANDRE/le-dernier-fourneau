/** Crédits, ouverts depuis le titre. Bouchon : remplacer le contenu, garder le nom exporté. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function creditsScreen(env: ScreenEnv): ScreenView {
  const out = gate('Retour', '', () => env.back());
  return { el: h('section', { class: 'scr veil pause', 'aria-label': 'Crédits' }, h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Crédits'), h('nav', { class: 'spine' }, out)))), focus: out };
}
