/** La lettre sous les pierres : une fois un autre hiver commencé, celui d'avant écrit au suivant. Refaire le même chemin, ou faire autrement : trois choix tenus dans ce sens laissent leur trait. Texte et données, sans rien écrire. */
import type { TaleLine, TraitId } from '../core/types';
import { CHOICE_IDS, type ChoiceId, type Chosen } from './choices';

/** `way` : 0 refaire, 1 faire autrement. */
export interface Pact { way: 0 | 1; kept?: true }
/** Choix à tenir dans le sens promis. */
export const PACT_NEED = 3;
export const PACT_TRAIT: readonly [TraitId, TraitId] = ['memes_pas', 'chemin_neuf'];
/** Ce que l'on avait choisi, écrit de sa main. */
export const RECALL: Readonly<Record<ChoiceId, readonly [string, string]>> = {
  maud_4: ['L’enclume de Maud, je l’ai laissée à sa forge.', 'L’enclume de Maud, je l’ai fait porter sur la place.'],
  maud_6: ['La poche d’Ysaure, je l’ai laissée à Maud, pour qu’elle verse encore.', 'La poche d’Ysaure, je l’ai voulue sur la place, pleine de braise.'],
  anselin_4: ['Les masques sans nom, je les ai fait pendre au portail.', 'Les masques sans nom, je les ai fait mettre en terre.'],
  lise_2: ['L’huile de Lise, je l’ai donnée au feu de guet.', 'L’huile de Lise, je l’ai donnée aux lanternes du chemin.'],
  glas: ['La grande cloche, je l’ai gardée ici.', 'La grande cloche, je l’ai rendue au fond.'],
  odile_1: ['Le pain d’Odile, je l’ai voulu près du foyer.', 'Le pain d’Odile, je l’ai voulu au portail, pour ceux d’en bas.'],
  tobin_2: ['À Tobin, j’ai dit de nouer le ruban.', 'À Tobin, j’ai dit de réparer le wagonnet.'],
};
export const LETTER = {
  who: 'Sous les pierres', news: 'Quelqu’un a glissé une lettre sous les pierres des autres hivers. Allez voir.',
  open: 'Une lettre pliée en quatre. C’est votre écriture.', ask: 'Je ne sais pas si c’était le bon chemin. Je sais que c’était le mien.',
  answers: ['Refaire le même chemin', 'Faire autrement', 'La remettre sous les pierres'],
  said: ['Vous la gardez sur vous. Trois choix, les mêmes qu’alors, et vous saurez pourquoi vous les aviez faits.', 'Vous la gardez sur vous. Trois choix, à l’inverse d’alors, et ce chemin sera un autre.'],
  goal: ['Refaire trois choix de l’autre hiver.', 'Faire trois choix à l’inverse de l’autre hiver.'],
  kept: ['Trois fois, vous avez répondu la même chose, et cette fois vous saviez.', 'Trois fois, vous avez répondu autre chose qu’alors. La lettre ne parle plus de vous.'],
  lost: 'Vous avez répondu autrement que vous ne l’aviez promis. La lettre est retournée sous les pierres.',
} as const;

/** Choix tranchés les deux hivers, et ceux qui restent à trancher. */
export function tally(before: Chosen, now: Chosen, way: 0 | 1): { held: number; left: ChoiceId[] } {
  let held = 0; const left: ChoiceId[] = [];
  for (const id of CHOICE_IDS) { const a = before[id], b = now[id]; if (a === undefined) continue; if (b === undefined) left.push(id); else if ((a === b) === (way === 0)) held++; }
  return { held, left };
}
/** La lettre n'a de sens que si les trois choix sont encore devant. */
export const letterDue = (before: Chosen | undefined, now: Chosen, pact: Pact | undefined): before is Chosen => !!before && !pact && tally(before, now, 0).left.length >= PACT_NEED;
export const letterText = (before: Chosen, now: Chosen): string => [LETTER.open, ...tally(before, now, 0).left.slice(0, PACT_NEED).map((id) => RECALL[id][before[id]!]), LETTER.ask].join('\n');
/** Vrai quand la promesse vient d'être tenue. */
export const pactKept = (before: Chosen | undefined, now: Chosen, pact: Pact | undefined): boolean => !!before && !!pact && !pact.kept && tally(before, now, pact.way).held >= PACT_NEED;
export function pactLine(before: Chosen | undefined, now: Chosen, pact: Pact | undefined): TaleLine | null {
  if (!pact || !before) return null; const title = 'La lettre sous les pierres'; if (pact.kept) return { title, text: LETTER.kept[pact.way], state: 'unique' };
  const { held, left } = tally(before, now, pact.way); if (held + left.length < PACT_NEED) return { title, text: LETTER.lost, state: 'manquee' };
  return { title, text: [LETTER.goal[pact.way], `${held} sur ${PACT_NEED}.`].join(' '), state: 'encours' };
}
export const cleanPact = (v: unknown): Pact | undefined => { const { way, kept } = (typeof v === 'object' && v !== null ? v : {}) as { way?: unknown; kept?: unknown }; return way === 0 || way === 1 ? { way, ...(kept === true && { kept }) } : undefined; };
