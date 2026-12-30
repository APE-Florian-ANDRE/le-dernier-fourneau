/** La conviction : les fins des quêtes uniques penchent d'un côté. Quand un côté l'emporte, il s'offre à chaque héros comme une façon de se battre ; si l'aventure bascule, un autre s'offre à la place. Texte et données ; `player/conviction.ts` la joue. */
import type { ConvictionId, HeroId, Profile } from '../core/types';
import type { Tale } from './tale';

export interface ConvictionCard { name: string; /** D'où elle vient, en une phrase. */ from: string; text: string; cost: string }
export const CONVICTIONS: Readonly<Record<ConvictionId, ConvictionCard>> = {
  don: { name: 'Donner de soi', from: 'Vos histoires finissent par quelqu’un que l’on a aidé.', text: 'Près du feu de veille, chaque Sourd que vous abattez vous rend un peu de vie.', cost: 'Chaque vague qui commence vous en prend une part.' },
  merci: { name: 'Laisser partir', from: 'Vos histoires finissent par quelqu’un que l’on a épargné.', text: 'Un Sourd ordinaire presque à terre, que vous cessez de frapper, baisse son arme et s’en va. Ceux qui le voient partir hésitent.', cost: 'Vous n’aurez rien de lui, et achever un Sourd ne vous rend plus de vie.' },
  prise: { name: 'Prendre son dû', from: 'Vos histoires finissent par ce que vous avez pris.', text: 'Abattre un Sourd fait peser vos coups suivants d’un cinquième de plus, pendant quelques instants.', cost: 'Trop longtemps sans en abattre un, et ils pèsent un dixième de moins.' },
};
export const CONVICTION_IDS = Object.keys(CONVICTIONS) as ConvictionId[];
export const CONVICTION_TEXT = {
  title: 'Conviction', offer: 'Votre aventure penche d’un côté', take: 'En faire votre façon de vous battre', swap: 'Suivre ce côté à la place',
  now: 'Elle remplacerait celle que vous avez.', where: 'On la prend, ou non, dans la maîtrise.',
} as const;
/** Fins d'un même côté pour qu'il s'offre. */
export const CONVICTION_FROM = 3;

/** De quel côté penche chaque quête finie. Ce qui n'était pas un choix ne compte pas. */
export function sides(t: Tale): Record<ConvictionId, number> {
  const n: Record<ConvictionId, number> = { don: 0, merci: 0, prise: 0 }, add = (s: ConvictionId | false | undefined): void => { if (s) n[s]++; };
  const pick = <K extends string | number>(k: K | undefined, by: Partial<Record<K, ConvictionId>>): void => add(k !== undefined && by[k]);
  pick(t.captif?.did, { sauve: 'don' }); pick(t.gel?.did, { casse: 'prise', fonte: 'don', tient: 'merci' }); pick(t.clarine?.did, { entiere: 'don', fendue: 'prise', partie: 'merci' }); pick(t.ecoute?.did, { frappe: 'prise', ecoute: 'merci' }); pick(t.tourmente?.did, { abri: 'don', passe: 'prise' }); pick(t.suivi?.did, { mene: 'merci', assis: 'merci', chasse: 'prise' }); pick(t.eleve?.did, { garde: 'merci', chasse: 'prise' }); pick(t.petits?.did, { petits: 'don', grands: 'prise' }); pick(t.feu?.did, { refait: 'don' });
  pick(t.sac?.did, { rendu: 'don', ouvert: 'prise' }); pick(t.genou?.did, { parti: 'merci', abattu: 'prise' }); pick(t.cercle?.did, { trahi: 'prise' }); pick(t.braises?.did, { 0: 'don', 1: 'prise' });
  pick(t.eboulis?.did, { 0: 'don', 1: 'merci' }); pick(t.corneille?.did, { 0: 'prise', 1: 'don' }); pick(t.aubin?.did, { 0: 'don', 1: 'don', 2: 'prise' }); pick(t.doux?.step, { epargne: 'merci', dit: 'merci', abattu: 'prise' });
  for (const s of [t.pillards?.outils, t.pillards?.simples]) pick(s, { 0: 'don', 1: 'prise' });
  for (const s of [t.restes?.pioches?.did, t.restes?.masques?.did]) pick(s, { 0: 'merci', 1: 'prise' });
  add(!!t.guetteur?.felled && 'prise'); return n;
}
/** Le côté qui l'emporte, seul en tête. */
export function sideOf(t: Tale): ConvictionId | null {
  const n = sides(t), top = CONVICTION_IDS.reduce((a, s) => (n[s] > n[a] ? s : a)); return n[top] >= CONVICTION_FROM && CONVICTION_IDS.every((s) => s === top || n[s] < n[top]) ? top : null;
}
type Book = Pick<Profile, 'convictions'>;
export const wornConviction = (p: Book, h: HeroId): ConvictionId | null => p.convictions[h] ?? null;
export const offeredConviction = (p: Book, h: HeroId, lean: ConvictionId | null): ConvictionId | null => (lean && lean !== p.convictions[h] ? lean : null);
export function setConviction(p: Book, h: HeroId, c: ConvictionId | null, lean: ConvictionId | null): boolean {
  if (c === null) { if (!p.convictions[h]) return false; delete p.convictions[h]; return true; }
  if (offeredConviction(p, h, lean) !== c) return false; p.convictions[h] = c; return true;
}
export const isConviction = (v: unknown): v is ConvictionId => typeof v === 'string' && Object.hasOwn(CONVICTIONS, v);
export function cleanConvictions(v: unknown, heroes: readonly HeroId[]): Profile['convictions'] {
  const out: Profile['convictions'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const c = (v as Record<string, unknown>)[h]; if (isConviction(c)) out[h] = c; } return out;
}
