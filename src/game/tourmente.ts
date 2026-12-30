/** La tourmente : une quête unique du départ. La neige se referme sur le chemin, et Thècle, perdue, frappe trois coups pour qu'on la trouve. On attend avec elle, on apprend d'elle à marcher là-dedans, ou l'on poursuit sa route. Règles et textes ; `road/tourmente.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type StormEnd = 'abri' | 'marche' | 'passe';
/** `said` : Odile en a parlé. */
export interface Storm { did: StormEnd; turn: number; said?: true }
const PRICE = { abri: { healing: 1.08, gold: 0.95 }, marche: { windup: 1.04, stamina: 0.97 }, passe: { gold: 1.06, count: 1.03 } } as const satisfies Record<StormEnd, Partial<NightMods>>;

/** Nuits tenues avant qu'elle tombe : deux, trois ou quatre selon la partie. */
export const stormFrom = (lot: number): number => 2 + Math.floor(stream(lot, 877)() * 3);
export const stormDue = (s: Storm | undefined, lot: number, won: number): boolean => !s && won >= stormFrom(lot);
export function stormed(m: NightMods, s: Storm | undefined): NightMods {
  if (!s) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[s.did]) as ['gold', number][]) out[k] = m[k] * v; return out;
}

export const STORM = {
  title: 'La tourmente', falls: 'La neige se referme, et l’on n’y voit plus. Quelqu’un frappe trois coups, puis attend, puis recommence. On peut aller vers les coups, ou continuer vers la montagne.',
  taps: 'Trois coups', from: { devant: 'Ils viennent de devant vous.', droite: 'Ils viennent de votre droite.', dos: 'Ils viennent de derrière vous.', gauche: 'Ils viennent de votre gauche.' },
  who: 'Thècle', plea: 'C’est vous. J’ai compté mes pas, et puis j’ai perdu le compte. Ça ne m’était pas arrivé depuis mes seize ans. Je frappe sur mon échelle, pour que quelqu’un sache où je suis. Pour que moi, je le sache.',
  stay: 'Attendre avec vous que ça passe', learn: 'Apprenez-moi à marcher là-dedans',
  rules: 'Attendre : cela finit toujours par passer. Elle vous montrera ses herbes, et vous guérirez mieux. Vous aurez perdu du temps, donc un peu d’or.\nApprendre : la neige reste. Montez en gardant ses coups dans le dos. Vous entendrez venir les Sourds un peu plus tôt, et vous garderez le froid dans la poitrine.',
  staying: 'Restez près de moi, alors. Et parlez, si vous savez de quoi.', learning: 'Mettez mes coups dans votre dos, et gardez-les là. Si vous les entendez devant, c’est que vous redescendez. Je frappe jusqu’à ce que vous soyez là-haut.',
  near: 'Restez près d’elle', nearLine: 'La neige tombe de travers. Elle dit que cela ne dure jamais plus de dix histoires.',
  clear: 'La tourmente est passée', clearLine: 'On revoit les lanternes. Thècle glisse un sachet d’herbes dans votre sac : vous guérirez mieux désormais, et vous gagnerez un peu moins d’or.',
  through: 'Vous avez traversé', throughLine: 'Ses coups se sont tus derrière vous. Vous entendrez venir les Sourds un peu plus tôt, et le souffle vous manquera un peu plus vite.',
  past: 'Les coups se sont tus', pastLine: 'Vous êtes à l’heure, et vous gagnerez un peu plus d’or. Les Sourds aussi ont entendu frapper : ils viendront un peu plus nombreux.',
  told: {
    abri: 'La neige s’est refermée sur le chemin. Vous avez trouvé Thècle à l’oreille, et attendu avec elle.', marche: 'La neige s’est refermée sur le chemin. Vous avez trouvé Thècle à l’oreille, et elle vous a appris à marcher sans voir.', passe: 'La neige s’est refermée sur le chemin. Quelqu’un frappait pour qu’on vienne. Vous avez continué.',
  },
  odile: {
    abri: 'Thècle est passée. Elle avait les mains chaudes. Je ne les lui connaissais pas.', marche: 'Thècle a la paume ouverte, d’avoir frappé si longtemps. Elle ne se plaint pas. Elle dit que vous êtes arrivé là-haut, et que c’est tout ce qu’elle voulait savoir.', passe: 'Thècle est rentrée au matin, sans aide. J’ai sauvé les doigts. Elle a demandé si quelqu’un l’avait entendue. J’ai dit que je ne savais pas.',
  },
} as const;
export const stormLine = (s: Storm | undefined): TaleLine | null => (s ? { title: STORM.title, text: STORM.told[s.did], state: 'unique' } : null);
/** Ce qu'Odile en dit, une fois. */
export function stormWord(s: Storm | undefined, who: FolkId): string | null { if (!s || s.said || who !== 'odile') return null; s.said = true; return STORM.odile[s.did]; }
export function cleanStorm(v: unknown): Storm | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  if ((did !== 'abri' && did !== 'marche' && did !== 'passe') || typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  return { did, turn, ...(said === true ? { said: true as const } : {}) };
}
