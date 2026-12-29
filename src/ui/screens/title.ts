import type { ScreenEnv, ScreenView } from '../data';
import { gate, h } from '../dom';
import { createLogo } from '../logo';
import { heroOf, VIGIL } from '../names';

export function titleScreen(env: ScreenEnv): ScreenView {
  const p = env.progress.profile, { actions } = env;
  const started = p.nightsWon > 0 || p.gold > 0 || p.gear.length > 0 || Object.keys(p.upgrades).length > 0
    || p.arena.won + p.arena.lost > 0 || p.arena.beaten.length > 0 || Object.values(p.quests).some((q) => !!q && (q.accepted || q.step > 0));
  const next = p.nightsWon >= 5 ? (p.bestVigil ? `${VIGIL.name}, ${p.bestVigil} vagues au mieux` : 'les cinq nuits sont tenues') : `${p.nightsWon ? `${p.nightsWon + 1}e` : '1re'} nuit à tenir`;
  const village = gate('Reprendre à Val-Tison', [heroOf(p.hero).name.split(' ')[0], env.progress.legend()?.name, next].filter(Boolean).join(', '), () => actions.toVillage());
  const fresh = gate(started ? 'Choisir un autre héros' : 'Commencer', started ? 'Puis retour à Val-Tison' : 'Choisissez qui garde le feu', () => actions.newGame());
  const { won, lost } = p.arena;
  const pit = gate('Descendre à l’arène', won + lost ? `Un contre un, ${won} duel${won > 1 ? 's' : ''} gagné${won > 1 ? 's' : ''} sur ${won + lost}` : 'Un contre un, contre l’ordinateur ou en ligne', () => env.goArena());
  /** Entrée secondaire : l'intitulé seul. */
  const lite = (label: string, open: string, fn: () => void): HTMLButtonElement => { const b = h('button', { class: 'gate lite', type: 'button', 'data-open': open, onclick: fn }, h('span', { class: 'gate-l' }, label)); return b; };
  const el = h('section', { class: 'scr title', 'aria-label': 'Écran titre' },
    h('div', { class: 'title-in' }, createLogo(env.from() === 'launch'),
      h('nav', { class: 'spine lite-end', 'aria-label': 'Menu principal' }, started && village, !started && fresh, pit, started && fresh,
        lite('Réglages', 'settings', () => env.openSettings()), lite('Donner votre avis', 'avis', () => env.openFeedback()), lite('Crédits', 'credits', () => env.openCredits()), actions.quit && lite('Quitter le jeu', 'quit', () => actions.quit?.())),
      h('p', { class: 'title-foot' }, 'Neuf siècles que la Mère-Fonte brûle. Ils remontent cette nuit pour l’éteindre.')));
  return { el, focus: started ? village : fresh };
}
