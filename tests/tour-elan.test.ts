/** L'élan qui change : ce qui l'arrête le plus souvent s'offre, et le joueur le prend ou non. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FlowWay, HeroStats, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanFlows, flow, FLOW_RULE, FLOW_WAYS, FLOWS, offeredFlow, setFlow, wornFlow } from '../src/game/elan';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { Momentum } from '../src/player/combo';
import { COMBO, FLOW } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const ends = (sang: number, attente: number, sommet: number) => ({ sang, attente, sommet }), book = (): Pick<Profile, 'elans'> => ({ elans: {} });

describe('ce que retient l’élan', () => {
  it('rien d’abord ; annoncé une fois ; on ne prend que ce qui s’offre', () => {
    const p = book(); expect(flow(p, 'ilse', ends(0, 0, 0))).toBeNull(); expect(p.elans).toEqual({}); expect(flow(p, 'ilse', ends(0, FLOW_RULE.from - 1, 0))).toBeNull(); expect(flow(p, 'ilse', ends(0, 1, 0))).toBe('attente'); expect(flow(p, 'ilse', ends(0, 1, 0))).toBeNull();
    expect(setFlow(p, 'ilse', 'sommet')).toBe(false); expect(setFlow(p, 'ilse', 'attente')).toBe(true); expect(offeredFlow(p, 'ilse')).toBeNull(); expect(flow(p, 'ilse', ends(0, 0, 10))).toBe('sommet'); expect(wornFlow(p, 'ilse')).toBe('attente'); expect(setFlow(p, 'ilse', null)).toBe(true); expect(setFlow(p, 'ilse', null)).toBe(false);
  });
  it('ce qui est rare pèse davantage : trois façons de jouer, trois élans', () => {
    const of = (n: Record<FlowWay, number>): FlowWay | null => { const p = book(); for (let i = 0; i < 6; i++) flow(p, 'oric', n); return offeredFlow(p, 'oric'); };
    expect(of(ends(1, 6, 0))).toBe('attente'); expect(of(ends(5, 6, 0))).toBe('sang'); expect(of(ends(1, 6, 2))).toBe('sommet');
  });
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('sifa'); p.startRun('sifa'); for (let i = 0; i < FLOW_RULE.from; i++) { ctx.bus.emit('player:combo', { count: 6, tier: 1, lost: false }); ctx.bus.emit('player:combo', { count: 0, tier: 0, lost: true, why: 'attente' }); }
    expect(p.setFlow('sifa', 'attente')).toBe(false); expect(p.endRun(true, 1).elan).toBe('attente'); expect(p.setFlow('sifa', 'attente')).toBe(true); expect(p.stats().elan).toBe('attente'); expect(marksOn(p.profile, 'sifa').find((m) => m.what === 'Élan')!.names).toEqual(['L’élan patient']); expect(p.setFlow('sifa', null)).toBe(true); expect(p.stats().elan).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).elan).toBeUndefined(); expect(cleared('affaires').elans).toEqual({}); expect('elans' in cleared('mains')).toBe(false);
  });
  it('une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    expect(cleanSave({}).profile.elans).toEqual({}); expect(cleanFlows({ brenna: { n: { sang: 20 }, on: 'sang' }, oric: { n: { sang: -1 }, on: 'sang' }, sifa: 3, ilse: { n: { sommet: 9, x: 2 }, on: 'x' } }, HERO_IDS)).toEqual({ brenna: { n: { sang: 20 }, on: 'sang' }, ilse: { n: { sommet: 9 } } });
    for (const w of FLOW_WAYS) for (const t of [FLOWS[w].name, FLOWS[w].from, FLOWS[w].text, FLOWS[w].cost]) { expect(t.length).toBeGreaterThan(5); expect(t).not.toMatch(/[\d—–']/); }
  });
});

describe('la jauge', () => {
  const gauge = (way?: FlowWay) => { const why: (FlowWay | undefined)[] = [], m = new Momentum((_, w) => { why.push(w); }, () => way); return { m, why }; };
  it('dit ce qui l’arrête, et rien d’autre', () => {
    const { m, why } = gauge(); m.gain(26); expect(why).toEqual(['sommet']); m.wound(); m.update(COMBO.hold + 0.1); expect(why).toEqual(['sommet', 'sang', 'attente']); m.gain(6); m.reset(); expect(why.slice(3)).toEqual([undefined, undefined]);
    m.gain(3); m.wound(); expect(why).toHaveLength(5);
  });
  it('têtu : le coup ne l’ôte plus, l’attente le prend plus tôt', () => {
    const { m } = gauge('sang'); expect(m.wound()).toBe(false); m.gain(26); expect(m.wound()).toBe(true); expect([m.count, m.tier]).toEqual([26, 3]); m.update(COMBO.hold * FLOW.hold.sang - 0.1); expect(m.tier).toBe(3); m.update(0.2); expect(m.count).toBe(0);
  });
  it('patient : il attend deux fois plus, un coup l’ôte tout entier', () => {
    const { m } = gauge('attente'); m.gain(26); m.update(COMBO.hold * 2 - 0.1); expect(m.tier).toBe(3); expect(m.wound()).toBe(false); expect([m.count, m.tier]).toEqual([0, 0]);
  });
});

describe('au combat', () => {
  function field(elan?: FlowWay, count = 26) {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, ...(elan && { elan }) }, arts: string[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); });
    const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); ctx.player = () => hero; let t = 0; close.push(() => { mouse(false); hero.dispose(); });
    const mouse = (on: boolean): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: 0 })); }, run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
    const foe = (x: number, z: number, finishable = false): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, finishable ? 60 : 1e5); foes.push(f); return Object.assign(f, { finishable }); };
    run(0.05); (hero.combo as Momentum).gain(count);
    const kill = () => { const dead = foe(0, -1.6, true), near = foe(-3.5, 1), far = foe(0, 9); hero.stamina = 30; mouse(true); run(0.05); mouse(false); run(0.5); expect(dead.alive).toBe(false); return { near, far }; };
    return { hero, arts, kill, run };
  }
  it('versé au sommet : autour ils chancellent, le souffle revient, l’élan repart de rien', () => {
    const a = field('sommet'), { near, far } = a.kill(); expect(a.arts).toContain('elan_sommet'); expect(near.hits).toHaveLength(1); expect(near.hits[0]!.amount).toBe(0); expect(far.hits).toHaveLength(0); expect(a.hero.combo!.tier).toBe(0); expect(a.hero.stamina).toBeGreaterThan(80);
  });
  it('sous le sommet, ou sans cet élan, la mise à mort ne verse rien', () => {
    for (const a of [field('sommet', 15), field(undefined)]) { const { near } = a.kill(); expect(a.arts).not.toContain('elan_sommet'); expect(near.hits).toHaveLength(0); expect(a.hero.combo!.tier).toBeGreaterThan(1); }
  });
  it('têtu, il se voit quand un coup ne l’entame pas', () => {
    const hit = { amount: 10, dir: 'left', kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 7 } as const;
    const a = field('sang'); a.hero.receiveHit({ ...hit }); expect(a.arts).toEqual(['elan_sang']); expect(a.hero.combo!.tier).toBe(3); const b = field(); b.hero.receiveHit({ ...hit }); expect(b.arts).toEqual([]); expect(b.hero.combo!.tier).toBe(2);
  });
});
