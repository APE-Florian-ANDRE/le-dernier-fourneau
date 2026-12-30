/** Une habitude : le jeu compte de quelle façon un héros fait un geste ; la plus fréquente s'offre, et on la prend ou non. `appui.ts`, `accent.ts` et `ordre.ts` s'en servent. */
import type { HeroId } from '../core/types';

export interface Habit<W extends string> { n: Partial<Record<W, number>>; on?: W }
type Held<W extends string> = Partial<Record<HeroId, Habit<W>>>;
/** `keep` : on n'en retient pas plus ; au-delà, l'ancien s'efface. `from` : gestes avant que rien s'offre. `share` : part de la façon dominante. */
export interface HabitRule { keep: number; from: number; share: number }

export function habit<W extends string>(ways: readonly W[], rule: HabitRule) {
  const worn = (b: Held<W>, h: HeroId): W | null => b[h]?.on ?? null;
  const lean = (b: Held<W>, h: HeroId): W | null => {
    const n = b[h]?.n; if (!n) return null; const of = (w: W): number => n[w] ?? 0, sum = ways.reduce((s, w) => s + of(w), 0), top = ways.reduce((a, w) => (of(w) > of(a) ? w : a));
    return sum >= rule.from && of(top) >= sum * rule.share ? top : null;
  };
  /** La façon préférée, si elle n'est pas déjà prise. */
  const offered = (b: Held<W>, h: HeroId): W | null => { const w = lean(b, h); return w && w !== worn(b, h) ? w : null; };
  return {
    worn, offered,
    /** Les gestes d'une nuit s'ajoutent aux autres. Rend la façon si elle vient de s'offrir. */
    add(b: Held<W>, h: HeroId, night: Readonly<Record<W, number>>): W | null {
      if (!ways.some((w) => night[w] > 0)) return null; const had = offered(b, h), n: Partial<Record<W, number>> = (b[h] ??= { n: {} }).n; let sum = 0;
      for (const w of ways) { const k = (n[w] ?? 0) + night[w]; sum += k; if (k > 0) n[w] = k; }
      if (sum > rule.keep) for (const w of ways) { const left = Math.round(((n[w] ?? 0) * rule.keep / sum) * 10) / 10; if (left > 0) n[w] = left; else delete n[w]; }
      const now = offered(b, h); return now && now !== had ? now : null;
    },
    /** Prend ce qui s'offre, ou s'en défait. */
    set(b: Held<W>, h: HeroId, w: W | null): boolean {
      const f = b[h]; if (!f) return false; if (w === null) { if (!f.on) return false; delete f.on; return true; }
      if (offered(b, h) !== w) return false; f.on = w; return true;
    },
    clean(v: unknown, heroes: readonly HeroId[]): Held<W> {
      const out: Held<W> = {}; if (typeof v !== 'object' || v === null) return out;
      for (const h of heroes) {
        const f = (v as Record<string, unknown>)[h]; if (typeof f !== 'object' || f === null) continue; const { n, on } = f as { n?: unknown; on?: unknown }, num: Partial<Record<W, number>> = {};
        if (typeof n === 'object' && n !== null) for (const w of ways) { const k = (n as Record<string, unknown>)[w]; if (typeof k === 'number' && k > 0 && k <= rule.keep) num[w] = k; }
        const got = ways.find((w) => w === on); if (Object.keys(num).length) out[h] = { n: num, ...(got && { on: got }) };
      }
      return out;
    },
  };
}
