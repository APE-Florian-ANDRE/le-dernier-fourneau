/** Le pli : ce que le corps prend à force de se battre toujours de la même façon. Il vient du geste que l'on fait le plus, change si l'on change, et l'on peut s'en défaire. Texte et données ; `player/hero.ts` rend le souffle. */
import type { HeroId, HeroStats, PliId, Profile } from '../core/types';
import type { NightLog } from './report';

export interface Pli { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string; apply(s: HeroStats): void }
export const PLIS: Readonly<Record<PliId, Pli>> = {
  parade: { name: 'Main de parade', from: 'À force de parer, votre main part avant vous.', text: 'Une parade ne vous coûte plus de souffle.', cost: 'Le souffle revient 7 % moins vite.', apply: (s) => { s.staminaRegen *= 0.93; } },
  esquive: { name: 'Pied vif', from: 'À force d’esquiver au dernier instant, vous ne tenez plus en place.', text: 'Une esquive parfaite vous rend plus de souffle qu’elle n’en prend.', cost: 'La garde encaisse 12 % de moins.', apply: (s) => { s.guardEfficiency *= 0.88; } },
  visage: { name: 'Œil au masque', from: 'À force de viser le masque, vous ne regardez plus que lui.', text: 'Abattre un Sourd d’un coup au visage vous rend du souffle.', cost: '6 PV de moins.', apply: (s) => { s.maxHp -= 6; } },
  bourrade: { name: 'Épaule basse', from: 'À force de pousser, vous marchez l’épaule en avant.', text: 'Une bourrade qui porte vous rend du souffle.', cost: 'Marche et course 3 % plus lentes.', apply: (s) => { s.speed *= 0.97; } },
  coup: { name: 'Dernier geste', from: 'À force d’achever, vous frappez pour en finir.', text: 'Une mise à mort vous rend bien plus de souffle.', cost: 'Elle ne vous rend plus que la moitié des PV.', apply: () => undefined },
};
export const PLI_IDS = Object.keys(PLIS) as PliId[];
/** `worth` : ce que pèse un geste, du plus courant au plus rare. `keep` : le corps n'en retient pas plus ; au-delà, l'ancien s'efface. `from` : gestes avant qu'un pli se marque. `share` : part du geste dominant. `over` : pour en changer, le nouveau doit dépasser l'ancien d'autant. */
export const FOLD = { worth: { parade: 1, esquive: 2, visage: 1, bourrade: 1, coup: 1 } as Readonly<Record<PliId, number>>, keep: 120, from: 40, share: 0.35, over: 1.25 } as const;
export interface Fold { n: Partial<Record<PliId, number>>; on?: PliId }
type Book = Pick<Profile, 'plis'>;
export const wornPli = (p: Book, h: HeroId): PliId | null => p.plis[h]?.on ?? null;
/** Les gestes d'une nuit s'ajoutent aux autres. Rend le pli s'il vient de se marquer, ou de changer. */
export function crease(p: Book, h: HeroId, l: Pick<NightLog, 'parried' | 'perfect' | 'faces' | 'shoved' | 'executions'>): PliId | null {
  const night: Record<PliId, number> = { parade: l.parried, esquive: l.perfect, visage: l.faces, bourrade: l.shoved, coup: l.executions }; if (!PLI_IDS.some((id) => night[id] > 0)) return null;
  const f = (p.plis[h] ??= { n: {} }), { n } = f, of = (id: PliId): number => n[id] ?? 0; let sum = 0;
  for (const id of PLI_IDS) { const k = of(id) + night[id] * FOLD.worth[id]; sum += k; if (k > 0) n[id] = k; }
  if (sum > FOLD.keep) { const k = FOLD.keep / sum; for (const id of PLI_IDS) { const left = Math.round(of(id) * k * 10) / 10; if (left > 0) n[id] = left; else delete n[id]; } sum = FOLD.keep; }
  const top = PLI_IDS.reduce((a, b) => (of(b) > of(a) ? b : a));
  if (top === f.on || sum < FOLD.from || of(top) < sum * FOLD.share || (f.on && of(top) < of(f.on) * FOLD.over)) return null;
  f.on = top; return top;
}
/** On repart d'un corps neuf. */
export const smooth = (p: Book, h: HeroId): boolean => { if (!p.plis[h]?.on) return false; delete p.plis[h]; return true; };
export function cleanPlis(v: unknown, heroes: readonly HeroId[]): Profile['plis'] {
  const out: Profile['plis'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const f = (v as Record<string, unknown>)[h]; if (typeof f !== 'object' || f === null) continue; const { n, on } = f as { n?: unknown; on?: unknown }, num: Fold['n'] = {};
    if (typeof n === 'object' && n !== null) for (const id of PLI_IDS) { const k = (n as Record<string, unknown>)[id]; if (typeof k === 'number' && k > 0 && k <= FOLD.keep) num[id] = k; }
    const worn = PLI_IDS.find((id) => id === on); if (Object.keys(num).length) out[h] = { n: num, ...(worn && { on: worn }) };
  }
  return out;
}
