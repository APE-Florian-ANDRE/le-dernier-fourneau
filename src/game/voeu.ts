/** Le vœu : un héros aguerri jure de se passer d'un geste tant que des Sourds sont debout. Chaque vague tenue ainsi le renforce ; le geste reste sous la main, et s'en servir rompt le vœu pour la nuit. Tenu assez de nuits, le vœu est accompli : le geste revient et porte un fruit. `player/voeu.ts` le joue. */
import type { HeroId, HeroStats, Profile, Vow, VowId, VowNews } from '../core/types';
import { renonceOf } from './renonce';

/** `waves` : vagues tenues avec ce héros avant de pouvoir jurer. `nights` : nuits à tenir. `least` : vagues d'une nuit pour qu'elle compte. */
export const VOW = { waves: 20, nights: 3, least: 4 } as const;
export const VOWS: Readonly<Record<VowId, { name: string; ask: string; fruit: string; text: string; cost: string; apply(s: HeroStats): void }>> = {
  garde: { name: 'Sans lever la garde', ask: 'Tant que des Sourds sont debout, vous ne gardez plus.', fruit: 'La garde rare', text: 'Levée après un long moment sans garder, votre garde fait chanceler les Sourds tout proches.', cost: 'Votre garde encaisse un peu moins bien.', apply: (s) => { s.guardEfficiency *= 0.92; } },
  esquive: { name: 'Sans esquiver', ask: 'Tant que des Sourds sont debout, vous n’esquivez plus.', fruit: 'Le pas rare', text: 'Après un long moment sans esquiver, une esquive vous rend du souffle et ouvre une riposte.', cost: 'Vous avez un peu moins de souffle en réserve.', apply: (s) => { s.maxStamina *= 0.95; } },
  competence: { name: 'Sans la compétence', ask: 'Tant que des Sourds sont debout, vous ne lancez plus votre compétence.', fruit: 'La compétence rare', text: 'Lancée après un long moment, votre compétence rend le coup suivant bien plus fort.', cost: 'Elle met un peu plus de temps à revenir.', apply: (s) => { s.skillCooldown *= 1.05; } },
};
export const VOW_IDS = Object.keys(VOWS) as VowId[];
export const VOW_TEXT = {
  title: 'Vœu', fruit: 'Fruit du vœu', offer: 'Faire un vœu', rule: 'Choisissez un geste dont vous vous passerez. Chaque vague tenue ainsi vous rend un peu de vie, et vos coups sont plus forts jusqu’à l’aube. Plus le geste vous manque, plus le vœu rapporte. Le geste reste sous votre main : vous en servir rompt le vœu, et vos coups faiblissent pour la nuit.',
  goal: 'Trois nuits tenues, et le geste vous revient avec un fruit.', think: 'Y réfléchir', leave: 'Pas maintenant', drop: 'S’en délier', other: 'Porter un autre fruit',
  so: ['Aucune nuit tenue pour l’instant.', 'Une nuit tenue sur trois.', 'Deux nuits tenues sur trois.'],
  broken: 'Vœu rompu', brokenLine: 'Vous avez fait le geste juré. Vos coups faiblissent jusqu’à l’aube.',
  news: { rompu: 'Le vœu n’a pas tenu. Cette nuit ne compte pas, les autres restent.', tenu: 'Le vœu a tenu toute la nuit.', accompli: 'Le vœu est accompli. Le geste vous revient, et il porte un fruit.' },
  where: 'La page Maîtrise en dit plus.', how: 'Un héros aguerri peut jurer de se passer d’un geste.',
} as const;

/** Le vœu en cours. Il dort si l'on a renoncé à ce geste. */
export const wornVow = (p: Profile, h: HeroId): VowId | null => { const on = p.voeux[h]?.on; return on && renonceOf(p, h) !== on ? on : null; };
/** Le fruit porté ; même règle. */
export const wornFruit = (p: Profile, h: HeroId): VowId | null => { const f = p.voeux[h]?.fruit; return f && renonceOf(p, h) !== f ? f : null; };
export const vowNights = (p: Profile, h: HeroId): number => p.voeux[h]?.n ?? 0;
/** Ce qu'il peut encore jurer. */
export const vowsLeft = (p: Profile, h: HeroId): VowId[] => ((p.held[h] ?? 0) < VOW.waves ? [] : VOW_IDS.filter((id) => !p.voeux[h]?.done?.includes(id) && renonceOf(p, h) !== id));
export const fruitsOf = (p: Profile, h: HeroId): readonly VowId[] => p.voeux[h]?.done ?? [];
/** Jure, ou se délie : les nuits déjà tenues sont alors perdues. */
export function setVow(p: Profile, h: HeroId, id: VowId | null): boolean {
  const v = p.voeux[h]; if (id === null) { if (!v?.on) return false; delete v.on; delete v.n; return true; }
  if (v?.on || !vowsLeft(p, h).includes(id)) return false; (p.voeux[h] ??= {}).on = id; return true;
}
export function setFruit(p: Profile, h: HeroId, id: VowId): boolean { const v = p.voeux[h]; if (!v?.done?.includes(id) || v.fruit === id) return false; v.fruit = id; return true; }
/** La nuit est finie : `waves` vagues tenues, vœu rompu ou non. */
export function vowed(p: Profile, h: HeroId, waves: number, broken: boolean): { what: VowId; how: VowNews } | null {
  const what = wornVow(p, h), v = p.voeux[h]; if (!what || !v) return null; if (broken) return { what, how: 'rompu' }; if (waves < VOW.least) return null;
  v.n = (v.n ?? 0) + 1; if (v.n < VOW.nights) return { what, how: 'tenu' }; delete v.on; delete v.n; (v.done ??= []).push(what); v.fruit = what; return { what, how: 'accompli' };
}
export function cleanVows(v: unknown, heroes: readonly HeroId[]): Profile['voeux'] {
  const out: Profile['voeux'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const k = (v as Record<string, unknown>)[h]; if (typeof k !== 'object' || k === null) continue; const { on, n, done, fruit } = k as Record<string, unknown>, had = Array.isArray(done) ? VOW_IDS.filter((x) => done.includes(x)) : [], id = VOW_IDS.find((x) => x === on && !had.includes(x)), worn = had.find((x) => x === fruit), w: Vow = {};
    if (id) { w.on = id; if (typeof n === 'number' && Number.isInteger(n) && n > 0 && n < VOW.nights) w.n = n; } if (had.length) { w.done = had; w.fruit = worn ?? had[0]!; } if (id || had.length) out[h] = w;
  }
  return out;
}
