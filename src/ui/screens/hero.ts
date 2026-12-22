import type { HeroId } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { HEROES } from '../names';

export function heroScreen(env: ScreenEnv): ScreenView {
  const current = env.progress.profile.hero;
  const choose = (id: HeroId) => env.actions.chooseHero(id);
  const sheets = HEROES.map((x, i) =>
    h('button', { class: 'sheet', type: 'button', onclick: () => choose(x.id), 'aria-label': `${x.name}, ${x.role}. ${x.weapon}, ${x.hp} points de vie. ${x.skill} : ${x.skillText} ${x.passive}` },
      h('span', { class: 'sheet-mark' }, icon(x.id)),
      h('span', { class: 'sheet-name' }, x.name),
      h('span', { class: 'sheet-role' }, x.role),
      h('span', { class: 'sheet-row' }, h('b', null, 'Arme'), h('span', null, x.weapon)),
      h('span', { class: 'sheet-row' }, h('b', null, 'Vie'), h('span', null, `${x.hp} PV`)),
      h('span', { class: 'sheet-row' }, h('b', null, 'Touche E'), h('span', null, h('strong', null, x.skill), h('br', null), x.skillText)),
      h('span', { class: 'sheet-row' }, h('b', null, 'Trait'), h('span', null, x.passive)),
      h('span', { class: 'sheet-note' }, x.note),
      h('span', { class: 'sheet-pick' }, key(String(i + 1)), `Prendre ${x.name.split(' ')[0]}`)));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Choix du héros' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Qui garde le feu cette nuit ?')),
      h('div', { class: 'sheets' }, ...sheets),
      h('footer', { class: 'page-f' }, h('button', { class: 'ink', type: 'button', onclick: () => env.actions.toTitle() }, 'Retour au titre'))));
  return {
    el, focus: sheets[Math.max(0, HEROES.findIndex((x) => x.id === current))],
    onKey(code) {
      const hero = HEROES[digit(code)];
      if (hero) { choose(hero.id); return true; }
      if (code === 'Escape') { env.actions.toTitle(); return true; }
      return false;
    },
  };
}
