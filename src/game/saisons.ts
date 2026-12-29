/** Quel hiver revient : la question de Lise après une aventure refermée. Chacun prend d'un côté ce qu'il rend de l'autre, pour toutes les nuits de cet hiver-là. Données et fonctions pures. */
import type { NightMods } from '../core/types';

export type SaisonId = 'gel' | 'masques' | 'court' | 'blanc';
interface Saison { name: string; /** Ce que l'on y perd et ce que l'on y gagne. */ text: string; /** Lise, une fois la réponse donnée. */ said: string; apply?(m: NightMods): void }
/** Au centième, comme les serments. */
const cent = (n: number): number => Math.round(n * 100) / 100;
export const SAISONS: Readonly<Record<SaisonId, Saison>> = {
  gel: { name: 'Le grand gel', text: 'Les provisions se font rares, et les Sourds marchent moins vite.', said: 'Le grand gel, alors. Le puits a pris cette nuit. Comptez vos miches, et comptez leurs pas : ils traînent.', apply: (m) => { m.food = cent(m.food * 0.5); m.foeSpeed = cent(m.foeSpeed * 0.94); } },
  masques: { name: 'L’hiver des masques', text: 'Plus d’élites parmi les Sourds, plus d’or et de renommée pour vous.', said: 'L’hiver des masques. On en a vu passer de beaux, sur le chemin. Beaux, et lourds.', apply: (m) => { m.eliteChance = cent(m.eliteChance + 0.07); m.gold = cent(m.gold * 1.2); m.xp = cent(m.xp * 1.1); } },
  court: { name: 'L’hiver pressé', text: 'Les Sourds viennent moins nombreux, et vous laissent moins souffler.', said: 'L’hiver pressé. Ils ont hâte d’en finir, on dirait. Soufflez quand vous pourrez.', apply: (m) => { m.count = cent(m.count * 0.9); m.respite = cent(m.respite * 0.65); } },
  blanc: { name: 'L’hiver blanc', text: 'Il neige ou l’on n’y voit rien. La montagne se mêle de chaque nuit.', said: 'L’hiver blanc. Je ne verrai rien venir de là-haut. Eux non plus, remarquez.' },
};
export const SAISON_IDS = Object.keys(SAISONS) as SaisonId[];
export const isSaison = (v: unknown): v is SaisonId => typeof v === 'string' && Object.hasOwn(SAISONS, v);
export const ASK = { text: 'Et celui-ci, quel hiver est-ce ?', plain: 'Un hiver comme un autre', said: 'Un hiver comme un autre. C’est déjà beaucoup.' } as const;
/** Règles d'une nuit, l'hiver compris. */
export function seasoned(m: NightMods, id: SaisonId | null, /** Ce que sa quête y a changé. */ end?: { apply?(m: NightMods): void } | null): NightMods { const out = { ...m }; if (id) SAISONS[id].apply?.(out); end?.apply?.(out); return out; }
