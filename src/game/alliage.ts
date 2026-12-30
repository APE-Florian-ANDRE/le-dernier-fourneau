/** L'alliage : deux habitudes prises par un héros, choisies par le joueur et dans l'ordre qu'il veut. Quand la seconde joue juste après la première, l'alliage répond. La seconde dit ce qu'il donne, la première ce qu'il coûte. Texte et données ; `player/alliage.ts` le joue. */
import type { Alloy, AlloyPart, HeroId, HeroStats, Metal, Profile } from '../core/types';
import { wornAppui } from './appui';
import { wornConviction } from './conviction';
import { wornEnd } from './fin';
import { wornStrike } from './frappe';
import { wornGaze } from './regard';
import { wornSerie } from './serie';
import { wornBreath } from './souffle';

/** Habitudes qui peuvent s'allier : celles dont on voit le moment où elles jouent. Et de quel métal elles sont. */
export const ALLOY_PARTS: Readonly<Record<AlloyPart, { name: string; metal: Metal }>> = {
  appui: { name: 'Appui', metal: 'souffle' }, souffle: { name: 'Second souffle', metal: 'souffle' }, frappe: { name: 'Frappe', metal: 'fil' }, serie: { name: 'Enchaînement', metal: 'fil' }, regard: { name: 'Regard', metal: 'fil' }, fin: { name: 'Coup de grâce', metal: 'poids' }, conviction: { name: 'Conviction', metal: 'poids' },
};
const IDS = Object.keys(ALLOY_PARTS) as AlloyPart[];
export const METALS: Readonly<Record<Metal, { gives: string; costs: string; apply(s: HeroStats): void }>> = {
  souffle: { gives: 'Il vous rend beaucoup de souffle.', costs: 'Vous avez un peu moins de souffle en réserve.', apply: (s) => { s.maxStamina *= 0.95; } },
  fil: { gives: 'Votre prochain coup porte bien plus fort.', costs: 'Le reste du temps, vos coups portent un peu moins.', apply: (s) => { s.damage *= 0.97; } },
  poids: { gives: 'Les Sourds tout proches chancellent.', costs: 'Vous marchez un peu moins vite.', apply: (s) => { s.speed *= 0.97; } },
};
/** Neuf alliages, du premier métal au second. */
export const ALLOYS: Readonly<Record<Metal, Readonly<Record<Metal, string>>>> = {
  souffle: { souffle: 'Haleine longue', fil: 'Souffle de lame', poids: 'Vent debout' },
  fil: { souffle: 'Coupe franche', fil: 'Double fil', poids: 'Lame lourde' },
  poids: { souffle: 'Contrepoids', fil: 'Merlin', poids: 'Billot' },
};
/** Habitudes prises avant de pouvoir allier. */
export const ALLOY_FROM = 3;
export const ALLOY_TEXT = {
  title: 'Alliage', offer: 'Vos habitudes peuvent s’allier', rule: 'Choisissez-en deux, dans l’ordre. Quand la seconde joue juste après la première, l’alliage répond. La seconde dit ce qu’il donne, la première ce qu’il coûte.',
  think: 'Allier deux habitudes', other: 'En choisir un autre', leave: 'Plus tard', first: 'D’abord', then: 'Puis', how: 'Prenez trois habitudes de combat, puis alliez-en deux dans la maîtrise.', asleep: 'Il dort tant que vous ne portez pas ces deux habitudes.',
} as const;

/** Celles que ce héros porte et que l'on verra jouer. Une frappe d'estoc ou de haut en bas ne se signale pas. */
export function partsOn(p: Profile, h: HeroId): AlloyPart[] {
  const strike = wornStrike(p, h), on: Record<AlloyPart, unknown> = { appui: wornAppui(p, h), souffle: wornBreath(p, h), frappe: strike === 'cote' || strike === 'plein' || strike === 'vif', serie: wornSerie(p, h), regard: wornGaze(p, h), fin: wornEnd(p, h), conviction: wornConviction(p, h) };
  return IDS.filter((id) => on[id]);
}
export const canAlloy = (p: Profile, h: HeroId): boolean => partsOn(p, h).length >= ALLOY_FROM;
/** Celui qu'il a choisi, même endormi. */ export const ownAlloy = (p: Profile, h: HeroId): Alloy | null => p.alliages[h] ?? null;
/** Celui qui joue : les deux habitudes sont portées. */
export function wornAlloy(p: Profile, h: HeroId): Alloy | null { const a = ownAlloy(p, h); if (!a) return null; const on = partsOn(p, h); return on.includes(a.a) && on.includes(a.b) ? a : null; }
export function alloyCard({ a, b }: Alloy): { name: string; pair: [string, string]; text: string; cost: string } {
  const x = ALLOY_PARTS[a], y = ALLOY_PARTS[b]; return { name: ALLOYS[x.metal][y.metal], pair: [x.name, y.name], text: METALS[y.metal].gives, cost: METALS[x.metal].costs };
}
export const alloyApply = (s: HeroStats, a: Alloy): void => METALS[ALLOY_PARTS[a.a].metal].apply(s);
export function setAlloy(p: Profile, h: HeroId, a: Alloy | null): boolean {
  if (!a) { if (!p.alliages[h]) return false; delete p.alliages[h]; return true; }
  const on = partsOn(p, h), old = p.alliages[h]; if (!canAlloy(p, h) || a.a === a.b || !on.includes(a.a) || !on.includes(a.b) || (old?.a === a.a && old.b === a.b)) return false; p.alliages[h] = { a: a.a, b: a.b }; return true;
}
const isPart = (v: unknown): v is AlloyPart => typeof v === 'string' && Object.hasOwn(ALLOY_PARTS, v);
export function cleanAlloys(v: unknown, heroes: readonly HeroId[]): Profile['alliages'] {
  const out: Profile['alliages'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const { a, b } = ((v as Record<string, unknown>)[h] ?? {}) as Record<string, unknown>; if (isPart(a) && isPart(b) && a !== b) out[h] = { a, b }; } return out;
}
