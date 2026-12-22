import type { ReportData, ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { clock, h, num } from '../dom';
import { NIGHT_TEXTS } from '../names';

const EMPTY: ReportData = { won: false, night: 1, time: 0, kills: 0, level: 1, gold: 0, record: false };

/** Un avis manqué reste au clou tant que la nuit n'est pas tenue : la récompense est encore à prendre. */
const pledge = (won: boolean, c: { done: boolean; gold: number }): [string, string?] => (c.done ? ['Tenu', `+${num(c.gold)} or`] : won ? ['Manqué'] : ['Toujours au clou', `${num(c.gold)} or si la nuit est tenue`]);

export function reportScreen(env: ScreenEnv, data: unknown): ScreenView {
  const r: ReportData = isObj(data) ? { ...EMPTY, ...(data as Partial<ReportData>) } : EMPTY;
  const name = NIGHT_TEXTS[r.night - 1]?.name ?? '';
  const row = (what: string, val: string, extra?: string) => h('div', { class: 'entry' }, h('dt', null, what), h('dd', null, val, extra ? h('em', null, extra) : null));
  const again = h('button', { class: 'ink strong', type: 'button', onclick: () => env.actions.startNight(r.night) }, 'Retenter cette nuit');
  const home = h('button', { class: `ink${r.won ? ' strong' : ''}`, type: 'button', onclick: () => env.actions.toVillage() }, 'Rentrer à Val-Tison');
  const last = r.won && r.night >= 5;
  const el = h('section', { class: `scr ledger report ${r.won ? 'won' : 'lost'}`, 'aria-label': 'Bilan de la nuit' },
    h('div', { class: 'page narrow' },
      h('header', { class: 'page-h' },
        h('h1', null, last ? 'La cloche s’est tue' : r.won ? 'Le feu a tenu' : 'Le feu a baissé'),
        h('p', null, `Nuit ${r.night}, ${name}`)),
      h('dl', { class: 'entries' },
        row(r.won ? 'Durée de la nuit' : 'Temps tenu', clock(r.time), r.record ? 'meilleur temps' : undefined),
        row('Sourds abattus', num(r.kills)),
        row('Niveau atteint', String(r.level)),
        row('Or rapporté', num(r.gold)),
        r.contract ? row(`Avis, ${r.contract.text}`, ...pledge(r.won, r.contract)) : null),
      r.hint ? h('p', { class: 'hint' }, r.hint) : null,
      h('div', { class: 'stamp', 'aria-hidden': 'true' }, r.won ? 'Tenue' : 'Perdue'),
      h('footer', { class: 'page-f' }, r.won ? home : again, r.won ? null : home)));
  return { el, focus: r.won ? home : again };
}
