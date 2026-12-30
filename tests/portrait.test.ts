/** Le portrait : ce que le héros porte se lit, ce qui manque dit d'où cela vient, et l'image contient tout sans déborder. */
import { describe, expect, it } from 'vitest';
import type { HeroId, Profile } from '../src/core/types';
import { MARKS, marksOn } from '../src/game/portrait';
import { createGameProgress } from '../src/game/progress';
import { TRAITS } from '../src/game/traits';
import { drawSheet, SHEET, wrap, type Sheet } from '../src/ui/portrait';
import { fakeWorld, MemoryStore } from './aide';

const fresh = (): Profile => createGameProgress(fakeWorld().ctx, new MemoryStore()).profile, HEROES: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
describe('ce qu’il dit', () => {
  it('un héros neuf n’a rien, et chaque manque dit d’où il vient', () => { for (const h of HEROES) { const m = marksOn(fresh(), h); expect(m).toHaveLength(MARKS); expect(new Set(m.map((x) => x.what)).size).toBe(MARKS); for (const x of m) { expect(x.names, x.what).toEqual([]); expect(x.how).toMatch(/\.$/); expect(x.how).not.toMatch(/['—\d]/); } } });
  it('chaque choix se lit, et pour ce héros seulement', () => {
    const p = fresh(), t = Object.keys(TRAITS).slice(0, 2) as (keyof typeof TRAITS)[]; Object.assign(p, { traits: [...t], bent: { oric: t[0] }, roots: { oric: { n: 20, kept: t[1] } }, plis: { oric: { n: {}, on: 'parade' } }, appuis: { oric: { n: {}, on: 'avant' } }, tours: { oric: { on: 'parade', what: 'elan', turn: 1 } }, scars: { oric: { kind: 'piocheur', way: 0 } }, noires: { oric: { n: 3, last: 'croute', kept: true } }, passes: { oric: { by: 'brenna', on: true } }, graves: { oric: { n: {}, on: { kind: 'rodeur', how: 'effroi' } } } });
    const of = (h: HeroId, what: string): string[] => marksOn(p, h).find((m) => m.what === what)!.names;
    expect(of('oric', 'Traits')).toEqual([TRAITS[t[1]!].name, TRAITS[t[0]!].name]); expect(of('oric', 'Compétence apprise')).toEqual(['Cri de ralliement']); expect(of('oric', 'Arme gravée')[0]).toMatch(/^Effroi : /); expect(of('oric', 'Tour de main')[0]).toMatch(/^Quand vous parez : /); expect(of('oric', 'Braise noire')).toEqual(['Croûte de laitier']);
    for (const w of ['Pli', 'Appui', 'Cicatrice']) expect(of('oric', w), w).toHaveLength(1); expect(marksOn(p, 'sifa').every((m) => !m.names.length)).toBe(true); p.noires.oric!.kept = false; expect(of('oric', 'Braise noire')).toEqual(['Mains libres']); p.bent = { oric: t[1]! }; expect(of('oric', 'Traits')).toHaveLength(1);
  });
});
describe('l’image', () => {
  it('coupe entre les mots, jamais dedans', () => { const m = (s: string): number => s.length; expect(wrap('un deux trois', 7, m)).toEqual(['un deux', 'trois']); expect(wrap('interminablement long', 5, m)).toEqual(['interminablement', 'long']); expect(wrap('', 5, m)).toEqual([]); });
  it('écrit tout, dans la page, sans que deux lignes se touchent', () => {
    const said: { t: string; x: number; y: number; w: number }[] = [], drawn: number[][] = []; let px = 0;
    const c = { set font(f: string) { px = Number(/(\d+)px/.exec(f)![1]); }, measureText: (t: string) => ({ width: t.length * px * 0.5 }), fillText: (t: string, x: number, y: number) => said.push({ t, x, y, w: t.length * px * 0.5 }), fillRect() { /* fond */ }, strokeRect() { /* cadre */ }, drawImage: (_: unknown, ...a: number[]) => drawn.push(a) }, canvas = { width: 0, height: 0, getContext: () => c } as unknown as HTMLCanvasElement;
    const s: Sheet = { name: 'Celle qui a rendu les masques', under: 'Brenna', told: 'Parce que les masques étaient alignés au bord du chemin, et que personne n’a osé demander pourquoi.', count: '9 traces sur 12', foot: 'https://exemple', font: 'serif', rows: Array.from({ length: 12 }, (_, i) => ({ what: `Chose ${i}`, names: i % 3 ? 'Un nom' : 'Quand vous esquivez au dernier instant : le prochain coup ne vous fait rien, s’il vient vite.' })) };
    drawSheet(s, { naturalWidth: 600, naturalHeight: 300 } as never, canvas); expect(canvas.width).toBe(SHEET.w); const all = said.map((x) => x.t).join(' '); for (const w of [s.name, s.told, s.under, s.count, s.foot, ...s.rows.flatMap((r) => [r.what, r.names])]) expect(all).toContain(w);
    for (const x of said) { expect(x.x + x.w, x.t).toBeLessThanOrEqual(SHEET.w - SHEET.pad); expect(x.y).toBeLessThan(canvas.height - SHEET.pad / 2); } const left = said.filter((x) => x.x === SHEET.pad); for (let i = 1; i < left.length; i++) expect(left[i]!.y - left[i - 1]!.y).toBeGreaterThan(30);
    const [x, y, w, h] = drawn[0]!; expect(w! / h!).toBeCloseTo(2); expect(x! + w!).toBeLessThanOrEqual(SHEET.w - SHEET.pad); expect(y).toBeGreaterThan(SHEET.pad); drawSheet({ ...s, rows: [] }, null, canvas); expect(drawn).toHaveLength(1);
  });
});
