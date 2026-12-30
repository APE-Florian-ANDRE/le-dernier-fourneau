/** Ligne « alliage » de la maîtrise : deux habitudes à choisir l'une après l'autre, et ce que donnerait chaque paire. */
import type { AlloyPart, HeroId } from '../../core/types';
import { ALLOY_PARTS, ALLOY_TEXT, alloyCard, canAlloy, ownAlloy, partsOn, wornAlloy } from '../../game/alliage';
import type { ScreenEnv } from '../data';
import { h } from '../dom';

export function alloyLine(env: ScreenEnv, still: boolean, again: (sel: string) => void): { el: HTMLElement; clear(): void; paint(hero: HeroId): void } {
  const p = env.progress.profile, el = h('p', { class: 'ar-fold', 'data-alliage': '' }); let muse = false, first: AlloyPart | null = null;
  const clear = (): void => { muse = false; first = null; }, button = (name: string, act: () => void, tag: Record<string, string> = {}): HTMLElement => h('button', { class: 'ink', type: 'button', onclick: act, ...tag }, name);
  return {
    el, clear,
    paint(hero) {
      const own = ownAlloy(p, hero), able = !still && canAlloy(p, hero); el.hidden = !own && !able; el.dataset['due'] = muse || (able && !own) ? '1' : ''; if (el.hidden) return;
      const parts = partsOn(p, hero), toggle = (): void => { muse = !muse; first = null; again('[data-alliage] button'); };
      const pick = (id: AlloyPart): void => { first = id; again('[data-alliage] [data-part]'); }, mix = (b: AlloyPart): void => { const a = first; if (a && env.progress.setAlloy(hero, { a, b })) { clear(); again('[data-alliage] button'); } };
      const c = own && alloyCard(own), head = c ? [h('strong', null, `${ALLOY_TEXT.title} : ${c.name}`), h('span', null, `${c.pair[0]} · ${c.pair[1]}`), h('span', null, c.text), h('span', { class: 'ar-cost' }, wornAlloy(p, hero) ? c.cost : ALLOY_TEXT.asleep)] : [h('strong', null, ALLOY_TEXT.offer), first === null ? h('span', null, ALLOY_TEXT.rule) : ''];
      const ways = !muse ? [] : first === null ? [h('span', { class: 'ar-way' }, ALLOY_TEXT.first, ' ', ...parts.flatMap((id) => [button(ALLOY_PARTS[id].name, () => pick(id), { 'data-part': id }), ' ']))]
        : [h('span', { class: 'ar-way' }, ALLOY_TEXT.first, ' ', h('strong', null, ALLOY_PARTS[first].name), ' ', ALLOY_TEXT.then), ...parts.filter((id) => id !== first).map((id) => { const k = alloyCard({ a: first!, b: id }); return h('span', { class: 'ar-way' }, button(ALLOY_PARTS[id].name, () => mix(id), { 'data-part': id }), ' ', h('strong', null, k.name), ' ', k.text, ' ', h('span', { class: 'ar-cost' }, k.cost)); })];
      el.replaceChildren(...head, able ? button(muse ? ALLOY_TEXT.leave : own ? ALLOY_TEXT.other : ALLOY_TEXT.think, toggle, { 'aria-expanded': String(muse) }) : '', own && !still && !muse ? button('S’en défaire', () => { if (env.progress.setAlloy(hero, null)) { clear(); again('[data-alliage] button'); } }, { 'data-unmix': '' }) : '', ...ways);
    },
  };
}
