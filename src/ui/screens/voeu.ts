/** Ligne « vœu » de la maîtrise : jurer, voir où l'on en est, choisir le fruit que l'on porte. */
import type { HeroId, VowId } from '../../core/types';
import { fruitsOf, VOW_TEXT, vowNights, VOWS, vowsLeft, wornFruit, wornVow } from '../../game/voeu';
import type { ScreenEnv } from '../data';
import { h } from '../dom';

export function vowLine(env: ScreenEnv, still: boolean, again: (sel: string) => void): { el: HTMLElement; clear(): void; paint(hero: HeroId): void } {
  const p = env.progress.profile, el = h('p', { class: 'ar-fold', 'data-voeu': '' }); let muse = false;
  const clear = (): void => { muse = false; }, button = (name: string, act: () => void, tag: Record<string, string> = {}): HTMLElement => h('button', { class: 'ink', type: 'button', onclick: act, ...tag }, name);
  return {
    el, clear,
    paint(hero) {
      const on = wornVow(p, hero), fruit = wornFruit(p, hero), left = still || on ? [] : vowsLeft(p, hero), rest = still ? [] : fruitsOf(p, hero).filter((id) => id !== fruit); el.hidden = !on && !fruit && !left.length; el.dataset['due'] = muse || (left.length && !fruit) ? '1' : ''; if (el.hidden) return;
      const swear = (id: VowId | null): void => { if (env.progress.setVow(hero, id)) { clear(); again('[data-voeu] button'); } }, bear = (id: VowId): void => { if (env.progress.setFruit(hero, id)) again('[data-voeu] button'); };
      const ripe = fruit ? [h('strong', null, `${VOW_TEXT.fruit} : ${VOWS[fruit].fruit}`), h('span', null, VOWS[fruit].text), h('span', { class: 'ar-cost' }, VOWS[fruit].cost), rest.length ? h('span', null, VOW_TEXT.other) : '', ...rest.map((id) => button(VOWS[id].fruit, () => bear(id), { 'data-fruit': id }))] : [];
      const now = on ? [h('strong', null, `${VOW_TEXT.title} : ${VOWS[on].name}`), h('span', null, VOWS[on].ask), h('span', null, VOW_TEXT.so[vowNights(p, hero)] ?? ''), still ? '' : button(VOW_TEXT.drop, () => swear(null), { 'data-swear': '' })]
        : !left.length ? [] : [h('strong', null, VOW_TEXT.offer), muse ? h('span', null, VOW_TEXT.rule) : h('span', null, VOW_TEXT.goal), button(muse ? VOW_TEXT.leave : VOW_TEXT.think, () => { muse = !muse; again('[data-voeu] button'); }, { 'aria-expanded': String(muse) }),
          ...(muse ? left : []).map((id) => h('span', { class: 'ar-way' }, button(VOWS[id].name, () => swear(id), { 'data-swear': id }), ' ', VOWS[id].text, ' ', h('span', { class: 'ar-cost' }, VOWS[id].cost)))];
      el.replaceChildren(...now, ...ripe);
    },
  };
}
