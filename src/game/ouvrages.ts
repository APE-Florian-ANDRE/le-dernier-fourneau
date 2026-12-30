/** Les ouvrages : au pied de chaque arène attend du bois monté du village. Sa nuit tenue, on y bâtit une chose, une seule, qui change le lieu pour le reste de la partie. Texte et données ; les nombres sont dans `core/works.ts`. */
import { NIGHT_PLACES } from '../core/route';
import type { Matters, NightPlace, TaleLine } from '../core/types';
import type { WorkWay, Works } from '../core/works';

interface Work { name: string; /** Ce que cela change, et ce que cela coûte dans le combat. */ text: string; need: Partial<Matters>; /** Son nom et son prix, en mots. */ price: string; /** Quand c'est debout. */ done: string }
export const SITE = 'ouvrage';
export const YARD = {
  title: 'Le bois de Brémond', label: 'Regarder le bois de Brémond',
  early: 'Des poutres, des fers, une corde. Brémond a fait monter tout ça du village. On ne bâtit rien ici tant que la nuit n’est pas tenue.',
  ask: 'Il y a là de quoi faire un seul ouvrage. Il restera debout tant que le village tiendra.', later: 'Plus tard',
  short: 'Il vous manque de la matière', shortLine: 'On en ramasse sur le chemin. Le bois, lui, attendra.',
} as const;
export const PLACE_WORKS: Readonly<Record<NightPlace, readonly [Work, Work]>> = {
  forge: [
    { name: 'Des contrepoids', text: 'La herse de la grande porte restera baissée bien plus longtemps, mais son taquet ne cédera qu’une vague plus tard.', need: { fer: 5, cuir: 1 }, price: 'Des contrepoids : cinq fers et un cuir.', done: 'Deux masses de fonte pendent à la grande porte.' },
    { name: 'Un second cran', text: 'La herse tombera deux fois par nuit, mais elle remontera presque deux fois plus vite.', need: { fer: 3, resine: 2 }, price: 'Un second cran : trois fers et deux résines.', done: 'Le taquet a un second cran.' },
  ],
  neige: [
    { name: 'Un cœur de pierre', text: 'Chaque mur de neige arrêtera six traits au lieu de quatre. Tassé, il le restera jusqu’à l’aube.', need: { fer: 2, cuir: 3 }, price: 'Un cœur de pierre : deux fers et trois cuirs.', done: 'De la pierre est rangée au pied des murs de neige.' },
    { name: 'Des claies', text: 'Un mur tassé se relèvera à la vague suivante, mais il n’arrêtera plus que trois traits.', need: { cuir: 2, resine: 3 }, price: 'Des claies : deux cuirs et trois résines.', done: 'Des claies retiennent la neige au bout de chaque mur.' },
  ],
  sape: [
    { name: 'Une chaîne de plus', text: 'Trois trappes tiendront fermées au lieu de deux. Les bêtes sortiront toujours loin de vous.', need: { fer: 5, resine: 1 }, price: 'Une chaîne de plus : cinq fers et une résine.', done: 'Une chaîne de plus court sur le parapet.' },
    { name: 'Des planches qui sonnent', text: 'Deux trappes tiendront, comme avant. Mais les bêtes entendront vos pas, et sortiront du trou ouvert le plus proche de vous.', need: { cuir: 2, resine: 3 }, price: 'Des planches qui sonnent : deux cuirs et trois résines.', done: 'Des planches sonnent devant chaque trou.' },
  ],
  fonte: [
    { name: 'Des étais', text: 'Il faudra trois coups lourds pour rompre un plancher, au lieu de deux.', need: { fer: 4, resine: 2 }, price: 'Des étais : quatre fers et deux résines.', done: 'Des poutres neuves serrent les planchers.' },
    { name: 'Des chevilles ôtées', text: 'Le premier coup lourd rompra le plancher, sans prévenir deux fois.', need: { fer: 1, cuir: 3 }, price: 'Des chevilles ôtées : un fer et trois cuirs.', done: 'Les chevilles des planchers sont en tas, à côté.' },
  ],
  cloche: [
    { name: 'Un battant plus long', text: 'Chaque volée durera bien plus longtemps, mais s’entendra de moins loin.', need: { fer: 4, cuir: 2 }, price: 'Un battant plus long : quatre fers et deux cuirs.', done: 'Un battant plus long pend à chaque cloche.' },
    { name: 'Des cloches cerclées', text: 'Chaque cloche sonnera deux fois avant de se fendre, mais ses volées seront courtes. S’il en brise une, elle ne sonnera plus.', need: { fer: 5, resine: 1 }, price: 'Des cloches cerclées : cinq fers et une résine.', done: 'Un cercle de fer tient chaque potence.' },
  ],
};
const PLACE_NAME: Readonly<Record<NightPlace, string>> = { forge: 'L’ouvrage de la forge', neige: 'L’ouvrage de la neige', sape: 'L’ouvrage de la sape', fonte: 'L’ouvrage de la fonte', cloche: 'L’ouvrage des cloches' };
/** Le lieu a été tenu une fois : on peut y bâtir. */
export const mayBuild = (place: NightPlace, won: number): boolean => won > NIGHT_PLACES.indexOf(place);
/** Ce que dit le tas de bois : une ligne par chose à savoir, puis les deux ouvrages. */
export function yardText(place: NightPlace, won: number): string {
  return mayBuild(place, won) ? [YARD.ask, ...PLACE_WORKS[place].flatMap((w) => ['', w.price, w.text])].join('\n') : YARD.early;
}
export const workLines = (w: Works | undefined): TaleLine[] => NIGHT_PLACES.flatMap((p) => { const way = w?.[p]; return way === undefined ? [] : [{ title: PLACE_NAME[p], text: PLACE_WORKS[p][way].done, state: 'unique' as const }]; });
export function cleanWorks(v: unknown): Works | null {
  if (typeof v !== 'object' || v === null) return null; const out: Works = {};
  for (const [id, way] of Object.entries(v)) if (NIGHT_PLACES.some((p) => p === id) && (way === 0 || way === 1)) out[id as NightPlace] = way as WorkWay;
  return Object.keys(out).length ? out : null;
}
