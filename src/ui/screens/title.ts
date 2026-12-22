import type { ScreenEnv, ScreenView } from '../data';
import { h } from '../dom';
import { createLogo } from '../logo';

export function titleScreen(env: ScreenEnv): ScreenView {
  const p = env.progress.profile;
  const started = p.nightsWon > 0 || p.gold > 0 || p.gear.length > 0 || Object.keys(p.upgrades).length > 0;
  const gate = (label: string, sub: string, fn: () => void) =>
    h('button', { class: 'gate', type: 'button', onclick: fn }, h('span', { class: 'gate-l' }, label), h('span', { class: 'gate-s' }, sub));
  const village = gate('Reprendre à Val-Tison', p.nightsWon >= 5 ? 'Les cinq nuits sont tenues' : `Prochaine nuit : la ${p.nightsWon + 1}e`.replace('1e', '1re'), () => env.actions.toVillage());
  const fresh = gate(started ? 'Choisir un autre héros' : 'Tenir la première nuit', started ? 'Puis repartir pour une nuit' : 'Choisissez qui garde le feu', () => env.actions.newGame());
  const settings = gate('Réglages', 'Image, son, souris et commandes', () => env.openSettings());
  const el = h('section', { class: 'scr title', 'aria-label': 'Écran titre' },
    h('div', { class: 'title-in' }, createLogo(),
      h('nav', { class: 'spine', 'aria-label': 'Menu principal' }, started && village, fresh, settings),
      h('p', { class: 'title-foot' }, 'Neuf siècles que la Mère-Fonte brûle. Ils remontent cette nuit pour l’éteindre.')));
  return { el, focus: started ? village : fresh };
}
