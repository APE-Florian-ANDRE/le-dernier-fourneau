/** Arène, écrans et serments : gong, public, issue du duel, rideau. */
import type { Foe } from '../../core/types';
import type { Voice } from '../mix/voices';
import type { Kit } from './kit';

/** Écrans posés sur le jeu ou sans rideau à l'image : ils restent muets, comme à l'écran. */
const QUIET: ReadonlySet<string> = new Set(['play', 'cards', 'dialog', 'anvil', 'launch']);
/** Un beau geste ne fait pas lever le public à chaque seconde. */
const CHEER_GAP = 5;

export function duelCues(k: Kit): { update(dt: number): void; dispose(): void } {
  const { ctx, voices, mix, later } = k, { bus } = ctx, off: (() => void)[] = [];
  let crowd: Voice | null = null, on = false, count = 0, digit = 0, cheer = 0;
  const flat = (n: Parameters<typeof voices.play>[0], gain = 1, delay = 0, rate = 1) => voices.play(n, { gain, delay, rate, prio: 3, spread: 0.02, send: 0.5 });
  const lively = (gain: number): void => { if (on && cheer <= 0) { cheer = CHEER_GAP; voices.play('clameur', { gain, prio: 1, send: 0.9, spread: 0.08 }); } };

  off.push(bus.on('duel:start', () => { on = true; cheer = 0; flat('gong', 0.7, 0, 0.8); mix.duck(0.4, 1, 1.2); }));
  off.push(bus.on('duel:round', (e) => { count = Math.max(0.01, e.in); digit = 0; }));
  off.push(bus.on('duel:go', () => { count = 0; voices.play('gong', { prio: 4, gap: 0, spread: 0.02, send: 0.7 }); lively(0.6); mix.duck(0.35, 0.5, 0.9); }));
  off.push(bus.on('duel:end', ({ winner, final }) => {
    count = 0; cheer = CHEER_GAP;
    if (!final) { voices.play('gong', { prio: 4, gap: 0, gain: 0.8, rate: 1.12, send: 0.7 }); voices.play(winner === 'rival' ? 'soupir' : 'clameur', { gain: 0.7, delay: 0.25, prio: 2, send: 0.9 }); return; }
    mix.duck(0.12, 2.6, 2);
    if (winner === 'me') flat('victoire', 1, 0.35); else flat(winner ? 'defaite' : 'gong', 0.9, 0.35, winner ? 1 : 0.85);
    voices.play(winner === 'rival' ? 'soupir' : 'clameur', { gain: 1, gap: 0, delay: 0.2, prio: 3, send: 0.9 });
  }));
  // Seule une connexion rompue s'entend ; tout le reste se lit.
  off.push(bus.on('duel:net', ({ state }) => { if (on && state === 'coupe') flat('defaite', 0.5, 0, 1.3); }));
  off.push(bus.on('player:hurt', (e) => { if (e.result === 'parried') lively(0.5); }));
  off.push(bus.on('foe:hit', (e) => { if (e.crit && (e.foe as Foe & { duelist?: string }).duelist) lively(0.5); }));

  // Un rang de plus sonne plus grave ; un serment délié ne laisse que l'anneau qui s'ouvre.
  off.push(bus.on('oath:set', ({ rank }) => { voices.play('serment', { bus: 'ui', prio: 3, gap: 0.05, spread: 0.02, gain: rank > 0 ? 1 : 0.55, rate: rank > 0 ? 1.06 - rank * 0.08 : 1.35 }); }));

  /* L'interface n'annonce pas ses écrans sur le bus : le rideau suit l'attribut qu'elle pose déjà sur sa racine. */
  let shown = '';
  const watch = typeof MutationObserver === 'undefined' ? null : new MutationObserver((list) => {
    const next = (list[list.length - 1]?.target as HTMLElement).dataset['screen'] ?? '', was = shown; shown = next;
    if (was && next !== was && !QUIET.has(next) && !QUIET.has(was)) voices.play('rideau', { bus: 'ui', gap: 0.15, pan: -0.5, panTo: 0.5, prio: 2 });
  });
  const root = document.querySelector<HTMLElement>('[data-screen]');
  if (root) { shown = root.dataset['screen'] ?? ''; watch?.observe(root, { attributes: true, attributeFilter: ['data-screen'] }); }

  return {
    update(dt) {
      cheer -= dt;
      let pit = false; try { pit = ctx.level().id === 'arene'; } catch { /* aucun lieu */ }
      if (!pit) { on = false; count = 0; }
      if (pit && on && (!crowd || crowd.done)) crowd = voices.play('rumeur', { hold: Infinity, fadeIn: 1.5, bus: 'ambience', prio: 1, send: 0.4, spread: 0.01 });
      else if (!on && crowd) { voices.stop(crowd, 0.6); crowd = null; }
      if (count <= 0) return;
      const n = Math.ceil(count); count -= dt;
      if (n !== digit) { digit = n; if (n <= 9) flat('marteau_enclume', 0.7, 0, 1); }
    },
    dispose() { for (const f of off) f(); watch?.disconnect(); if (crowd) voices.stop(crowd); later.clear(); },
  };
}
