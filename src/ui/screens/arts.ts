/** Maîtrise : trois paliers, deux gestes chacun. Se choisit au calme, se change quand on veut ; se lit pendant la nuit. */
import type { ArtId, HeroId } from '../../core/types';
import { ART_WAVES, ARTS, openTiers, wornArts } from '../../game/arts';
import type { ScreenEnv, ScreenView } from '../data';
import { digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { HEROES, heroOf } from '../names';

export function artsScreen(env: ScreenEnv): ScreenView {
  const p = env.progress.profile, still = env.night().on;
  let hero: HeroId = p.hero, cards: HTMLElement[] = [];
  const body = h('div', { class: 'ar-tiers' }), sub = h('p', null);
  const first = (id: HeroId): string => heroOf(id).name.split(' ')[0]!;
  const tabs = HEROES.map((x) => h('button', { class: 'ink', type: 'button', 'data-hero': x.id, onclick: () => { hero = x.id; paint(); } }, first(x.id)));
  const pick = (id: ArtId): void => { if (!still && env.progress.setArt(hero, id)) { paint(); body.querySelector<HTMLElement>(`[data-art="${id}"]`)?.focus(); } };
  function paint(): void {
    const held = p.held[hero] ?? 0, open = openTiers(p, hero), worn = wornArts(p, hero);
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset['hero'] === hero)));
    sub.textContent = still ? 'Vos gestes de cette nuit. Ils se changent au village.' : open === 0 ? `Tenez cinq vagues avec ${first(hero)} pour apprendre un premier geste.` : 'Un geste par palier. Changez-en quand vous voulez, au village. Ils ne servent pas dans l’arène.';
    cards = [];
    body.replaceChildren(...ARTS[hero].map((t, i) => {
      const shut = i >= open;
      return h('section', { class: `ar-tier${shut ? ' ar-shut' : ''}`, 'aria-label': t.name },
        h('h2', null, t.name, h('span', { class: 'jr-state' }, shut ? icon('lock') : null, shut ? `${held} vagues tenues sur ${ART_WAVES[i]!}` : '')),
        ...t.arts.map((a) => {
          const on = worn.includes(a.id), n = cards.length + 1;
          const c = h('button', { class: 'ar-card', type: 'button', 'data-art': a.id, 'aria-pressed': String(on), 'aria-disabled': String(shut || still), onclick: () => pick(a.id) },
            h('span', { class: 'ar-name' }, key(String(n)), h('strong', null, a.name), h('span', { class: 'jr-state' }, on ? icon('check') : null, on ? 'Choisi' : '')),
            h('span', { class: 'ar-text' }, a.text), h('span', { class: 'ar-cost' }, a.cost));
          cards.push(c);
          return c;
        }));
    }));
  }
  paint();
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Refermer', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Maîtrise' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'Maîtrise'), sub), h('div', { class: 'ar-heroes', role: 'group', 'aria-label': 'Héros' }, ...tabs)),
      body, h('footer', { class: 'page-f' }, quit)));
  return {
    el, focus: cards[0],
    onKey(code) {
      const c = cards[digit(code)];
      if (c) { c.focus(); pick(c.dataset['art'] as ArtId); return true; }
      if (code === 'Escape' || code === 'KeyM') { env.back(); return true; }
      return false;
    },
  };
}
