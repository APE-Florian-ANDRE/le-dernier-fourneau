/** La leçon : un héros croisé sur le chemin apprend à celui que l'on mène le geste qu'il porte lui-même. Une seule par héros, pour toujours ; elle prend la place du premier palier. Texte et données. */
import type { ArtId, HeroId, Profile } from '../core/types';
import { ART_WAVES, ARTS, learnt, openTiers, wornArts, type Art } from './arts';

/** Vagues tenues avec l'élève : ses trois paliers sont ouverts, il sait ce qu'il laisse. */
export const LESSON_WAVES: number = ART_WAVES[2];
/** Ce qui passe d'une main à l'autre : la garde et l'épaule, jamais l'arme. */
export const TAUGHT: Readonly<Record<HeroId, readonly ArtId[]>> = { brenna: ['renvoi', 'percee'], oric: ['contrecoup', 'belier'], sifa: ['bond'], ilse: ['moulinet', 'herisson'] };
/** Dit sans bouclier ni pointe, pour qui n'en a pas. */
const PLAIN: Partial<Record<ArtId, string>> = { percee: 'Bourrade en avançant : l’élan vous emporte et heurte tout sur son passage.', herisson: 'Un coup gardé du bon côté se rend aussitôt : qui frappe s’y blesse.' };
export const FROM: Readonly<Record<HeroId, string>> = { brenna: 'Appris de Brenna', oric: 'Appris d’Oric', sifa: 'Appris de Sifa', ilse: 'Appris d’Ilse' };
/** Ce que dit celui qui enseigne, une fois le geste passé. */
export const PASSED: Readonly<Record<HeroId, string>> = {
  brenna: 'Encore une fois. Voilà. Maintenant il est à vous, et je ne pourrai plus vous reprocher de mal le faire.',
  oric: 'Vous le tenez. Votre corps va râler deux jours, puis il oubliera qu’il faisait autrement.',
  sifa: 'C’est ça. Vous venez de perdre une vieille habitude. Elle ne vous manquera pas longtemps.',
  ilse: 'Bien. Ce qu’on noue comme ça ne se dénoue plus.',
};
type Book = Pick<Profile, 'held' | 'arts' | 'twin' | 'learned'>;
export const teacherOf = (id: ArtId): HeroId => (Object.keys(TAUGHT) as HeroId[]).find((h) => TAUGHT[h].includes(id))!;
/** Le geste appris, avec ses mots à lui. */
export function lessonOf(p: Pick<Profile, 'learned'>, h: HeroId): (Art & { by: HeroId }) | null { const id = learnt(p, h); return id ? taught(id) : null; }
export function taught(id: ArtId): Art & { by: HeroId } { const by = teacherOf(id), a = ARTS[by].flatMap((t) => t.arts).find((k) => k.id === id)!; return { ...a, text: PLAIN[id] ?? a.text, by }; }
/** Ce que `who` peut enseigner à `h` : le geste qu'il porte à son premier palier, lui-même. Rien si `h` est trop neuf, a déjà eu sa leçon, ou si l'autre tient le sien de quelqu'un. */
export function offered(p: Book, who: HeroId, h: HeroId): ArtId | null {
  if (who === h || learnt(p, h) || openTiers(p, h) < 3) return null;
  const worn = wornArts(p, who); return TAUGHT[who].find((id) => worn.includes(id)) ?? null;
}
/** Les noms de ce que l'on laisse. */
export const left = (h: HeroId): string => ARTS[h][0].arts.map((a) => a.name).join(', ');
/** Pour toujours : le premier palier se ferme, et le palier doublé avec lui s'il l'était. */
export function learn(p: Book, who: HeroId, h: HeroId, id: ArtId): boolean {
  if (offered(p, who, h) !== id) return false; p.learned[h] = id; settle(p, h); return true;
}
function settle(p: Book, h: HeroId): void { const own = ARTS[h][0].arts.map((a) => a.id); if (p.arts[h]) p.arts[h] = p.arts[h]!.filter((a) => !own.includes(a)); if (p.twin[h] === 0) delete p.twin[h]; }
export function cleanLessons(p: Book, v: unknown, heroes: readonly HeroId[]): void {
  if (typeof v !== 'object' || v === null) return;
  for (const h of heroes) { const id = (v as Record<string, unknown>)[h], by = heroes.find((k) => k !== h && TAUGHT[k].includes(id as ArtId)); if (by && openTiers(p, h) === 3) { p.learned[h] = id as ArtId; settle(p, h); } }
}
