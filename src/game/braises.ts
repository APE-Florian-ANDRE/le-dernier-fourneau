/** Le feu des veilleurs : une quête unique qui se porte à bout de bras. Un soir de départ, le feu d'en haut est éteint, et un pot de braises attend au pied de la lanterne. Texte et données ; `road/braises.ts` les fait porter. */
import { stream } from '../core/math';
import type { FolkId, TaleLine } from '../core/types';

/** 0 le feu rallumé, 1 les braises versées sur des dormeurs, 2 perdues en route. `warm` : on s'est chauffé, la prochaine nuit commence avec une carte. `said` : Tobin en a parlé. */
export interface Embers { did: 0 | 1 | 2; turn: number; warm?: true; said?: true }
/** Nuits tenues avant ce soir-là : une, deux ou trois, selon la partie. */
export const emberFrom = (lot: number): number => 1 + Math.floor(stream(lot, 751)() * 3);
export const emberDue = (e: Embers | undefined, lot: number, won: number, busy: boolean): boolean => !e && !busy && won >= emberFrom(lot);
/** Ce que les braises perdent, de 1 à 0. `walk`, `run` : par mètre ; lire ou causer ne coûte rien. `idle` : par seconde, posées dans la neige pendant qu'on se bat. `fast` : au-delà de tant de fois sa marche, on court. */
export const EMBER = { walk: 1 / 85, run: 1 / 28, idle: 1 / 40, fast: 1.12, low: 0.35 } as const;
/** Mètres : d'où l'on peut verser le pot sur un dormeur sans le frôler. */
export const POUR = 4;
export const EMBERS = {
  title: 'Le feu des veilleurs', far: 'Là-haut, au bord du sentier, le feu des veilleurs est éteint. Au pied de la lanterne, quelqu’un a laissé un pot de braises.',
  pot: 'Un pot de braises', ask: 'De la fonte, et des charbons encore vifs. Quelqu’un devait le monter, et ne l’a pas fait.',
  rule: 'Il prend vos mains, et chaque pas use les braises. Courir les use trois fois plus vite. Là-haut, elles rallumeraient le feu. Près de ceux qui dorment dans les sapins, elles feraient autre chose.',
  choices: ['Le prendre', 'Le laisser'],
  low: 'Les braises pâlissent', lowLine: 'Ne courez plus.', down: 'Le pot est dans la neige', downLine: 'Finissez-en vite : les braises refroidissent.',
  late: 'Les braises sont mortes', lateLine: 'Il ne reste que de la cendre. Le feu des veilleurs ne brûlera plus.',
  fire: 'Le feu des veilleurs', cold: 'Des bûches noires dans un rond de pierres. Il manque des braises.', dead: 'Des bûches noires dans un rond de pierres. Personne ne montera plus.',
  lit: 'Le feu des veilleurs est rallumé', litLine: 'À chaque montée, venez vous y chauffer : votre prochaine nuit commencera avec une carte.',
  warm: 'Vos mains se délient', warmLine: 'Votre prochaine nuit commencera avec une carte.', again: 'Le bois craque. Vos mains sont déjà chaudes.',
  poured: 'Ils ne se sont pas levés', pouredLine: 'Vous avez renversé le pot sur ceux qui dormaient. Là-haut, le feu restera éteint.',
  told: ['Vous avez rallumé le feu des veilleurs. Il brûle encore, au bord du sentier.', 'Vous avez versé les braises des veilleurs sur des dormeurs. Là-haut, le feu est resté éteint.', 'Les braises sont mortes en route, et le feu des veilleurs avec elles.'],
  tobin: ['Il y a un feu là-haut ! Je le vois de ma fenêtre. C’est toi, hein ? Je le savais.', 'J’attendais de voir le feu des veilleurs. J’ai vu une lueur dans les sapins, et puis plus rien. C’était quoi ?', 'Le feu des veilleurs ne s’est pas rallumé. J’ai regardé longtemps, tu sais.'],
} as const;
export const emberLine = (e: Embers | undefined): TaleLine | null => (e ? { title: EMBERS.title, text: EMBERS.told[e.did], state: 'unique' } : null);
/** Ce que Tobin en dit, une fois. */
export function emberWord(e: Embers | undefined, who: FolkId): string | null { if (!e || e.said || who !== 'tobin') return null; e.said = true; return EMBERS.tobin[e.did]; }
export function cleanEmbers(v: unknown): Embers | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, warm, said } = v as Record<string, unknown>;
  return (did === 0 || did === 1 || did === 2) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(did === 0 && warm === true ? { warm: true as const } : {}), ...(said === true ? { said: true as const } : {}) } : null;
}
