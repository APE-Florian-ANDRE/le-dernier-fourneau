import type { ScreenEnv, ScreenView } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { GIFTS, UNIQUES, WEAPONS } from '../names';

/** Sous ce nombre de Sourds abattus, une nuit abandonnée ne compte pas pour les quêtes. */
const REAL_NIGHT_KILLS = 10;

/** `held` : la nuit est déjà tenue, la quitter mène au bilan gagné. */
export function pauseScreen(env: ScreenEnv, inNight: boolean, vigil = false, held = false): ScreenView {
  const run = env.progress.run;
  const gate = (label: string, sub: string, fn: () => void) =>
    h('button', { class: 'gate', type: 'button', onclick: fn }, h('span', { class: 'gate-l' }, label), h('span', { class: 'gate-s' }, sub));
  const resume = gate('Reprendre', 'Entrée', () => env.actions.resume());
  const journal = gate('Journal', 'Quêtes de Val-Tison, touche J', () => env.openJournal()), settings = gate('Réglages', 'Image, son, souris et commandes', () => env.openSettings());
  journal.dataset['open'] = 'journal'; settings.dataset['open'] = 'settings';
  const menu = h('nav', { class: 'spine', 'aria-label': 'Menu de pause' }, resume, journal, settings);
  const wasted = inNight && run.kills < REAL_NIGHT_KILLS && env.progress.quests().some((q) => q.state === 'active') ? ' Moins de dix Sourds abattus : vos quêtes n’avanceront pas.' : '';
  // Quitter une nuit la perd : on demande confirmation sur place.
  const ask = (label: string, what: string, fn: () => void) => {
    const b = gate(label, what, () => {
      if (!inNight) { fn(); return; }
      const no = gate('Rester', vigil ? 'La veille continue' : 'La nuit continue', () => { yes.replaceWith(b); no.remove(); b.focus(); });
      const yes = vigil ? gate('Oui, passer au bilan', wasted ? `La veille s’arrête ici.${wasted}` : 'La veille s’arrête ici', fn) : gate(`${label} et perdre la nuit`, wasted ? `Les cartes prises sont perdues.${wasted}` : 'Les cartes prises sont perdues', fn);
      b.replaceWith(yes, no);
      no.focus();
    });
    return b;
  };
  if (inNight && held && !vigil) menu.append(gate('Voir le bilan', 'La nuit est tenue', () => env.actions.toVillage()));
  else if (inNight && vigil) menu.append(ask('Achever la veille', 'Les vagues tenues sont payées dès la troisième', () => env.actions.toVillage()));
  else if (inNight) menu.append(ask('Rentrer à Val-Tison', 'Abandonner cette nuit', () => env.actions.toVillage()));
  else menu.append(ask('Revenir au titre', 'La partie est sauvegardée', () => env.actions.toTitle()));
  const pledge = inNight ? env.progress.pledge?.() : null;
  const gear = inNight && h('div', { class: 'pause-kit' }, h('h2', null, `Niveau ${run.level}`),
    h('ul', null,
      ...run.weapons.map((w) => h('li', null, icon(w.unique ?? w.id), h('span', null, w.unique ? UNIQUES[w.unique] : WEAPONS[w.id]), h('small', null, `niveau ${w.level}`))),
      ...run.gifts.map((g) => h('li', null, icon(g.id), h('span', null, GIFTS[g.id]), h('small', null, `niveau ${g.level}`)))));
  const el = h('section', { class: 'scr veil pause', 'aria-label': 'Pause' },
    h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Pause'), menu, pledge ? h('p', { class: 'gate-s' }, pledge) : null), gear),
    h('p', { class: 'pause-tip' }, key('↑'), key('↓'), 'pour choisir, ', key('Entrée'), 'pour valider'));
  return { el, focus: resume, onKey(code) { if (code === 'KeyJ') { env.openJournal(); return true; } return false; } };
}
