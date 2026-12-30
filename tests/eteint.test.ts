/** Le feu de veille qui tombe en pleine vague : quand, comment on le refait, et ce qu'il en reste. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { DailyPlan, Level } from '../src/core/types';
import { cleanGloom, GLOOM, GLOOM_SAID, gloomDue, gloomed, gloomFrom, gloomLine, gloomWord, NOIR, VIF, type GloomEnd } from '../src/game/eteint';
import { Penombre } from '../src/game/penombre';
import { createGameProgress } from '../src/game/progress';
import { packDue } from '../src/game/sac';
import { cleanTale } from '../src/game/tale';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const lots = Array.from({ length: 200 }, (_, i) => i + 1), FRAME = 1 / 30;
const scene = (own: GloomEnd | null = null) => {
  const w = fakeWorld(), { ctx } = w, level = flatLevel(400) as Level, glow: number[] = [], did: GloomEnd[] = []; level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(), radius: 3, hidden: true }]; level.hearth = (k) => { glow.push(k); }; ctx.level = () => level;
  const dusk = new Penombre(ctx, { fades: (n) => !own && n === 3, settleFire: (d) => { did.push(d); }, watchfire: own }), hero = ctx.player(); hero.position.set(20, 0, 0);
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) dusk.step(FRAME); }, go = (index: number, total = 6): void => { ctx.bus.emit('wave:start', { index, total, title: '', line: '' }); }, end = (index: number): void => { ctx.bus.emit('wave:end', { index }); };
  const hurt = (result: 'hit' | 'blocked'): void => { ctx.bus.emit('player:hurt', { amount: 5, from: new THREE.Vector3(), dir: 'left', result }); };
  return { ...w, dusk, hero, glow, did, run, go, end, hurt };
};

describe('le feu tombe', () => {
  it('à partir de la deuxième, troisième ou quatrième nuit, une seule fois', () => {
    expect([...new Set(lots.map(gloomFrom))].sort()).toEqual([2, 3, 4]);
    for (const lot of lots.slice(0, 20)) { const n = gloomFrom(lot); expect(gloomDue(undefined, lot, n - 1)).toBe(false); expect(gloomDue(undefined, lot, n)).toBe(true); expect(gloomDue(undefined, lot, 6)).toBe(false); expect(gloomDue({ did: 'noir', turn: 1 }, lot, 5)).toBe(false); }
  });
  it('en pleine vague, ni la première ni les deux dernières ; une vague vite finie le laisse debout', () => {
    for (const [i, falls] of [[0, false], [1, true], [3, true], [4, false], [5, false]] as const) { const s = scene(); s.dusk.start(3); s.go(i); s.run(GLOOM.after + GLOOM.fall + 0.2); expect(s.dusk.dark).toBe(falls); }
    const s = scene(); s.dusk.start(3); s.go(1); s.run(GLOOM.after - 1); s.end(1); s.run(5); expect(s.did).toEqual([]); s.go(2); s.run(GLOOM.after + GLOOM.fall + 0.2); expect(s.dusk.dark).toBe(true);
    const u = scene(); u.dusk.start(2); u.go(1); u.run(30); expect(u.glow).toEqual([]);
  });
  it('contre lui, il repart ; un coup reçu en reprend, un coup gardé non ; loin, il attend', () => {
    const s = scene(), said = vi.fn(); s.ctx.bus.on('village:note', said); s.dusk.start(3); s.go(1); s.run(GLOOM.after + GLOOM.fall + 0.1); expect(said).toHaveBeenCalledTimes(1); s.run(3); expect(s.glow.at(-1)).toBe(0);
    s.hero.position.set(2, 0, 0); s.run(GLOOM.time / 2); const half = s.glow.at(-1)!; expect(half).toBeGreaterThan(0.4); s.hurt('blocked'); expect(s.glow.at(-1)).toBe(half); s.hurt('hit'); expect(s.glow.at(-1)).toBeCloseTo(half - GLOOM.lost, 1);
    s.run(GLOOM.time); expect(s.did).toEqual(['refait']); expect(s.glow.at(-1)).toBe(VIF.flame); s.end(1); expect(s.did).toEqual(['refait']); expect(said).toHaveBeenLastCalledWith(expect.objectContaining({ title: GLOOM_SAID.lit })); s.dusk.stop(); expect(s.glow.at(-1)).toBe(1);
  });
  it('la vague finie sans feu, il est mort jusqu’à l’aube', () => {
    const s = scene(); s.dusk.start(3); s.go(1); s.run(GLOOM.after + GLOOM.fall + 0.1); s.end(1); expect(s.did).toEqual(['noir']); s.hero.position.set(1, 0, 0); s.go(2); s.run(30); expect(s.did).toEqual(['noir']); expect(s.glow.at(-1)).toBe(0);
  });
});

describe('ce qu’il en reste', () => {
  it('refait, il mord qui le frôle, une fois de temps en temps, et seulement pendant la vague', () => {
    const s = scene('refait'), near = new FakeFoe(s.ctx.bus, 2, 0), far = new FakeFoe(s.ctx.bus, 9, 0); s.foes.push(near, far); s.dusk.start(1); expect(s.glow).toEqual([VIF.flame]); s.run(1); expect(near.hits).toHaveLength(0);
    s.go(0); s.run(1); expect(near.hits).toHaveLength(1); expect(near.hits[0]).toMatchObject({ burn: VIF.burn, source: 'arsenal' }); expect(far.hits).toHaveLength(0); s.run(VIF.again); expect(near.hits).toHaveLength(2);
  });
  it('dans le noir, le premier coup sur chacun compte plus, loin du feu seulement', () => {
    const s = scene('noir'), far = new FakeFoe(s.ctx.bus, 12, 0, 1e4), near = new FakeFoe(s.ctx.bus, 3, 0, 1e4); s.foes.push(far, near); s.dusk.start(1); expect(s.glow).toEqual([NOIR.flame]); s.go(0);
    const hit = (foe: FakeFoe, source: 'hero' | 'arsenal' = 'hero'): void => { s.ctx.bus.emit('foe:hit', { foe, amount: 20, point: new THREE.Vector3(), push: new THREE.Vector3(), dir: 'left', kind: 'light', crit: false, killed: false, source }); s.run(0.1); };
    hit(far, 'arsenal'); expect(far.hits).toHaveLength(0); hit(far); hit(far); hit(near); expect(far.hits).toHaveLength(1); expect(far.hits[0]).toMatchObject({ amount: 20 * NOIR.more, stagger: NOIR.stagger, source: 'arsenal' }); expect(near.hits).toHaveLength(0);
  });
  it('dans la partie : jamais au défi ni en expédition, jamais avant la besace, et chaque fin a son prix', () => {
    const open = (lot: number) => { const p = createGameProgress(fakeWorld().ctx, new MemoryStore()); Object.assign(p.village, { lot }); p.profile.nightsWon = 5; p.startRun('oric'); return p; };
    const p = open(4); expect(packDue(undefined, 4, 5)).toBe(true); expect(p.fades(5)).toBe(false); p.village.tale.sac = { did: 'laisse', turn: 0 }; expect(p.fades(5)).toBe(true); const plain = { ...p.mods() }; p.settleFire('refait'); p.settleFire('noir'); expect(p.village.tale.feu?.did).toBe('refait'); expect(p.fades(5)).toBe(false); expect(p.watchfire).toBe('refait');
    p.endRun(true, 5); p.startRun('oric'); expect(p.mods().respite).toBeCloseTo(plain.respite * VIF.respite); expect(p.mods().healing).toBeCloseTo(plain.healing); expect(gloomed(plain, { did: 'noir', turn: 0 })).toMatchObject({ healing: plain.healing * NOIR.healing, respite: plain.respite }); expect(gloomed(plain, undefined)).toBe(plain);
    p.startRun('oric', { day: 1, night: 5, oaths: {} } as unknown as DailyPlan); expect(p.watchfire).toBeNull(); expect(p.fades(5)).toBe(false); p.startRun('oric', undefined, true); expect(p.watchfire).toBeNull(); p.dispose();
  });
  it('se raconte, Maud en parle une fois, et la mémoire se relit', () => {
    for (const did of ['refait', 'noir'] as const) { const g = { did, turn: 2 }; expect(gloomLine(g)?.text).toBe(GLOOM_SAID.told[did]); expect(gloomWord(g, 'lise')).toBeNull(); expect(gloomWord(g, 'maud')).toBe(GLOOM_SAID.maud[did]); expect(gloomWord(g, 'maud')).toBeNull(); expect(cleanTale({ feu: g }).feu).toEqual({ did, turn: 2, said: true }); }
    expect(gloomLine(undefined)).toBeNull(); for (const v of [null, 3, {}, { did: 'noir' }, { did: 'autre', turn: 1 }, { did: 'noir', turn: -1 }]) expect(cleanGloom(v)).toBeNull(); expect(JSON.stringify(GLOOM_SAID)).not.toMatch(/[\d—–']/);
  });
});
