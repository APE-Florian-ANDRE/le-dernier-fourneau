/** L'appui : les pieds choisissent le sens, le joueur choisit de le prendre. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FoeKind, HeroStats, Profile, StepWay } from '../src/core/types';
import { APPUIS, cleanAppuis, offeredAppui, setAppui, tread, TREAD, WAYS, wornAppui } from '../src/game/appui';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { STAMINA } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const key = (code: string, down = true): void => { win.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
const steps = (avant: number, cote: number, arriere: number) => ({ avant, cote, arriere }), book = (): Pick<Profile, 'appuis'> => ({ appuis: {} });

describe('ce que retiennent les pieds', () => {
  it('rien avant assez d’esquives, ni sans préférence nette ; annoncé une seule fois', () => {
    const p = book(); expect(tread(p, 'brenna', steps(0, 0, 0))).toBeNull(); expect(p.appuis).toEqual({});
    expect(tread(p, 'brenna', steps(TREAD.from - 1, 0, 0))).toBeNull(); expect(tread(p, 'brenna', steps(1, 0, 0))).toBe('avant'); expect(tread(p, 'brenna', steps(1, 0, 0))).toBeNull(); expect(offeredAppui(p, 'brenna')).toBe('avant'); expect(offeredAppui(p, 'oric')).toBeNull();
    const q = book(); expect(tread(q, 'oric', steps(14, 13, 13))).toBeNull(); expect(offeredAppui(q, 'oric')).toBeNull();
  });
  it('on ne prend que ce qui s’offre ; changer d’habitude offre autre chose ; on peut s’en défaire', () => {
    const p = book(); tread(p, 'sifa', steps(0, 5, 40)); expect(setAppui(p, 'sifa', 'avant')).toBe(false); expect(setAppui(p, 'sifa', 'arriere')).toBe(true); expect(offeredAppui(p, 'sifa')).toBeNull(); expect(setAppui(p, 'sifa', 'arriere')).toBe(false);
    let got: StepWay | null = null; for (let i = 0; i < 6 && !got; i++) got = tread(p, 'sifa', steps(0, 30, 0)); expect(got).toBe('cote'); expect(wornAppui(p, 'sifa')).toBe('arriere'); expect(WAYS.reduce((s, w) => s + (p.appuis.sifa!.n[w] ?? 0), 0)).toBeLessThanOrEqual(TREAD.keep + 0.2);
    expect(setAppui(p, 'sifa', 'cote')).toBe(true); expect(setAppui(p, 'sifa', null)).toBe(true); expect(setAppui(p, 'sifa', null)).toBe(false); expect(wornAppui(p, 'sifa')).toBeNull(); expect(offeredAppui(p, 'sifa')).toBe('cote');
  });
  it('une nuit compte, le village choisit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), h = p.profile.hero; p.startRun(h); for (let i = 0; i < TREAD.from; i++) ctx.bus.emit('player:dodge', { way: 'cote' }); expect(p.setAppui(h, 'cote')).toBe(false);
    expect(p.endRun(true, 1).appui).toBe('cote'); const { maxStamina } = p.stats(); expect(p.setAppui(h, 'cote')).toBe(true); expect(p.stats().appui).toBe('cote'); expect(p.stats().maxStamina).toBe(maxStamina - 8); expect(p.setAppui(h, null)).toBe(true); expect(p.stats().appui).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).appui).toBeUndefined(); expect(cleared('affaires').appuis).toEqual({}); expect('appuis' in cleared('mains')).toBe(false);
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.appuis).toEqual({}); expect(cleanAppuis({ brenna: { n: { avant: 40 }, on: 'avant' }, oric: { n: { avant: 'x' }, on: 'avant' }, sifa: 3, ilse: { n: { cote: 12, autre: 4 }, on: 'autre' } }, HERO_IDS)).toEqual({ brenna: { n: { avant: 40 }, on: 'avant' }, ilse: { n: { cote: 12 } } });
  });
  it('chacun a un prix, et les textes tiennent la règle', () => { for (const w of WAYS) { expect(APPUIS[w].cost.length).toBeGreaterThan(5); for (const t of [APPUIS[w].name, APPUIS[w].from, APPUIS[w].text]) expect(t).not.toMatch(/[\d—–']/); } });
});

function field(appui?: StepWay) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, ...(appui && { appui }) }, arts: string[] = [], ways: StepWay[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); }); ctx.bus.on('player:dodge', (e) => { ways.push(e.way); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); ctx.player = () => hero; let t = 0;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
  close.push(() => { for (const c of ['Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD']) key(c, false); hero.dispose(); }); run(0.2);
  const foe = (x: number, z: number, kind: FoeKind = 'rodeur'): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, 1e5, kind); foes.push(f); return f; };
  /** Une esquive dans un sens, touches relâchées aussitôt ; rend le chemin parcouru et le souffle pris. */
  const dodge = (code?: string, hold = 0.32) => { const from = hero.position.clone(), had = hero.stamina; if (code) key(code); key('Space'); run(1 / 60); const paid = had - hero.stamina; key('Space', false); if (code) key(code, false); run(hold); return { d: hero.position.clone().sub(from), paid }; };
  return { hero, run, foe, dodge, arts, ways };
}
describe('dans les jambes', () => {
  it('sans appui : l’esquive en avant finit de côté, comme avant, et dit le sens voulu', () => {
    const a = field(), { d, paid } = a.dodge('KeyW'); expect(Math.abs(d.x)).toBeGreaterThan(Math.abs(d.z)); expect(paid).toBeCloseTo(STAMINA.dodge, 0); a.run(1); a.dodge('KeyS'); a.run(1); a.dodge('KeyD'); a.run(1); a.dodge(); expect(a.ways).toEqual(['avant', 'arriere', 'cote', 'cote']); expect(a.arts).toEqual([]);
  });
  it('le pas qui entre : droit devant, à travers, un seul Sourd bousculé, et plus cher', () => {
    const a = field('avant'), f = a.foe(0.1, -1), g = a.foe(-0.5, -1.6), { d, paid } = a.dodge('KeyW'); expect(d.z).toBeLessThan(-1.5); expect(Math.abs(d.x)).toBeLessThan(0.4); expect(paid).toBeCloseTo(STAMINA.dodge * 1.25, 0);
    expect(a.arts).toEqual(['appui_avant']); const hits = [f, g].filter((k) => k.hits.length); expect(hits).toHaveLength(1); expect(hits[0]!.hits[0]!.amount).toBe(0); expect(Math.abs(hits[0]!.hits[0]!.push.x)).toBeGreaterThan(4);
    a.run(1); a.dodge('KeyD'); expect(a.arts).toHaveLength(1);
  });
  it('le chef ne se bouscule pas', () => { const a = field('avant'), f = a.foe(0.1, -1, 'sonneur'); a.dodge('KeyW'); expect(f.hits).toHaveLength(0); expect(a.arts).toEqual([]); });
  it('deux temps : la seconde offerte, la troisième payée ; trop tard, ou d’un autre sens, elle se paie', () => {
    const a = field('cote'); expect(a.dodge('KeyD').paid).toBeGreaterThan(20); expect(a.dodge('KeyA').paid).toBeLessThan(1); expect(a.arts).toEqual(['appui_cote']); a.run(0.2); expect(a.dodge('KeyD').paid).toBeGreaterThan(20);
    const b = field('cote'); b.dodge('KeyD'); b.run(1); expect(b.dodge('KeyA').paid).toBeGreaterThan(20); const c = field('cote'); c.dodge('KeyD'); c.run(0.12); expect(c.dodge('KeyS').paid).toBeGreaterThan(20);
  });
  it('le pas qui rompt : moitié plus loin en arrière, et là seulement', () => {
    const far = (w: StepWay | undefined, code: string): number => Math.hypot(...(({ x, z }: THREE.Vector3) => [x, z] as const)(field(w).dodge(code, 0.3).d)); expect(far('arriere', 'KeyS') / far(undefined, 'KeyS')).toBeCloseTo(1.5, 0); expect(far('arriere', 'KeyS')).toBeGreaterThan(2.3); expect(far('arriere', 'KeyD')).toBeCloseTo(far(undefined, 'KeyD'), 1);
  });
});
