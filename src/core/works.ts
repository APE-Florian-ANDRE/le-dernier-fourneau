/** Ouvrages des arènes : ce que chaque lieu garde du choix du joueur, une fois sa nuit tenue. Les nombres seulement ; les textes sont dans `game/ouvrages.ts`. */
import type { Ctx, NightPlace } from './types';

export type WorkWay = 0 | 1;
/** Lieu par lieu, l'ouvrage bâti ; absent : rien encore. */
export type Works = Partial<Record<NightPlace, WorkWay>>;

/** Le lieu tel qu'il est au premier soir. */
export const PLAIN = {
  /** `wave` : première vague où le taquet se frappe ; `time` : secondes baissée ; `times` : chutes par nuit. */ forge: { wave: 2, time: 20, times: 1 },
  /** Traits qui fendent un mur, puis le tassent. `back` : il se relève à la vague suivante. */ neige: { crack: 2, slump: 4, back: false },
  /** `held` : trappes tenues fermées ; `near` : les bêtes sortent du trou ouvert le plus proche, et non du plus loin. */ sape: { held: 2, near: false },
  /** Coups lourds avant la rupture. */ fonte: { blows: 2 },
  /** `time` : secondes d'une volée ; `reach` : mètres d'où elle s'entend ; `peals` : volées par cloche. */ cloche: { time: 4, reach: 18, peals: 1 },
};
type Rules = typeof PLAIN;
export const WORKS: { readonly [P in NightPlace]: readonly [Rules[P], Rules[P]] } = {
  forge: [{ wave: 3, time: 32, times: 1 }, { wave: 2, time: 11, times: 2 }],
  neige: [{ crack: 3, slump: 6, back: false }, { crack: 2, slump: 3, back: true }],
  sape: [{ held: 3, near: false }, { held: 2, near: true }],
  fonte: [{ blows: 3 }, { blows: 1 }],
  cloche: [{ time: 6.5, reach: 12, peals: 1 }, { time: 2.5, reach: 18, peals: 2 }],
};
/** La règle d'un lieu avec ce que le joueur y a bâti. */
export function ruleFor<P extends NightPlace>(works: Works | null | undefined, place: P): Rules[P] {
  const way = works?.[place], two: readonly [Rules[P], Rules[P]] = WORKS[place]; return way === undefined ? PLAIN[place] : two[way as WorkWay];
}
export const tuned = <P extends NightPlace>(ctx: Pick<Ctx, 'works'>, place: P): Rules[P] => ruleFor(ctx.works?.(), place);
