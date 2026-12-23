/** Crédits : ce qui vient d'ailleurs, sous quelle licence, et rien de plus. */
import type { ScreenEnv, ScreenView } from '../data';
import { h, key } from '../dom';

const TOOLS: readonly [string, string][] = [
  ['Blender', 'Modèles, animations, textures cuites et images des écrans'],
  ['TypeScript et Vite', 'Écriture et construction du jeu'],
  ['Electron', 'Application pour Mac et Windows, licence MIT'],
  ['ws', 'Liaison du serveur de duels, licence MIT'],
];
/** Texte de la licence, à reproduire tel quel avec le moteur. */
const MIT = `The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

export function creditsScreen(env: ScreenEnv): ScreenView {
  const back = h('button', { class: 'ink strong', type: 'button', onclick: () => env.back() }, 'Retour', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Crédits' },
    h('div', { class: 'page credits' },
      h('header', { class: 'page-h' }, h('h1', null, 'Crédits'), h('p', null, 'Un jeu original : son univers, ses personnages et ses textes n’appartiennent à aucune autre œuvre.')),
      h('div', { class: 'cr-body' },
        h('dl', { class: 'cr-list' },
          h('div', null, h('dt', null, 'Idée et direction'), h('dd', null, 'La personne qui a commandé ce jeu')),
          h('div', null, h('dt', null, 'Code, modèles, sons et textes'), h('dd', null, 'Écrits par Claude, l’intelligence artificielle d’Anthropic, à sa demande')),
          h('div', null, h('dt', null, 'Moteur de rendu'), h('dd', null, 'three.js, version 0.170, licence MIT')),
          ...TOOLS.map(([name, what]) => h('div', null, h('dt', null, name), h('dd', null, what)))),
        h('p', { class: 'cr-note' }, 'Aucun modèle, aucune texture et aucun son n’ont été téléchargés : tout est modelé dans Blender ou calculé par le jeu. Les lettres sont celles de votre ordinateur.'),
        h('h2', null, 'Licence de three.js'), h('p', { class: 'cr-mit', lang: 'en', tabindex: 0 }, MIT)),
      h('footer', { class: 'page-f' }, back)));
  return { el, focus: back, onKey(code) { if (code === 'Escape') { env.back(); return true; } return false; } };
}
