/** Écran de secours : le fichier de l'écran demandé n'est pas arrivé. */
import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';

export function brokenScreen(env: ScreenEnv, retry: () => void): ScreenView {
  const again = gate('Réessayer', 'Vérifiez la connexion si besoin', retry);
  const el = h('section', { class: 'scr veil pause', role: 'alert', 'aria-label': 'Écran indisponible' },
    h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Cet écran ne s’est pas ouvert'), h('nav', { class: 'spine' }, again, gate('Fermer', 'Revenir au jeu', () => env.actions.closePanel())))));
  return { el, focus: again, onKey(code) { if (code === 'Escape') { env.actions.closePanel(); return true; } return false; } };
}
