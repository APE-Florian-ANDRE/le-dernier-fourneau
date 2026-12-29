/** Traduction des textes affichés. Le français reste la source : un texte absent du lexique s'affiche en français.
 * « Manche {0}. {1} à {2} » traduit toute phrase de cette forme, et ce que les trous contiennent. Sans DOM. */
export type Lexicon = Readonly<Record<string, string>>;
interface Pattern { re: RegExp; to: string; holes: string[]; weight: number }

const HOLE = /\{[^{}]*\}/g, LETTERS = /\p{L}{2}/u, MAX_CACHE = 4000;
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const upper = (s: string): string => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1), lower = (s: string): string => s.charAt(0).toLocaleLowerCase('fr') + s.slice(1);
/** Nombres à la française : « 1 234 », « 1,5 », « 12 % », rangs « 2e ». */
const figures = (s: string): string => s.replace(/(\d),(?=\d)/g, '$1.').replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1,').replace(/(\d)[ \u00a0\u202f]%/g, '$1%').replace(/^(\d+)(?:re|er|e)$/, '$1');

const CUTS = [/(\n+)/, /((?<=[.!?…»]) +)/, /( : | · )/, /(, )/];

export class Translator {
  private readonly patterns: Pattern[] = [];
  private readonly known = new Map<string, string>();
  /** Textes restés en français, pour compléter le lexique. */
  readonly missing = new Set<string>();

  constructor(private readonly lexicon: Lexicon) {
    for (const [from, to] of Object.entries(lexicon)) {
      const holes = from.match(HOLE); if (!holes) continue;
      const parts = from.split(HOLE), weight = parts.join('').replace(/[^\p{L}]/gu, '').length;
      if (weight > 1) this.patterns.push({ re: new RegExp(`^${parts.map(escape).join('([\\s\\S]*?)')}$`, 'u'), to, holes, weight });
    }
    // Le patron le plus précis d'abord.
    this.patterns.sort((a, b) => b.weight - a.weight);
  }

  /** Garde les espaces du bord : un texte est souvent coupé autour d'une touche. */
  text(s: string): string {
    if (!LETTERS.test(s) && !/\d/.test(s)) return s;
    const hit = this.known.get(s); if (hit !== undefined) return hit;
    const core = s.trim(), at = s.indexOf(core), out = s.slice(0, at) + (this.find(core, 0) ?? this.split(core)) + s.slice(at + core.length);
    if (this.known.size >= MAX_CACHE) this.known.clear();
    this.known.set(s, out); return out;
  }

  private find(s: string, depth: number): string | null {
    if (!LETTERS.test(s)) return figures(s);
    const own = this.own(s); if (own !== null) return own;
    if (depth > 6) return null;
    const stop = /^(.*[\p{L})])([.!?…,]| :)$/su.exec(s); if (stop) { const t = this.own(stop[1]!); if (t !== null) return t + stop[2]!.trim(); }
    const full = this.own(`${s}.`); if (full !== null) return full.replace(/\.$/, '');
    // Un trou qui avale une ponctuation a sans doute pris deux phrases : on ne le garde qu'à défaut.
    const fits = this.patterns.map((p) => [p, p.re.exec(s)] as const).filter((x): x is [Pattern, RegExpExecArray] => x[1] !== null);
    const clean = fits.find(([, m]) => !m.slice(1).some((v) => /[.!?…:,]\s|\n/.test(v)));
    if (!clean) { const whole = this.join(s, depth); if (whole) return whole; }
    if (!clean && stop) { const t = this.find(stop[1]!, depth + 1); if (t !== null) return t + stop[2]!.trim(); }
    for (const [p, m] of clean ? [clean] : fits) {
      const got = new Map(p.holes.map((h, i) => { const v = m[i + 1]!, t = v.trim(); return [h, t ? v.replace(t, () => this.find(t, depth + 1) ?? this.split(t, depth + 1)) : v]; }));
      return p.to.replace(HOLE, (h) => got.get(h) ?? '');
    }
    // « Dégâts +7 % » connaît « dégâts +{0} ».
    const low = lower(s); if (low !== s && s !== s.toLocaleUpperCase('fr') && this.patterns.some((p) => p.re.test(low))) { const t = this.find(low, depth + 1); return t && upper(t); }
    return null;
  }
  /** Texte entier, à la majuscule près. */
  private own(s: string): string | null {
    for (const [k, back] of [[s, (x: string) => x], [upper(s), lower], [lower(s), upper]] as const) if (Object.hasOwn(this.lexicon, k)) return back(this.lexicon[k]!);
    return null;
  }
  /** Recolle les morceaux voisins qui forment ensemble un texte connu : une réplique compte souvent plusieurs phrases. */
  private runs(parts: string[]): string[] {
    const out: string[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      let end = i;
      for (let j = parts.length - 1; j > i; j -= 2) if (this.own(parts.slice(i, j + 1).join('')) !== null) { end = j; break; }
      if (i) out.push(parts[i - 1]!);
      out.push(parts.slice(i, end + 1).join('')); i = end;
    }
    return out;
  }
  /** Même chose que `split`, mais seulement si tout se traduit. */
  private join(s: string, depth: number): string | null {
    for (const cut of CUTS) {
      const parts = this.runs(s.split(cut)); if (parts.length < 3) continue;
      const done = parts.map((p, i) => (i % 2 || !p ? p.replace(' : ', ': ') : this.find(p, depth + 1)));
      if (done.every((d) => d !== null)) return done.join('');
    }
    return null;
  }
  /** Phrases mises bout à bout : chacune se traduit seule. */
  private split(s: string, depth = 0): string {
    for (const cut of CUTS) {
      const parts = this.runs(s.split(cut)); if (parts.length < 3) continue;
      const done = parts.map((p, i) => (i % 2 || !p ? p : this.find(p, depth + 1)));
      if (done.some((d, i) => i % 2 === 0 && d !== null && LETTERS.test(d))) return parts.map((p, i) => (i % 2 ? p.replace(' : ', ': ') : done[i] ?? (depth < 3 ? this.split(p, depth + 1) : p))).join('');
    }
    if (LETTERS.test(s) && this.missing.size < 500) this.missing.add(s);
    return figures(s);
  }
}
