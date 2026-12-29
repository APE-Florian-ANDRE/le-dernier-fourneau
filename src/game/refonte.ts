/** L'arme refaite : tenir deux nuits avec l'arme d'un garde, et Maud peut refaire celle du héros sur l'une des formes essayées. Pour de bon, avec son défaut. */
import type { ArmId, HeroId, Profile, TaleLine } from '../core/types';
import { ARM_IDS, isArm, type BoonId } from './errands';

/** Nuits à tenir, et formes que Maud propose : les dernières essayées. */
export const REFONTE_NEED = 2, REFONTE_OFFER = 2;
export const REFONTE = {
  name: 'Arme refaite', ask: 'Refaire mon arme',
  who: ['Deux nuits avec le fer d’un autre, et vous voilà. Vos mains ont changé de place sur la poignée, vous ne l’avez pas remarqué.', 'Je peux refaire la vôtre sur cette forme. Le même fer, la même marque. Seulement, un fer que l’on rouvre une fois ne se rouvre pas deux.'],
  once: 'C’est pour toutes les nuits à venir. Une arme trouvée en chemin pourra encore la remplacer, le temps d’une nuit.',
  done: 'Tenez. Elle est encore tiède. Ne la montrez pas trop aux autres : ils vont tous en vouloir une.', thanks: 'Merci', later: 'Elle me va comme elle est',
  title: 'Le fer d’un autre', half: 'Vous avez tenu une nuit avec l’arme d’un garde. Encore une, et Maud aura quelque chose à vous proposer.', where: 'Maud, à la forge, peut refaire votre arme sur la forme d’une de celles que vous avez essayées.',
  rack: 'La vôtre attendra au râtelier, le temps de cette nuit.',
} as const;
type Book = Pick<Profile, 'refaites'>;
export const formOf = (p: Book, h: HeroId): ArmId | null => p.refaites[h]?.kept ?? null;
/** Une nuit tenue avec ces préparatifs : la forme essayée passe en dernier. */
export function tried(p: Book, h: HeroId, boons: readonly BoonId[]): void {
  const arm = boons.find(isArm); if (!arm || formOf(p, h)) return;
  const r = (p.refaites[h] ??= { n: 0, tried: [] }); r.n = Math.min(99, r.n + 1); r.tried = [...r.tried.filter((a) => a !== arm), arm];
}
/** Ce que Maud propose, la dernière essayée d'abord ; vide si c'est trop tôt, ou déjà fait. */
export function formsOf(p: Book, h: HeroId): ArmId[] { const r = p.refaites[h]; return !r || r.kept || r.n < REFONTE_NEED ? [] : r.tried.slice(-REFONTE_OFFER).reverse(); }
export function reforge(p: Book, h: HeroId, arm: ArmId): boolean { if (!formsOf(p, h).includes(arm)) return false; p.refaites[h]!.kept = arm; return true; }
/** L'arme trouvée passe devant : les deux formes ne s'ajoutent jamais. */
export const inHand = (p: Book, h: HeroId, boons: readonly BoonId[]): readonly BoonId[] => { const kept = formOf(p, h); return !kept || boons.some(isArm) ? boons : [...boons, kept]; };
export const refonteLine = (p: Book, h: HeroId): TaleLine | null => { const r = p.refaites[h]; return !r || r.kept ? null : { title: REFONTE.title, text: r.n < REFONTE_NEED ? REFONTE.half : REFONTE.where, state: 'encours' }; };
export function cleanRefaites(v: unknown, heroes: readonly HeroId[]): Profile['refaites'] {
  const out: Profile['refaites'] = {}, obj = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null ? x as Record<string, unknown> : null), all = obj(v); if (!all) return out;
  for (const h of heroes) {
    const r = obj(all[h]), n = r?.n, list = Array.isArray(r?.tried) ? r.tried as unknown[] : []; if (!r || typeof n !== 'number' || !(n >= 1)) continue;
    const seen = [...new Set(list)].filter((a): a is ArmId => ARM_IDS.includes(a as ArmId)), kept = seen.find((a) => a === r.kept); if (seen.length) out[h] = { n: Math.min(99, Math.floor(n)), tried: seen, ...(kept ? { kept } : {}) };
  }
  return out;
}
