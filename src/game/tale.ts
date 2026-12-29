/** Ce que les rencontres du chemin ont laissé : quêtes uniques, ronde du jour. Une partie n'en garde qu'une version, celle que l'on a choisie. */
import type { ArmId, Matters, TaleLine, TraitId } from '../core/types';

/** Issue de la rencontre d'Aubin : 0 le cuir, 1 la résine, 2 sa lance. `turn` : le tour où l'on a choisi. `thanked` : il a tenu parole. */
export interface AubinTale { did: 0 | 1 | 2; turn: number; thanked?: true }
export type RoundId = 'cairns' | 'compter' | 'menage';
/** Ronde acceptée. `lit` : cairns rallumés. `over` : finie, ou manquée. */
export interface Round { id: RoundId; turn: number; lit: number[]; over?: 'tenue' | 'manquee' }
export interface Tale { aubin?: AubinTale; /** 0 brisé, 1 tourné vers la vallée, 2 gardé. */ masque?: 0 | 1 | 2; round?: Round }

/** Ce que chaque issue apprend au héros. */
export const LEFT: Readonly<Record<'aubin' | 'masque', readonly [TraitId, TraitId, TraitId]>> = { aubin: ['pas_de_guet', 'sang_froid', 'dos_tourne'], masque: ['fer_brise', 'face_vallee', 'masque_garde'] };
export const AUBIN_NEED = { cuir: 2, resine: 2 } as const, AUBIN_ARM: ArmId = 'arme_longue', AUBIN_PACK: Matters = { fer: 3, cuir: 2, resine: 2 };

interface RoundDef { title: string; /** Ce que l'on répond pour la prendre. */ say: string; brief: string; goalText: string; got: Partial<Matters>; gold: number }
export const ROUNDS: Readonly<Record<RoundId, RoundDef>> = {
  cairns: { title: 'La ronde des cairns', say: 'Rallumer les cairns', brief: 'Il y en a trois le long du chemin. Un lumignon au pied de chacun, et ceux qui montent sauront où poser les yeux.', goalText: 'Planter un lumignon au pied des trois cairns du chemin.', got: { resine: 1 }, gold: 12 },
  compter: { title: 'Compter ceux qui dorment', say: 'Aller les compter, sans bruit', brief: 'Approchez à cinq pas, sans en réveiller un, le temps de les compter. Moi, je n’ai plus le pied pour ça.', goalText: 'S’arrêter à cinq pas des Sourds du chemin sans en réveiller un.', got: { cuir: 2, resine: 2 }, gold: 0 },
  menage: { title: 'Faire le ménage', say: 'Ne pas en laisser un debout', brief: 'Tous ceux qui barrent la route. Je n’aime pas demander ça. Je l’aurais fait.', goalText: 'Abattre tous les Sourds qui barrent le chemin.', got: { fer: 4 }, gold: 0 },
};
export const CAIRN_COUNT = 3;
/** Deux rondes au choix ; sans Sourds sur la route, il ne reste que les cairns. */
export const roundsOf = (turn: number, foes: boolean): RoundId[] => (foes ? [(['cairns', 'menage', 'compter'] as const)[turn % 3]!, (['compter', 'cairns', 'menage'] as const)[turn % 3]!] : ['cairns']);

const AUBIN_TOLD = ['Vous lui avez bandé la jambe avec votre cuir.', 'Vous lui avez laissé de quoi faire un feu.', 'Vous avez pris le fer de sa lance. On ne l’a pas revu sur le chemin.'] as const;
const MASK_TOLD = ['Vous l’avez brisé.', 'Vous l’avez tourné vers la vallée.', 'Vous l’avez gardé.'] as const;
/** Pour le journal, la ronde d'abord. Ce qu'on n'a pas encore rencontré n'est jamais annoncé. */
export function taleLines(t: Tale, turn: number): TaleLine[] {
  const out: TaleLine[] = [], { round, aubin, masque } = t;
  if (round && round.turn === turn) { const d = ROUNDS[round.id]; out.push({ title: d.title, text: round.id === 'cairns' && !round.over ? [d.goalText, `${round.lit.length} sur ${CAIRN_COUNT}.`].join(' ') : d.goalText, state: round.over ?? 'encours' }); }
  if (aubin) out.push({ title: 'Aubin, garde de la descente', text: AUBIN_TOLD[aubin.did], state: 'unique' });
  if (masque !== undefined) out.push({ title: 'Le masque ôté', text: MASK_TOLD[masque], state: 'unique' });
  return out;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const third = (v: unknown): v is 0 | 1 | 2 => v === 0 || v === 1 || v === 2;
const turnOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1e6, Math.max(0, Math.floor(v))) : 0);
export function cleanTale(v: unknown): Tale {
  const out: Tale = {}; if (!isObj(v)) return out;
  if (isObj(v.aubin) && third(v.aubin.did)) out.aubin = { did: v.aubin.did, turn: turnOf(v.aubin.turn), ...(v.aubin.thanked === true ? { thanked: true as const } : {}) };
  if (third(v.masque)) out.masque = v.masque;
  if (isObj(v.round) && typeof v.round.id === 'string' && Object.hasOwn(ROUNDS, v.round.id)) {
    const { lit, over } = v.round;
    out.round = { id: v.round.id as RoundId, turn: turnOf(v.round.turn), lit: Array.isArray(lit) ? [0, 1, 2].filter((i) => lit.includes(i)) : [], ...(over === 'tenue' || over === 'manquee' ? { over } : {}) };
  }
  return out;
}
