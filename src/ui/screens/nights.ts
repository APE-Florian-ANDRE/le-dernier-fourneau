import type { NightsData, ScreenEnv, ScreenView } from '../data';
import { digit, isObj } from '../data';
import { clock, h, key } from '../dom';
import { icon } from '../icons';
import { NIGHT_TEXTS } from '../names';

export function nightsScreen(env: ScreenEnv, data: unknown): ScreenView {
  const p = env.progress.profile;
  const given = isObj(data) ? (data as NightsData).nights : undefined;
  const ready = isObj(data) ? ((data as NightsData).ready ?? []) : [];
  const open = (n: number) => n <= p.nightsWon + 1;
  const start = (n: number) => { if (open(n)) env.actions.startNight(n); };
  const rows = NIGHT_TEXTS.map((t) => {
    const g = given?.find((x) => x.index === t.n);
    const best = p.best[t.n], won = t.n <= p.nightsWon, ok = open(t.n);
    const state = won ? (best ? `Tenue en ${clock(best)}` : 'Tenue') : ok ? 'À tenir' : `Tenez d’abord la nuit ${t.n - 1}`;
    return h('button', { class: `night${won ? ' won' : ''}${ok ? '' : ' locked'}`, type: 'button', 'aria-disabled': ok ? undefined : 'true', onclick: () => start(t.n) },
      h('span', { class: 'night-n' }, ok ? key(String(t.n)) : icon('lock')),
      h('span', { class: 'night-t' }, h('strong', null, g?.name ?? t.name), h('span', null, ok ? (g?.intro ?? t.text) : 'Page encore scellée.')),
      h('span', { class: 'night-w' }, ok ? t.waves : '', h('br', null), ok ? t.foe : ''),
      h('span', { class: 'night-s' }, won && icon('check'), state));
  });
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Choix de la nuit' },
    h('div', { class: 'page' },
      h('header', { class: 'page-h' }, h('h1', null, 'Registre des nuits'), h('p', null, 'Tenir jusqu’à l’aube ouvre la page suivante.')),
      h('div', { class: 'nights' }, ...rows),
      ready.length ? h('p', { class: 'ready' }, h('strong', null, 'Prêt pour cette nuit : '), ready.join(' ; '), '.') : null,
      h('footer', { class: 'page-f' }, h('button', { class: 'ink', type: 'button', onclick: () => env.actions.closePanel() }, 'Refermer le registre', key('Échap')))));
  return {
    el, focus: rows[Math.min(rows.length - 1, p.nightsWon)],
    onKey(code) {
      const n = digit(code);
      if (n >= 0 && n < rows.length) { rows[n]!.focus(); start(n + 1); return true; }
      if (code === 'Escape') { env.actions.closePanel(); return true; }
      return false;
    },
  };
}
