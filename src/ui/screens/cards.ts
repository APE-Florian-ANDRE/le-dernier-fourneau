import type { Card } from '../../core/types';
import { EMBER } from '../../game/noires';
import { SIGNALS } from '../../game/ordre';
import type { ScreenEnv, ScreenView } from '../data';
import { asCards, digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';

const KIND: Record<Card['kind'], string> = { weapon: 'Arme', gift: 'Don', unique: 'Pièce unique', noire: 'Braise noire' };
/** Délai avant d'accepter un choix : un clic de combat ne doit pas prendre une carte. */
const ARM_MS = 450;

export function cardsScreen(env: ScreenEnv, data: unknown): ScreenView {
  // Une nouvelle main par-dessus la précédente : le délai peut être plus court.
  const again = env.from() === 'cards', guide = env.cardsNote();
  const cards = asCards(data), run = env.progress.run;
  const armedAt = performance.now() + (again ? 120 : ARM_MS);
  let banning = false, done = false;
  const ready = () => !done && performance.now() >= armedAt;

  const choose = (i: number) => {
    const c = cards[i];
    if (!c || !ready()) return;
    // Une pièce unique et une braise noire ne se bannissent pas : l'écran reste ouvert.
    if (banning && (c.kind === 'unique' || c.kind === 'noire')) { setBan(false); return; }
    if (banning) { done = true; env.actions.banish(c); return; }
    done = true;
    plates[i]!.classList.add('taken');
    env.actions.pick(c);
  };
  const level = (c: Card) => (c.kind === 'noire' ? 'Jusqu’à l’aube' : c.kind === 'unique' ? 'Forgée une seule fois' : c.level <= 1 ? (c.kind === 'weapon' ? 'Nouvelle arme' : 'Nouveau don') : `Niveau ${c.level - 1} vers ${c.level}`);
  const plates = cards.map((c, i) =>
    h('button', { class: `plate k-${c.kind}`, type: 'button', style: `--i:${i}`, onclick: () => choose(i) },
      h('span', { class: 'plate-k' }, KIND[c.kind]),
      icon(c.id),
      h('span', { class: 'plate-n' }, c.name),
      h('span', { class: 'plate-l' }, level(c)),
      c.kind !== 'unique' && c.kind !== 'noire' && h('span', { class: 'rivets', 'aria-hidden': 'true' }, ...[1, 2, 3, 4, 5].map((n) => h('i', { class: n < c.level ? 'on' : n === c.level ? 'new' : '' }))),
      h('span', { class: 'plate-t' }, c.text),
      c.signal && h('span', { class: 'plate-w' }, SIGNALS[c.signal].card),
      c.cost && h('span', { class: 'plate-c' }, c.cost),
      c.lastSlot && h('span', { class: 'plate-w' }, c.kind === 'weapon' ? 'Prend votre dernier emplacement d’arme' : 'Prend votre dernier emplacement de don'),
      h('span', { class: 'plate-key' }, key(String(i + 1)), h('span', { class: 'v-take' }, 'Prendre'), h('span', { class: 'v-ban' }, 'Bannir'))));

  const title = h('h1', null, `Niveau ${run.level}`);
  const rest = cards.some((c) => c.kind === 'noire') ? EMBER.hint : 'Prenez une carte. La nuit attend.', line = h('p', { class: 'cards-line', role: 'status' }, rest);
  const setBan = (on: boolean) => {
    if (on && run.banishes <= 0) return;
    banning = on;
    el.classList.toggle('banning', on);
    ban.setAttribute('aria-pressed', String(on));
    line.textContent = on ? 'Quelle carte ne doit plus revenir cette nuit ?' : rest;
  };
  const doReroll = () => { if (ready() && run.rerolls > 0) { done = true; env.actions.reroll(); } };
  const reroll = h('button', { class: 'iron', type: 'button', disabled: run.rerolls <= 0, onclick: doReroll }, key('R'), `Relancer (reste ${run.rerolls})`);
  const ban = h('button', { class: 'iron', type: 'button', 'aria-pressed': 'false', disabled: run.banishes <= 0, onclick: () => { if (ready()) setBan(!banning); } }, key('B'), `Bannir (reste ${run.banishes})`);
  const none = cards.length === 0 && h('button', { class: 'iron', type: 'button', onclick: () => env.actions.resume() }, 'Tout est au maximum : reprendre le combat');
  const el = h('section', { class: `scr veil cards${again ? ' again' : ''}`, 'aria-label': 'Choix de carte' },
    h('header', null, title, line),
    guide && h('p', { class: 'cards-guide' }, guide),
    h('div', { class: 'plates' }, ...plates, none),
    h('footer', null, reroll, ban));
  return {
    el, focus: plates[0] ?? (none || null),
    onKey(code) {
      const i = digit(code);
      if (i >= 0) { choose(i); return true; }
      if (code === 'KeyR') { doReroll(); return true; }
      if (code === 'KeyB') { if (ready()) setBan(!banning); return true; }
      if (code === 'Escape' && banning) { setBan(false); return true; }
      return false;
    },
  };
}
