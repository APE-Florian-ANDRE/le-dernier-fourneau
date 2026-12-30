/** La revanche : quand elle vient, ce que l'on mise, et la botte qui se joue à côté du tour de main. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats } from '../src/core/types';
import { CHAMPIONS, championById, duelSheet, keener } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { marksOn } from '../src/game/portrait';
import { cleanSave, defaultProfile } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { BOTTES, botteOf, cleanGrudge, grudgeFrom, grudgeOf, grudgeWord, settleStake, STAKE_IDS, stakesOf } from '../src/game/revanche';
import { createPlayer } from '../src/player';
import { fakeWorld, MemoryStore } from './aide';

const win = new EventTarget();
beforeAll(() => { vi.stubGlobal('window', win); });
afterAll(() => { vi.unstubAllGlobals(); });
const ready = () => { const p = defaultProfile(); p.nightsWon = 3; p.arena.beaten = ['perrine', 'nielle']; p.appuis = { brenna: { n: { cote: 60 }, on: 'cote' } }; return p; };

describe('la demande', () => {
  it('chaque champion a sa botte, sous son nom, et pas deux pareilles', () => {
    expect(Object.keys(BOTTES)).toEqual(CHAMPIONS.map((c) => c.id)); for (const c of CHAMPIONS) expect(BOTTES[c.id]!.from).toBe(c.name);
    expect(new Set(Object.values(BOTTES).map((b) => `${b.on}:${b.what}`)).size).toBe(8);
  });
  it('le dernier battu, après assez de nuits, à qui a de quoi miser, une seule fois', () => {
    const p = ready(); expect(grudgeOf(p, undefined, 5)).toBe('nielle'); p.nightsWon = 1; expect(grudgeOf(p, undefined, 5)).toBeNull(); p.nightsWon = 3;
    expect(grudgeOf(p, { turn: 1, who: 'nielle', end: 'refusee' }, 5)).toBeNull(); p.hero = 'oric'; expect(grudgeOf(p, undefined, 5)).toBeNull(); p.hero = 'brenna'; p.arena.beaten = []; expect(grudgeOf(p, undefined, 5)).toBeNull();
    expect(new Set(Array.from({ length: 40 }, (_, i) => grudgeFrom(i)))).toEqual(new Set([2, 3]));
  });
  it('cinq gestes peuvent se miser ; le perdre efface aussi ce qui y menait', () => {
    const p = ready(); p.plis = { brenna: { n: { parade: 9 }, on: 'parade' } }; p.accents = { brenna: { n: { foule: 9 }, on: 'foule' } }; p.elans = { brenna: { n: { sang: 9 }, on: 'sang' } }; p.ordres = { brenna: { n: { javelots: 9 }, on: 'javelots', by: 'parade' }, oric: { n: { javelots: 9 } } };
    expect(stakesOf(p, 'brenna').map((s) => s.id)).toEqual(STAKE_IDS); for (const s of stakesOf(p, 'brenna')) expect(s.name && s.text).toBeTruthy();
    for (const id of STAKE_IDS) { expect(settleStake(p, 'perrine', id, false)).toMatchObject({ won: false }); expect(settleStake(p, 'perrine', id, true)).toBeNull(); }
    expect(stakesOf(p, 'brenna')).toEqual([]); expect(p.ordres).toEqual({ oric: { n: { javelots: 9 } } }); expect(p.bottes).toEqual({});
  });
  it('il revient mieux préparé, sans gagner de force', () => { for (const c of CHAMPIONS) { const k = keener(c.style); expect(k.react).toBeLessThan(c.style.react); expect(k.react).toBeGreaterThan(0.19); expect(k.guard).toBeGreaterThanOrEqual(c.style.guard); expect(k.guard).toBeLessThanOrEqual(0.9); } expect(championById('perrine')!.style.react).toBe(0.42); });
  it('la partie la garde, le portrait la montre, Tobin en dit un mot, une fois', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); Object.assign(p.profile, ready()); expect(p.grudge()?.who).toBe('nielle'); expect(p.settleGrudge('pli', true)).toBeNull(); expect(p.village.tale.revanche).toBeUndefined();
    expect(p.settleGrudge('appui', true)).toMatchObject({ won: true, name: BOTTES['nielle']!.name }); expect(p.stats().botte).toMatchObject({ on: 'esquive', what: 'elan' }); expect(p.stats().guardEfficiency).toBeLessThan(HERO_BASE.brenna.guardEfficiency); expect(p.settleGrudge('appui', false)).toBeNull();
    expect(marksOn(p.profile, 'brenna').find((m) => m.what === 'Botte')?.names).toEqual([BOTTES['nielle']!.name]); expect(p.tale().some((l) => l.title === 'La revanche')).toBe(true); expect(p.word('tobin')).toContain('botte'); expect(p.word('tobin')).toBeNull();
    const back = createGameProgress(ctx, store); expect(botteOf(back.profile, 'brenna')?.name).toBe(BOTTES['nielle']!.name); expect(back.village.tale.revanche).toMatchObject({ who: 'nielle', end: 'gagnee', said: true }); expect(back.grudge()).toBeNull();
    for (const id of HERO_IDS) expect(duelSheet(id).botte).toBeUndefined();
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.bottes).toEqual({}); expect(cleanSave({ bottes: { brenna: 'yselt', oric: 'personne', sifa: 3, ilse: 'toString' } }).profile.bottes).toEqual({ brenna: 'yselt' });
    for (const v of [null, 3, {}, { turn: 1, who: 'personne', end: 'gagnee' }, { turn: 1, who: 'yselt', end: 'autre' }, { turn: -1, who: 'yselt', end: 'perdue' }]) expect(cleanGrudge(v)).toBeNull(); expect(cleanGrudge({ turn: 2, who: 'yselt', end: 'perdue' })).toEqual({ turn: 2, who: 'yselt', end: 'perdue' });
    expect(grudgeWord({ turn: 1, who: 'yselt', end: 'refusee' }, 'tobin')).toBeNull(); expect(grudgeWord({ turn: 1, who: 'yselt', end: 'perdue' }, 'maud')).toBeNull(); expect(grudgeWord({ turn: 1, who: 'yselt', end: 'perdue' }, 'tobin')).toContain('nœud');
  });
});

describe('en combat', () => {
  it('la botte et le tour de main attendent chacun leur tour', () => {
    const { ctx } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, maxHp: 500, tour: { on: 'coup', what: 'elan', turn: 0 }, botte: { on: 'blessure', what: 'reprise' } }, arts: string[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); });
    const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); ctx.player = () => hero; let t = 0;
    const run = (s: number): void => { for (let i = 0; i < s * 60; i++) hero.update(1 / 60, t += 1 / 60); }, hit = (): void => { hero.receiveHit({ amount: 5, dir: 'up', kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 7 }); };
    run(0.2); hit(); expect(arts).toEqual(['tour_reprise']); run(1); hit(); expect(arts).toHaveLength(1); run(11); st.tour = { on: 'blessure', what: 'elan', turn: 0 }; hit(); expect(arts).toEqual(['tour_reprise', 'tour_elan', 'tour_reprise']); hero.dispose();
  });
});
