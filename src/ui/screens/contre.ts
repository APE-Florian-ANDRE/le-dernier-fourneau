/** Ligne « contre » de la maîtrise : ce que le héros sait répondre, à qui, et le seul contre qu'il garde. */
import type { CounterId, HeroId } from '../../core/types';
import { COUNTER_TEXT, COUNTER_WAYS, countersLeft, foeName, readCounter, wornCounter } from '../../game/contre';
import type { ScreenEnv } from '../data';
import { h } from '../dom';

export function counterLine(env: ScreenEnv, still: boolean, again: (sel: string) => void): { el: HTMLElement; clear(): void; paint(hero: HeroId): void } {
  const p = env.progress.profile, el = h('p', { class: 'ar-fold', 'data-contre': '' }); let muse = false;
  const clear = (): void => { muse = false; }, button = (name: string, act: () => void, tag: Record<string, string> = {}): HTMLElement => h('button', { class: 'ink', type: 'button', onclick: act, ...tag }, name);
  const name = (id: CounterId): string => { const c = readCounter(id)!; return `${foeName(c.kind)} · ${COUNTER_WAYS[c.way].name}`; }, card = (id: CounterId) => COUNTER_WAYS[readCounter(id)!.way];
  return {
    el, clear,
    paint(hero) {
      const on = wornCounter(p, hero), left = still ? [] : countersLeft(p, hero); el.hidden = !on && !left.length; el.dataset['due'] = muse || (left.length && !on) ? '1' : ''; if (el.hidden) return;
      const take = (id: CounterId | null): void => { if (env.progress.setCounter(hero, id)) { clear(); again('[data-contre] button'); } };
      const now = on ? [h('strong', null, `${COUNTER_TEXT.title} : ${name(on)}`), h('span', null, card(on).text), h('span', { class: 'ar-cost' }, COUNTER_TEXT.cost), still ? '' : button(COUNTER_TEXT.drop, () => take(null), { 'data-counter': '' })] : [h('strong', null, COUNTER_TEXT.offer)];
      const more = !left.length ? [] : [muse ? h('span', null, COUNTER_TEXT.rule) : '', muse && !on ? h('span', { class: 'ar-cost' }, COUNTER_TEXT.cost) : '', button(muse ? COUNTER_TEXT.leave : on ? COUNTER_TEXT.other : COUNTER_TEXT.think, () => { muse = !muse; again('[data-contre] button'); }, { 'aria-expanded': String(muse) }),
        ...(muse ? left : []).map((id) => h('span', { class: 'ar-way' }, button(name(id), () => take(id), { 'data-counter': id }), ' ', card(id).from, ' ', card(id).text))];
      el.replaceChildren(...now, ...more);
    },
  };
}
