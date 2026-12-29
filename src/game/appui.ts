/** L'appui : l'esquive qui vient aux pieds. Le jeu compte dans quel sens on esquive ; le sens le plus fréquent offre un appui, que l'on prend ou non. Texte et données ; `player/hero.ts` le joue. */
import type { HeroId, HeroStats, Profile, StepWay } from '../core/types';

export interface Appui { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string; apply(s: HeroStats): void }
export const APPUIS: Readonly<Record<StepWay, Appui>> = {
  avant: { name: 'Le pas qui entre', from: 'Vous esquivez le plus souvent en avançant.', text: 'En avant, l’esquive passe entre les Sourds et bouscule le premier qu’elle croise.', cost: 'Chaque esquive coûte un quart de souffle en plus.', apply: () => undefined },
  cote: { name: 'Deux temps', from: 'Vous esquivez le plus souvent de côté.', text: 'De côté, une seconde esquive enchaînée aussitôt ne coûte rien.', cost: 'Endurance réduite de 8.', apply: (s) => { s.maxStamina -= 8; } },
  arriere: { name: 'Le pas qui rompt', from: 'Vous esquivez le plus souvent en reculant.', text: 'En arrière, l’esquive porte moitié plus loin.', cost: 'La garde encaisse 10 % de moins.', apply: (s) => { s.guardEfficiency *= 0.9; } },
};
export const WAYS = Object.keys(APPUIS) as StepWay[];
/** `keep` : les pieds n'en retiennent pas plus ; au-delà, l'ancien s'efface. `from` : esquives avant qu'un appui s'offre. `share` : part du sens dominant. */
export const TREAD = { keep: 90, from: 30, share: 0.45 } as const;
export const APPUI = {
  title: 'Appui', offer: 'Un appui s’offre à vous', take: 'Prendre cet appui', swap: 'Le prendre à la place', leave: 'Revenir à l’esquive ordinaire',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
export type Steps = Record<StepWay, number>;
type Book = Pick<Profile, 'appuis'>;
export const wornAppui = (p: Book, h: HeroId): StepWay | null => p.appuis[h]?.on ?? null;
/** Le sens que les pieds préfèrent, s'il se dégage assez. */
function lean(p: Book, h: HeroId): StepWay | null {
  const n = p.appuis[h]?.n; if (!n) return null; const of = (w: StepWay): number => n[w] ?? 0, sum = WAYS.reduce((s, w) => s + of(w), 0), top = WAYS.reduce((a, b) => (of(b) > of(a) ? b : a));
  return sum >= TREAD.from && of(top) >= sum * TREAD.share ? top : null;
}
/** Ce que l'on peut prendre : le sens préféré, s'il n'est pas déjà porté. */
export const offeredAppui = (p: Book, h: HeroId): StepWay | null => { const w = lean(p, h); return w && w !== wornAppui(p, h) ? w : null; };
/** Les esquives d'une nuit s'ajoutent aux autres. Rend l'appui s'il vient de s'offrir. */
export function tread(p: Book, h: HeroId, night: Readonly<Steps>): StepWay | null {
  if (!WAYS.some((w) => night[w] > 0)) return null; const had = offeredAppui(p, h), { n } = (p.appuis[h] ??= { n: {} }); let sum = 0;
  for (const w of WAYS) { const k = (n[w] ?? 0) + night[w]; sum += k; if (k > 0) n[w] = k; }
  if (sum > TREAD.keep) for (const w of WAYS) { const left = Math.round(((n[w] ?? 0) * TREAD.keep / sum) * 10) / 10; if (left > 0) n[w] = left; else delete n[w]; }
  const now = offeredAppui(p, h); return now && now !== had ? now : null;
}
/** Prend l'appui offert, ou rend l'esquive ordinaire. */
export function setAppui(p: Book, h: HeroId, w: StepWay | null): boolean {
  const f = p.appuis[h]; if (!f) return false; if (w === null) { if (!f.on) return false; delete f.on; return true; }
  if (offeredAppui(p, h) !== w) return false; f.on = w; return true;
}
export function cleanAppuis(v: unknown, heroes: readonly HeroId[]): Profile['appuis'] {
  const out: Profile['appuis'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const f = (v as Record<string, unknown>)[h]; if (typeof f !== 'object' || f === null) continue; const { n, on } = f as { n?: unknown; on?: unknown }, num: Partial<Steps> = {};
    if (typeof n === 'object' && n !== null) for (const w of WAYS) { const k = (n as Record<string, unknown>)[w]; if (typeof k === 'number' && k > 0 && k <= TREAD.keep) num[w] = k; }
    const worn = WAYS.find((w) => w === on); if (Object.keys(num).length) out[h] = { n: num, ...(worn && { on: worn }) };
  }
  return out;
}
