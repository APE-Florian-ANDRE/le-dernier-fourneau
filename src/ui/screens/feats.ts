/** Faits d'armes : la liste, ce qui est inscrit, et celui que l'on vise. */
import { FEAT_NIGHT, FEATS } from '../../game/feats';
import type { ScreenEnv, ScreenView } from '../data';
import { digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { heroOf } from '../names';

export function featsScreen(env: ScreenEnv): ScreenView {
  const p = env.progress.profile, got = FEATS.filter((f) => p.feats[f.id]).length;
  const refresh = (): void => rows.forEach((r, i) => {
    const f = FEATS[i]!, by = p.feats[f.id], on = p.aim === f.id;
    r.setAttribute('aria-pressed', String(on));
    r.querySelector('.jr-state')!.replaceChildren(...(by ? [icon('check'), `Avec ${heroOf(by).name.split(' ')[0]}`] : [on ? 'Visé' : 'Viser']));
  });
  const aim = (i: number): void => {
    const f = FEATS[i]!; if (p.feats[f.id]) return;
    env.progress.aim(p.aim === f.id ? null : f.id); refresh();
  };
  const rows = FEATS.map((f, i) => h('button', { class: `jr-row ft-row${p.feats[f.id] ? ' ft-got' : ''}`, type: 'button', 'data-feat': f.id, onclick: () => aim(i) },
    key(String(i + 1)), h('strong', null, f.name), h('span', { class: 'ft-text' }, f.text), h('span', { class: 'jr-state' })));
  refresh();
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Refermer', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Faits d’armes' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Faits d’armes'),
        h('p', null, got === FEATS.length ? 'Tout est inscrit. Lise ne sait plus où écrire.' : `${got} sur ${FEATS.length}. Visez-en un : la nuit vous dira s’il tient encore. Une nuit entière compte à partir de la nuit ${FEAT_NIGHT}.`)),
      h('div', { class: 'ft-list' }, ...rows),
      h('footer', { class: 'page-f' }, quit)));
  return {
    el, focus: rows[Math.max(0, FEATS.findIndex((f) => (p.aim ? p.aim === f.id : !p.feats[f.id])))],
    onKey(code) {
      const i = digit(code), r = rows[i];
      if (r) { r.focus(); aim(i); return true; }
      if (code === 'Escape' || code === 'KeyF') { env.back(); return true; }
      return false;
    },
  };
}
