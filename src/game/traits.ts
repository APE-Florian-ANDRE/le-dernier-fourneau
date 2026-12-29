/** Traits : ce qu'une rencontre laisse au héros. Chacun vient d'un choix que l'on ne refait pas ; on n'en porte qu'un, et il a son prix. */
import type { HeroId, HeroStats, Profile, TraitId } from '../core/types';

export interface Trait { name: string; /** D'où il vient. */ from: string; text: string; cost: string; apply(s: HeroStats): void }
export const TRAITS: Readonly<Record<TraitId, Trait>> = {
  pas_de_guet: { name: 'Pas de guet', from: 'Aubin vous a montré comment il pose le pied.', text: 'Marche et course 4 % plus vives.', cost: '6 PV de moins.', apply: (s) => { s.speed *= 1.04; s.maxHp -= 6; } },
  sang_froid: { name: 'Sang froid', from: 'Aubin a attendu une nuit entière, et vous a dit comment.', text: 'Fenêtre de parade allongée de 0,02 s.', cost: 'La course coûte 12 % de souffle en plus.', apply: (s) => { s.parryWindow += 0.02; s.runCost *= 1.12; } },
  dos_tourne: { name: 'Dos tourné', from: 'Vous avez pris le fer d’Aubin, et vous ne vous êtes pas retourné.', text: 'Dégâts +5 %.', cost: 'La garde encaisse 12 % de moins.', apply: (s) => { s.damage *= 1.05; s.guardEfficiency *= 0.88; } },
  fer_brise: { name: 'Fer brisé', from: 'Vous avez brisé le masque que l’un d’eux avait ôté.', text: 'Coups 5 % plus vifs.', cost: 'Endurance réduite de 6.', apply: (s) => { s.swingTime *= 0.95; s.maxStamina -= 6; } },
  face_vallee: { name: 'Face à la vallée', from: 'Vous avez tourné le masque vers les lumières d’en bas.', text: 'Le souffle revient 10 % plus vite.', cost: 'Dégâts réduits de 4 %.', apply: (s) => { s.staminaRegen *= 1.1; s.damage *= 0.96; } },
  masque_garde: { name: 'Masque gardé', from: 'Vous portez sous le manteau le masque de l’un d’eux.', text: 'Armure +4 %.', cost: 'Marche et course 4 % plus lentes.', apply: (s) => { s.armor += 0.04; s.speed *= 0.96; } },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
type Book = Pick<Profile, 'traits' | 'bent'>;
export const wornTrait = (p: Book, h: HeroId): TraitId | null => { const t = p.bent[h]; return t && p.traits.includes(t) ? t : null; };
/** Le porte, ou le retire s'il l'est déjà. */
export function pickTrait(p: Book, h: HeroId, id: TraitId): boolean {
  if (!p.traits.includes(id)) return false;
  if (p.bent[h] === id) delete p.bent[h]; else p.bent[h] = id;
  return true;
}
