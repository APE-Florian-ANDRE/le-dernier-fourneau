/** Suie, le chien de Tobin : à force de caresses, il suit le héros sur le chemin. On lui apprend une chose, une seule, ou on le renvoie. Texte et données. */
import { stream } from '../core/math';
import type { Matter, TaleLine } from '../core/types';
import { MATTERS } from './matter';

/** `pats` : retours au village où on l'a caressé. `did` : 0 il cherche, 1 il garde, 2 il est rentré. */
export interface Suie { pats: number; turn: number; did?: 0 | 1 | 2 }
/** Caresses, à des retours différents, avant qu'il se lève pour suivre. */
export const PATS = 2;
/** Éclats noués à son collier. */
export const COLLAR = 2;
export const SUIE = {
  title: 'Suie', hint: 'Il se relève quand vous partez, et vous suit des yeux jusqu’au portail.',
  come: 'Suie vous suit', comeLine: 'Tobin l’appelle deux fois. Il remue la queue, et vient avec vous.',
  wait: 'Suie attend quelque chose', waitLine: 'Penchez-vous près de lui, et dites-lui ce que vous voulez.',
  ask: 'Il s’assied, la tête penchée. Il est venu sans qu’on le lui demande. À vous de dire pourquoi.',
  seek: 'Chercher : à chaque départ, il déterre quelque chose. Mais ses pattes réveillent de plus loin ceux que vous passeriez à pas légers.',
  guard: 'Garder : il se jette sur les Sourds du chemin, et les tient un par un. Mais il gronde, et marcher doucement ne sert plus à rien.',
  home: 'Rentrer : Tobin l’attend sous la lanterne. Il ne vous suivra plus.',
  choices: ['« Cherche »', '« Garde »', '« Rentre »', 'Pas encore'],
  reply: ['Il éternue, colle le nez au sol, et ne le relève plus.', 'Il se place entre la montagne et vous. Il ne remue plus la queue.', 'Il hésite, puis repart au trot. Sous son collier, roulés dans un chiffon, il y avait deux éclats de fonte.'],
  found: 'Suie a trouvé quelque chose', foundLine: 'Il gratte la neige. Allez voir.',
  hold: 'Suie en tient un', holdLine: 'Il ne le tiendra pas longtemps.',
  growl: 'Suie gronde', growlLine: 'Ils l’entendent venir. Avec lui, marcher doucement ne sert à rien.',
  told: ['Il cherche. À chaque départ, il déterre quelque chose au bord du chemin.', 'Il garde. Sur le chemin, il tient les Sourds un par un, et n’en laisse dormir aucun.', 'Il voulait venir. Vous l’avez rendu à Tobin.'],
  village: ['Il a de la neige jusqu’aux oreilles, et l’air très content de lui.', 'Il dort d’un œil. L’autre est sur le portail.', 'Il pose la tête sur votre botte, puis retourne auprès de Tobin.'],
} as const;
/** Une caresse de plus, une seule comptée par retour. Vrai si c'est celle qui le décide. */
export function pat(s: Suie | undefined, turn: number): { next: Suie; won: boolean } | null {
  if (s && (s.did !== undefined || s.pats >= PATS || s.turn === turn)) return null; const pats = (s?.pats ?? 0) + 1; return { next: { pats, turn }, won: pats === PATS };
}
export const suieDue = (s: Suie | undefined, won: number): boolean => !!s && s.did === undefined && s.pats >= PATS && won >= 1;
export const suieLine = (s: Suie | undefined): TaleLine | null => (s?.did !== undefined ? { title: SUIE.title, text: SUIE.told[s.did], state: 'unique' } : null);
export function cleanSuie(v: unknown): Suie | null {
  if (typeof v !== 'object' || v === null) return null; const { pats, turn, did } = v as Record<string, unknown>;
  if (typeof pats !== 'number' || !Number.isInteger(pats) || pats < 1 || pats > PATS || typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  return { pats, turn, ...(did === 0 || did === 1 || did === 2 ? { did } : {}) };
}
type At = readonly [x: number, z: number];
/** Où il peut gratter, en local du chemin : de la neige, à l'écart de tout le reste. */
export const FLAIRS: readonly At[] = [[4.5, 11], [-30, -16], [31.5, 11], [-12, -10], [7.5, -10], [-16.5, 23.5]];
export function flairOf(fate: number): { at: At; what: Matter; n: number } { const rng = stream(fate, 713); return { at: FLAIRS[fate % FLAIRS.length]!, what: MATTERS[Math.min(2, Math.floor(rng() * 3))]!, n: 2 }; }
