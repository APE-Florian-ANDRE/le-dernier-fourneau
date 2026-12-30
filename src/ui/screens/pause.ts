import type { ScreenEnv, ScreenView } from '../data';
import { gate, h, key } from '../dom';
import { icon } from '../icons';
import { GIFTS, UNIQUES, WEAPONS } from '../names';

/** Sous ce nombre de Sourds abattus, une nuit abandonnée ne compte pas pour les quêtes. */
const REAL_NIGHT_KILLS = 10;

export function pauseScreen(env: ScreenEnv): ScreenView {
  // Nuit déjà tenue : la quitter mène au bilan gagné.
  const { on: inNight, vigil, held, called } = env.night(), drill = env.drill(), inDuel = env.place() === 'arene', mode = inDuel ? env.actions.arena.state().mode : null, online = mode === 'ligne', run = env.progress.run;
  const resume = gate('Reprendre', 'Touche {pause}', () => env.actions.resume());
  const journal = gate('Journal', 'Quêtes de Val-Tison{, touche J|}', () => env.openJournal()), settings = gate('Réglages', 'Image, son et commandes', () => env.openSettings());
  const foes = gate('Carnet des Sourds', 'Relire ses coups, ou en choisir un autre', () => env.openFoes());
  foes.dataset['open'] = 'carnet'; journal.dataset['open'] = 'journal'; settings.dataset['open'] = 'settings';
  const menu = h('nav', { class: 'spine', 'aria-label': 'Menu de pause' }, resume, drill ? foes : !inDuel && journal, !online && gate('Mode photo', 'Se promener dans la scène figée', () => env.actions.photo.start()), settings);
  const wasted = inNight && run.kills < REAL_NIGHT_KILLS && env.progress.quests().some((q) => q.state === 'active') ? ' Moins de dix Sourds abattus : vos quêtes n’avanceront pas.' : '';
  // Quitter une nuit la perd : on demande confirmation sur place.
  const ask = (label: string, what: string, fn: () => void) => {
    const b = gate(label, what, () => {
      if (!inNight && !inDuel) { fn(); return; }
      const no = gate('Rester', inDuel ? 'Le duel continue' : vigil ? 'La veille continue' : 'La nuit continue', () => { yes.replaceWith(b); no.remove(); b.focus(); });
      const yes = inDuel ? gate('Oui, quitter la Fosse', mode === 'entrainement' ? 'L’entraînement ne compte pas' : mode === 'tournoi' ? 'La Coupe s’arrête ici, vos gains restent' : env.actions.arena.state().staked ? 'Le duel est perdu, et votre mise avec' : 'Le duel compte comme perdu', fn) : vigil ? gate('Oui, passer au bilan', wasted ? `La veille s’arrête ici.${wasted}` : 'La veille s’arrête ici', fn) : gate(`${label} et perdre la nuit`, wasted ? `Les cartes prises sont perdues.${wasted}` : 'Les cartes prises sont perdues', fn);
      b.replaceWith(yes, no);
      no.focus();
    });
    return b;
  };
  if (inDuel) menu.append(ask('Quitter le duel', 'Retour au salon de l’arène', () => env.goArena(true)));
  else if (inNight && held && called) menu.append(gate('Voir le bilan', 'La nuit est tenue, mais la moitié de l’or est perdue', () => env.actions.toVillage()));
  else if (inNight && held && !vigil) menu.append(gate('Voir le bilan', 'La nuit est tenue', () => env.actions.toVillage()));
  else if (inNight && vigil) menu.append(ask('Achever la veille', 'Les vagues tenues sont payées dès la troisième', () => env.actions.toVillage()));
  else if (inNight) menu.append(ask('Rentrer à Val-Tison', 'À pied, en abandonnant cette nuit', () => env.actions.walkHome()));
  else if (drill) menu.append(...(drill.night ? [gate('Retenter la nuit', 'L’exercice s’arrête', () => env.actions.startNight(drill.night!))] : []), gate('Rentrer à Val-Tison', 'À pied, l’exercice s’arrête', () => env.actions.walkHome()));
  else if (env.road()) menu.append(gate('Rentrer à Val-Tison', 'Sans refaire la route', () => env.actions.rescue()), ask('Revenir au titre', 'La partie est sauvegardée', () => env.actions.toTitle()));
  else menu.append(ask('Revenir au titre', 'La partie est sauvegardée', () => env.actions.toTitle()));
  const pledge = inNight ? env.progress.pledge?.() : null;
  const gear = inNight && h('div', { class: 'pause-kit' }, h('h2', null, `Niveau ${run.level}`),
    h('ul', null,
      ...run.weapons.map((w) => h('li', null, icon(w.unique ?? w.id), h('span', null, w.unique ? UNIQUES[w.unique] : WEAPONS[w.id]), h('small', null, `niveau ${w.level}`))),
      ...run.gifts.map((g) => h('li', null, icon(g.id), h('span', null, GIFTS[g.id]), h('small', null, `niveau ${g.level}`)))));
  const el = h('section', { class: 'scr veil pause', 'aria-label': 'Pause' },
    h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Pause'), menu, pledge ? h('p', { class: 'gate-s' }, pledge) : null, online ? h('p', { class: 'pause-live' }, 'En ligne, le combat ne s’arrête pas pendant la pause.') : null), gear),
    h('p', { class: 'pause-tip' }, key('↑'), key('↓'), 'pour choisir, ', key('Entrée'), 'pour valider, ', key('Échap'), 'pour reprendre'));
  return { el, focus: resume, onKey(code) {
    if (code === 'Escape') { env.actions.resume(); return true; }
    if (code === 'KeyJ' && !inDuel && !drill) { env.openJournal(); return true; }
    return false;
  } };
}
