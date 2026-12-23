/** Titre du jeu : lettres creusées comme des rigoles dans le sable de moulage, où le métal coule.
 * La hampe du F descend hors du mot et alimente le menu (voir .spine dans screens.css). */
import { markup } from './dom';

/** Tracés sur une hauteur de 100 ; [chasse, tracé]. */
const GLYPHS: Record<string, [number, string]> = {
  L: [44, 'M0 0V86L14 100H44'],
  E: [44, 'M44 0H14L0 14V86L14 100H44M0 50H34'],
  D: [52, 'M0 0H34L52 18V82L34 100H0V0'],
  R: [50, 'M0 100V0H36L50 14V40L36 54H0M27 54L50 100'],
  N: [52, 'M0 100V0L52 100V0'],
  I: [0, 'M0 0V100'],
  F: [44, 'M44 0H14L0 14V100M0 50H34'],
  O: [56, 'M28 0H38L56 18V82L38 100H18L0 82V18L18 0H28'],
  U: [54, 'M0 0V82L18 100H36L54 82V0'],
  A: [54, 'M0 100V28L27 0L54 28V100M0 62H54'],
};
const GAP = 20;

function word(text: string, x0: number, order: number): { cut: string; pour: string; end: number } {
  let x = x0, cut = '', pour = '', i = order;
  for (const c of text) {
    if (c === ' ') { x += 34; continue; }
    const g = GLYPHS[c];
    if (!g) continue;
    const at = `transform="translate(${x} 0)" d="${g[1]}"`;
    cut += `<path ${at}/>`;
    pour += `<path ${at} pathLength="1" data-i="${i++}"/>`;
    x += g[0] + GAP;
  }
  return { cut, pour, end: x - GAP };
}

/** `cast` : le métal est déjà en place. */
export function createLogo(cast = false): HTMLElement {
  const small = word('LE DERNIER', 0, 0), big = word('FOURNEAU', 0, 5);
  const layer = (cls: string, k: 'cut' | 'pour') =>
    `<g class="${cls}"><g class="sm" transform="translate(12 12) scale(.4)">${small[k]}</g><g transform="translate(12 78)">${big[k]}</g></g>`;
  const runner = 'M12 178V228';
  // Foyer dans l'ouverture du O : la seule flamme du titre.
  const hearth = '<path class="hearth" d="M104 158c-13-9-8-23 0-31 0 7 5 8 6 14 3-2 3-5 3-8 8 9 7 20-1 25z"/>';
  const svg = markup(`<svg class="logo${cast ? ' cast' : ''}" viewBox="0 0 576 228" role="img" aria-label="Le Dernier Fourneau">
    ${layer('rim', 'cut')}<path class="rim-r" d="${runner}"/>
    ${layer('bed', 'cut')}<path class="bed-r" d="${runner}"/>
    ${layer('glow', 'pour')}${layer('melt', 'pour')}
    <path class="melt-r" d="${runner}" pathLength="1"/>${hearth}</svg>`);
  for (const p of svg.querySelectorAll<SVGPathElement>('[data-i]')) p.style.setProperty('--i', p.dataset['i'] ?? '0');
  return svg;
}
