/** La Coupe des Braises : quatre champions à la suite, une trempe au choix entre deux combats, éliminé à la première défaite. Pur. */
import type { TemperView } from '../core/duel';
import type { HeroId, HeroStats } from '../core/types';

export const CUP = { bouts: 4, /** Champions à battre d'abord. */ need: 3, /** Or par combat gagné, puis pour la Coupe. */ bout: 20, gold: 80, shards: 1 } as const;

type Field = 'maxHp' | 'maxStamina' | 'staminaRegen' | 'speed' | 'damage' | 'reach' | 'parryWindow' | 'guardEfficiency' | 'runCost' | 'skillCooldown';
interface Temper { name: string; good: string; bad: string; mul: Readonly<Partial<Record<Field, number>>>; /** À l'arc, si le texte change. */ bow?: string }
/** Chaque trempe donne et prend. Aucune ne touche au rythme ni au poids des coups. */
export const TEMPERS = {
  fil: { name: 'Fil nu', good: 'Dégâts +20 %.', bad: 'PV : 15 % en moins.', mul: { damage: 1.2, maxHp: 0.85 } },
  cuir: { name: 'Double cuir', good: 'PV +20 %.', bad: 'Déplacement : 8 % en moins.', mul: { maxHp: 1.2, speed: 0.92 } },
  oeil: { name: 'Œil du forgeron', good: 'Temps pour parer +40 %.', bad: 'Garde simple : 25 % moins solide.', mul: { parryWindow: 1.4, guardEfficiency: 0.75 } },
  plomb: { name: 'Garde de plomb', good: 'Garde 35 % plus solide.', bad: 'Temps pour parer : 25 % en moins.', mul: { guardEfficiency: 1.35, parryWindow: 0.75 } },
  manche: { name: 'Long manche', good: 'Allonge +10 %.', bad: 'Dégâts : 8 % en moins.', mul: { reach: 1.1, damage: 0.92 }, bow: 'Traits 10 % plus rapides et plus tendus.' },
  corde: { name: 'Semelles de corde', good: 'Déplacement +10 %, course moins fatigante.', bad: 'PV : 10 % en moins.', mul: { speed: 1.1, runCost: 0.75, maxHp: 0.9 } },
  poumon: { name: 'Poumon de forge', good: 'Le souffle revient 30 % plus vite.', bad: 'Endurance : 20 % en moins.', mul: { staminaRegen: 1.3, maxStamina: 0.8 } },
  appel: { name: 'Appel du four', good: 'Compétence prête 40 % plus tôt.', bad: 'Le souffle revient 12 % moins vite.', mul: { skillCooldown: 0.6, staminaRegen: 0.88 } },
} as const satisfies Record<string, Temper>;
export type TemperId = keyof typeof TEMPERS;
export const TEMPER_IDS = Object.keys(TEMPERS) as TemperId[];

/** Une Coupe en cours. Elle vit le temps de la descente : quitter la Fosse y met fin. */
export interface Cup { readonly field: readonly string[]; bout: number; held: TemperId[]; offer: TemperId[]; /** Trempes déjà proposées : elles ne reviennent pas. */ seen: TemperId[] }

function draw<T>(from: readonly T[], n: number, rng: () => number): T[] {
  const l = [...from], out: T[] = [];
  while (out.length < n && l.length) out.push(...l.splice(Math.min(l.length - 1, Math.floor(rng() * l.length)), 1));
  return out;
}
/** Quatre champions distincts, du plus indulgent au plus rude. */
export function newCup(ranked: readonly string[], rng: () => number): Cup {
  const chosen = new Set(draw(ranked, CUP.bouts, rng));
  return { field: ranked.filter((id) => chosen.has(id)), bout: 0, held: [], offer: [], seen: [] };
}
/** Après une victoire : deux trempes jamais vues, ou rien si c'était le dernier combat. Vrai si la Coupe est gagnée. */
export function advance(c: Cup, rng: () => number): boolean {
  if (c.bout >= c.field.length - 1) return true;
  c.offer = draw(TEMPER_IDS.filter((t) => !c.seen.includes(t)), 2, rng); c.seen.push(...c.offer); return false;
}
/** Prend une trempe et passe au combat suivant ; faux si elle n'était pas proposée. */
export function temper(c: Cup, id: string): boolean {
  const t = c.offer.find((x) => x === id); if (!t) return false;
  c.held.push(t); c.offer = []; c.bout++; return true;
}
export function tempered(st: HeroStats, held: readonly TemperId[]): HeroStats {
  const out = { ...st };
  for (const id of held) for (const [k, m] of Object.entries(TEMPERS[id].mul) as [Field, number][]) out[k] *= m;
  out.maxHp = Math.round(out.maxHp); out.maxStamina = Math.round(out.maxStamina); return out;
}
export const temperView = (id: TemperId, hero: HeroId): TemperView => { const t: Temper = TEMPERS[id]; return { id, name: t.name, good: hero === 'sifa' && t.bow ? t.bow : t.good, bad: t.bad }; };
