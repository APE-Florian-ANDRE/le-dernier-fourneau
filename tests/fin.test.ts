/** Le coup de grâce : la situation où l'on achève finit par s'offrir, et change ce que l'on y gagne. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { EndWay, HeroStats, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanEnds, END_RULE, END_WAYS, ENDS, finish, offeredEnd, setEnd } from '../src/game/fin';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { EXECUTE, FIN } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('ce que retient la façon d’en finir', () => {
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), { bus } = ctx, p = createGameProgress(ctx, new MemoryStore()); p.setHero('ilse'); p.startRun('ilse');
    for (let i = 0; i < END_RULE.from; i++) bus.emit('player:execute', { foe: new FakeFoe(bus, 0, 0), point: new THREE.Vector3(), heal: 4, way: i % 4 ? 'suite' : 'peine' }); bus.emit('player:execute', { foe: new FakeFoe(bus, 0, 0), point: new THREE.Vector3(), heal: 4 });
    expect(p.setEnd('ilse', 'suite')).toBe(false); expect(p.endRun(true, 1).fin).toBe('suite'); expect(p.setEnd('ilse', 'peine')).toBe(false); expect(p.setEnd('ilse', 'suite')).toBe(true); expect(p.stats().fin).toBe('suite');
    expect(marksOn(p.profile, 'ilse').find((m) => m.what === 'Coup de grâce')!.names).toEqual([ENDS.suite.name]); expect(p.setEnd('ilse', null)).toBe(true); expect(p.stats().fin).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).fin).toBeUndefined(); expect(cleared('affaires').fins).toEqual({}); expect('fins' in cleared('mains')).toBe(false);
  });
  it('achever un isolé pèse moins : quelques-uns au milieu des autres comptent autant', () => {
    const of = (n: Partial<Record<EndWay, number>>): EndWay | null => { const p: Pick<Profile, 'fins'> = { fins: {} }; finish(p, 'oric', { foule: 0, ecart: 0, peine: 0, suite: 0, ...n }); return offeredEnd(p, 'oric'); };
    expect(of({ ecart: 12, foule: 5 })).toBe('foule'); expect(of({ ecart: 20, foule: 3 })).toBe('ecart'); expect(of({ ecart: 9, suite: 6 })).toBe('suite'); expect(of({ ecart: 9 })).toBeNull();
  });
  it('une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    expect(cleanSave({}).profile.fins).toEqual({}); expect(cleanEnds({ brenna: { n: { foule: 20 }, on: 'foule' }, oric: { n: { peine: -1 }, on: 'peine' }, sifa: 3, ilse: { n: { suite: 9 }, on: 'toString' } }, HERO_IDS)).toEqual({ brenna: { n: { foule: 20 }, on: 'foule' }, ilse: { n: { suite: 9 } } });
    for (const w of END_WAYS) for (const t of Object.values(ENDS[w]) as string[]) { expect(t.length).toBeGreaterThan(5); expect(t).not.toMatch(/[\d—–']/); }
    const p: Pick<Profile, 'fins'> = { fins: {} }; expect(offeredEnd(p, 'brenna')).toBeNull(); expect(setEnd(p, 'brenna', 'foule')).toBe(false);
  });
});

describe('au combat', () => {
  /** Une ou deux mises à mort, d'autres Sourds autour ou non. */
  function field(fin: EndWay | undefined, o: { hp?: number; around?: number; twice?: boolean } = {}) {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, ...(fin && { fin }) }, arts: string[] = [], ways: (EndWay | undefined)[] = [], heals: number[] = [], gains: number[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); ctx.player = () => p; let t = 0, before = 0;
    ctx.bus.on('player:art', (e) => { arts.push(e.id); }); ctx.bus.on('player:execute', (e) => { ways.push(e.way); heals.push(e.heal); gains.push(p.stamina - before); });
    const mouse = (on: boolean): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: 0 })); }; close.push(() => { mouse(false); p.dispose(); });
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); };
    const kill = (): void => { const f = new FakeFoe(ctx.bus, 0, -1.6, 10); Object.defineProperty(f, 'finishable', { get: () => f.alive }); foes.push(f); before = p.stamina = 40; mouse(true); run(0.05); mouse(false); run(0.6); expect(f.alive).toBe(false); };
    const others = Array.from({ length: o.around ?? 0 }, (_, i) => { const f = new FakeFoe(ctx.bus, i - 1, -4.2, 1e5); foes.push(f); return f; });
    run(0.05); p.hp = o.hp ?? 80; p.skill.cooldown = 9; kill(); if (o.twice) kill();
    return { p, ctx, foes, run, mouse, arts: arts.filter((a) => a.startsWith('fin_')), ways, heals, gains, others, shaken: others.filter((f) => f.hits.some((h) => h.amount === 0 && h.stagger === FIN.foule.stagger)).length };
  }
  it('chaque situation porte son nom, la plus pressante d’abord ; sans coup de grâce appris, rien ne change', () => {
    const plain = field(undefined); expect(plain.ways).toEqual(['ecart']); expect(plain.heals).toEqual([EXECUTE.heal]); expect(plain.arts).toEqual([]);
    expect(field(undefined, { around: 3 }).ways).toEqual(['foule']); expect(field(undefined, { around: 1 }).ways).toEqual([undefined]); expect(field(undefined, { twice: true }).ways).toEqual(['ecart', 'suite']); expect(field(undefined, { hp: 20, around: 3 }).ways).toEqual(['peine']);
  });
  it('l’exemple : les autres chancellent, et l’on n’en tire plus de vie', () => {
    const a = field('foule', { around: 3 }); expect(a.shaken).toBe(3); expect(a.heals).toEqual([0]); expect(a.arts).toEqual(['fin_foule']); expect(field(undefined, { around: 3 }).shaken).toBe(0); expect(field('foule').heals).toEqual([0]);
  });
  it('le dernier mot : seul, la compétence revient plus tôt ; dans la foule, le souffle ne revient pas', () => {
    expect(field(undefined).p.skill.cooldown - field('ecart').p.skill.cooldown).toBeCloseTo(FIN.ecart); const crowd = field('ecart', { around: 3 }), plain = field(undefined, { around: 3 }); expect(crowd.arts).toEqual([]); expect(crowd.p.skill.cooldown).toBeCloseTo(plain.p.skill.cooldown); expect(plain.gains[0]! - crowd.gains[0]!).toBeCloseTo(EXECUTE.stamina);
  });
  it('le sursis : beaucoup de vie au plus mal, aucune sinon', () => { expect(field('peine', { hp: 20 }).heals).toEqual([EXECUTE.heal * FIN.peine]); expect(field('peine').heals).toEqual([0]); });
  it('d’une traite : le second arme une riposte, le premier ne rend pas de souffle', () => {
    const blow = (fin?: EndWay): number => { const a = field(fin, { twice: true }), f = new FakeFoe(a.ctx.bus, 0, -1.6, 1e5); a.foes.push(f); a.mouse(true); a.run(0.05); a.mouse(false); a.run(0.6); return f.hits[0]!.amount; };
    const a = field('suite', { twice: true }), plain = field(undefined, { twice: true }); expect(plain.gains[0]! - a.gains[0]!).toBeCloseTo(EXECUTE.stamina); expect(a.gains[1]).toBeCloseTo(plain.gains[1]!); expect(a.arts).toEqual(['fin_suite']); expect(blow('suite')).toBeGreaterThan(blow() * 1.2);
  });
});
