/** La conviction : les fins des quêtes uniques penchent d'un côté, et le héros peut en faire une façon de se battre. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ConvictionId, Foe, FoeKind, HeroStats } from '../src/core/types';
import { createFoes } from '../src/foes';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanConvictions, CONVICTION_FROM, CONVICTION_IDS, CONVICTION_TEXT, CONVICTIONS, sideOf, sides } from '../src/game/conviction';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanTale, type Tale } from '../src/game/tale';
import { createPlayer } from '../src/player';
import { Conviction } from '../src/player/conviction';
import { CONVICTION } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const HELPED: Tale = { captif: { did: 'sauve', turn: 0 }, feu: { did: 'refait', turn: 0 }, sac: { did: 'rendu', turn: 0 } }, TOOK: Tale = { suivi: { did: 'chasse', turn: 0 }, cercle: { did: 'trahi' }, braises: { did: 1, turn: 0 }, corneille: { did: 0, turn: 0 } }, SPARED: Tale = { suivi: { did: 'assis', turn: 0, at: [0, 0] }, genou: { did: 'parti' }, eboulis: { did: 1, turn: 0 } };

describe('de quel côté penche l’aventure', () => {
  it('chaque côté peut l’emporter ; trop peu de fins ou à égalité, rien ne penche', () => {
    expect([sideOf(HELPED), sideOf(TOOK), sideOf(SPARED), sideOf({}), sideOf({ captif: HELPED.captif!, feu: HELPED.feu! })]).toEqual(['don', 'prise', 'merci', null, null]); expect(sideOf({ ...HELPED, suivi: SPARED.suivi!, genou: SPARED.genou!, eboulis: SPARED.eboulis! })).toBeNull();
    expect(sides({ captif: { did: 'blesse', turn: 0 }, feu: { did: 'noir', turn: 0 }, sac: { did: 'laisse', turn: 0 }, cercle: { did: 'refus' } })).toEqual({ don: 0, merci: 0, prise: 0 }); expect(sides({ pillards: { turn: 0, outils: 0, simples: 1 }, restes: { pioches: { n: 3, did: 0 }, masques: { n: 3, did: 1 } }, guetteur: { turn: 0, felled: true } })).toEqual({ don: 1, merci: 1, prise: 3 }); expect(CONVICTION_FROM).toBe(3);
  });
  it('elle s’annonce une fois au matin, se prend au village, change si l’aventure bascule, et chaque héros choisit pour lui', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); expect(p.setConviction('oric', 'don')).toBe(false); Object.assign(p.village.tale, HELPED); expect(p.lean).toBe('don'); expect(p.setConviction('oric', 'prise')).toBe(false);
    p.startRun('oric'); expect(p.setConviction('oric', 'don')).toBe(false); expect(p.endRun(true, 1).conviction).toBe('don'); p.startRun('oric'); expect(p.endRun(true, 1).conviction).toBeUndefined(); expect(p.setConviction('oric', 'don')).toBe(true); expect(p.setConviction('oric', 'don')).toBe(false); expect(p.stats().conviction).toBe('don');
    expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Conviction')!.names).toEqual([CONVICTIONS.don.name]); p.setHero('ilse'); expect(p.stats().conviction).toBeUndefined(); p.setHero('oric');
    Object.assign(p.village.tale, TOOK); expect(p.lean).toBe('prise'); expect(p.stats().conviction).toBe('don'); p.startRun('oric'); expect(p.endRun(true, 1).conviction).toBe('prise'); expect(p.setConviction('oric', 'prise')).toBe(true); expect(p.stats().conviction).toBe('prise'); expect(p.setConviction('oric', null)).toBe(true); expect(p.setConviction('oric', null)).toBe(false); expect(p.stats().conviction).toBeUndefined(); p.dispose();
  });
  it('l’arène l’ignore, l’hiver l’efface, une sauvegarde ancienne ou abîmée se charge', () => {
    for (const id of HERO_IDS) expect(duelSheet(id).conviction).toBeUndefined(); expect(cleared('affaires').convictions).toEqual({}); expect('convictions' in cleared('mains')).toBe(false); expect(cleanSave({}).profile.convictions).toEqual({});
    expect(cleanConvictions({ brenna: 'don', oric: 'autre', sifa: 4 }, HERO_IDS)).toEqual({ brenna: 'don' }); expect(cleanConvictions(null, HERO_IDS)).toEqual({}); expect([cleanTale({ penche: 'merci' }).penche, cleanTale({ penche: 'x' }).penche]).toEqual(['merci', undefined]); expect(JSON.stringify([CONVICTIONS, CONVICTION_TEXT])).not.toMatch(/[\d—–']/);
  });
});

describe('la règle', () => {
  const { ctx } = fakeWorld(), foe = (hp: number, over: object = {}): Foe => { const f = new FakeFoe(ctx.bus, 0, -2, 100); f.hp = hp; for (const [k, value] of Object.entries(over)) Object.defineProperty(f, k, { value }); return f; }, of = (c?: ConvictionId) => new Conviction(() => c), here = { x: 0, z: 0 };
  it('laisser partir : presque à terre et laissé tranquille ; un coup de plus et le compte repart', () => {
    const c = of('merci'), f = foe(30), w = CONVICTION.merci.wait; c.hurt(f); expect(c.tick(w * 0.6, true)).toBeNull(); c.hurt(f); expect(c.tick(w * 0.6, true)).toBeNull(); expect(c.tick(w * 0.6, true)).toBe(f); expect(c.tick(w, true)).toBeNull(); expect(c.finish).toBe(0);
    for (const no of [foe(60), foe(30, { kind: 'enclume' as FoeKind }), foe(30, { kind: 'fondeuse' as FoeKind }), foe(30, { elite: 'ferre' }), foe(30, { tag: 'temoin' }), foe(30, { claims: true }), foe(30, { mild: true })]) { c.hurt(no); expect(c.tick(w, true)).toBeNull(); }
    c.hurt(f); f.alive = false; expect(c.tick(w, true)).toBeNull(); const none = of(); none.hurt(foe(10)); expect(none.tick(w, true)).toBeNull(); expect([none.finish, none.power, none.toll]).toEqual([1, 1, 0]);
  });
  it('prendre son dû : les coups pèsent après une chute, puis moins si l’on traîne ; un répit n’est pas traîner', () => {
    const c = of('prise'); expect(c.power).toBe(1); c.felled(here, null); expect(c.power).toBe(CONVICTION.prise.more); c.tick(CONVICTION.prise.time, true); expect(c.power).toBe(1); c.tick(CONVICTION.prise.after, true); expect(c.power).toBe(CONVICTION.prise.less); c.tick(1, false); expect(c.power).toBe(1);
  });
  it('donner de soi : seulement près du feu', () => {
    const c = of('don'), n = CONVICTION.don.near; expect([c.felled(here, { x: n - 0.1, z: 0 }), c.felled(here, { x: n + 0.1, z: 0 }), c.felled(here, null), of('prise').felled(here, here)]).toEqual([CONVICTION.don.back, 0, 0, 0]); expect(c.toll).toBe(CONVICTION.don.toll);
  });
});

describe('au combat', () => {
  function field(conviction?: ConvictionId) {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, critChance: 0, ...(conviction && { conviction }) } as HeroStats, arts: string[] = [], level = ctx.level(); ctx.stats = () => st; ctx.level = () => ({ ...level, interactables: [{ id: 'feu', label: '', radius: 1, position: new THREE.Vector3(1, 0, 0) }] }) as never;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('conviction_')) arts.push(e.id); }); close.push(() => p.dispose());
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, f = new FakeFoe(ctx.bus, 0, -30, 100); foes.push(f); run(0.05);
    const hit = (killed: boolean): void => { ctx.bus.emit('foe:hit', { foe: f, amount: 10, point: f.position.clone(), push: new THREE.Vector3(), dir: 'left', kind: 'light', crit: false, killed, source: 'hero' }); }; return { ctx, p, st, arts, run, f, hit };
  }
  it('la vague prend, le feu rend, et jamais jusqu’à le mettre à terre', () => {
    const a = field('don'), { maxHp } = a.st; a.ctx.bus.emit('wave:start', { index: 0, total: 3 } as never); expect(a.p.hp).toBeCloseTo(maxHp * (1 - CONVICTION.don.toll), 3); a.hit(true); expect(a.p.hp).toBeCloseTo(maxHp * (1 - CONVICTION.don.toll + CONVICTION.don.back), 3); expect(a.arts).toEqual(['conviction_don']);
    for (let i = 0; i < 30; i++) a.ctx.bus.emit('wave:start', { index: 0, total: 3 } as never); expect(a.p.hp).toBeCloseTo(maxHp * CONVICTION.don.floor, 3); close.splice(0)[0]!(); const b = field(); b.ctx.bus.emit('wave:start', { index: 0, total: 3 } as never); b.hit(true); expect(b.p.hp).toBe(maxHp); expect(b.arts).toEqual([]);
  });
  it('celui que l’on cesse de frapper quitte vraiment le combat, et la vague ne l’attend pas', () => {
    const a = field('merci'), gone: Foe[] = []; a.ctx.foes().dismiss = (f) => { gone.push(f); return true; }; const by = new FakeFoe(a.ctx.bus, 2, -30, 100), off = new FakeFoe(a.ctx.bus, 12, -30, 100), sb = vi.spyOn(by, 'stagger'), so = vi.spyOn(off, 'stagger'); (a.ctx.foes().list as Foe[]).push(by, off); a.f.hp = 20; a.hit(false); a.run(CONVICTION.merci.wait + 0.1); expect(gone).toEqual([a.f]); expect(sb).toHaveBeenCalledWith(CONVICTION.merci.stagger); expect(so).not.toHaveBeenCalled(); expect(a.arts).toEqual(['conviction_merci']); close.splice(0)[0]!();
    const { ctx } = fakeWorld(), foes = createFoes(ctx); ctx.foes = () => foes; Object.assign(ctx.player(), { receiveHit: () => 'ignored' }); const u = foes.spawn('rodeur', new THREE.Vector3(4, 0, 0)), boss = foes.spawn('fondeuse', new THREE.Vector3(9, 0, 0)), left = foes.aliveCount(); expect(foes.dismiss!(u)).toBe(true); expect(u.mild).toBe(true); expect(foes.aliveCount()).toBe(left - 1); expect(foes.dismiss!(u)).toBe(false); expect(boss.alive).toBe(true);
    let deaths = 0, clock = 0; ctx.bus.on('foe:death', () => { deaths++; }); for (let i = 0; i < 60 * 72 && u.alive; i++) foes.update(FRAME, clock += FRAME); expect(u.alive).toBe(false); expect(deaths).toBe(0);
  });
  it('les trois ont un nom, un prix, une origine', () => { for (const id of CONVICTION_IDS) for (const t of Object.values(CONVICTIONS[id]) as string[]) expect(t.length).toBeGreaterThan(8); });
});
