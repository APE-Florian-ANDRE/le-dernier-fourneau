/** Le nœud : deux gestes portés longtemps ensemble se répondent. Le premier le tend, le second le défait et y gagne ; le reste du temps, le second coûte plus. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ArtId, DailyPlan, Dir, HeroId, HeroStats, IncomingHit, KnotId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { ARTS } from '../src/game/arts';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { cleanKnots, KNOT_RULE, KNOT_TEXT, knotCard, KNOTS, offeredKnot, ownKnot, pairsOf, PULLS, TIES, tied, wornKnot } from '../src/game/noeud';
import { marksOn } from '../src/game/portrait';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { ART, NOEUD, WEAPONS } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), FRAME = 1 / 60, close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('la règle', () => {
  const open = () => { const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), v = p.profile; p.setHero('oric'); v.held.oric = 20; v.arts.oric = ['belier', 'fracas']; return { p, store, v, ctx }; };
  it('chaque geste des deux premiers paliers a sa moitié de nœud, et elle seule', () => {
    expect(Object.keys(TIES).sort()).toEqual(HERO_IDS.flatMap((h) => ARTS[h][0]!.arts.map((a) => a.id)).sort()); expect(Object.keys(PULLS).sort()).toEqual(HERO_IDS.flatMap((h) => ARTS[h][1]!.arts.map((a) => a.id)).sort());
    expect(new Set(KNOTS).size).toBe(64); expect(new Set(KNOTS.map((k) => knotCard(k).name)).size).toBe(64);
    for (const t of JSON.stringify([TIES, PULLS, KNOT_TEXT]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); }
  });
  it('se compte à chaque vague tenue avec les deux gestes, et s’offre à la longue', () => {
    const { v } = open(); expect(pairsOf(v, 'oric')).toEqual(['belier+fracas']); expect(tied(v, 'oric', 0)).toBeNull(); expect(v.noeuds.oric).toBeUndefined();
    let got: KnotId | null = null, n = 0; while (!got && n < 20) { got = tied(v, 'oric', 3); n++; } expect(got).toBe('belier+fracas'); expect(n).toBe(KNOT_RULE.from / 3); expect(offeredKnot(v, 'oric')).toBe('belier+fracas');
    v.arts.oric = ['belier']; expect(pairsOf(v, 'oric')).toEqual([]); expect(offeredKnot(v, 'oric')).toBeNull(); expect(tied(v, 'oric', 5)).toBeNull();
  });
  it('se noue au village, dort si l’on change de geste, et se réveille', () => {
    const { p, v, store } = open(); expect(p.setKnot('oric', 'belier+fracas')).toBe(false); v.noeuds.oric = { n: { 'belier+fracas': 20 } };
    p.startRun('oric'); expect(p.setKnot('oric', 'belier+fracas')).toBe(false); p.endRun(false, 0); expect(p.setKnot('oric', 'belier+fracas')).toBe(true); expect(p.stats().noeud).toBe('belier+fracas'); expect(loadSave(store).profile.noeuds.oric!.on).toBe('belier+fracas');
    expect(marksOn(v, 'oric').find((m) => m.what === 'Nœud')!.names).toEqual(['Bélier · Fracas']);
    expect(p.setArt('oric', 'crochet')).toBe(true); expect(p.stats().noeud).toBeUndefined(); expect(wornKnot(v, 'oric')).toBeNull(); expect(ownKnot(v, 'oric')).toBe('belier+fracas'); expect(p.setArt('oric', 'fracas')).toBe(true); expect(p.stats().noeud).toBe('belier+fracas');
    expect(p.setKnot('oric', null)).toBe(true); expect(p.stats().noeud).toBeUndefined();
  });
  it('la nuit compte ses vagues, l’annonce au bilan ; le défi du jour ne compte pas', () => {
    const { p, v, ctx } = open(), wave = (n: number): void => { for (let i = 0; i < n; i++) ctx.bus.emit('wave:end', { index: i, night: 2 } as never); };
    p.startRun('oric', { day: 1, night: 2, oaths: {}, seed: 4 } as DailyPlan); wave(12); p.endRun(true, 2); expect(v.noeuds.oric).toBeUndefined();
    p.startRun('oric'); wave(KNOT_RULE.from); expect(p.endRun(true, 2).noeud).toBe('belier+fracas'); expect(offeredKnot(v, 'oric')).toBe('belier+fracas');
  });
  it('se relit, s’oublie avec l’hiver, et n’entre pas dans l’arène', () => {
    expect(cleanKnots({ oric: { n: { 'belier+fracas': 20, 'fracas+belier': 3 }, on: 'belier+fracas' }, sifa: { n: { x: 1 }, on: 'x' }, brenna: 4 }, HERO_IDS)).toEqual({ oric: { n: { 'belier+fracas': 20 }, on: 'belier+fracas' } }); expect(cleanKnots(null, HERO_IDS)).toEqual({});
    expect(cleared('affaires').noeuds).toEqual({}); for (const h of HERO_IDS) expect(duelSheet(h).noeud).toBeUndefined();
  });
});

describe('au combat', () => {
  const key = (code: string, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
  const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };
  const WAY: Record<Dir, [number, number]> = { left: [-40, 0], right: [40, 0], up: [0, -40], down: [0, 40] };
  function field(id: HeroId, a: ArtId, b: ArtId, on = true) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], arts: [a, b], ...(on && { noeud: `${a}+${b}` as KnotId }) }, arts: string[] = []; ctx.stats = () => st;
    ctx.bus.on('player:art', (e) => { arts.push(e.id); }); const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero; let t = 0;
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(FRAME, t += FRAME); }; close.push(() => { for (const c of ['KeyW', 'KeyF', 'Space']) key(c, false); button(0, false); button(2, false); hero.dispose(); }); run(0.2);
    const at = (x: number, z: number): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, 1e6); foes.push(f); return f; };
    const hurt = (o: Partial<IncomingHit> = {}): string => hero.receiveHit({ amount: 10, dir: hero.guard.dir, kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 77, ...o });
    const home = (): void => { hero.position.set(0, 0, 0); hero.velocity.set(0, 0, 0); };
    const shove = (fwd: boolean): void => { if (fwd) key('KeyW'); button(2); run(0.3); button(0); run(0.02); button(0, false); run(0.6); key('KeyW', false); button(2, false); run(0.1); home(); };
    const cost = (go: () => void): number => { const had = hero.stamina; go(); run(0.1); return had - hero.stamina; };
    return { hero, st, arts, run, at, hurt, home, shove, cost, tense: () => arts.filter((x) => x === 'noeud_tendu').length, played: () => arts.filter((x) => x === 'noeud_joue').length,
      dodge: () => { key('Space'); run(0.02); key('Space', false); run(0.5); home(); }, slash: (d: Dir, s = 1) => { win.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: WAY[d][0], movementY: WAY[d][1] })); button(0); run(0.05); button(0, false); run(s); },
      thrust: (s = 1) => { key('KeyF'); run(0.05); key('KeyF', false); run(s); }, shoot: (s: number) => { button(0); run(s); button(0, false); run(1.4); }, guard: (s: number) => { button(2); run(s); } };
  }
  it('chaque premier geste le tend ; sans nœud, rien ne se tend', () => {
    const DO: Record<string, (x: ReturnType<typeof field>) => void> = {
      percee: (x) => x.shove(true), belier: (x) => x.shove(true), moulinet: (x) => x.shove(true), bond: (x) => x.shove(false), encoche: (x) => x.dodge(),
      contrecoup: (x) => { x.guard(0.8); expect(x.hurt()).toBe('blocked'); }, herisson: (x) => { const f = x.at(0, -1.6); x.guard(0.8); expect(x.hurt({ sourceId: f.id })).toBe('blocked'); },
      renvoi: (x) => { const f = x.at(0, -6); x.guard(0.08); expect(x.hurt({ sourceId: f.id, kind: 'arrow', from: new THREE.Vector3(0, 1, -6) })).toBe('parried'); },
    };
    for (const h of HERO_IDS) for (const a of ARTS[h][0]!.arts) for (const on of [true, false]) { const x = field(h, a.id, ARTS[h][1]!.arts[0]!.id, on); DO[a.id]!(x); expect(x.tense(), `${a.id} ${on}`).toBe(on ? 1 : 0); }
  });
  it('Ronde : le coup de côté fait le tour sans riposte, une fois', () => {
    const go = (on: boolean): number[] => { const x = field('brenna', 'percee', 'ronde', on); x.shove(true); const back = x.at(0, 1.6); x.at(0, -1.5); x.slash('left'); const n = back.hits.length; x.home(); x.slash('right'); return [n, back.hits.length, x.played()]; };
    expect(go(true)).toEqual([1, 1, 1]); expect(go(false)).toEqual([0, 0, 0]);
  });
  it('Fente : l’estoc vaut une riposte et ne coûte rien ; sans nœud tendu, il coûte plus', () => {
    const x = field('brenna', 'percee', 'fente'); x.shove(true); x.run(1); const f = x.at(0, -2); expect(x.cost(() => x.thrust(0))).toBeLessThan(0.5); x.run(1); expect(f.hits[0]!.crit).toBe(true);
    x.run(3); x.home(); const dear = x.cost(() => x.thrust(0)), y = field('brenna', 'percee', 'fente', false); y.run(3); const plain = y.cost(() => y.thrust(0)); expect(dear - plain).toBeCloseTo((WEAPONS.brenna.thrustCost + ART.fente.cost) * (NOEUD.toll - 1), 0); expect(x.played()).toBe(1);
  });
  it('Fracas : le sol tremble plus loin', () => {
    const go = (on: boolean): number => { const x = field('oric', 'belier', 'fracas', on); x.shove(true); const far = x.at(3.4, -2); x.at(0, -1.6); x.slash('down', 1.4); return far.hits.length; };
    expect(go(true)).toBe(1); expect(go(false)).toBe(0);
  });
  it('Crochet : le Sourd ramené reste sonné plus longtemps', () => {
    const go = (on: boolean): number => { const x = field('oric', 'belier', 'crochet', on); x.shove(true); const f = x.at(0, -2); x.thrust(); return f.hits[0]!.stagger!; };
    expect(go(true)).toBeCloseTo(ART.crochet.stagger * NOEUD.crochet, 5); expect(go(false)).toBeCloseTo(ART.crochet.stagger, 5);
  });
  it('Trait clouant : au corps aussi ; Ricochet : le rebond frappe plus fort', () => {
    const pin = (on: boolean): number[] => { const x = field('sifa', 'encoche', 'cloue', on); x.dodge(); const f = x.at(0, -5), s = vi.spyOn(f, 'stagger'); x.hero.pitch = -0.12; x.shoot(1); x.shoot(1); return (s.mock.calls as unknown[][]).map((c) => c[0] as number); };
    expect(pin(true)).toEqual([NOEUD.cloue]); expect(pin(false)).toEqual([]);
    const hop = (on: boolean): number => { const x = field('sifa', 'bond', 'ricochet', on); x.shove(false); const f = x.at(0, -6), g = x.at(3, -8); x.hero.pitch = -0.08; x.shoot(1.2); x.run(0.6); return g.hits[0]!.amount / f.hits[0]!.amount; };
    expect(hop(true) / hop(false)).toBeCloseTo(NOEUD.ricochet / ART.ricochet.damage, 1);
  });
  it('Repli : le souffle revient ; Talon : la hampe blesse', () => {
    const back = (on: boolean): number => { const x = field('ilse', 'moulinet', 'repli', on); x.shove(true); x.at(0, -2.4); return x.cost(() => x.thrust(0.5)); };
    expect(back(false) - back(true)).toBeGreaterThan(NOEUD.repli * 0.5);
    const butt = (on: boolean, near = -1): number => { const x = field('ilse', 'moulinet', 'talon', on); x.shove(true); const f = x.at(0, near); x.slash('left'); return f.hits[0]!.amount; };
    expect(butt(false)).toBe(0); expect(butt(true)).toBeGreaterThan(0); expect(butt(true)).toBeCloseTo(butt(true, -2.4), 0);
  });
  it('tendu, il se relâche ; défait, il faut attendre avant de le retendre', () => {
    const x = field('brenna', 'percee', 'ronde'); x.shove(true); x.run(NOEUD.time); const back = x.at(0, 1.6); x.slash('left'); expect(back.hits).toHaveLength(0); expect(x.played()).toBe(0);
    x.shove(true); expect(x.tense()).toBe(2); x.slash('left'); expect(x.played()).toBe(1); x.home(); x.shove(true); expect(x.tense()).toBe(2); x.run(NOEUD.wait); x.shove(true); expect(x.tense()).toBe(3);
  });
});
