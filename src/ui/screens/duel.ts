/** Bilan d'un duel : issue, score, gain, revanche. En Coupe : trempe au choix, puis combat suivant. */
import type { DuelReport } from '../../core/duel';
import type { ScreenEnv, ScreenView } from '../data';
import { REVANCHE } from '../../game/revanche';
import { digit, isObj } from '../data';
import { clock, h, key, num } from '../dom';
import { icon } from '../icons';

const WHY: Record<DuelReport['why'], [won: string, lost: string]> = {
  score: ['', ''], abandon: ['L’adversaire a quitté la Fosse.', 'Vous avez quitté la Fosse.'],
  absence: ['L’adversaire n’est pas revenu à temps.', 'Votre absence a trop duré.'], coupure: ['La liaison s’est coupée avant la fin.', 'La liaison s’est coupée avant la fin.'],
};

const ARM_MS = 450;

export function duelScreen(env: ScreenEnv, data: unknown): ScreenView {
  const { arena } = env.actions, r = (isObj(data) && Array.isArray(data['score']) ? (data as unknown as DuelReport) : arena.last()) ?? null;
  const cup = r?.cup, offer = cup?.offer ?? [];
  // Un champion battu ouvre le rang suivant : on y va sans repasser par le village.
  const rivals = r?.won && r.mode !== 'ligne' && !cup ? arena.rivals() : [], next = rivals.some((x) => x.beaten && x.name === r?.rival) ? rivals.find((x) => x.open && !x.beaten) : undefined;
  const onward = next && h('button', { class: 'ink strong', type: 'button', onclick: () => arena.fight(next.id) }, `Affronter ${next.name}`, key('N'));
  const out = h('button', { class: `ink${r?.rematch || onward || offer.length ? '' : ' strong'}`, type: 'button', onclick: () => quit(() => env.goArena(true)) }, offer.length ? 'Quitter la Coupe' : 'Retour au salon');
  const home = h('button', { class: 'ink', type: 'button', onclick: () => quit(() => arena.leave()) }, 'Rentrer à Val-Tison', key('Échap'));
  const wait = h('p', { class: 'dl-wait', role: 'status' });
  let sent = false, warned = false;
  // Un clic de combat ne doit pas choisir une trempe, ni une touche de trop finir la Coupe.
  const armedAt = performance.now() + (offer.length ? ARM_MS : 0);
  const quit = (go: () => void): void => {
    if (offer.length && !warned) { warned = true; wait.textContent = 'Partir met fin à la Coupe. Recommencez pour confirmer.'; return; }
    go();
  };
  const take = (i: number): void => {
    const t = offer[i]; if (!t || sent || performance.now() < armedAt) return;
    sent = true; arena.temper(t.id);
  };
  const picks = offer.map((t, i) => h('button', { class: 'temper', type: 'button', onclick: () => take(i) }, h('strong', null, key(String(i + 1)), t.name), h('span', null, t.good), h('small', null, t.bad)));
  const again = (): void => {
    if (!r?.rematch || sent) return;
    // En ligne, l'autre doit accepter ; contre l'ordinateur, le duel repart aussitôt.
    if (r.mode === 'ligne') { sent = true; more.setAttribute('aria-disabled', 'true'); wait.textContent = `Revanche proposée. On attend la réponse de ${r.rival}.`; }
    arena.rematch();
  };
  const more = h('button', { class: `ink${onward ? '' : ' strong'}`, type: 'button', onclick: again }, 'Revanche', key('R'));
  const film = r?.film ? h('button', { class: 'ink', type: 'button', onclick: () => arena.replay.open() }, 'Revoir le duel', key('V')) : null;
  const row = (what: string, val: string): HTMLElement => h('div', { class: 'entry' }, h('dt', null, what), h('dd', null, val));
  const title = cup?.over === 'gagnee' ? 'La Coupe est à vous' : cup?.over === 'perdue' ? 'La Coupe s’arrête là' : !r || r.won === null ? 'Personne ne l’emporte' : r.won ? 'La Fosse est à vous' : 'La Fosse l’emporte';
  const why = !r ? '' : r.why === 'score' && r.mode === 'ligne' && !r.rematch ? 'L’adversaire est parti : pas de revanche.' : WHY[r.why][r.won === false ? 1 : 0];
  const el = h('section', { class: `scr ledger report ${r?.won ? 'won' : 'lost'}`, 'aria-label': 'Bilan du duel' },
    h('div', { class: 'page narrow' },
      h('header', { class: 'page-h' }, h('h1', null, title), h('p', null, r ? `${cup ? `Coupe des Braises, combat ${cup.bout} sur ${cup.of},` : r.mode === 'entrainement' ? 'Entraînement' : 'Duel'} contre ${r.rival}` : '')),
      r && h('dl', { class: cup ? 'entries re-tight' : 'entries' }, row('Manches', `${r.score[0]} à ${r.score[1]}`), row('Durée du combat', clock(r.time)), row('Coups portés', num(r.hits)), row('Parades', num(r.parries))),
      why ? h('p', { class: 'hint' }, why) : null,
      r?.reward ? h('div', { class: 're-open' }, icon('coin'), h('p', null, h('strong', null, 'Gain : '), r.reward)) : null,
      r?.stake ? h('div', { class: 're-open' }, icon('heat'), h('p', null, h('strong', null, `${r.stake.won ? REVANCHE.won : REVANCHE.lost} : ${r.stake.name}. `), [r.stake.text, r.stake.cost ?? ''].join(' '))) : null,
      r?.staked ? h('p', { class: 'hint' }, REVANCHE.drawn) : null,
      r?.look ? h('div', { class: 're-open' }, icon('heat'), h('p', null, h('strong', null, 'Parure gagnée : '), `${r.look}. À porter depuis le salon.`)) : null,
      cup?.held.length ? h('p', { class: 'hint' }, `Vos trempes : ${cup.held.join(', ')}.`) : null,
      cup && !cup.over && r.won === null ? h('p', { class: 'hint' }, 'Une égalité se rejoue.') : null,
      offer.length ? h('div', { class: 'tempers' }, h('h2', null, `Choisissez une trempe, puis affrontez ${cup?.next ?? 'le suivant'}`), ...picks) : null,
      h('div', { class: 'stamp', 'aria-hidden': 'true' }, !r || r.won === null ? 'Nul' : r.won ? 'Gagné' : 'Perdu'),
      h('footer', { class: 'page-f' }, onward, r?.rematch ? more : null, film, out, home), wait));
  return {
    el, focus: picks[0] ?? onward ?? (r?.rematch ? more : out),
    onKey(code) {
      if (offer[digit(code)]) { take(digit(code)); return true; }
      if (code === 'KeyN' && onward) { onward.click(); return true; }
      if (code === 'KeyV' && film) { film.click(); return true; }
      if (code === 'KeyR' && r?.rematch) { again(); return true; }
      if (code === 'Escape') { quit(() => arena.leave()); return true; }
      return false;
    },
  };
}
