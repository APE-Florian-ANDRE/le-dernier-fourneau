/** Le sursaut : ce qu'un héros fait quand un coup le laisse presque à terre. La réponse la plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/sursaut.ts` le joue. */
import type { HeroId, Profile, BrinkWay } from '../core/types';
import { habit } from './habitude';

export interface BrinkCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const BRINKS: Readonly<Record<BrinkWay, BrinkCard>> = {
  tete: { name: 'Tenir tête', from: 'Presque à terre, vous frappez.', text: 'Une fois par vague, quand un coup vous laisse sous le tiers de votre vie, vos coups vous en rendent un peu pendant quelques secondes.', cost: 'Pendant ce temps, votre garde encaisse deux fois moins bien.' },
  mur: { name: 'Dos au mur', from: 'Presque à terre, vous vous protégez.', text: 'Une fois par vague, quand un coup vous laisse sous le tiers de votre vie, votre garde tient quelques secondes sans prendre de souffle, même du mauvais côté.', cost: 'Pendant ce temps, vos coups font deux fois moins mal.' },
  large: { name: 'Prendre le large', from: 'Presque à terre, vous vous écartez.', text: 'Une fois par vague, quand un coup vous laisse sous le tiers de votre vie, les Sourds les plus proches sont repoussés et vous courez plus vite un moment.', cost: 'Vous y laissez la moitié du souffle qui vous reste.' },
};
export const BRINK_WAYS = Object.keys(BRINKS) as BrinkWay[];
/** Voir `HabitRule`. Cela n'arrive que quelques fois par nuit. */
export const BRINK_RULE = { keep: 16, from: 4, share: 0.45 } as const;
export const BRINK_TEXT = {
  title: 'Sursaut', offer: 'Vous ne tombez pas comme les autres', take: 'Prendre ce sursaut', swap: 'Prendre celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'sursauts'>;
const kept = habit(BRINK_WAYS, BRINK_RULE);
export const wornBrink = (p: Book, h: HeroId): BrinkWay | null => kept.worn(p.sursauts, h);
export const offeredBrink = (p: Book, h: HeroId): BrinkWay | null => kept.offered(p.sursauts, h);
export const survive = (p: Book, h: HeroId, night: Readonly<Record<BrinkWay, number>>): BrinkWay | null => kept.add(p.sursauts, h, night);
export const setBrink = (p: Book, h: HeroId, w: BrinkWay | null): boolean => kept.set(p.sursauts, h, w);
export const cleanBrinks = (v: unknown, heroes: readonly HeroId[]): Profile['sursauts'] => kept.clean(v, heroes);
