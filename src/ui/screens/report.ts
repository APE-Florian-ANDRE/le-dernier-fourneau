import type { ReportData, ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { clock, h, num } from '../dom';
import { icon } from '../icons';
import { nightName } from '../names';

const EMPTY: ReportData = { won: false, night: 1, time: 0, kills: 0, level: 1, gold: 0, record: false };

const OPENED: Record<NonNullable<ReportData['opened']>[number], [string, string?]> = {
  serments: ['Nouveau au registre : les serments.', ' Des nuits plus dures, contre plus d’or et des éclats.'],
  veille: ['Nouveau au registre : la veille sans fin.'],
};

/** Un avis manqué reste au clou tant que la nuit n'est pas tenue : la récompense est encore à prendre. */
const pledge = (won: boolean, c: { done: boolean; gold: number }): [string, string?] => (c.done ? ['Tenu', `+${num(c.gold)} or`] : won ? ['Manqué'] : ['Toujours au clou', `${num(c.gold)} or si la nuit est tenue`]);

export function reportScreen(env: ScreenEnv, data: unknown): ScreenView {
  const r: ReportData = isObj(data) ? { ...EMPTY, ...(data as Partial<ReportData>) } : EMPTY;
  const name = nightName(r.night), vigil = r.vigil !== undefined;
  const feats = [r.executions ? `${num(r.executions)} mise${r.executions > 1 ? 's' : ''} à mort` : '', r.bestCombo && r.bestCombo > 1 ? `élan de ${num(r.bestCombo)}` : ''].filter(Boolean).join(', ');
  const row = (what: string, val: string, extra?: string) => h('div', { class: 'entry' }, h('dt', null, what), h('dd', null, val, extra ? h('em', null, extra) : null));
  const again = h('button', { class: 'ink strong', type: 'button', onclick: () => env.actions.startNight(r.night) }, vigil ? 'Veiller encore' : 'Retenter cette nuit');
  const home = h('button', { class: `ink${r.won ? ' strong' : ''}`, type: 'button', onclick: () => env.actions.toVillage() }, 'Rentrer à Val-Tison');
  // Enchaîner sans détour par le village : serments, équipement et toutes les nuits ouvertes sont au registre.
  const book = r.won || vigil ? h('button', { class: 'ink', type: 'button', 'data-open': 'nights', onclick: () => env.openNights() }, 'Ouvrir le registre') : null;
  const news = (r.opened ?? []).flatMap((o) => (OPENED[o] ? [OPENED[o]] : []));
  const last = r.won && r.night === 5;
  const lines = [
    vigil ? row('Vagues tenues', num(r.vigil ?? 0), r.record ? 'meilleure veille' : undefined) : null,
    row(r.won ? 'Durée de la nuit' : 'Temps tenu', clock(r.time), r.record && !vigil ? 'meilleur temps' : undefined),
    row('Sourds abattus', num(r.kills), feats || undefined),
    row('Niveau atteint', String(r.level)),
    row('Or rapporté', num(r.gold)),
    r.shards ? row('Éclats de fonte', num(r.shards)) : null,
    r.heat ? row('Ferveur', num(r.heat), r.heatRecord ? 'nouveau record' : undefined) : null,
    r.contract ? row(`Avis, ${r.contract.text}`, ...pledge(r.won, r.contract)) : null,
  ].filter((x) => x !== null);
  const el = h('section', { class: `scr ledger report ${r.won ? 'won' : 'lost'}`, 'aria-label': 'Bilan de la nuit' },
    h('div', { class: 'page narrow' },
      h('header', { class: 'page-h' },
        h('h1', null, last ? 'La cloche s’est tue' : vigil ? 'La veille s’achève' : r.won ? 'Le feu a tenu' : 'Le feu a baissé'),
        h('p', null, vigil ? name : `Nuit ${r.night}, ${name}`)),
      h('dl', { class: `entries${lines.length > 5 || r.quests?.length ? ' re-tight' : ''}` }, ...lines),
      r.quests?.length ? h('div', { class: 're-quests' }, h('h2', null, 'Quêtes'), h('ul', null, ...r.quests.map((q) => h('li', { class: q.ready ? 're-ready' : '' }, q.ready ? icon('check') : null, h('span', null, q.title), h('b', null, q.ready ? 'à rendre' : `${num(q.count)} sur ${num(q.goal)}`))))) : null,
      r.hint ? h('p', { class: 'hint' }, r.hint) : null,
      h('div', { class: 'stamp', 'aria-hidden': 'true' }, vigil ? 'Veillée' : r.won ? 'Tenue' : 'Perdue'),
      news.length ? h('div', { class: 're-open' }, icon('heat'), h('div', null, ...news.map(([what, why]) => h('p', null, h('strong', null, what), why)))) : null,
      h('footer', { class: 'page-f' }, ...(r.won ? [home, book] : [again, book, home])),
      r.prepared && !r.won ? h('p', { class: 're-kept' }, 'Vos préparatifs tiennent encore si vous repartez aussitôt.') : null));
  return { el, focus: r.won ? home : again };
}
