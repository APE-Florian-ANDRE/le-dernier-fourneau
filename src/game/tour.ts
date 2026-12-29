/** Le tour de main : un geste que chacun compose. Un moment du combat, puis ce qu'il déclenche. Brémond le montre au portail, un par retour au village. Texte et données ; `player/hero.ts` le joue. */
import type { HeroId, HeroStats, Profile, TaleLine, Tour, TourWhat, TourWhen } from '../core/types';

/** Vagues tenues avec un héros avant que Brémond lui montre quelque chose. */
export const TOUR_WAVES = 20;
interface When { say: string; text: string }
interface What { say: string; text: string; cost: string; apply(s: HeroStats): void }
export const WHENS: Readonly<Record<TourWhen, When>> = {
  parade: { say: 'Quand je pare', text: 'Quand vous parez' },
  esquive: { say: 'Quand j’esquive au dernier instant', text: 'Quand vous esquivez au dernier instant' },
  bourrade: { say: 'Quand ma bourrade porte', text: 'Quand votre bourrade porte' },
  coup: { say: 'Quand j’achève un Sourd', text: 'Quand vous achevez un Sourd' },
  blessure: { say: 'Quand je suis à la peine', text: 'Quand un coup vous blesse' },
};
export const WHATS: Readonly<Record<TourWhat, What>> = {
  ecart: { say: 'Les faire reculer', text: 'Les Sourds proches reculent et chancellent.', cost: 'Dégâts réduits de 3 %.', apply: (s) => { s.damage *= 0.97; } },
  braises: { say: 'Jeter des braises', text: 'Les Sourds proches prennent feu.', cost: '4 PV de moins.', apply: (s) => { s.maxHp -= 4; } },
  elan: { say: 'Filer', text: 'Vous courez plus vite, un court moment.', cost: 'La garde encaisse 6 % de moins.', apply: (s) => { s.guardEfficiency *= 0.94; } },
  ecorce: { say: 'Serrer les dents', text: 'Le prochain coup ne vous fait rien, s’il vient vite.', cost: 'Le souffle revient 4 % moins vite.', apply: (s) => { s.staminaRegen *= 0.96; } },
  reprise: { say: 'Reprendre mes forces', text: 'Votre compétence revient plus tôt.', cost: 'Endurance réduite de 3.', apply: (s) => { s.maxStamina -= 3; } },
};
export const WHEN_IDS = Object.keys(WHENS) as TourWhen[], WHAT_IDS = Object.keys(WHATS) as TourWhat[];
export const TOUR = {
  name: 'Tour de main', ask: 'Montrez-moi un tour de main',
  when: ['Au fond, chacun avait le sien. Un petit geste, toujours au même moment. C’est ce qui nous ramenait en haut.', 'Dites-moi d’abord quand.'],
  what: 'Bien. Et à ce moment-là, vous voulez quoi ?',
  done: 'Voilà. Entre deux fois, laissez-lui le temps de revenir. Si ça ne va pas, repassez après une nuit : je vous en montrerai un autre.',
  same: 'Essayez déjà celui que je vous ai montré. On en reparle après une nuit.', now: 'Celui d’avant s’oubliera.',
  back: 'Un autre moment', later: 'Plus tard', thanks: 'Merci', rest: 'Puis il lui faut un peu de temps pour revenir.',
  title: 'Un tour de main', where: 'Brémond, près du portail, peut vous montrer un geste à vous : vous choisissez le moment, et ce qu’il déclenche.',
} as const;
type Book = Pick<Profile, 'tours'> & Partial<Pick<Profile, 'held'>>;
export const tourOf = (p: Book, h: HeroId): Tour | null => p.tours[h] ?? null;
export const tourReady = (p: Book, h: HeroId): boolean => (p.held?.[h] ?? 0) >= TOUR_WAVES;
/** Un seul par retour : on passe au moins une nuit avec ce que l'on a choisi. */
export const tourFree = (p: Book, h: HeroId, turn: number): boolean => tourReady(p, h) && p.tours[h]?.turn !== turn;
export function learnTour(p: Book, h: HeroId, on: TourWhen, what: TourWhat, turn: number): boolean {
  const had = p.tours[h]; if (!tourFree(p, h, turn) || (had?.on === on && had.what === what)) return false;
  p.tours[h] = { on, what, turn }; return true;
}
export const tourLine = (p: Book, h: HeroId): TaleLine | null => (tourReady(p, h) && !tourOf(p, h) ? { title: TOUR.title, text: TOUR.where, state: 'encours' } : null);
export function cleanTours(v: unknown, heroes: readonly HeroId[]): Profile['tours'] {
  const out: Profile['tours'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const t = (v as Record<string, unknown>)[h]; if (typeof t !== 'object' || t === null) continue;
    const { on, what, turn } = t as { on?: unknown; what?: unknown; turn?: unknown }, a = WHEN_IDS.find((id) => id === on), b = WHAT_IDS.find((id) => id === what);
    if (a && b) out[h] = { on: a, what: b, turn: typeof turn === 'number' && Number.isInteger(turn) ? turn : -1 };
  }
  return out;
}
