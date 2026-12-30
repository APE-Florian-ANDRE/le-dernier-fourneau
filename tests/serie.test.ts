/** L'enchaînement : deux coups portés l'un après l'autre finissent par se répondre. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroId, HeroStats, Profile, SerieWay, StrikeWay } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { chain, cleanSeries, offeredSerie, SERIE_RULE, SERIE_WAYS, SERIES, setSerie } from '../src/game/serie';
import { createPlayer } from '../src/player';
import { pairOf, Serie } from '../src/player/serie';
import { BOW, SERIE, WEAPONS } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('ce que retiennent deux coups de suite', () => {
  it('ce qui vient tout seul pèse moins', () => {
    const of = (n: Partial<Record<SerieWay, number>>): SerieWay | null => { const p: Pick<Profile, 'series'> = { series: {} }; chain(p, 'oric', { va: 0, croix: 0, pointe: 0, retrait: 0, relais: 0, dague: 0, ...n }); return offeredSerie(p, 'oric'); };
    expect(of({ va: 100, croix: 40 })).toBe('croix'); expect(of({ va: 150, pointe: 10 })).toBe('va'); expect(of({ va: 60, retrait: 30 })).toBe('retrait'); expect(of({ va: 90 })).toBeNull();
  });
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('ilse'); p.startRun('ilse'); for (let i = 0; i < SERIE_RULE.from; i++) ctx.bus.emit('player:serie', { way: 'retrait' });
    expect(p.setSerie('ilse', 'retrait')).toBe(false); expect(p.endRun(true, 1).serie).toBe('retrait'); expect(p.setSerie('ilse', 'va')).toBe(false); expect(p.setSerie('ilse', 'retrait')).toBe(true); expect(p.stats().serie).toBe('retrait');
    expect(marksOn(p.profile, 'ilse').find((m) => m.what === 'Enchaînement')!.names).toEqual([SERIES.retrait.name]); expect(p.setSerie('ilse', null)).toBe(true); expect(p.stats().serie).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).serie).toBeUndefined(); expect(cleared('affaires').series).toEqual({}); expect('series' in cleared('mains')).toBe(false);
  });
  it('une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    expect(cleanSave({}).profile.series).toEqual({}); expect(cleanSeries({ brenna: { n: { croix: 20 }, on: 'croix' }, oric: { n: { va: -1 }, on: 'va' }, sifa: 3, ilse: { n: { pointe: 9 }, on: 'toString' } }, HERO_IDS)).toEqual({ brenna: { n: { croix: 20 }, on: 'croix' }, ilse: { n: { pointe: 9 } } });
    for (const w of SERIE_WAYS) for (const t of Object.values(SERIES[w]) as string[]) { expect(t.length).toBeGreaterThan(5); expect(t).not.toMatch(/[\d—–']/); }
    const p: Pick<Profile, 'series'> = { series: {} }; expect(setSerie(p, 'brenna', 'va')).toBe(false);
  });
});

describe('la règle des deux coups', () => {
  it('chaque paire porte son nom, les autres n’en ont pas', () => {
    const all: StrikeWay[] = ['cote', 'haut', 'estoc', 'plein', 'vif'], named = all.flatMap((a) => all.map((b) => [a, b, pairOf(a, b)] as const)).filter((x) => x[2]).map((x) => x.join(' '));
    expect(named).toEqual(['cote cote va', 'cote haut croix', 'cote estoc pointe', 'haut estoc pointe', 'estoc cote retrait', 'estoc haut retrait', 'plein estoc dague', 'plein vif relais', 'vif estoc dague']); expect(pairOf(null, 'cote')).toBeNull();
  });
  it('il faut avoir touché, et suivre de près ; ce qui frappe fort attend', () => {
    const s = new Serie(); s.next('cote', 'croix'); s.next('haut', 'croix'); expect([s.link, s.won, s.toll]).toEqual([null, false, SERIE.croix.toll]);
    s.touched('cote'); s.next('haut', 'croix'); expect([s.link, s.won, s.toll]).toEqual(['croix', true, 1]); s.touched('cote'); s.next('haut', 'croix'); expect([s.link, s.won, s.toll]).toEqual(['croix', false, 1]);
    s.tick(SERIE.wait); s.touched('cote'); s.tick(SERIE.blade + 0.1); s.next('haut', 'croix'); expect(s.won).toBe(false); s.touched('cote'); s.next('haut', 'croix'); expect(s.won).toBe(true); s.clear(); expect(s.link).toBeNull();
    s.touched('cote'); s.next('cote', undefined); expect([s.link, s.won, s.toll]).toEqual(['va', false, 1]);
  });
  it('deux estocs de suite coûtent à qui ouvre par l’estoc ; deux pleins arcs à qui relaie', () => {
    const s = new Serie(); s.next('estoc', 'retrait'); expect(s.toll).toBe(1); s.next('estoc', 'retrait'); expect(s.toll).toBe(SERIE.retrait); s.touched('estoc'); s.next('cote', 'retrait'); expect(s.toll).toBe(0);
    s.clear(); s.next('plein', 'relais'); expect(s.toll).toBe(1); s.next('plein', 'relais'); expect(s.toll).toBe(SERIE.relais.toll); s.clear(); s.next('estoc', 'dague'); expect(s.toll).toBe(SERIE.dague); s.next('vif', 'dague'); expect(s.toll).toBe(1);
  });
});

describe('au combat', () => {
  /** Un seul héros à la fois : tous écouteraient les mêmes clics. */
  function field(hero: HeroId, serie?: SerieWay) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[hero], ...(serie && { serie }) }, arts: string[] = [], links: SerieWay[] = [], costs: number[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero(hero); ctx.player = () => p; let t = 0, held = false;
    ctx.bus.on('player:art', (e) => { if (e.id.startsWith('serie_')) arts.push(e.id); }); ctx.bus.on('player:serie', (e) => { links.push(e.way); });
    const send = (type: string, o: object): void => { win.dispatchEvent(Object.assign(new Event(type), o)); }, mouse = (on: boolean): void => { held = on; send(on ? 'mousedown' : 'mouseup', { button: 0 }); };
    close.push(() => { if (held) mouse(false); p.dispose(); }); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); };
    const f = new FakeFoe(ctx.bus, 0, -1.9, 1e6), dazed: number[] = []; f.stagger = (s?: number) => { dazed.push(s ?? 0); }; foes.push(f); run(0.05);
    const act = (go: () => void, after: number): void => { p.stamina = 60; const was = p.stamina; go(); run(0.1); costs.push(was - p.stamina); run(after); };
    return { f, arts, links, costs, dazed, run, side: () => { act(() => { mouse(true); run(0.03); mouse(false); }, 0.5); }, thrust: () => { act(() => { send('keydown', { code: 'KeyF', key: 'f', repeat: false }); send('keyup', { code: 'KeyF', key: 'f' }); }, 0.45); }, shot: (hold: number) => { p.stamina = 60; mouse(true); run(hold); mouse(false); run(0.3); } };
  }
  it('le va-et-vient repousse plus loin au second coup, et le fait payer', () => {
    const of = (way?: SerieWay) => { const x = field('brenna', way); x.side(); x.side(); expect(x.links).toEqual(['va']); expect(x.f.hits).toHaveLength(2); return x; }, a = of('va'), b = of();
    const push = (x: typeof a, i: number): number => x.f.hits[i]!.push.length(); expect(push(a, 0)).toBeCloseTo(push(b, 0)); expect(push(a, 1) / push(b, 1)).toBeCloseTo(SERIE.va.push, 1); expect(a.costs[1]! - b.costs[1]!).toBeCloseTo(WEAPONS.brenna.sideCost * (SERIE.va.toll - 1), 0); expect(a.arts).toEqual(['serie_va']); expect(b.arts).toEqual([]);
  });
  it('le point final frappe comme une riposte ; seul, l’estoc coûte plus', () => {
    const of = (way?: SerieWay) => { const x = field('brenna', way); x.side(); x.thrust(); x.run(2); x.thrust(); expect(x.links).toEqual(['pointe']); return x; }, a = of('pointe'), b = of();
    expect(a.f.hits[1]!.crit).toBe(true); expect(b.f.hits[1]!.crit).toBe(false); expect(a.f.hits[1]!.amount).toBeGreaterThan(b.f.hits[1]!.amount * 1.3); expect(a.costs[2]! / b.costs[2]!).toBeCloseTo(SERIE.pointe, 0); expect(a.arts).toEqual(['serie_pointe']);
  });
  it('l’ouverture : trancher après l’estoc ne prend pas de souffle', () => {
    const of = (way?: SerieWay) => { const x = field('oric', way); x.thrust(); x.run(0.2); x.side(); expect(x.links).toEqual(['retrait']); return x; }, a = of('retrait'), b = of(); expect(a.costs[1]).toBeCloseTo(0, 1); expect(b.costs[1]).toBeGreaterThan(WEAPONS.oric.sideCost * 0.8);
  });
  it('le trait de relais fait chanceler, une fois ; la dague suit la flèche', () => {
    const of = (way?: SerieWay) => { const x = field('sifa', way); x.shot(1.2); x.shot(0.45); expect(x.links).toEqual(['relais']); return x; }, a = of('relais'), b = of(); expect(a.dazed).toEqual([SERIE.relais.stagger]); expect(a.arts).toEqual(['serie_relais']); expect(b.dazed).toEqual([]); expect(BOW.cost).toBeGreaterThan(0);
    const c = field('sifa', 'dague'); c.shot(0.45); c.thrust(); expect(c.links).toEqual(['dague']); expect(c.f.hits.at(-1)!.crit).toBe(true);
  });
});
