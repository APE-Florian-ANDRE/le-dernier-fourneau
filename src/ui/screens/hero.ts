import type { HeroId } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { digit, scenery } from '../data';
import { h, key, live } from '../dom';
import { HEROES } from '../names';

export function heroScreen(env: ScreenEnv): ScreenView {
  const current = env.progress.profile.hero;
  // Ouvert depuis le registre ou l'arène : on change de héros sur place, et l'on revient où l'on était.
  const over = env.from() === 'nights' || env.from() === 'arena';
  const choose = (id: HeroId): void => { if (over) { env.setHero(id); env.back(); } else env.actions.chooseHero(id); };
  const leave = (): void => { if (over) env.back(); else env.actions.toTitle(); };
  const sheets = HEROES.map((x, i) =>
    h('button', { class: 'sheet', type: 'button', onclick: () => choose(x.id), 'aria-label': `${x.name}, ${x.role}. ${x.weapon}, ${x.hp} points de vie. ${x.skill} : ${x.skillText} ${x.passive}` },
      h('span', { class: 'sheet-mark' }, h('img', { src: scenery(x.id), alt: '' })),
      h('span', { class: 'sheet-name' }, x.name),
      h('span', { class: 'sheet-role' }, x.role),
      h('span', { class: 'sheet-row' }, h('b', null, 'Arme'), h('span', null, x.weapon)),
      h('span', { class: 'sheet-row' }, h('b', null, 'Vie'), h('span', null, `${x.hp} PV`)),
      h('span', { class: 'sheet-row' }, live(h('b', null), 'Touche {action}'), h('span', null, h('strong', null, x.skill), h('br', null), x.skillText)),
      h('span', { class: 'sheet-row' }, h('b', null, 'Trait'), h('span', null, x.passive)),
      h('span', { class: 'sheet-note' }, x.note),
      h('span', { class: 'sheet-pick' }, key(String(i + 1)), over && x.id === current ? `Garder ${x.name.split(' ')[0]}` : `Prendre ${x.name.split(' ')[0]}`)));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Choix du héros' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Qui garde le feu cette nuit ?')),
      h('div', { class: 'sheets' }, ...sheets),
      h('footer', { class: 'page-f' }, h('button', { class: 'ink', type: 'button', onclick: leave }, over ? 'Garder le même' : 'Retour au titre', key('Échap')))));
  return {
    el, focus: sheets[Math.max(0, HEROES.findIndex((x) => x.id === current))],
    onKey(code) {
      const hero = HEROES[digit(code)];
      if (hero) { choose(hero.id); return true; }
      if (code === 'Escape') { leave(); return true; }
      return false;
    },
  };
}
