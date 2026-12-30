/** La frappe : la façon de porter ses coups finit par s'offrir, et change où et quand frapper. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroId, HeroStats, Profile, StrikeWay } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanStrikes, offeredStrike, setStrike, strike, STRIKE_RULE, STRIKE_WAYS, STRIKES } from '../src/game/frappe';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { Striker } from '../src/player/strike';
import { SwingMachine } from '../src/player/swing';
import { BOW, FRAPPE, WEAPONS } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const blows = (n: Partial<Record<StrikeWay, number>>): Record<StrikeWay, number> => ({ cote: 0, haut: 0, estoc: 0, plein: 0, vif: 0, ...n });

describe('ce que retiennent les coups', () => {
  it('ce qui vient tout seul pèse moins, et l’estoc est l’ordinaire de la lance', () => {
    const of = (h: HeroId, n: Partial<Record<StrikeWay, number>>): StrikeWay | null => { const p: Pick<Profile, 'frappes'> = { frappes: {} }; for (let i = 0; i < 6; i++) strike(p, h, blows(n)); return offeredStrike(p, h); };
    expect(of('brenna', { cote: 150, haut: 20 })).toBe('cote'); expect(of('brenna', { cote: 90, haut: 60 })).toBe('haut'); expect(of('oric', { cote: 80, estoc: 40 })).toBe('estoc'); expect(of('ilse', { cote: 80, estoc: 100 })).toBe('cote'); expect(of('ilse', { cote: 20, estoc: 100 })).toBe('estoc'); expect(of('sifa', { plein: 40, vif: 90 })).toBe('vif'); expect(of('sifa', { plein: 10 })).toBeNull();
  });
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); for (let i = 0; i < STRIKE_RULE.from; i++) ctx.bus.emit('player:swing', { dir: 'left', kind: 'heavy', chain: 0, way: 'cote' });
    expect(p.setStrike('oric', 'cote')).toBe(false); expect(p.endRun(true, 1).frappe).toBe('cote'); expect(p.setStrike('oric', 'haut')).toBe(false); expect(p.setStrike('oric', 'cote')).toBe(true); expect(p.stats().frappe).toBe('cote'); expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Frappe')!.names).toEqual([STRIKES.cote.name]); expect(p.setStrike('oric', null)).toBe(true); expect(p.stats().frappe).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).frappe).toBeUndefined(); expect(cleared('affaires').frappes).toEqual({}); expect('frappes' in cleared('mains')).toBe(false);
  });
  it('une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    expect(cleanSave({}).profile.frappes).toEqual({}); expect(cleanStrikes({ brenna: { n: { haut: 20 }, on: 'haut' }, oric: { n: { cote: -1 }, on: 'cote' }, sifa: 3, ilse: { n: { estoc: 9 }, on: 'toString' } }, HERO_IDS)).toEqual({ brenna: { n: { haut: 20 }, on: 'haut' }, ilse: { n: { estoc: 9 } } });
    for (const w of STRIKE_WAYS) for (const t of Object.values(STRIKES[w]) as string[]) { expect(t.length).toBeGreaterThan(5); expect(t).not.toMatch(/[\d—–']/); }
    const p: Pick<Profile, 'frappes'> = { frappes: {} }; expect(setStrike(p, 'brenna', 'cote')).toBe(false);
  });
});

describe('au combat', () => {
  function cut(kind: 'cut' | 'thrust', z: number, hp: number, frappe?: StrikeWay, hero: HeroId = 'brenna') {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[hero], ...(frappe && { frappe }) }, arts: string[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); });
    const f = new FakeFoe(ctx.bus, 0, -z, 1e5); f.hp *= hp; foes.push(f); const w = WEAPONS[hero], m = new SwingMachine(), s = new Striker(ctx, { contact: () => {}, clang: () => {} }), eye = new THREE.Vector3(0, 1.65, 0);
    m.begin(kind, 'down', w.time, w, false); s.begin(false, eye, 0, w.reach); for (let i = 0; i < 80; i++) { m.advance(FRAME); s.update(m, w, st, 1, eye, 0, -0.2); }
    expect(f.hits).toHaveLength(1); return { hit: f.hits[0]!.amount, arts };
  }
  it('le premier coup : fort sur un Sourd intact, faible ensuite, et l’estoc n’y gagne rien', () => {
    const plain = cut('cut', 1.6, 1).hit, fresh = cut('cut', 1.6, 1, 'haut'), hurt = cut('cut', 1.6, 0.8, 'haut'); expect(fresh.hit / plain).toBeCloseTo(FRAPPE.haut.more); expect(fresh.arts).toEqual(['frappe_haut']); expect(hurt.hit / plain).toBeCloseTo(FRAPPE.haut.less); expect(hurt.arts).toEqual([]);
    expect(cut('thrust', 1.6, 1, 'haut').hit).toBe(cut('thrust', 1.6, 1).hit);
  });
  it('le bout de l’arme : fort de loin, faible de près ; la hampe garde sa règle', () => {
    const of = (z: number, h?: HeroId): number => cut('thrust', z, 1, 'estoc', h).hit / cut('thrust', z, 1, undefined, h).hit; expect(of(2.4)).toBeCloseTo(FRAPPE.estoc.more); expect(of(1.2)).toBeCloseTo(FRAPPE.estoc.less); expect(of(1, 'ilse')).toBe(1); expect(of(2.9, 'ilse')).toBeCloseTo(FRAPPE.estoc.more);
  });
  function field(hero: HeroId, frappe?: StrikeWay) {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[hero], ...(frappe && { frappe }) }, arts: string[] = [], ways: StrikeWay[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); }); ctx.bus.on('player:swing', (e) => { ways.push(e.way); });
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero(hero); ctx.player = () => p; let t = 0; const mouse = (on: boolean): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: 0 })); }; close.push(() => { mouse(false); p.dispose(); });
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, foe = (x: number, z: number, hp = 1e5): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, hp); foes.push(f); return f; };
    run(0.05); return { p, arts, ways, foe, shot: (hold: number, after = 0.6): number => { p.stamina = 60; mouse(true); run(hold); mouse(false); run(0.05); const left = p.stamina; run(after); return left; } };
  }
  it('le large : deux touchés rendent le souffle, un seul coûte, aucun ne change rien', () => {
    const of = (n: number, way?: StrikeWay) => { const a = field('brenna', way); for (let i = 0; i < n; i++) a.foe(i * 0.9 - 0.4, -1.5); a.shot(0.05, 0.36); expect(a.ways).toEqual(['cote']); return { left: a.p.stamina, arts: a.arts }; };
    const { sideCost } = WEAPONS.brenna; expect(of(2, 'cote').left - of(2).left).toBeCloseTo(sideCost, 0); expect(of(2, 'cote').arts).toEqual(['frappe_cote']); expect(of(1).left - of(1, 'cote').left).toBeCloseTo(sideCost * FRAPPE.cote.extra, 0); expect(of(0, 'cote').left).toBeCloseTo(of(0).left, 5);
  });
  it('la corde pleine : tuer plein arc rend du souffle, lâcher tôt en coûte', () => {
    const early = field('sifa', 'plein'), plain = field('sifa'); expect(plain.shot(0.4) - early.shot(0.4)).toBeCloseTo(BOW.cost * FRAPPE.plein.extra, 1); expect(early.ways).toEqual(['vif']);
    const a = field('sifa', 'plein'); a.foe(0, -6, 1); a.shot(1.2); expect(a.ways).toEqual(['plein']); expect(a.arts).toContain('frappe_plein');
  });
  it('la corde vive : de près oui, de loin non, et le plein arc ne change pas', () => {
    const of = (z: number, hold: number, way?: StrikeWay): number => { const a = field('sifa', way), f = a.foe(0, -z); a.shot(hold, 1); expect(f.hits).toHaveLength(1); return f.hits[0]!.amount; };
    expect(of(4, 0.45, 'vif') / of(4, 0.45)).toBeCloseTo(FRAPPE.vif.more); expect(of(9, 0.5, 'vif') / of(9, 0.5)).toBeCloseTo(FRAPPE.vif.less); expect(of(4, 1.2, 'vif')).toBe(of(4, 1.2));
  });
});
