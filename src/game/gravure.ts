/** La gravure : l'arme d'un héros prend le nom des Sourds qu'il a le plus abattus. Maud ne la grave qu'une fois : contre laquelle des deux espèces, et pour quoi faire. Texte et données ; `player/hero.ts` la joue. */
import type { FoeKind, Grave, GraveHow, HeroId, HeroStats, Profile, TaleLine } from '../core/types';
import { FOE_KINDS, pageOf } from './foebook';

/** Sourds abattus par ce héros avant que Maud propose, et part que chaque espèce offerte doit avoir. */
export const GRAVE_NEED = { all: 90, each: 10 } as const;
interface How { name: string; say: string; text: string; cost: string; apply(s: HeroStats): void }
export const HOWS: Readonly<Record<GraveHow, How>> = {
  effroi: { name: 'Effroi', say: 'Qu’ils la craignent', text: 'Le premier coup que vous portez à chacun d’eux le fait chanceler.', cost: 'Dégâts réduits de 3 %.', apply: (s) => { s.damage *= 0.97; } },
  moisson: { name: 'Moisson', say: 'Qu’elle me tienne debout', text: 'En abattre un vous rend du souffle, et un peu de vie.', cost: '4 PV de moins.', apply: (s) => { s.maxHp -= 4; } },
  deroute: { name: 'Déroute', say: 'Que les autres le voient tomber', text: 'Quand l’un d’eux tombe sous vos coups, les Sourds proches chancellent.', cost: 'Endurance réduite de 3.', apply: (s) => { s.maxStamina -= 3; } },
};
export const HOW_IDS = Object.keys(HOWS) as GraveHow[];
export const GRAVE = {
  name: 'Arme gravée', ask: 'Graver mon arme',
  who: ['Donnez. Oui, je vois. Le fil raconte tout, quand on sait regarder. Il y en a deux qui reviennent plus que les autres.', 'Je peux y mettre un nom, sous la poignée, là où votre main le trouvera. Lequel ?'],
  how: 'Et que voulez-vous qu’elle en fasse ?', once: 'Je ne grave une arme qu’une fois. Le fer ne reprend pas deux noms.',
  done: 'C’est fait. Vous ne la sentirez pas plus lourde. Eux, si.', thanks: 'Merci', back: 'Un autre nom', later: 'Pas aujourd’hui',
  title: 'Un nom sous la poignée', where: 'Maud, à la forge, a regardé votre arme. Elle peut y graver le nom des Sourds que vous avez le plus abattus.',
} as const;
type Book = Pick<Profile, 'graves'>;
const slain = (p: Book, h: HeroId): [FoeKind, number][] => { const n = p.graves[h]?.n ?? {}; return FOE_KINDS.filter((k) => pageOf(k).drill && (n[k] ?? 0) > 0).map((k): [FoeKind, number] => [k, n[k]!]).sort((a, b) => b[1] - a[1]); };
export const graveOf = (p: Book, h: HeroId): Grave | null => { const g = p.graves[h]; return g?.on ?? null; };
export function tally(p: Book, h: HeroId, kind: FoeKind): void { const g = (p.graves[h] ??= { n: {} }); g.n[kind] = Math.min(99_999, (g.n[kind] ?? 0) + 1); }
/** Les deux espèces offertes, la plus abattue d'abord ; vide si c'est trop tôt, ou déjà fait. */
export function marksOf(p: Book, h: HeroId): { kind: FoeKind; name: string; n: number }[] {
  if (graveOf(p, h)) return []; const list = slain(p, h), top = list.slice(0, 2);
  return top.length < 2 || top[1]![1] < GRAVE_NEED.each || list.reduce((s, [, n]) => s + n, 0) < GRAVE_NEED.all ? [] : top.map(([kind, n]) => ({ kind, name: pageOf(kind).name, n }));
}
export function engrave(p: Book, h: HeroId, kind: FoeKind, how: GraveHow): boolean { if (!marksOf(p, h).some((m) => m.kind === kind)) return false; p.graves[h]!.on = { kind, how }; return true; }
export const graveLine = (p: Book, h: HeroId): TaleLine | null => (marksOf(p, h).length ? { title: GRAVE.title, text: GRAVE.where, state: 'encours' } : null);
export function cleanGraves(v: unknown, heroes: readonly HeroId[]): Profile['graves'] {
  const out: Profile['graves'] = {}, obj = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null ? x as Record<string, unknown> : null), all = obj(v); if (!all) return out;
  for (const h of heroes) {
    const g = obj(all[h]), had = obj(g?.n), on = obj(g?.on); if (!had) continue; const n: Partial<Record<FoeKind, number>> = {};
    for (const k of FOE_KINDS) { const c = had[k]; if (typeof c === 'number' && c >= 1) n[k] = Math.min(99_999, Math.floor(c)); }
    const kind = FOE_KINDS.find((k) => k === on?.kind && pageOf(k).drill), how = HOW_IDS.find((k) => k === on?.how); if (Object.keys(n).length || (kind && how)) out[h] = { n, ...(kind && how ? { on: { kind, how } } : {}) };
  }
  return out;
}
