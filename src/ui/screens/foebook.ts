/** Carnet des Sourds : à gauche les six espèces, à droite ce que l'on en sait, et l'exercice. */
import type { FoeKind } from '../../core/types';
import { canDrill, DRILL_GOAL, FOE_BOOK, isMet, noteOf } from '../../game/foebook';
import type { FoeBookData, ScreenEnv, ScreenView } from '../data';
import { digit, isObj, portrait } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';

export function foebookScreen(env: ScreenEnv, data: unknown): ScreenView {
  const p = env.progress.profile, drill = env.drill(), free = env.place() === 'village' || drill !== null;
  let on: FoeKind = drill?.kind ?? (isObj(data) ? (data as FoeBookData).kind : undefined) ?? FOE_BOOK.find((x) => canDrill(p, x.kind) && !noteOf(p, x.kind).learned)?.kind ?? 'rodeur';
  const detail = h('div', { class: 'jr-detail fb-detail', id: 'fb-detail', role: 'region', 'aria-live': 'polite', 'aria-label': 'Sourd choisi' });
  const go = h('button', { class: 'ink strong', type: 'button', onclick: () => start() });
  const ready = (): boolean => free && canDrill(p, on);
  const start = (): void => { if (ready()) env.actions.practice(on, drill?.night); };

  const show = (kind: FoeKind): void => {
    on = kind;
    const x = FOE_BOOK.find((k) => k.kind === kind)!, met = isMet(p, kind), n = noteOf(p, kind);
    for (const r of rows) r.setAttribute('aria-pressed', String(r.dataset['foe'] === kind));
    detail.classList.toggle('fb-long', met && x.moves.length > 3);
    detail.replaceChildren(
      h('img', { class: `fb-face${met ? '' : ' fb-dark'}`, src: portrait(kind), alt: '' }),
      h('div', { class: 'fb-text' }, ...(met ? [
        h('h2', null, x.name), h('p', null, x.text),
        ...x.moves.map((m) => h('p', { class: 'fb-move' }, h('b', null, m.name), h('span', null, `${m.sign} `, h('strong', null, m.answer)))),
        h('p', { class: 'jr-hint' }, n.slain >= x.need ? x.weak : `Son point faible s’écrira après ${x.need} abattu${x.need > 1 ? 's' : ''} de nuit : ${n.slain} sur ${x.need}.`),
      ] : [h('h2', null, 'Page blanche'), h('p', null, x.first > 6 ? 'Quelqu’un attend au dernier feu des expéditions. Vous écrirez cette page après l’avoir vu.' : x.first > 5 ? 'Quelque chose monte pendant la veille sans fin. Vous écrirez cette page après l’avoir vu.' : `Quelque chose monte à la nuit ${x.first}. Vous écrirez cette page après l’avoir vu.`)])));
    go.replaceChildren(drill?.kind === kind ? 'Recommencer l’exercice' : 'S’exercer contre lui', key('E'));
    go.hidden = !ready();
  };
  const rows = FOE_BOOK.map((x, i) => {
    const met = isMet(p, x.kind), n = noteOf(p, x.kind);
    return h('button', { class: 'jr-row fb-row', type: 'button', 'data-foe': x.kind, 'aria-controls': 'fb-detail', onclick: () => show(x.kind), onfocus: () => show(x.kind) },
      h('span', { class: 'jr-row-h' }, key(String(i + 1)), h('strong', null, met ? x.name : 'Inconnu'), h('span', { class: 'jr-state' }, n.learned ? icon('check') : met ? null : icon('lock'), n.learned ? 'Appris' : met ? '' : x.first > 6 ? 'Expédition' : `Nuit ${x.first}`)));
  });
  show(on);
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Refermer', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Carnet des Sourds' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Carnet des Sourds'), h('p', null, free ? `À l’exercice, on ne meurt pas et l’on ne gagne rien. ${DRILL_GOAL} bonnes réponses de suite, et le Sourd est appris.` : 'Les exercices se font depuis le village.')),
      h('div', { class: 'jr-body fb-body' }, h('div', { class: 'jr-list' }, ...rows), detail),
      h('footer', { class: 'page-f' }, go, quit)));
  return {
    el, focus: rows[FOE_BOOK.findIndex((x) => x.kind === on)],
    onKey(code) {
      const r = rows[digit(code)];
      if (r) { r.focus(); return true; }
      if (code === 'KeyE' && ready()) { start(); return true; }
      if (code === 'Escape' || code === 'KeyC') { env.back(); return true; }
      return false;
    },
  };
}
