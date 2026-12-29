/** Table des écrans. Ajouter un écran : son fichier dans screens/, et une ligne ici.
 * Fonction : présent dès le lancement. `later` : chargé en arrière-plan à la première entrée en jeu, ou à l'ouverture s'il manque encore. */
import type { Screen } from '../core/types';
import type { ScreenMake } from './data';
import { dialogScreen } from './screens/dialog';
import { heroScreen } from './screens/hero';
import { launchScreen } from './screens/launch';
import { pauseScreen } from './screens/pause';
import { settingsScreen } from './screens/settings';
import { titleScreen } from './screens/title';

export interface Later { ready: ScreenMake | null; load(): Promise<ScreenMake> }
/** Un chargement manqué s'oublie : la demande suivante recommence. */
export function later(get: () => Promise<ScreenMake>): Later {
  let going: Promise<ScreenMake> | null = null;
  const s: Later = { ready: null, load: () => (going ??= get().then((m) => (s.ready = m), (e: unknown) => { going = null; throw e; })) };
  return s;
}

export const SCREENS: Readonly<Record<Exclude<Screen, 'play'>, ScreenMake | Later>> = {
  launch: launchScreen, title: titleScreen, hero: heroScreen, settings: settingsScreen, pause: pauseScreen, dialog: dialogScreen,
  nights: later(() => import('./screens/nights').then((m) => m.nightsScreen)),
  cards: later(() => import('./screens/cards').then((m) => m.cardsScreen)),
  report: later(() => import('./screens/report').then((m) => m.reportScreen)),
  shop: later(() => import('./screens/shop').then((m) => m.shopScreen)),
  chest: later(() => import('./screens/chest').then((m) => m.chestScreen)),
  anvil: later(() => import('./screens/anvil').then((m) => m.anvilScreen)),
  etabli: later(() => import('./screens/bench').then((m) => m.benchScreen)),
  gear: later(() => import('./screens/gear').then((m) => m.gearScreen)),
  journal: later(() => import('./screens/journal').then((m) => m.journalScreen)),
  carnet: later(() => import('./screens/foebook').then((m) => m.foebookScreen)),
  faits: later(() => import('./screens/feats').then((m) => m.featsScreen)),
  maitrise: later(() => import('./screens/arts').then((m) => m.artsScreen)),
  credits: later(() => import('./screens/credits').then((m) => m.creditsScreen)),
  avis: later(() => import('./screens/feedback').then((m) => m.feedbackScreen)),
  arena: later(() => import('./screens/arena').then((m) => m.arenaScreen)),
  versus: later(() => import('./screens/versus').then((m) => m.versusScreen)),
  duel: later(() => import('./screens/duel').then((m) => m.duelScreen)),
  replay: later(() => import('./screens/replay').then((m) => m.replayScreen)),
  photo: later(() => import('./screens/photo').then((m) => m.photoScreen)),
  offline: later(() => import('./screens/offline').then((m) => m.offlineScreen)),
};

/** Charge un écran, ou tous ceux qui manquent. */
export async function loadScreens(only?: Screen): Promise<void> {
  const list = only && only !== 'play' ? [SCREENS[only]] : Object.values(SCREENS);
  await Promise.all(list.map((s) => ('load' in s ? s.load() : null)));
}
