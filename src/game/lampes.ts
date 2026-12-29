/** Deux lampes : une quête unique qui se décide en marchant. Un soir, deux flammes faiblissent aux deux bouts de la clairière, et l'on n'arrive pas aux deux. Texte et données. */
import type { Matters, TaleLine } from '../core/types';

/** 0 la lampe du mineur, 1 la lanterne du guet, 2 aucune. */
export interface Lamps { did: 0 | 1 | 2; turn: number }
/** Nuits tenues avant ce soir-là. */
export const LAMPS_FROM = 2;
/** Mètres à marcher avant que tout s'éteigne : lire ou causer ne coûte rien, flâner si. */
export const OIL = 60;
/** Ce que laisse, un tour sur deux, celui que la lampe du mineur a guidé. */
export const SHARE: Partial<Matters> = { fer: 2, resine: 1 };
export const LAMPS = {
  title: 'Deux lampes', far: 'Au couchant, une lampe de mineur. Au levant, une lanterne de guet. Elles s’éteignent, et vous n’arriverez pas aux deux.',
  other: 'L’autre s’est éteinte', otherLine: 'À l’autre bout de la clairière, plus rien ne brille.',
  late: 'Deux lampes, plus une flamme', lateLine: 'Elles se sont éteintes l’une après l’autre. Personne ne saura qui elles attendaient.', later: 'La laisser',
  each: [
    { name: 'Lampe de mineur', ask: 'Un manche de pioche cassé, une lampe de laiton au bout. Quelqu’un est redescendu chercher les siens, et l’a laissée pour retrouver la route.', rule: 'Tant qu’elle brûle, ceux qui remontent laisseront leur part au pied, un tour sur deux.', say: 'Remonter la mèche',
      reply: 'La flamme reprend, toute droite. À l’autre bout de la clairière, il fait noir.', lit: 'Elle brûle clair. Le réservoir est plein : on est passé la remplir.', out: 'Le laiton est glacé. La mèche a brûlé jusqu’au bout.', told: 'Vous avez ranimé la lampe du mineur. Ceux qui remontent laissent leur part au pied.' },
    { name: 'Lanterne de guet', ask: 'Une hampe plantée fer en bas, le ruban de la garde, une lanterne. Quelqu’un fait sa ronde là-haut, et compte sur elle pour voir le chemin.', rule: 'Tant qu’elle brûle, on veille sur la route : si vous y tombez, les Sourds n’auront pas le temps de vous fouiller.', say: 'Abriter la flamme',
      reply: 'Vous la gardez entre vos mains jusqu’à ce qu’elle tienne. À l’autre bout de la clairière, il fait noir.', lit: 'Elle brûle clair. Dans la neige, les pas d’une ronde, tout frais.', out: 'La cage est pleine de neige. Le ruban claque pour personne.', told: 'Vous avez ranimé la lanterne du guet. Si vous tombez en route, on ne vous fouillera plus.' },
  ],
  share: 'Une part de mine', shareLine: 'De la ferraille et de la résine, posées au pied de la lampe.', saved: 'On a vu la lanterne, et l’on est venu. Les Sourds ont filé sans rien vous prendre.',
} as const;
/** Une part attend au pied, un tour sur deux à partir du suivant. */
export const shareDue = (l: Lamps | undefined, turn: number): boolean => l?.did === 0 && turn > l.turn && (turn - l.turn) % 2 === 1;
export const guarded = (l: Lamps | undefined): boolean => l?.did === 1;
export const lampLine = (l: Lamps | undefined): TaleLine | null => (l ? { title: LAMPS.title, text: l.did === 2 ? LAMPS.lateLine : LAMPS.each[l.did].told, state: 'unique' } : null);
export function cleanLamps(v: unknown): Lamps | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn } = v as { did?: unknown; turn?: unknown };
  return (did === 0 || did === 1 || did === 2) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn } : null;
}
