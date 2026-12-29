/** Le pli : il vient du geste que l'on fait le plus, se paie, change, s'efface, et n'entre jamais dans l'arène. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats, PliId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { crease, FOLD, PLI_IDS, PLIS, smooth, wornPli } from '../src/game/pli';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { EXECUTE, PLI } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); });
const press = (type: string, o: object): void => { win.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), o)); };
const night = (o: Partial<Record<'parried' | 'perfect' | 'faces' | 'shoved' | 'executions', number>>) => ({ parried: 0, perfect: 0, faces: 0, shoved: 0, executions: 0, ...o });

describe('le compte', () => {
  it('un pli se marque quand un geste domine assez longtemps', () => {
    const p = { plis: {} };
    expect(crease(p, 'brenna', night({ parried: FOLD.from - 1 }))).toBeNull(); expect(wornPli(p, 'brenna')).toBeNull();
    expect(crease(p, 'brenna', night({ parried: 1 }))).toBe('parade'); expect(wornPli(p, 'brenna')).toBe('parade'); expect(wornPli(p, 'oric')).toBeNull();
    expect(crease(p, 'brenna', night({ parried: 9 }))).toBeNull();
  });
  it('des gestes partagés à parts égales ne marquent rien, une nuit sans geste non plus', () => {
    const p = { plis: {} }; expect(crease(p, 'sifa', night({}))).toBeNull(); expect(p.plis).toEqual({});
    expect(crease(p, 'sifa', night({ parried: 20, perfect: 10, faces: 20, shoved: 20, executions: 20 }))).toBeNull();
  });
  it('changer de façon de se battre change le pli, mais pas à la première nuit venue', () => {
    const p = { plis: {} }; crease(p, 'oric', night({ shoved: 100 })); expect(wornPli(p, 'oric')).toBe('bourrade');
    let nights = 0; while (wornPli(p, 'oric') === 'bourrade' && nights < 20) { crease(p, 'oric', night({ executions: 25 })); nights++; }
    expect(wornPli(p, 'oric')).toBe('coup'); expect(nights).toBeGreaterThan(2); expect(nights).toBeLessThan(8);
  });
  it('s’en défaire repart de zéro', () => { const p = { plis: {} }; crease(p, 'ilse', night({ faces: 50 })); expect(smooth(p, 'ilse')).toBe(true); expect(p.plis).toEqual({}); expect(smooth(p, 'ilse')).toBe(false); });
});

describe('la fiche', () => {
  it('chaque pli a un prix, et aucun n’améliore une valeur', () => {
    for (const id of PLI_IDS) {
      const s = { ...HERO_BASE.brenna }, b = HERO_BASE.brenna; PLIS[id].apply(s);
      if (id !== 'coup') expect(s, id).not.toEqual(b);
      expect(s.maxHp).toBeLessThanOrEqual(b.maxHp); expect(s.speed).toBeLessThanOrEqual(b.speed); expect(s.staminaRegen).toBeLessThanOrEqual(b.staminaRegen); expect(s.guardEfficiency).toBeLessThanOrEqual(b.guardEfficiency);
    }
    expect(PLI.heal).toBeLessThan(1);
  });
  it('porté de nuit, défait au village seulement ; l’arène l’ignore', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), h = p.profile.hero;
    p.profile.plis[h] = { n: { visage: 50 }, on: 'visage' }; p.startRun(h); expect(p.stats().pli).toBe('visage'); expect(p.unfold(h)).toBe(false);
    p.endRun(false, 1); expect(p.unfold(h)).toBe(true); expect(p.stats().pli).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).pli).toBeUndefined();
  });
  it('la nuit compte les gestes et le bilan nomme le pli', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), h = p.profile.hero; p.startRun(h);
    for (let i = 0; i < 20; i++) ctx.bus.emit('player:shove', { hits: 2 });
    expect(p.endRun(false, 1).pli).toBe('bourrade'); expect(p.profile.plis[h]?.on).toBe('bourrade');
    p.startRun(h); expect(p.endRun(false, 1).pli).toBeUndefined();
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.plis).toEqual({});
    expect(cleanSave({ plis: { brenna: { n: { parade: 12, coup: -4, visage: 'x', autre: 3 }, on: 'autre' }, oric: 3, sifa: { n: {}, on: 'coup' } } }).profile.plis).toEqual({ brenna: { n: { parade: 12 } } });
  });
});

describe('en combat', () => {
  function field(pli?: PliId) {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, ...(pli ? { pli } : {}) }; ctx.stats = () => st;
    const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); ctx.player = () => hero; let t = 0;
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
    close.push(() => { press('mouseup', { button: 0 }); press('mouseup', { button: 2 }); press('keyup', { code: 'Space' }); hero.dispose(); }); run(0.2);
    const hit = () => hero.receiveHit({ amount: 10, dir: hero.guard.dir, kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 77 });
    return { ctx, hero, foes, run, hit };
  }
  const parry = (pli?: PliId): number => { const a = field(pli); a.hero.stamina = 40; press('mousedown', { button: 2 }); a.run(0.08); expect(a.hit()).toBe('parried'); return a.hero.stamina; };
  const shove = (pli?: PliId, near = true): number => { const a = field(pli); if (near) a.foes.push(new FakeFoe(a.ctx.bus, 0, -1.4, 1e5)); a.hero.stamina = 40; press('mousedown', { button: 2 }); a.run(0.3); press('mousedown', { button: 0 }); a.run(0.02); press('mouseup', { button: 0 }); a.run(0.3); return a.hero.stamina; };
  it('la parade rend son souffle, au seul héros qui en a le pli', () => { expect(parry('parade') - parry()).toBeCloseTo(PLI.parade, 5); expect(parry('coup')).toBeCloseTo(parry(), 5); });
  it('la bourrade ne rend rien dans le vide', () => { expect(shove('bourrade') - shove()).toBeCloseTo(PLI.bourrade, 5); expect(shove('bourrade', false)).toBeCloseTo(shove(undefined, false), 5); });
  it('le coup au visage : abattu, à la bonne hauteur, de la main du héros', () => {
    const go = (up: number, source: 'hero' | 'arsenal' = 'hero', killed = true): number => { const a = field('visage'), foe = new FakeFoe(a.ctx.bus, 0, -1.6, 10); a.hero.stamina = 40; a.ctx.bus.emit('foe:hit', { foe, amount: 9, point: new THREE.Vector3(0, foe.height * up, -1.6), push: new THREE.Vector3(), dir: 'left', kind: 'light', crit: false, killed, source }); return a.hero.stamina - 40; };
    expect(go(0.95)).toBeCloseTo(PLI.visage, 5); expect(go(0.6)).toBe(0); expect(go(0.95, 'arsenal')).toBe(0); expect(go(0.95, 'hero', false)).toBe(0);
  });
  it('la mise à mort rend moins de PV', () => {
    const heal = (pli?: PliId): number => {
      const a = field(pli), f = new FakeFoe(a.ctx.bus, 0, -1.6, 10); a.foes.push(f); Object.defineProperty(f, 'finishable', { get: () => f.alive }); let got = -1; a.ctx.bus.on('player:execute', (e) => { got = e.heal; });
      a.hero.receiveHit({ amount: 40, dir: 'left', kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 5 }); a.run(0.8); press('mousedown', { button: 0 }); a.run(0.05); press('mouseup', { button: 0 }); a.run(1); return got;
    };
    expect(heal()).toBeCloseTo(EXECUTE.heal, 5); expect(heal('coup')).toBeCloseTo(EXECUTE.heal * PLI.heal, 5);
  });
});
