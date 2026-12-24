/** Avant de charger le jeu : le dire franchement à qui n'a ni souris ni manette, sans lui faire télécharger des dizaines de mégaoctets. */
import { h } from './dom';

/** Une souris ou un pavé tactile, une manette branchée, ou l'application de bureau. */
export function playable(): boolean {
  if (window.bureau || window.matchMedia('(any-pointer: fine)').matches) return true;
  try { return [...(navigator.getGamepads?.() ?? [])].some((p) => !!p); } catch { return false; }
}
/** Rend la main quand le joueur insiste, ou quand une manette se branche. */
export function askAnyway(root: HTMLElement): Promise<void> {
  return new Promise((go) => {
    const say = h('p', { class: 'ac-say', role: 'status' });
    const done = (): void => { window.removeEventListener('gamepadconnected', done); el.remove(); go(); };
    const copy = async (): Promise<void> => {
      try { await navigator.clipboard.writeText(location.href); say.textContent = 'Adresse copiée.'; } catch { say.textContent = 'La copie a été refusée. L’adresse est en haut de la page.'; }
    };
    const el = h('main', { class: 'jeu-accueil' },
      h('h1', null, 'Le Dernier Fourneau'),
      h('p', null, 'Ce jeu se joue sur un ordinateur, au clavier et à la souris, ou avec une manette.'),
      h('p', null, 'Gardez l’adresse pour l’ouvrir là-bas. Si vous avez une manette, branchez-la et appuyez sur un bouton.'),
      h('button', { type: 'button', onclick: () => { void copy(); } }, 'Copier l’adresse du jeu'),
      h('button', { class: 'ac-lite', type: 'button', onclick: done }, 'Continuer quand même'), say);
    window.addEventListener('gamepadconnected', done);
    root.append(el);
  });
}
/** Fenêtre trop petite pour lire : montré ou caché par le style seul. */
export const narrowNote = (): HTMLElement => h('p', { class: 'jeu-etroit' }, 'Agrandissez la fenêtre pour mieux voir le jeu.');
