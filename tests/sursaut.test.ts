/** Le sursaut : ce qu'un héros fait presque à terre finit par le relever, une fois par vague, et cela se paie. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BrinkWay, HeroStats, HitResult } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { BRINK_RULE, BRINK_WAYS, BRINKS, cleanBrinks, offeredBrink, survive } from '../src/game/sursaut';
import { createPlayer } from '../src/player';
import { Sursaut } from '../src/player/sursaut';
import { SURSAUT } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('ce que le jeu en retient', () => {
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); for (let i = 0; i < BRINK_RULE.from; i++) ctx.bus.emit('player:brink', { way: 'mur' });
    expect(p.setBrink('oric', 'mur')).toBe(false); expect(p.endRun(true, 1).sursaut).toBe('mur'); expect(p.setBrink('oric', 'tete')).toBe(false); expect(p.setBrink('oric', 'mur')).toBe(true); expect(p.stats().sursaut).toBe('mur');
    expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Sursaut')!.names).toEqual([BRINKS.mur.name]); expect(p.setBrink('oric', null)).toBe(true); expect(p.stats().sursaut).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).sursaut).toBeUndefined(); expect(cleared('affaires').sursauts).toEqual({}); expect('sursauts' in cleared('mains')).toBe(false);
  });
  it('une façon trop partagée ne s’offre pas ; une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    const b = { sursauts: {} }; survive(b, 'ilse', { tete: 2, mur: 2, large: 2 }); expect(offeredBrink(b, 'ilse')).toBeNull(); survive(b, 'ilse', { tete: 3, mur: 0, large: 0 }); expect(offeredBrink(b, 'ilse')).toBe('tete');
    expect(cleanSave({}).profile.sursauts).toEqual({}); expect(cleanBrinks({ brenna: { n: { large: 9 }, on: 'large' }, oric: { n: { mur: -2 }, on: 'mur' }, sifa: 4 }, HERO_IDS)).toEqual({ brenna: { n: { large: 9 }, on: 'large' } });
    for (const w of BRINK_WAYS) for (const t of Object.values(BRINKS[w]) as string[]) expect(t).not.toMatch(/[\d—–']/);
  });
});

describe('la règle', () => {
  it('il faut passer la limite, sans tomber ; une fois par vague', () => {
    const s = new Sursaut(); expect(s.struck(100, 50, 100, 'tete')).toBeNull(); expect(s.react()).toBe(false); expect(s.struck(50, 0, 100, 'tete')).toBeNull(); expect(s.struck(50, 30, 100, 'tete')).toBe('tete'); expect(s.on('tete')).toBe(true); expect(s.react()).toBe(true); expect(s.react()).toBe(false);
    expect(s.struck(30, 20, 100, 'tete')).toBeNull(); s.tick(SURSAUT.tete.time); expect(s.on('tete')).toBe(false); expect(s.struck(60, 20, 100, 'tete')).toBeNull(); expect(s.react()).toBe(true); s.rearm(); expect(s.struck(60, 20, 100, 'mur')).toBe('mur'); s.clear(); expect(s.on('mur')).toBe(false);
    expect(s.struck(60, 20, 100, undefined)).toBeNull(); s.tick(SURSAUT.watch); expect(s.react()).toBe(false);
  });
  it('tenir tête rend un peu de vie, jamais plus que la part prévue', () => {
    const s = new Sursaut(); expect(s.drink()).toBe(0); s.struck(60, 20, 100, 'tete'); let sum = 0; for (let i = 0; i < 20; i++) sum += s.drink(); expect(sum).toBeCloseTo(SURSAUT.tete.most); s.clear(); s.struck(60, 20, 100, 'large'); expect(s.drink()).toBe(0);
  });
});

describe('au combat', () => {
  function field(sursaut?: BrinkWay) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, armor: 0, ...(sursaut && { sursaut }) }, arts: string[] = [], ways: BrinkWay[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0; const down = new Set<number>();
    ctx.bus.on('player:art', (e) => { if (e.id.startsWith('sursaut_')) arts.push(e.id); }); ctx.bus.on('player:brink', (e) => { ways.push(e.way); });
    const send = (type: string, o: object): void => { win.dispatchEvent(Object.assign(new Event(type), o)); }, mouse = (button: number, on: boolean): void => { if (on) down.add(button); else down.delete(button); send(on ? 'mousedown' : 'mouseup', { button }); };
    close.push(() => { for (const b of [...down]) mouse(b, false); p.dispose(); }); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); };
    const f = new FakeFoe(ctx.bus, 0, -1.9, 1e6); foes.push(f); run(0.05); const take = f.takeHit.bind(f);
    f.takeHit = (h) => { const amount = take(h); ctx.bus.emit('foe:hit', { ...h, foe: f, amount, killed: false } as never); return amount; };
    const hit = (amount: number, dir: 'left' | 'right' = 'left'): HitResult => p.receiveHit({ amount, dir, kind: 'light', from: new THREE.Vector3(0, 0, -2), sourceId: f.id });
    return { ctx, st, p, f, arts, ways, run, hit, low: () => { p.hp = st.maxHp * 0.5; const r = hit(st.maxHp * 0.25); run(0.6); p.position.set(0, 0, 0); return r; }, side: () => { mouse(0, true); run(0.05); mouse(0, false); run(0.8); }, guard: (on: boolean) => { mouse(2, on); run(0.5); }, dodge: () => { send('keydown', { code: 'Space', key: ' ', repeat: false }); send('keyup', { code: 'Space', key: ' ' }); run(0.2); } };
  }
  it('frapper, se protéger ou s’écarter : la première réaction compte, une seule fois', () => {
    const a = field(); a.side(); expect(a.ways).toEqual([]); expect(a.low()).toBe('hit'); a.side(); a.dodge(); expect(a.ways).toEqual(['tete']); expect(a.arts).toEqual([]);
    const b = field(); b.low(); b.guard(true); expect(b.hit(5)).toBe('blocked'); expect(b.ways).toEqual(['mur']); const c = field(); c.low(); c.dodge(); expect(c.ways).toEqual(['large']);
  });
  it('tenir tête : chaque coup qui touche rend un peu de vie, et la garde coûte le double', () => {
    const of = (w?: BrinkWay) => { const x = field(w); x.low(); const had = x.p.hp; x.side(); const got = x.p.hp - had; x.p.stamina = 80; x.guard(true); const s = x.p.stamina; x.hit(20); return { x, got, cost: s - x.p.stamina }; }, a = of('tete'), b = of();
    expect(a.got).toBeCloseTo(a.x.st.maxHp * SURSAUT.tete.each); expect(b.got).toBe(0); expect(a.cost).toBeCloseTo(b.cost * 2, 1); expect(a.x.arts).toEqual(['sursaut_tete']);
  });
  it('dos au mur : la garde ne prend plus de souffle, même du mauvais côté, mais les coups portent à moitié', () => {
    const of = (w?: BrinkWay) => { const x = field(w); x.low(); x.side(); const blow = x.f.hits[0]!.amount; x.p.stamina = 60; x.guard(true); const s = x.p.stamina, hp = x.p.hp; x.hit(20, 'right'); return { x, blow, cost: s - x.p.stamina, lost: hp - x.p.hp }; }, b = of(), a = of('mur');
    expect(a.blow).toBeCloseTo(b.blow * SURSAUT.mur.power, 0); expect(a.cost).toBe(0); expect(b.cost).toBeGreaterThan(1); expect(a.lost).toBeLessThan(b.lost * 0.5); a.x.run(SURSAUT.mur.time); const s = a.x.p.stamina, r = a.x.hit(20); expect([r, a.x.p.stamina < s]).toEqual(['blocked', true]);
  });
  it('prendre le large : le plus proche recule, la moitié du souffle y passe, et la vague suivante le rend', () => {
    const x = field('large'); x.p.stamina = 60; x.p.hp = x.st.maxHp * 0.5; const s = x.p.stamina; x.hit(x.st.maxHp * 0.25); expect(x.p.stamina).toBeCloseTo(s * SURSAUT.large.breath); const h = x.f.hits.at(-1)!; expect(h.amount).toBe(0); expect(h.stagger).toBe(SURSAUT.large.stagger); expect(h.push.length()).toBeCloseTo(SURSAUT.large.push);
    x.run(1); x.low(); expect(x.arts).toHaveLength(1); x.ctx.bus.emit('wave:start', { index: 1, total: 3, title: '', line: '' }); x.low(); expect(x.arts).toHaveLength(2);
  });
});
