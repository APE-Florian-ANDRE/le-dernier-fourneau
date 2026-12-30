/** Le corps : à force de tenir, un héros change de carrure. On renforce un attribut et l'on en cède un autre, trois fois par héros, pour toujours. Le même renforcé deux fois ouvre une aptitude. Texte et données ; `player/hero.ts` joue les aptitudes. */
import type { AttrId, HeroId, HeroStats, Profile } from '../core/types';

/** Renforcé, puis cédé. */
export type Shift = readonly [up: AttrId, down: AttrId];
interface Attr { name: string; up: string; down: string; /** Ce qu'ouvre un second renfort. */ apt: { name: string; text: string }; /** `k` : rangs, en plus ou en moins. */ apply(s: HeroStats, k: number): void }
export const ATTRS: Readonly<Record<AttrId, Attr>> = {
  coffre: { name: 'Coffre', up: '8 PV de plus.', down: '8 PV de moins.', apt: { name: 'Tenir debout', text: 'À chaque répit, vous remontez au moins au tiers de vos PV.' }, apply: (s, k) => { s.maxHp += 8 * k; } },
  souffle: { name: 'Souffle', up: 'Endurance augmentée de 6, elle revient 2 % plus vite.', down: 'Endurance réduite de 6, elle revient 2 % moins vite.', apt: { name: 'Second souffle', text: 'Quand vous êtes à bout, un quart de votre endurance revient d’un coup. Il lui faut ensuite longtemps.' }, apply: (s, k) => { s.maxStamina += 6 * k; s.staminaRegen *= 1 + 0.02 * k; } },
  bras: { name: 'Bras', up: 'Dégâts augmentés de 5 %.', down: 'Dégâts réduits de 5 %.', apt: { name: 'Geste qui pèse', text: 'Une mise à mort fait chanceler les Sourds tout proches.' }, apply: (s, k) => { s.damage *= 1 + 0.05 * k; } },
  pied: { name: 'Pied', up: 'Vous allez 4 % plus vite, et courir coûte 8 % de moins.', down: 'Vous allez 4 % moins vite, et courir coûte 8 % de plus.', apt: { name: 'Pied léger', text: 'Après une esquive au dernier instant, courir ne coûte rien un moment.' }, apply: (s, k) => { s.speed *= 1 + 0.04 * k; s.runCost *= 1 - 0.08 * k; } },
  garde: { name: 'Garde', up: 'La garde encaisse 10 % de mieux, et la parade pardonne un peu plus.', down: 'La garde encaisse 10 % de moins, et la parade pardonne un peu moins.', apt: { name: 'Garde pleine', text: 'Même levée du mauvais côté, votre garde arrête presque tout.' }, apply: (s, k) => { s.guardEfficiency *= 1 + 0.1 * k; s.parryWindow += 0.012 * k; } },
};
export const ATTR_IDS = Object.keys(ATTRS) as AttrId[];
/** Vagues tenues avec un héros avant chaque changement. */
export const CORPS_WAVES = [10, 25, 45] as const;
/** Renforts du même attribut qui ouvrent son aptitude. */
export const APT_FROM = 2;
/** PV rendus au répit par « Tenir debout », en part du plein. */
export const STAND = 1 / 3;
export const CORPS = {
  title: 'Votre corps change', ask: 'Renforcez un attribut, puis cédez-en un autre.', news: 'Au village, dans la maîtrise, vous pourrez renforcer un attribut et en céder un autre.',
  up: 'Renforcer :', down: 'Céder :', now: 'Il s’ouvre une aptitude.', later: 'Renforcé deux fois, il ouvrirait une aptitude.', sure: 'On n’y revient pas. Changer ainsi ?', undo: 'Changer d’avis', worn: 'Corps',
} as const;
type Book = Pick<Profile, 'corps' | 'held'>;
export const shiftsOf = (p: Pick<Profile, 'corps'>, h: HeroId): readonly Shift[] => p.corps[h] ?? [];
export const rankOf = (p: Pick<Profile, 'corps'>, h: HeroId, id: AttrId): number => shiftsOf(p, h).reduce((n, [up, down]) => n + (up === id ? 1 : down === id ? -1 : 0), 0);
export const aptsOf = (p: Pick<Profile, 'corps'>, h: HeroId): AttrId[] => ATTR_IDS.filter((id) => rankOf(p, h, id) >= APT_FROM);
export const corpsDue = (p: Book, h: HeroId): boolean => CORPS_WAVES.filter((n) => (p.held[h] ?? 0) >= n).length > shiftsOf(p, h).length;
/** Ce que l'on a cédé ne se reprend pas, ce que l'on a renforcé ne se cède pas. */
export const canRaise = (p: Pick<Profile, 'corps'>, h: HeroId, id: AttrId): boolean => rankOf(p, h, id) >= 0;
export const canYield = (p: Pick<Profile, 'corps'>, h: HeroId, id: AttrId, up: AttrId): boolean => id !== up && rankOf(p, h, id) <= 0;
export function shift(p: Book, h: HeroId, up: AttrId, down: AttrId): boolean {
  if (!corpsDue(p, h) || !canRaise(p, h, up) || !canYield(p, h, down, up)) return false; (p.corps[h] ??= []).push([up, down]); return true;
}
export function applyCorps(s: HeroStats, shifts: readonly Shift[]): void { for (const [up, down] of shifts) { ATTRS[up].apply(s, 1); ATTRS[down].apply(s, -1); } }
export function cleanCorps(v: unknown, heroes: readonly HeroId[]): Profile['corps'] {
  const out: Profile['corps'] = {}; if (typeof v !== 'object' || v === null) return out; const known = (x: unknown): x is AttrId => ATTR_IDS.includes(x as AttrId);
  for (const h of heroes) {
    const list = (v as Record<string, unknown>)[h]; if (!Array.isArray(list)) continue; const book: Pick<Profile, 'corps'> = { corps: { [h]: [] } }, kept = book.corps[h]!;
    for (const s of list as unknown[]) if (kept.length < CORPS_WAVES.length && Array.isArray(s) && known(s[0]) && known(s[1]) && canRaise(book, h, s[0]) && canYield(book, h, s[1], s[0])) kept.push([s[0], s[1]]);
    if (kept.length) out[h] = kept;
  }
  return out;
}
