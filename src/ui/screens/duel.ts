/** Bilan d'un duel : issue, score, gain, revanche. */
import type { DuelReport } from '../../core/duel';
import type { ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { clock, h, key, num } from '../dom';
import { icon } from '../icons';

const WHY: Record<DuelReport['why'], [won: string, lost: string]> = {
  score: ['', ''], abandon: ['L’adversaire a quitté la Fosse.', 'Vous avez quitté la Fosse.'],
  absence: ['L’adversaire n’est pas revenu à temps.', 'Votre absence a trop duré.'], coupure: ['La liaison s’est coupée avant la fin.', 'La liaison s’est coupée avant la fin.'],
};

export function duelScreen(env: ScreenEnv, data: unknown): ScreenView {
  const { arena } = env.actions, r = (isObj(data) && Array.isArray(data['score']) ? (data as unknown as DuelReport) : arena.last()) ?? null;
  const out = h('button', { class: `ink${r?.rematch ? '' : ' strong'}`, type: 'button', onclick: () => env.goArena(true) }, 'Retour au salon');
  const home = h('button', { class: 'ink', type: 'button', onclick: () => env.actions.arena.leave() }, 'Rentrer à Val-Tison', key('Échap'));
  const wait = h('p', { class: 'dl-wait', role: 'status' });
  let sent = false;
  const again = (): void => {
    if (!r?.rematch || sent) return;
    // En ligne, l'autre doit accepter ; contre l'ordinateur, le duel repart aussitôt.
    if (r.mode === 'ligne') { sent = true; more.setAttribute('aria-disabled', 'true'); wait.textContent = `Revanche proposée. On attend la réponse de ${r.rival}.`; }
    arena.rematch();
  };
  const more = h('button', { class: 'ink strong', type: 'button', onclick: again }, 'Revanche', key('R'));
  const row = (what: string, val: string): HTMLElement => h('div', { class: 'entry' }, h('dt', null, what), h('dd', null, val));
  const title = !r || r.won === null ? 'Personne ne l’emporte' : r.won ? 'La Fosse est à vous' : 'La Fosse garde le dernier mot';
  const why = r ? WHY[r.why][r.won === false ? 1 : 0] : '';
  const el = h('section', { class: `scr ledger report ${r?.won ? 'won' : 'lost'}`, 'aria-label': 'Bilan du duel' },
    h('div', { class: 'page narrow' },
      h('header', { class: 'page-h' }, h('h1', null, title), h('p', null, r ? `${r.mode === 'entrainement' ? 'Entraînement' : 'Duel'} contre ${r.rival}` : '')),
      r && h('dl', { class: 'entries' }, row('Manches', `${r.score[0]} à ${r.score[1]}`), row('Durée du combat', clock(r.time)), row('Coups portés', num(r.hits)), row('Parades', num(r.parries))),
      why ? h('p', { class: 'hint' }, why) : null,
      r?.reward ? h('div', { class: 're-open' }, icon('coin'), h('p', null, h('strong', null, 'Gain : '), r.reward)) : null,
      h('div', { class: 'stamp', 'aria-hidden': 'true' }, !r || r.won === null ? 'Nul' : r.won ? 'Gagné' : 'Perdu'),
      h('footer', { class: 'page-f' }, r?.rematch ? more : null, out, home), wait));
  return {
    el, focus: r?.rematch ? more : out,
    onKey(code) {
      if (code === 'KeyR' && r?.rematch) { again(); return true; }
      if (code === 'Escape') { env.actions.arena.leave(); return true; }
      return false;
    },
  };
}
