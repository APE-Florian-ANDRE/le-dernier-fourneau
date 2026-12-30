/** Le regard : rester sur le même, aller de l'un à l'autre, chercher le blessé. Qui l'on choisit finit par compter, et cela se paie. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FoeKind, GazeWay, HeroStats } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanGazes, gazed, GAZE_RULE, GAZE_WAYS, GAZES, offeredGaze } from '../src/game/regard';
import { createPlayer } from '../src/player';
import { Regard } from '../src/player/regard';
import { REGARD } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60, HERE = { x: 0, z: 0 };
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('ce que le jeu en retient', () => {
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); for (let i = 0; i < GAZE_RULE.from; i++) ctx.bus.emit('player:gaze', { way: 'tour' });
    expect(p.setGaze('oric', 'tour')).toBe(false); expect(p.endRun(true, 1).regard).toBe('tour'); expect(p.setGaze('oric', 'seul')).toBe(false); expect(p.setGaze('oric', 'tour')).toBe(true); expect(p.stats().regard).toBe('tour');
    expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Regard')!.names).toEqual([GAZES.tour.name]); expect(p.setGaze('oric', null)).toBe(true); expect(p.stats().regard).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).regard).toBeUndefined(); expect(cleared('affaires').regards).toEqual({}); expect('regards' in cleared('mains')).toBe(false); p.dispose();
  });
  it('chercher le blessé compte double ; trop partagé, il ne s’offre pas ; une sauvegarde ancienne ou abîmée se charge', () => {
    const b = { regards: {} }; gazed(b, 'ilse', { seul: 5, tour: 5, blesse: 2 }); expect(offeredGaze(b, 'ilse')).toBeNull(); expect(gazed(b, 'ilse', { seul: 0, tour: 0, blesse: 4 })).toBe('blesse');
    expect(cleanSave({}).profile.regards).toEqual({}); expect(cleanGazes({ brenna: { n: { seul: 9 }, on: 'seul' }, oric: { n: { tour: -2 }, on: 'tour' }, sifa: 4 }, HERO_IDS)).toEqual({ brenna: { n: { seul: 9 }, on: 'seul' } });
    for (const w of GAZE_WAYS) for (const t of Object.values(GAZES[w]) as string[]) expect(t).not.toMatch(/[\d—–']/);
  });
});

describe('la règle', () => {
  const { ctx } = fakeWorld(), foe = (x: number, hp = 100, kind: FoeKind = 'rodeur'): FakeFoe => { const f = new FakeFoe(ctx.bus, x, -2, 100); f.hp = hp; Object.defineProperty(f, 'kind', { value: kind }); return f; };
  it('seul face à un Sourd, il n’y a pas de choix ; à plusieurs, chaque coup dit quelque chose', () => {
    const r = new Regard(), a = foe(0), b = foe(1), far = foe(30), hurt = foe(2, 30), did = (f: FakeFoe, l: FakeFoe[]) => r.strike(f, HERE, l, undefined).did;
    expect([did(a, [a, far]), did(a, [a, far])]).toEqual([null, null]); r.clear(); expect([did(a, [a, b]), did(a, [a, b]), did(a, [a, b]), did(b, [a, b])]).toEqual([null, 'seul', null, 'tour']);
    r.clear(); expect(did(hurt, [a, hurt])).toBe('blesse'); r.clear(); expect(did(foe(0, 30), [foe(5), hurt])).toBeNull();
    r.clear(); did(a, [a, b]); r.tick(REGARD.time); expect(did(a, [a, b])).toBeNull(); a.alive = false; expect(did(b, [b, hurt])).toBeNull();
  });
  it('un seul à la fois : insister pèse, quitter un vivant affaiblit, quitter un mort non', () => {
    const r = new Regard(), a = foe(0), b = foe(1), l = [a, b], w = (f: FakeFoe) => r.strike(f, HERE, l, 'seul').weight; expect([w(a), w(a), w(b), w(b)]).toEqual([1, REGARD.seul.more, REGARD.seul.less, REGARD.seul.more]); b.alive = false; expect(w(a)).toBe(1);
  });
  it('personne de tranquille : celui que l’on quitte chancelle, pas sans cesse, et jamais une masse de fonte', () => {
    const r = new Regard(), a = foe(0), b = foe(1), big = foe(1, 100, 'enclume'), l = [a, b, big], sa = vi.spyOn(a, 'stagger'), sb = vi.spyOn(b, 'stagger'), sc = vi.spyOn(big, 'stagger'), hit = (f: FakeFoe) => r.strike(f, HERE, l, 'tour');
    hit(a); expect(hit(b).way).toBe('tour'); expect(sa).toHaveBeenCalledWith(REGARD.tour.stagger); expect(hit(a).way).toBeNull(); expect(sb).not.toHaveBeenCalled(); expect(hit(a).weight).toBe(REGARD.tour.less); r.tick(REGARD.tour.wait); hit(big); expect(sa).toHaveBeenCalledTimes(2); r.tick(REGARD.tour.wait); expect(hit(a).way).toBeNull(); expect(sc).not.toHaveBeenCalled();
  });
  it('l’œil au blessé : ses voisins hésitent, les lointains non, et l’intact résiste', () => {
    const r = new Regard(), hurt = foe(0, 40), by = foe(2), off = foe(9), l = [hurt, by, off], sb = vi.spyOn(by, 'stagger'), so = vi.spyOn(off, 'stagger'), hit = (f: FakeFoe) => r.strike(f, HERE, l, 'blesse');
    expect(hit(hurt)).toMatchObject({ weight: 1, way: 'blesse' }); expect(sb).toHaveBeenCalledWith(REGARD.blesse.stagger); expect(so).not.toHaveBeenCalled(); expect(hit(hurt).way).toBeNull(); expect(hit(by).weight).toBe(REGARD.blesse.less);
  });
});

describe('au combat', () => {
  function field(id: 'brenna' | 'sifa', regard?: GazeWay) {
    for (const f of close.splice(0)) f(); const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], critChance: 0, ...(regard && { regard }) } as HeroStats, arts: string[] = [], ways: GazeWay[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero(id); p.setCombat(true); ctx.player = () => p; let t = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('regard_')) arts.push(e.id); }); ctx.bus.on('player:gaze', (e) => { ways.push(e.way); });
    const send = (type: string): void => { win.dispatchEvent(Object.assign(new Event(type), { button: 0 })); }; close.push(() => { send('mouseup'); p.dispose(); }); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); };
    const f = new FakeFoe(ctx.bus, 0, id === 'sifa' ? -6 : -1.9, 1e6); foes.push(f, new FakeFoe(ctx.bus, 3, id === 'sifa' ? -8 : 2.5, 1e6)); run(0.05); return { p, f, arts, ways, blow: (): void => { p.position.set(0, 0, 0); send('mousedown'); run(id === 'sifa' ? 0.9 : 0.05); send('mouseup'); run(1.6); } };
  }
  for (const id of ['brenna', 'sifa'] as const) it(`${id} : le deuxième coup sur le même pèse plus, et le jeu le retient`, () => {
    const amounts = (w?: GazeWay) => { const x = field(id, w); x.blow(); x.blow(); expect(x.f.hits.length).toBeGreaterThanOrEqual(2); return { x, k: x.f.hits[1]!.amount / x.f.hits[0]!.amount }; }, plain = amounts(), own = amounts('seul');
    expect(plain.x.ways).toEqual(['seul']); expect(plain.x.arts).toEqual([]); expect(own.k / plain.k).toBeCloseTo(REGARD.seul.more, 1); expect(own.x.arts).toEqual(['regard_seul']);
  });
});
