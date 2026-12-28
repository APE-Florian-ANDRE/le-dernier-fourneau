/** Architecture : aucun cycle, dépendances à sens unique, et un lancement qui ne porte ni la nuit ni l'arène. */
import { describe, expect, it, vi } from 'vitest';
import { cleanSave } from '../src/game/profile';

const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = new Map(Object.entries(src).map(([f, t]) => [f.replace('../src/', ''), t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')]));
interface Link { from: string; to: string; how: 'type' | 'fixe' | 'demande' }
const resolve = (from: string, spec: string): string | null => {
  if (!spec.startsWith('.') || spec.endsWith('.css')) return null;
  const out = from.split('/').slice(0, -1);
  for (const p of spec.split('/')) if (p === '..') out.pop(); else if (p !== '.') out.push(p);
  const base = out.join('/'), hit = [`${base}.ts`, base ? `${base}/index.ts` : 'index.ts'].find((f) => files.has(f));
  if (!hit) throw new Error(`${from} : « ${spec} » introuvable`);
  return hit;
};
const links: Link[] = [...files].flatMap(([from, text]) => {
  const out: Link[] = [], add = (spec: string, how: Link['how']): void => { if (spec.endsWith('.json')) return; const to = resolve(from, spec); if (to) out.push({ from, to, how }); };
  for (const m of text.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^;'"]*?)\s*from\s*'([^']+)'/gm)) {
    const names = /^\{([\s\S]*)\}$/.exec(m[2]!)?.[1]?.split(',').map((n) => n.trim()).filter(Boolean);
    add(m[3]!, m[1] || (names?.length && names.every((n) => n.startsWith('type '))) ? 'type' : 'fixe');
  }
  for (const m of text.matchAll(/^\s*import\s+'([^']+)'/gm)) add(m[1]!, 'fixe');
  for (const m of text.matchAll(/(typeof\s+)?import\('([^']+)'\)(\.[A-Z])?/g)) add(m[2]!, m[1] || m[3] ? 'type' : 'demande');
  return out;
});

/** Du socle vers l'interface : un fichier n'importe que son rang ou un rang d'avant. Dans src/game, les règles (progression, village, butin) passent avant les modes ; la boucle, après. */
const RANKS: readonly RegExp[] = [
  /^core\//, /^langue\//, /^player\//, /^foes\//, /^world\//, /^fx\//, /^audio\//, /^net\//, /^duel\//,
  /^game\/(?!(?:game|index|places|dev|bot)\.ts$)/, /^modes\//, /^game\//, /^ui\//, /^main\.ts$/,
];
const rank = (f: string): number => RANKS.findIndex((r) => r.test(f));
/** Ce que le navigateur télécharge avant toute action du joueur. */
const closure = (root: string): Set<string> => {
  const seen = new Set([root]);
  for (const f of seen) for (const l of links) if (l.from === f && l.how === 'fixe') seen.add(l.to);
  return seen;
};

describe('modules', () => {
  it('chaque fichier a un rang, et les liens sont bien lus', () => {
    expect([...files.keys()].filter((f) => rank(f) < 0)).toEqual([]);
    expect(links.length).toBeGreaterThan(400);
    for (const l of [['main.ts', 'game/index.ts', 'fixe'], ['game/game.ts', 'modes/night.ts', 'demande'], ['modes/mode.ts', 'game/progress.ts', 'type']]) expect(links).toContainEqual({ from: l[0], to: l[1], how: l[2] });
  });
  it('aucun cycle à l’exécution, même par chargement différé', () => {
    const next = new Map<string, string[]>(), state = new Map<string, 1 | 2>(), cycles: string[] = [];
    for (const l of links) if (l.how !== 'type') next.set(l.from, [...(next.get(l.from) ?? []), l.to]);
    const walk = (f: string, path: string[]): void => {
      if (state.get(f) === 2) return;
      if (state.get(f) === 1) { cycles.push([...path.slice(path.indexOf(f)), f].join(' > ')); return; }
      state.set(f, 1); for (const n of next.get(f) ?? []) walk(n, [...path, f]); state.set(f, 2);
    };
    for (const f of files.keys()) walk(f, []);
    expect(cycles).toEqual([]);
  });
  it('dépendances à sens unique, types compris', () => {
    expect(links.filter((l) => rank(l.to) > rank(l.from)).map((l) => `${l.from} > ${l.to}`)).toEqual([]);
  });
  it('le lancement ne porte ni la nuit, ni l’arène, ni les outils de développement', () => {
    const start = closure('main.ts'); expect(start.has('modes/village.ts')).toBe(true); expect(start.has('world/village/index.ts')).toBe(true);
    // Le registre des nuits n'est que du texte et des nombres : le village s'en sert.
    const heavy = /^(foes\/(?!nights\.ts)|modes\/(night|duel|road)\.ts|game\/(arsenal\/|pickups|band|road\/|dev|bot)|world\/(forge|arena|chemin|voyageurs|neige|sape|fonte|cloche)\/|net\/|duel\/)/;
    expect([...start].filter((f) => heavy.test(f))).toEqual([]);
    expect(links.filter((l) => /^game\/(dev|bot)\.ts$/.test(l.to) && l.how !== 'type' && l.from !== 'game/dev.ts').map((l) => l.from)).toEqual(['main.ts']);
  });
});

describe('sauvegarde de l’arène', () => {
  it('une vieille sauvegarde reçoit des valeurs neutres, une abîmée est nettoyée', () => {
    const old = cleanSave({ version: 1, gold: 12, settings: { volume: 0.4 } }).profile;
    expect(old).toMatchObject({ gold: 12, arena: { beaten: [], won: 0, lost: 0 }, settings: { volume: 0.4, server: '', name: '' } });
    const p = cleanSave({ arena: { beaten: ['a', 'a', 3, '<b>'], won: -4, lost: 2.7 }, settings: { server: 'javascript:alert(1)', name: `  Ma\u0000ud\nde la forge aux mille braises ` } }).profile;
    expect(p.arena).toEqual({ beaten: ['a'], won: 0, lost: 2, cups: 0 }); expect(p.settings.server).toBe(''); expect(p.settings.name).toBe('Ma ud de la forg');
    expect(cleanSave({ settings: { server: ' wss://duel.exemple.fr:8080/salle ' } }).profile.settings.server).toBe('wss://duel.exemple.fr:8080/salle');
  });
});

describe('écrans à la demande', () => {
  it('un chargement manqué recommence à la demande suivante', async () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    const { later } = await import('../src/ui/registry'); let n = 0; const make = (() => ({})) as never;
    const s = later(async () => { if (!n++) throw new Error('réseau'); return make; });
    await expect(s.load()).rejects.toThrow('réseau'); expect(s.ready).toBeNull();
    const [a, b] = await Promise.all([s.load(), s.load()]); expect([a, b, s.ready, n]).toEqual([make, make, make, 2]);
    vi.unstubAllGlobals();
  });
});
