/** La corneille : une quête surprise qui se joue en marchant. Elle emporte ce qui brille, et on la suit, de lanterne en lanterne, jusqu'à son nid. Texte et données. */
import { stream } from '../core/math';
import type { TaleLine } from '../core/types';

/** 0 on a vidé son nid, 1 on y a ajouté une pièce, 2 on l'a perdue de vue. */
export interface Crow { did: 0 | 1 | 2; turn: number }
/** Nuits tenues avant ce jour-là : une, ou trois. */
export const crowFrom = (lot: number): number => (stream(lot, 701)() < 0.5 ? 1 : 3);
/** Ce que rend le nid vidé ; ce que coûte la pièce qu'on y laisse. */
export const NEST = { gold: 24, shards: 2, coin: 6 } as const;
export const CROW = {
  title: 'La corneille', far: 'Une corneille s’est posée sur une lanterne. Quelque chose brille dans son bec, et elle vous regarde.',
  hop: 'Elle vous attend plus loin', hopLine: 'Approchez en marchant. Si vous courez près d’elle, elle ne reviendra pas.',
  home: 'Elle rentre chez elle', homeLine: 'Au levant, une souche cassée, et un nid dessus.',
  lost: 'Vous avez couru', lostLine: 'Elle a pris de la hauteur, avec ce qui brillait. Vous ne saurez pas où elle allait.',
  name: 'Un nid sur une souche', ask: 'Des médailles, une clé, un peu d’or. Rien n’est caché : tout est posé en rond sur la mousse, bien à plat.',
  take: 'Le vider : de l’or et des éclats, tout de suite.', give: 'Y poser une pièce : à chaque trajet, elle ira se percher près de ce qui traîne.',
  choices: ['Tout reprendre', 'Y poser une pièce', 'Ne toucher à rien'],
  reply: ['Il ne reste que la mousse. Au-dessus de vous, elle crie une seule fois.', 'Elle attend que vous ayez reculé. Puis elle change la pièce de place, deux fois, jusqu’à ce que cela lui plaise.'],
  poor: 'Il vous faudrait une pièce à laisser, et vos poches n’en ont pas assez.',
  empty: 'De la mousse et des brindilles. Plus rien ne brille.', full: 'Tout y est encore, et rien n’est à la même place. Elle range.',
  guide: 'Elle s’est posée là-bas', guideLine: 'Votre corneille a trouvé quelque chose. Elle vous montre où.',
  told: ['Vous avez vidé le nid de la corneille. Elle ne s’est plus jamais posée près de vous.', 'Vous avez laissé une pièce à la corneille. Elle se perche près de ce qui traîne sur le chemin.', 'Une corneille vous montrait la route. Vous avez couru, ou vous êtes parti sans la suivre.'],
} as const;
/** `lamps` : le soir des deux lampes passe d'abord ; jamais deux surprises le même jour. */
export const crowDue = (c: Crow | undefined, lot: number, won: number, lamps: boolean): boolean => !c && won >= crowFrom(lot) && !lamps;
export const tame = (c: Crow | undefined): boolean => c?.did === 1;
export const crowLine = (c: Crow | undefined): TaleLine | null => (c ? { title: CROW.title, text: CROW.told[c.did], state: 'unique' } : null);
export function cleanCrow(v: unknown): Crow | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn } = v as { did?: unknown; turn?: unknown };
  return (did === 0 || did === 1 || did === 2) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn } : null;
}
