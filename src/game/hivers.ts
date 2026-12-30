/** L'hiver d'après : une fois nommé, on peut refermer le registre. L'aventure rejoint les autres hivers, le village et ses choix recommencent avec un autre tirage, et l'on n'emporte qu'une moitié de ce que l'on avait. Texte et données, sans rien écrire. */
import type { HeroId, Profile } from '../core/types';
import { CHOICE_IDS, type Chosen } from './choices';
import { isName, NAMES, type NameId } from './noms';
import { isSaison, type SaisonId } from './saisons';
import { cleanTale, type Tale } from './tale';

/** `mains` : ce que les quatre héros savent faire. `affaires` : ce que l'on possède. */
export type Keep = 'mains' | 'affaires';
export interface Winter { hero: HeroId; name: NameId; tale: Tale; chosen: Chosen; vigil: number; /** Absent : un hiver comme un autre. */ saison?: SaisonId }
/** Au-delà, le plus ancien s'oublie. */
export const WINTERS = 12;
export const KEEPS: Readonly<Record<Keep, { say: string; stays: string; goes: string }>> = {
  mains: { say: 'Garder vos mains', stays: 'La maîtrise des quatre héros reste : attributs, gestes, voies, traits, plis, appuis, accents, élans, armes à l’ordre, cicatrices, tours de main et bottes.', goes: 'L’or, les pièces, la matière, les trouvailles et les améliorations vont au village.' },
  affaires: { say: 'Garder vos affaires', stays: 'L’or, les pièces, la matière, les trouvailles et les améliorations restent.', goes: 'Les quatre héros oublient leur maîtrise. Ils pourront en apprendre une autre.' },
};
export const PAGE = {
  open: 'Refermer cet hiver', title: 'L’hiver d’après',
  what: ['L’hiver passe, et votre histoire rejoint celles que l’on raconte. Tout recommence : les cinq nuits, le village, le chemin, et chaque choix.', 'Les records, les faits d’armes, le carnet, l’arène et les parures vous restent.'],
  sure: 'On n’y revient pas. Refermer ?', no: 'Pas encore',
  past: 'Les autres hivers', back: 'Revenir à cet hiver',
  arrive: ['La neige a fondu, puis elle est revenue, et les cloches d’en bas avec elle. Je ne pensais pas rouvrir ce registre.', 'On raconte encore l’autre hiver :'],
  label: 'Se souvenir', cairn: 'Les autres hivers', stones: 'Le village a posé ces pierres pour ceux que l’on raconte encore :',
} as const;
export const winterName = (w: Pick<Winter, 'name'>): string => NAMES[w.name].name;

const HANDS = (): Pick<Profile, 'held' | 'arts' | 'voies' | 'twin' | 'plis' | 'appuis' | 'accents' | 'elans' | 'frappes' | 'fins' | 'series' | 'sursauts' | 'attentes' | 'regards' | 'souffles' | 'repas' | 'alliages' | 'voeux' | 'contres' | 'convictions' | 'tempers' | 'renonces' | 'noeuds' | 'innes' | 'corps' | 'ordres' | 'scars' | 'tours' | 'bottes' | 'noires' | 'passes' | 'learned' | 'traits' | 'bent' | 'roots'> => ({ held: {}, arts: {}, voies: {}, twin: {}, plis: {}, appuis: {}, accents: {}, elans: {}, frappes: {}, fins: {}, series: {}, sursauts: {}, attentes: {}, regards: {}, souffles: {}, repas: {}, alliages: {}, voeux: {}, contres: {}, convictions: {}, tempers: {}, renonces: {}, noeuds: {}, innes: {}, corps: {}, ordres: {}, scars: {}, tours: {}, bottes: {}, noires: {}, passes: {}, learned: {}, traits: [], bent: {}, roots: {} });
const GOODS = (): Pick<Profile, 'gold' | 'upgrades' | 'gear' | 'equipped' | 'gearLevels' | 'shards' | 'matter' | 'curios' | 'graves' | 'refaites'> => ({ graves: {}, refaites: {}, gold: 0, upgrades: {}, gear: [], equipped: {}, gearLevels: {}, shards: 0, matter: { fer: 0, cuir: 0, resine: 0 }, curios: [] });
/** Ce qui repart de zéro dans la partie du joueur ; le reste ne bouge pas. */
export const cleared = (keep: Keep): Partial<Profile> => ({ nightsWon: 0, quests: {}, oaths: {}, ...(keep === 'mains' ? GOODS() : HANDS()) });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export function cleanWinters(v: unknown, heroes: readonly HeroId[]): Winter[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((w): Winter[] => {
    if (!isObj(w)) return []; const { name, vigil } = w, hero = heroes.find((h) => h === w.hero); if (!hero || !isName(name)) return [];
    const chosen: Chosen = {}; if (isObj(w.chosen)) for (const id of CHOICE_IDS) { const a = w.chosen[id]; if (a === 0 || a === 1) chosen[id] = a; }
    return [{ hero, name, tale: cleanTale(w.tale), chosen, vigil: typeof vigil === 'number' && vigil > 0 ? Math.min(9999, Math.floor(vigil)) : 0, ...(isSaison(w.saison) && { saison: w.saison }) }];
  }).slice(-WINTERS);
}
