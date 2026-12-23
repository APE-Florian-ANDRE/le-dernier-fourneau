/**
 * Répétition de l'interface. Un navigateur prépare ses programmes de dessin au premier affichage d'une ombre, d'un dégradé ou d'un filtre :
 * en plein combat, c'est un arrêt de 70 à 250 ms sous Windows. On affiche donc tout une fois, presque transparent, par-dessus l'écran de chargement.
 */
import { h } from './dom';

/** Images laissées au navigateur : deux pour dessiner, le reste pour que la carte graphique rattrape son retard. */
const FRAMES = 6;
/** Une page cachée ne dessine pas : on n'attend pas plus longtemps. */
const LIMIT = 1500;

/** Copie de l'affichage en jeu où rien n'est vide : un texte absent ne prépare rien. */
export function dummy(hud: HTMLElement): HTMLElement {
  const el = hud.cloneNode(true) as HTMLElement;
  el.classList.add('is-night'); el.classList.remove('is-duel');
  for (const t of el.querySelectorAll('span, strong')) if (!t.childNodes.length) t.textContent = '0';
  for (const q of ['.mark-f', '.numbers span', '.guard', '.boss', '.guide']) el.querySelector(q)?.classList.add('kill', 'crit', 'sharp', 'open', 'tell', 'ok');
  return el;
}

/** Affiche `parts` le temps de quelques images, puis les retire. */
export async function rehearse(root: HTMLElement, parts: HTMLElement[]): Promise<void> {
  const el = h('div', { class: 'rehearse', 'aria-hidden': 'true', inert: true }, ...parts);
  root.append(el);
  try {
    await Promise.race([
      new Promise<void>((ok) => { let n = 0; const next = (): void => { if (++n > FRAMES) ok(); else requestAnimationFrame(next); }; requestAnimationFrame(next); }),
      new Promise<void>((ok) => { setTimeout(ok, LIMIT); }),
    ]);
  } finally { el.remove(); }
}
