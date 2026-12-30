/** Le repas : quand un héros ramasse une provision au combat, à bout de vie, au milieu des Sourds ou loin d'eux. La façon la plus fréquente s'offre, et on la prend ou non. `pickups.ts` s'en sert. */
import type { Ctx, HeroId, MealWay, Profile } from '../core/types';
import { habit } from './habitude';

export interface MealCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const MEALS: Readonly<Record<MealWay, MealCard>> = {
  faim: { name: 'Le pain de la fin', from: 'Vous ne mangez que lorsqu’il ne vous reste presque plus de vie.', text: 'Presque à terre, une provision vous rend bien plus de vie.', cost: 'Prise plus tôt, elle en rend moins.' },
  pouce: { name: 'Sur le pouce', from: 'Vous mangez au milieu des Sourds.', text: 'Une provision prise tout près d’un Sourd vous rend aussi du souffle.', cost: 'Où que vous mangiez, elle rend moins de vie.' },
  table: { name: 'À table', from: 'Vous attendez d’être loin d’eux pour manger.', text: 'Une provision prise loin des Sourds vous rend plus de vie.', cost: 'Prise près d’eux, elle en rend moins.' },
};
export const MEAL_WAYS = Object.keys(MEALS) as MealWay[];
/** Voir `HabitRule`. Il ne tombe que trois ou quatre provisions par nuit : on n'en demande pas beaucoup. */
export const MEAL_RULE = { keep: 16, from: 5, share: 0.45 } as const;
/** `low` : part de vie où l'on n'en peut plus. `close`, `far` : mètres jusqu'au Sourd le plus proche. `more`, `less` : ce que rend une provision, sur l'ordinaire. */
export const MEAL = { low: 0.35, close: 5, far: 10, faim: { more: 2, less: 0.7 }, pouce: { less: 0.6, breath: 15 }, table: { more: 1.6, less: 0.7 } } as const;
export const MEAL_TEXT = {
  title: 'Repas', offer: 'Vous avez votre façon de manger', take: 'Garder ce repas', swap: 'Garder celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le garde, ou non, dans la maîtrise.',
} as const;

/** Une provision est prise : ce geste se retient, et le repas appris agit. Rend la part de vie qu'elle donne, sur l'ordinaire. */
export function eat(ctx: Ctx): number {
  const hero = ctx.player(), st = ctx.stats(), own = st.repas, { list } = ctx.foes(), low = hero.hp < st.maxHp * MEAL.low; let gap = Infinity;
  for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && !f.mild) gap = Math.min(gap, Math.hypot(f.position.x - hero.position.x, f.position.z - hero.position.z) - f.radius); }
  const did: MealWay | null = low ? 'faim' : gap < MEAL.close ? 'pouce' : gap > MEAL.far ? 'table' : null; if (did) ctx.bus.emit('player:ate', { way: did }); if (!own) return 1;
  const good = own === 'faim' ? low : own === 'pouce' ? gap < MEAL.close : gap > MEAL.far; if (good) ctx.bus.emit('player:art', { id: `repas_${own}`, at: hero.position.clone(), radius: 0.7 });
  if (own === 'pouce') { if (good) hero.stamina = Math.min(st.maxStamina, hero.stamina + MEAL.pouce.breath); return MEAL.pouce.less; } return good ? MEAL[own].more : MEAL[own].less;
}

type Book = Pick<Profile, 'repas'>;
const kept = habit(MEAL_WAYS, MEAL_RULE);
export const wornMeal = (p: Book, h: HeroId): MealWay | null => kept.worn(p.repas, h);
export const offeredMeal = (p: Book, h: HeroId): MealWay | null => kept.offered(p.repas, h);
export const ate = (p: Book, h: HeroId, night: Readonly<Record<MealWay, number>>): MealWay | null => kept.add(p.repas, h, night);
export const setMeal = (p: Book, h: HeroId, w: MealWay | null): boolean => kept.set(p.repas, h, w);
export const cleanMeals = (v: unknown, heroes: readonly HeroId[]): Profile['repas'] => kept.clean(v, heroes);
