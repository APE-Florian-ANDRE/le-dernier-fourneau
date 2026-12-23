/** Connexion perdue : ce qui s'est passé, réessayer, ou jouer sans réseau. */
import type { OfflineData, ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { gate, h } from '../dom';
import { FAULTS } from './arena';

const WHY = { serveur: 'Le serveur ne répond pas. Vérifiez son adresse et votre connexion.', coupure: 'La liaison avec le serveur s’est coupée pendant le duel.', absence: 'L’adversaire ne donne plus signe de vie.' } as const;

export function offlineScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = (isObj(data) ? data : {}) as OfflineData, { arena } = env.actions, why = d.why ?? 'coupure';
  let left = d.left ?? 0, shown = -1, sent = false;
  const time = h('p', { class: 'of-time' });
  const again = gate('Réessayer', arena.state().code ? 'Revenir au même salon' : 'Rappeler le serveur', () => {
    if (sent) return;
    sent = true; again.setAttribute('aria-disabled', 'true'); time.textContent = 'On rappelle le serveur.';
    if (d.retry) d.retry(); else arena.online(arena.state().code);
  });
  const lounge = gate('Retour au salon', 'Champions et entraînement se passent de réseau', () => env.goArena(true));
  const el = h('section', { class: 'scr veil pause', role: 'alert', 'aria-label': 'Connexion perdue' },
    h('div', { class: 'pause-in' }, h('div', null, h('h1', null, 'Connexion perdue'), h('p', { class: 'of-why' }, why in WHY ? WHY[why as keyof typeof WHY] : FAULTS[why as keyof typeof FAULTS] ?? WHY.coupure), time,
      h('nav', { class: 'spine' }, left > 0 ? null : again, lounge, gate('Rentrer à Val-Tison', 'Quitter la Fosse', () => { if (env.place() === 'arene') arena.leave(); else env.actions.closePanel(); })))));
  return {
    el, focus: left > 0 ? lounge : again,
    update(dt) {
      if (left <= 0) return;
      left = Math.max(0, left - dt);
      const n = Math.ceil(left); if (n === shown) return; shown = n;
      time.textContent = n ? `Le jeu essaie de reprendre. ${n} s avant la fin du duel.` : 'Le délai est passé.';
    },
    onKey(code) { if (code === 'Escape') { env.goArena(true); return true; } return false; },
  };
}
