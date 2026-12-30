/** Ligne « arme à l'ordre » de la maîtrise : l'arme qui s'offre ou que l'on commande, et les trois signaux. */
import type { HeroId, OrderId, Signal } from '../../core/types';
import { offeredOrder, ORDRE, SIGNAL_IDS, SIGNALS, wornOrder } from '../../game/ordre';
import type { ScreenEnv } from '../data';
import { h } from '../dom';
import { WEAPONS } from '../names';

export function orderLine(env: ScreenEnv, still: boolean, again: (sel: string) => void): { el: HTMLElement; paint(hero: HeroId): void } {
  const p = env.progress.profile, el = h('p', { class: 'ar-fold', 'data-ordre': '' });
  const set = (hero: HeroId, id: OrderId | null, by?: Signal): void => { if (env.progress.setOrder(hero, id, by)) again('[data-ordre] button'); };
  return {
    el,
    paint(hero) {
      const on = wornOrder(p, hero), offer = still ? null : offeredOrder(p, hero), id = offer ?? on?.id; el.hidden = !id; el.dataset['due'] = offer ? '1' : ''; if (!id) return;
      // Offerte, chaque signal s'explique ; commandée, il ne reste que les deux autres, sur la même ligne.
      const button = (s: Signal): HTMLElement => h('button', { class: 'ink', type: 'button', 'data-signal': s, title: SIGNALS[s].text, onclick: () => set(hero, id, s) }, SIGNALS[s].name);
      const signals = offer ? SIGNAL_IDS.map((s) => h('span', { class: 'ar-way' }, button(s), ' ', SIGNALS[s].text)) : SIGNAL_IDS.filter((s) => s !== on?.by).map(button);
      el.replaceChildren(h('strong', null, `${offer ? ORDRE.offer : ORDRE.title} : ${WEAPONS[id]}`), offer ? h('span', null, ORDRE.ask) : on ? h('span', null, SIGNALS[on.by].text) : '', h('span', { class: 'ar-cost' }, ORDRE.cost), offer && on ? h('span', null, ORDRE.now) : '',
        ...(still ? [] : signals), on && !still ? h('button', { class: 'ink', type: 'button', 'data-free': '', onclick: () => set(hero, null) }, ORDRE.leave) : '');
    },
  };
}
