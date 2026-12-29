/** L'enclume de Maud : trois coups, puis une trempe à choisir, qui donne un geste à l'arme pour une nuit. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameEvents } from '../src/core/events';
import type { Dir, FoeKind, HeroId, HeroStats, TrempeId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE } from '../src/game/balance';
import { BOONS, hotSpots, tempersFor, TREMPE_IDS, TREMPE_LINES } from '../src/game/errands';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { TREMPE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); });
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };

function field(id: HeroId, trempe?: TrempeId) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], ...(trempe ? { trempe } : {}) }, arts: string[] = []; let kills = 0;
  ctx.stats = () => st; ctx.bus.on('player:art', (e: GameEvents['player:art']) => { arts.push(e.id); }); ctx.bus.on('player:execute', () => { kills++; });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero;
  let t = 0; const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
  const at = (x: number, z: number, hp = 1e5, kind: FoeKind = 'rodeur'): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, hp); Object.defineProperty(f, 'kind', { value: kind }); foes.push(f); return f; };
  const slash = (): void => { win.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: 0, movementY: 40 })); button(0); run(id === 'sifa' ? 1.2 : 0.05); button(0, false); run(1.2); };
  close.push(() => { button(0, false); button(2, false); hero.dispose(); }); run(0.2);
  return { hero, run, at, slash, arts, bus: ctx.bus, kills: () => kills };
}

describe('en main', () => {
  it('à l’eau : le premier coup sur un Sourd intact le fait chanceler, pas le second, ni la fonte ni le chef', () => {
    const go = (id: HeroId, trempe?: TrempeId, kind?: FoeKind): (number | undefined)[] => { const a = field(id, trempe), f = a.at(0, id === 'sifa' ? -5 : -1.7, 1e5, kind); a.slash(); a.slash(); expect(f.hits.length).toBeGreaterThanOrEqual(2); return f.hits.slice(0, 2).map((h) => h.stagger); };
    expect(go('brenna', 'trempe_eau')).toEqual([TREMPE.eau, undefined]); expect(go('sifa', 'trempe_eau')).toEqual([TREMPE.eau, undefined]); expect(go('brenna')).toEqual([undefined, undefined]);
    expect(go('brenna', 'trempe_eau', 'enclume')[0]).toBeUndefined(); expect(go('brenna', 'trempe_eau', 'sonneur')[0]).toBeUndefined(); expect(go('oric', 'trempe_eau')[0]).toBeGreaterThanOrEqual(go('oric')[0]!);
  });
  it('à l’huile : la parade rend du souffle, la garde tenue non', () => {
    const go = (wait: number, trempe?: TrempeId): { left: number; got: string } => { const a = field('brenna', trempe); a.at(0, -1.5); a.hero.stamina = 40; button(2); a.run(wait); const dir: Dir = a.hero.guard.dir, got = a.hero.receiveHit({ amount: 10, dir, kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 77 }); return { left: a.hero.stamina, got }; };
    const on = go(0.08, 'trempe_huile'), off = go(0.08); expect(on.got).toBe('parried'); expect(on.left - off.left).toBeCloseTo(TREMPE.huile, 5); expect(go(0.7, 'trempe_huile').left).toBeCloseTo(go(0.7).left, 5);
  });
  it('à la braise : la mise à mort embrase les proches, pas les lointains ni le chef', () => {
    const go = (trempe?: TrempeId) => { const a = field('brenna', trempe), dead = a.at(0, -1.6, 10); Object.defineProperty(dead, 'finishable', { get: () => dead.alive }); const l = [a.at(0, -5), a.at(0, -12), a.at(2, -4.5, 1e5, 'sonneur')]; a.slash(); expect(a.kills()).toBe(1); return { lit: l.map((f) => f.hits.some((h) => h.burn === TREMPE.braise.burn)), hp: l.map((f) => f.hp), arts: a.arts }; };
    expect(go('trempe_braise')).toEqual({ lit: [true, false, false], hp: [1e5, 1e5, 1e5], arts: ['trempe_braise'] }); expect(go()).toEqual({ lit: [false, false, false], hp: [1e5, 1e5, 1e5], arts: [] });
  });
});

describe('à la fonte', () => {
  it('seule la riposte verse, au pied du Sourd touché', () => {
    const go = (id: HeroId, trempe?: TrempeId, ripo = true): THREE.Vector3[] => { const a = field(id, trempe), f = a.at(0, id === 'sifa' ? -5 : -1.5), got: THREE.Vector3[] = []; a.bus.on('hero:pour', (e) => { got.push(e.at); });
      if (ripo) { button(2); a.run(0.08); expect(a.hero.receiveHit({ amount: 10, dir: a.hero.guard.dir, kind: 'light', from: f.position.clone(), sourceId: 77 })).toBe('parried'); button(2, false); } a.slash(); a.slash(); return got; };
    for (const id of ['brenna', 'oric', 'ilse'] as const) { const l = go(id, 'trempe_fonte'); expect(l, id).toHaveLength(1); expect(l[0]!.z).toBeCloseTo(-1.5, 0); }
    expect(go('brenna', 'trempe_fonte', false)).toEqual([]); expect(go('brenna', 'trempe_braise')).toEqual([]);
  });
  it('Maud ne la donne que si la poche est à la forge', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); expect(tempersFor({})).not.toContain('trempe_fonte'); expect(tempersFor({ maud_6: 1 })).toHaveLength(3); expect(tempersFor({ maud_6: 0 })).toEqual(TREMPE_IDS);
    p.sharpen(2); p.temper('trempe_fonte'); expect(p.village.boons).toEqual(['fil2']); p.village.chosen.maud_6 = 0; p.temper('trempe_fonte'); expect(p.village.boons).toEqual(['fil2', 'trempe_fonte']);
  });
});

describe('préparatif', () => {
  const setup = () => { const { ctx } = fakeWorld(), store = new MemoryStore(); return { store, p: createGameProgress(ctx, store) }; };
  it('une seule à la fois, pour une nuit, et rien sans avoir frappé', () => {
    const { p } = setup(); p.temper('trempe_eau'); expect(p.village.boons).toEqual([]); p.sharpen(2); p.temper('trempe_eau'); p.temper('trempe_braise'); expect(p.village.boons).toEqual(['fil2', 'trempe_braise']); expect(p.ready()).toHaveLength(2);
    expect(p.stats().trempe).toBeUndefined(); p.startRun('oric'); expect(p.stats().trempe).toBe('trempe_braise'); p.endRun(true, 1); expect(p.stats().trempe).toBeUndefined(); expect(p.village.boons).toEqual([]);
  });
  it('sauvegarde : deux trempes n’en font qu’une ; arène à armes égales', () => { expect(cleanSave({ village: { boons: ['trempe_huile', 'trempe_eau', 'fil1'] } }).village.boons).toEqual(['trempe_huile', 'fil1']); expect(duelSheet('brenna').trempe).toBeUndefined(); });
  it('chacune a son prix ; Maud ne chiffre rien', () => { for (const t of TREMPE_IDS) { const s = { ...HERO_BASE.brenna }; BOONS[t].apply(s); const { trempe, ...rest } = s; expect(trempe).toBe(t); expect(rest, t).not.toEqual(HERO_BASE.brenna); expect(TREMPE_LINES[t]).not.toMatch(/[\d—']/); } });
  it('le fer ne chauffe jamais au même endroit, et la zone tient sur la barre', () => { const l = Array.from({ length: 40 }, (_, i) => hotSpots(i)); expect(new Set(l.map(String)).size).toBe(40); expect(hotSpots(7)).toEqual(hotSpots(7)); for (const s of l.flat()) { expect(s).toBeGreaterThan(0.12); expect(s).toBeLessThan(0.88); } });
});
