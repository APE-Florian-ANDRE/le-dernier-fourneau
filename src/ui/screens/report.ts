import type { ReportData, ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { clock, h, num } from '../dom';
import type { NightNotes } from '../../core/types';
import { KINDS } from '../hud/texts';
import { canDrill, pageOf } from '../../game/foebook';
import { LOST } from '../../game/dette';
import { MARKS_LEFT, MEND } from '../../game/cicatrices';
import { EMBER, NOIRES } from '../../game/noires';
import { FLOW_TEXT, FLOWS } from '../../game/elan';
import { END_TEXT, ENDS } from '../../game/fin';
import { STRIKE_TEXT, STRIKES } from '../../game/frappe';
import { SERIE_TEXT, SERIES } from '../../game/serie';
import { BRINK_TEXT, BRINKS } from '../../game/sursaut';
import { WAIT_TEXT, WAITS } from '../../game/attente';
import { CONVICTION_TEXT, CONVICTIONS } from '../../game/conviction';
import { MEAL_TEXT, MEALS } from '../../game/repas';
import { BREATH_TEXT, BREATHS } from '../../game/souffle';
import { COUNTER_TEXT } from '../../game/contre';
import { VOW_TEXT, VOWS } from '../../game/voeu';
import { GAZE_TEXT, GAZES } from '../../game/regard';
import { BORN, BORN_TEXT } from '../../game/inne';
import { KNOT_TEXT, knotCard } from '../../game/noeud';
import { ACCENT_FROM, ACCENT_TEXT, accentCard } from '../../game/accent';
import { APPUI, APPUIS } from '../../game/appui';
import { ORDRE } from '../../game/ordre';
import { WEAPONS } from '../names';
import { PLIS } from '../../game/pli';
import { rememberNight } from '../feedback';
import { icon } from '../icons';
import { DAILY, nightName } from '../names';

const EMPTY: ReportData = { won: false, night: 1, time: 0, kills: 0, level: 1, gold: 0, record: false };

const OPENED: Record<NonNullable<ReportData['opened']>[number], [string, string?]> = {
  expedition: ['Nouveau au registre : l’expédition.', ' Trois feux dans la même nuit, sans rentrer. Cartes et blessures vous suivent.'],
  defi: ['Nouveau au registre : le défi du jour.', ' Une nuit et des serments imposés, les mêmes pour tous, renouvelés chaque jour.'],
  serments: ['Nouveau au registre : les serments.', ' Des nuits plus dures, contre plus d’or et des éclats.'],
  veille: ['Nouveau au registre : la veille sans fin.'],
};

/** Un avis manqué reste au clou tant que la nuit n'est pas tenue : la récompense est encore à prendre. */
const pledge = (won: boolean, c: { done: boolean; gold: number }): [string, string?] => (c.done ? ['Tenu', `+${num(c.gold)} or`] : won ? ['Manqué'] : ['Toujours au clou', `${num(c.gold)} or si la nuit est tenue`]);

/** Carnet : à gauche ce qui a blessé, à droite ce que le héros a arrêté. */
function notebook(n: NightNotes): HTMLElement {
  const worst = Math.max(1, ...n.wounds.map((w) => w.lost)), top = n.wounds.slice(0, 3);
  const did = (what: string, count: number, extra = '') => h('li', null, h('span', null, what), h('b', null, num(count) + extra));
  return h('div', { class: 're-notes' },
    h('div', null, h('h2', null, 'Ce qui vous a blessé'), top.length
      ? h('ul', null, ...top.map((w) => h('li', null, h('span', null, w.kind ? KINDS[w.kind] : 'Autre'), h('i', { 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round((w.lost / worst) * 100)}%` })), h('b', null, `${num(w.lost)} PV`))))
      : h('p', null, 'Rien. Pas une blessure.')),
    h('div', null, h('h2', null, 'Vos défenses'), h('ul', null,
      did('Parades', n.parried), did('Blocages', n.blocked, n.wrongSide ? `, ${num(n.wrongSide)} du mauvais côté` : ''), did('Esquives', n.dodged, n.perfect ? `, ${num(n.perfect)} parfaite${n.perfect > 1 ? 's' : ''}` : ''))));
}

export function reportScreen(env: ScreenEnv, data: unknown): ScreenView {
  const r: ReportData = isObj(data) ? { ...EMPTY, ...(data as Partial<ReportData>) } : EMPTY;
  rememberNight(r, env.progress.profile.hero);
  const name = nightName(r.night), vigil = r.vigil !== undefined;
  const feats = [r.executions ? `${num(r.executions)} mise${r.executions > 1 ? 's' : ''} à mort` : '', r.bestCombo && r.bestCombo > 1 ? `élan de ${num(r.bestCombo)}` : ''].filter(Boolean).join(', ');
  const row = (what: string, val: string, extra?: string) => h('div', { class: 'entry' }, h('dt', null, what), h('dd', null, val, extra ? h('em', null, extra) : null));
  const again = h('button', { class: 'ink strong', type: 'button', onclick: () => env.actions.startNight(r.daily ? DAILY : r.night) }, vigil ? 'Veiller encore' : r.daily ? 'Retenter le défi' : 'Retenter cette nuit');
  const home = h('button', { class: `ink${r.won && !r.onFoot ? ' strong' : ''}`, type: 'button', onclick: () => env.actions.toVillage() }, 'Rentrer à Val-Tison');
  // Nuit tenue : le jour ouvre la grille, et l'on repart à pied.
  const walk = r.onFoot ? h('button', { class: `ink${r.won ? ' strong' : ''}`, type: 'button', onclick: () => env.actions.walkHome() }, 'Redescendre au village') : null;
  const onward = r.won && r.onFoot?.next ? h('button', { class: 'ink strong', type: 'button', onclick: () => env.actions.continueRoad() }, 'Continuer vers le lieu suivant') : null;
  // Enchaîner sans détour par le village : serments, équipement et toutes les nuits ouvertes sont au registre.
  const book = r.won || vigil ? h('button', { class: 'ink', type: 'button', 'data-open': 'nights', onclick: () => env.openNights() }, 'Ouvrir le registre') : null;
  // Perdre dit quoi travailler : l'exercice s'ouvre sur celui qui a fait tomber le héros.
  const foe = !r.won && r.killer && canDrill(env.progress.profile, r.killer) ? r.killer : null;
  const train = foe && h('button', { class: 'ink', type: 'button', onclick: () => env.actions.practice(foe, r.daily ? DAILY : r.night) }, `S’exercer : ${pageOf(foe).name}`);
  const news: [string, ...(string | undefined)[]][] = (r.opened ?? []).flatMap((o) => (OPENED[o] ? [OPENED[o]] : []));
  if (r.dette) news.unshift([...LOST[r.dette === 'prise' ? 'first' : 'again']]);
  if (r.noire) news.unshift([`Braise noire : ${NOIRES[r.noire.id].name}.`, ` ${r.noire.lit ? EMBER.lit : EMBER.out}`]);
  if (r.wound) news.unshift([MARKS_LEFT[r.wound]!, ` ${MEND.where}`]);
  if (r.sac) news.unshift([`${r.sac[0]}.`, ` ${r.sac[1]}`]);
  if (r.rappel) news.unshift([`${r.rappel[0]}.`, ` ${r.rappel[1]}`]);
  if (r.conte) news.unshift([`« ${r.conte} » : la nuit est faite.`, ' Retournez voir, sur le chemin.']);
  if (r.signe) news.unshift([`« ${r.signe} » : la nuit est faite.`, ' Retournez voir, sur le chemin.']);
  if (r.pli) { const f = PLIS[r.pli]; news.unshift([`Pli : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ' On s’en défait dans la maîtrise.']); }
  if (r.accent) { const { hero } = env.progress.profile, a = accentCard(env.progress.profile, hero, r.accent); news.unshift([`${ACCENT_TEXT.title} : ${a.name}.`, ` ${ACCENT_FROM[r.accent]}`, ` ${a.text}`, ` ${a.cost}`, ` ${ACCENT_TEXT.where}`]); }
  if (r.elan) { const f = FLOWS[r.elan]; news.unshift([`${FLOW_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${FLOW_TEXT.where}`]); }
  if (r.frappe) { const f = STRIKES[r.frappe]; news.unshift([`${STRIKE_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${STRIKE_TEXT.where}`]); }
  if (r.fin) { const f = ENDS[r.fin]; news.unshift([`${END_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${END_TEXT.where}`]); }
  if (r.noeud) { const f = knotCard(r.noeud); news.unshift([`${KNOT_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${KNOT_TEXT.where}`]); }
  if (r.inne) { const f = BORN[r.inne]; news.unshift([`${BORN_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${BORN_TEXT.where}`]); }
  if (r.attente) { const f = WAITS[r.attente]; news.unshift([`${WAIT_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${WAIT_TEXT.where}`]); }
  if (r.conviction) { const f = CONVICTIONS[r.conviction]; news.unshift([`${CONVICTION_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${CONVICTION_TEXT.where}`]); }
  if (r.contre) news.unshift([`${COUNTER_TEXT.title}.`, ` ${COUNTER_TEXT.news}`, ` ${COUNTER_TEXT.where}`]);
  if (r.voeu) { const f = VOWS[r.voeu.what]; news.unshift([`${VOW_TEXT.title} : ${f.name}.`, ` ${VOW_TEXT.news[r.voeu.how]}`, ...(r.voeu.how === 'accompli' ? [` ${f.text}`, ` ${f.cost}`] : []), ` ${VOW_TEXT.where}`]); }
  if (r.repas) { const f = MEALS[r.repas]; news.unshift([`${MEAL_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${MEAL_TEXT.where}`]); }
  if (r.souffle) { const f = BREATHS[r.souffle]; news.unshift([`${BREATH_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${BREATH_TEXT.where}`]); }
  if (r.regard) { const f = GAZES[r.regard]; news.unshift([`${GAZE_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${GAZE_TEXT.where}`]); }
  if (r.sursaut) { const f = BRINKS[r.sursaut]; news.unshift([`${BRINK_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${BRINK_TEXT.where}`]); }
  if (r.serie) { const f = SERIES[r.serie]; news.unshift([`${SERIE_TEXT.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${SERIE_TEXT.where}`]); }
  if (r.ordre) news.unshift([`${ORDRE.offer} : ${WEAPONS[r.ordre]}.`, ` ${ORDRE.cost}`, ` ${ORDRE.where}`]);
  if (r.appui) { const f = APPUIS[r.appui]; news.unshift([`${APPUI.title} : ${f.name}.`, ` ${f.from}`, ` ${f.text}`, ` ${f.cost}`, ` ${APPUI.where}`]); }
  if (r.voie) news.unshift([`Voie ouverte : ${r.voie}.`, ' Vous la suivez déjà. Tout se change dans la maîtrise.']);
  const last = r.won && r.night === 5;
  const lines = [
    vigil ? row('Vagues tenues', num(r.vigil ?? 0), r.record ? 'meilleure veille' : undefined) : null,
    r.trip ? row('Feux tenus', `${num(r.trip.held)} sur ${num(r.trip.of)}`) : null,
    row(r.trip ? 'Temps de combat' : r.won ? 'Durée de la nuit' : 'Temps tenu', clock(r.time), r.record && !vigil ? (r.daily ? 'meilleur temps du jour' : 'meilleur temps') : undefined),
    row('Sourds abattus', num(r.kills), feats || undefined),
    row('Niveau atteint', String(r.level)),
    row('Or rapporté', num(r.gold)),
    r.daily ? row('Essais du jour', num(r.daily.tries), r.daily.gold ? `défi tenu : +${num(r.daily.gold)} or` : r.won ? 'gain déjà touché' : `${num(r.daily.waves)} vague${r.daily.waves > 1 ? 's' : ''} tenue${r.daily.waves > 1 ? 's' : ''}`) : null,
    r.shards ? row('Éclats de fonte', num(r.shards)) : null,
    r.heat ? row('Ferveur', num(r.heat), r.heatRecord ? 'nouveau record' : undefined) : null,
    r.feats?.length ? row(r.feats.length > 1 ? 'Faits d’armes' : 'Fait d’armes', r.feats.join(', ')) : null,
    r.contract ? row(`Avis, ${r.contract.text}`, ...pledge(r.won, r.contract)) : null,
  ].filter((x) => x !== null);
  const el = h('section', { class: `scr ledger report ${r.won ? 'won' : 'lost'}`, 'aria-label': 'Bilan de la nuit' },
    h('div', { class: 'page narrow' },
      h('header', { class: 'page-h' },
        h('h1', null, last ? 'La cloche s’est tue' : r.trip && r.won ? 'Trois feux tiennent' : vigil ? 'La veille s’achève' : r.won ? 'Le feu a tenu' : 'Le feu a baissé'),
        h('p', null, vigil || r.trip ? name : r.daily ? `Défi du jour, ${name}` : `Nuit ${r.night}, ${name}`)),
      h('dl', { class: `entries${lines.length > 5 || r.quests?.length || r.notes ? ' re-tight' : ''}${r.quests?.length && r.notes ? ' re-full' : ''}` }, ...lines),
      r.notes ? notebook(r.notes) : null,
      r.quests?.length ? h('div', { class: 're-quests' }, h('h2', null, 'Quêtes'), h('ul', null, ...r.quests.map((q) => h('li', { class: q.ready ? 're-ready' : '' }, q.ready ? icon('check') : null, h('span', null, q.title), h('b', null, q.ready ? 'à rendre' : `${num(q.count)} sur ${num(q.goal)}`))))) : null,
      r.hint ? h('p', { class: 'hint' }, r.hint) : null,
      h('div', { class: 'stamp', 'aria-hidden': 'true' }, vigil ? 'Veillée' : r.won ? 'Tenue' : 'Perdue'),
      news.length ? h('div', { class: 're-open' }, icon('heat'), h('div', null, ...news.map(([what, ...why]) => h('p', null, h('strong', null, what), ...why)))) : null,
      h('footer', { class: 'page-f' }, ...(r.won ? [onward, walk, home, book] : [r.trip ? null : again, train, book, walk ?? home])),
      h('button', { class: 're-say', type: 'button', 'data-open': 'avis', onclick: () => env.openFeedback() }, 'Un mot sur cette nuit ? Donner votre avis'),
      r.prepared && !r.won ? h('p', { class: 're-kept' }, 'Vos préparatifs tiennent encore si vous repartez aussitôt.') : null));
  return { el, focus: r.won || r.trip ? onward ?? walk ?? home : again };
}
