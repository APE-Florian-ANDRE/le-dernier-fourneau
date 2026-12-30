/** Le second souffle : ce que fait un héros à bout finit par changer la façon dont le souffle lui revient. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BreathWay, HeroStats } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { BREATH_RULE, BREATH_TEXT, BREATH_WAYS, BREATHS, cleanBreaths, offeredBreath, setBreath, winded, wornBreath } from '../src/game/souffle';
import { createPlayer } from '../src/player';
import { Souffle } from '../src/player/souffle';
import { SOUFFLE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60, NONE = { pose: 0, champ: 0, force: 0 };
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('l’habitude', () => {
  it('la façon la plus fréquente s’offre, se prend au village, se rend, et chaque héros a la sienne', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), b = p.profile; p.setHero('oric'); expect(winded(b, 'oric', { ...NONE, champ: BREATH_RULE.from - 1 })).toBeNull(); expect(winded(b, 'oric', { ...NONE, champ: 1 })).toBe('champ'); expect(offeredBreath(b, 'oric')).toBe('champ');
    expect(p.setBreath('oric', 'pose')).toBe(false); p.startRun('oric'); expect(p.setBreath('oric', 'champ')).toBe(false); p.endRun(true, 1); expect(p.setBreath('oric', 'champ')).toBe(true); expect(p.stats().souffle).toBe('champ'); expect(marksOn(b, 'oric').find((m) => m.what === 'Second souffle')!.names).toEqual([BREATHS.champ.name]); p.setHero('ilse'); expect(p.stats().souffle).toBeUndefined(); p.setHero('oric'); expect(p.setBreath('oric', null)).toBe(true); expect(p.setBreath('oric', null)).toBe(false); expect(p.stats().souffle).toBeUndefined(); p.dispose();
  });
  it('la nuit compte, et l’annonce au bilan', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); for (let i = 0; i < BREATH_RULE.from; i++) ctx.bus.emit('player:winded', { way: 'force' }); expect(p.endRun(true, 1).souffle).toBe('force'); expect(p.profile.souffles.oric!.n).toEqual({ force: BREATH_RULE.from }); p.startRun('oric'); expect(p.endRun(true, 1).souffle).toBeUndefined(); p.dispose();
  });
  it('l’arène l’ignore, l’hiver l’efface, une sauvegarde ancienne ou abîmée se charge', () => {
    for (const id of HERO_IDS) expect(duelSheet(id).souffle).toBeUndefined(); expect(cleared('affaires').souffles).toEqual({}); expect(cleanSave({}).profile.souffles).toEqual({}); expect(cleanBreaths({ oric: { n: { pose: 9, rien: 3 }, on: 'pose' }, sifa: 3 }, HERO_IDS)).toEqual({ oric: { n: { pose: 9 }, on: 'pose' } });
    const book = { souffles: { oric: { n: { pose: 9 } } } }; expect(setBreath(book, 'oric', 'pose')).toBe(true); expect(wornBreath(book, 'oric')).toBe('pose'); expect(JSON.stringify([BREATHS, BREATH_TEXT])).not.toMatch(/[\d—–']/); expect(BREATH_WAYS).toHaveLength(3);
  });
});

describe('la règle', () => {
  const of = (way?: BreathWay) => new Souffle(() => way), at = (x: number, z = 0) => ({ x, z });
  it('dit ce que le héros a fait, à l’instant où le souffle revient', () => {
    const end = (moved: number, gained: number, tries: number, gap = 3) => { const s = of(); s.refused(); s.tick(1, true, at(0), gap); for (let i = 0; i < tries; i++) s.refused(); s.tick(1, true, at(moved), gap + gained); return s.tick(1, false, at(moved), gap + gained)!.did; };
    expect([end(0, 0, 0), end(0.5, 0, 1), end(3, 2, 0), end(3, 0, 0), end(0, 0, 2), end(3, 2, 2), end(0, 0, 0, SOUFFLE.watch + 1)]).toEqual(['pose', 'pose', 'champ', null, 'force', 'force', null]); const s = of(); expect(s.tick(1, false, at(0), 1)).toBeNull(); s.tick(1, true, at(0), 1); s.clear(); expect(s.tick(1, false, at(0), 1)).toBeNull();
  });
  it('chaque façon donne et reprend, et seulement à bout', () => {
    for (const way of [undefined, ...BREATH_WAYS]) expect(of(way).rate(0, 9)).toBe(1); const out = (way?: BreathWay) => { const s = of(way); s.tick(0, true, at(0), 5); return s; };
    expect([out('pose').rate(0, 1), out('pose').rate(3, 9), out('champ').rate(3, 9), out('champ').rate(0, 1), out('force').rate(0, 9), out().rate(0, 9)]).toEqual([SOUFFLE.pose.more, SOUFFLE.pose.less, SOUFFLE.champ.more, SOUFFLE.champ.less, SOUFFLE.force.less, 1]); expect([out('champ').pace, out('pose').pace, of('champ').pace]).toEqual([1, null, null]);
    const f = out('force'); expect(f.can(100, 100)).toBe(true); expect(f.can(100 * SOUFFLE.force.floor, 100)).toBe(false); expect(f.push(100, 100)).toBe(96); expect(f.can(96, 100)).toBe(false); f.tick(SOUFFLE.force.wait, true, at(0), 5); expect(f.can(96, 100)).toBe(true); expect(f.push(16, 100)).toBe(100 * SOUFFLE.force.floor); expect(f.tick(1, false, at(0), 5)!.did).toBe('force'); expect(out('pose').can(100, 100)).toBe(false);
  });
});

describe('au combat', () => {
  function field(souffle?: BreathWay) {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, critChance: 0, ...(souffle && { souffle }) } as HeroStats, arts: string[] = [], did: BreathWay[] = [], swings = { n: 0 }; ctx.stats = () => st; const canvas = new EventTarget(); const p = createPlayer(ctx, canvas as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0;
    ctx.bus.on('player:art', (e) => { if (e.id.startsWith('souffle_')) arts.push(e.id); }); ctx.bus.on('player:winded', (e) => { did.push(e.way); }); ctx.bus.on('player:swing', () => { swings.n++; }); close.push(() => p.dispose()); foes.push(new FakeFoe(ctx.bus, 0, -6, 1e4));
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, key = (type: string, code: string): void => { win.dispatchEvent(Object.assign(new Event(type), { code })); }, until = (): number => { let n = 0; while (p.exhausted && n++ < 900) run(FRAME); return n; }; run(0.05); p.stamina = 0; p.exhausted = true; return { p, st, arts, did, swings, run, key, until };
  }
  const time = (way: BreathWay | undefined, walk: string | null): { n: number; arts: string[]; did: BreathWay[]; far: number } => { const f = field(way), z = f.p.position.z; if (walk) f.key('keydown', walk); const n = f.until(); if (walk) f.key('keyup', walk); const out = { n, arts: f.arts, did: f.did, far: Math.abs(f.p.position.z - z) / n }; close.splice(0)[0]!(); return out; };
  it('immobile, le souffle revient plus vite ; en marche, moins', () => {
    const plain = time(undefined, null), still = time('pose', null), moving = time('pose', 'KeyS'); expect(still.n).toBeLessThan(plain.n * 0.8); expect(moving.n).toBeGreaterThan(plain.n); expect(plain.did).toEqual(['pose']); expect(still.arts).toEqual(['souffle_pose']); expect(plain.arts).toEqual([]);
  });
  it('en prenant du champ, on ne ralentit pas', () => { const plain = time(undefined, 'KeyS'), away = time('champ', 'KeyS'); expect(away.far).toBeGreaterThan(plain.far * 1.1); expect(away.n).toBeLessThan(plain.n); expect(away.arts).toEqual(['souffle_champ']); });
  it('à bout, un coup part quand même et prend un peu de vie ; sans l’habitude, rien', () => {
    const cut = (f: ReturnType<typeof field>): void => { win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyF' })); f.run(0.1); win.dispatchEvent(Object.assign(new Event('keyup'), { code: 'KeyF' })); };
    const a = field('force'); cut(a); expect(a.p.hp).toBeCloseTo(a.st.maxHp * (1 - SOUFFLE.force.toll), 3); expect(a.arts).toEqual(['souffle_force']); a.run(0.6); expect(a.swings.n).toBe(1); close.splice(0)[0]!(); const b = field(); cut(b); b.run(0.6); expect(b.swings.n).toBe(0); expect(b.p.hp).toBe(b.st.maxHp);
  });
});
