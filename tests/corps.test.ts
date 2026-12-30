/** Le corps : renforcer un attribut, en céder un autre, et l'aptitude qui s'ouvre au second renfort. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AttrId, HeroId, HeroStats, IncomingHit, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { applyCorps, aptsOf, ATTR_IDS, ATTRS, canRaise, canYield, cleanCorps, CORPS, CORPS_WAVES, corpsDue, rankOf, shift, STAND } from '../src/game/corps';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { APT } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const book = (held: number): Pick<Profile, 'corps' | 'held'> => ({ corps: {}, held: { oric: held } });

describe('changer de carrure', () => {
  it('trois fois par héros, à mesure des vagues tenues', () => {
    const p = book(CORPS_WAVES[0] - 1); expect(corpsDue(p, 'oric')).toBe(false); expect(shift(p, 'oric', 'bras', 'pied')).toBe(false); expect(p.corps).toEqual({});
    p.held.oric = CORPS_WAVES[0]; expect(corpsDue(p, 'oric')).toBe(true); expect(corpsDue(p, 'brenna')).toBe(false); expect(shift(p, 'oric', 'bras', 'pied')).toBe(true); expect(corpsDue(p, 'oric')).toBe(false); expect(shift(p, 'oric', 'bras', 'pied')).toBe(false);
    p.held.oric = 999; expect(shift(p, 'oric', 'bras', 'pied')).toBe(true); expect(shift(p, 'oric', 'garde', 'souffle')).toBe(true); expect(corpsDue(p, 'oric')).toBe(false);
    expect(ATTR_IDS.map((id) => rankOf(p, 'oric', id))).toEqual([0, -1, 2, -2, 1]); expect(aptsOf(p, 'oric')).toEqual(['bras']);
  });
  it('ce que l’on a cédé ne se reprend pas, ni l’inverse ; il reste toujours un choix', () => {
    const p = book(99); shift(p, 'oric', 'bras', 'pied'); expect(canRaise(p, 'oric', 'pied')).toBe(false); expect(canYield(p, 'oric', 'bras', 'garde')).toBe(false); expect(canYield(p, 'oric', 'garde', 'garde')).toBe(false); expect(shift(p, 'oric', 'pied', 'garde')).toBe(false); expect(shift(p, 'oric', 'garde', 'bras')).toBe(false);
    for (const [a, b] of ATTR_IDS.flatMap((x) => ATTR_IDS.map((y) => [x, y] as const))) for (const [c, d] of ATTR_IDS.flatMap((x) => ATTR_IDS.map((y) => [x, y] as const))) {
      const q = book(99); if (!shift(q, 'oric', a, b) || !shift(q, 'oric', c, d)) continue; expect(ATTR_IDS.some((up) => canRaise(q, 'oric', up) && ATTR_IDS.some((down) => canYield(q, 'oric', down, up))), `${a}${b}${c}${d}`).toBe(true);
    }
  });
  it('chaque attribut rend ce qu’il prend, et ne touche pas aux autres', () => {
    const keys: Record<AttrId, (keyof HeroStats)[]> = { coffre: ['maxHp'], souffle: ['maxStamina', 'staminaRegen'], bras: ['damage'], pied: ['speed', 'runCost'], garde: ['guardEfficiency', 'parryWindow'] };
    for (const id of ATTR_IDS) for (const k of [1, -1]) { const s = { ...HERO_BASE.oric }; ATTRS[id].apply(s, k); const moved = (Object.keys(s) as (keyof HeroStats)[]).filter((f) => s[f] !== HERO_BASE.oric[f]); expect(moved.sort()).toEqual([...keys[id]].sort()); const f = keys[id][0]!; expect(Math.sign((s[f] as number) - (HERO_BASE.oric[f] as number))).toBe(k); }
    const s = { ...HERO_BASE.oric }; applyCorps(s, [['coffre', 'bras']]); expect(s.maxHp).toBe(143); expect(s.damage).toBeCloseTo(31 * 0.95);
  });
  it('annoncé en tenant des vagues, choisi au village, absent de l’arène, effacé avec l’hiver', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), notes: string[] = []; ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.setHero('oric'); const { damage } = p.stats(); p.profile.held.oric = CORPS_WAVES[0] - 1;
    p.startRun('oric'); ctx.bus.emit('wave:end', { index: 0 }); expect(notes).toContain(CORPS.title); expect(p.setCorps('oric', 'bras', 'pied')).toBe(false); notes.length = 0; ctx.bus.emit('wave:end', { index: 1 }); expect(notes).not.toContain(CORPS.title); p.endRun(true, 1);
    expect(p.setCorps('oric', 'bras', 'pied')).toBe(true); expect(p.stats().damage).toBeCloseTo(damage * 1.05); expect(p.stats().apts).toBeUndefined(); p.profile.held.oric = 99; expect(p.setCorps('oric', 'bras', 'pied')).toBe(true); expect(p.stats().apts).toEqual(['bras']);
    expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Corps')!.names).toEqual([ATTRS.bras.apt.name]); for (const id of HERO_IDS) expect(duelSheet(id).apts).toBeUndefined(); expect(cleared('affaires').corps).toEqual({}); expect('corps' in cleared('mains')).toBe(false);
  });
  it('« Tenir debout » ne remonte que ceux qui sont au plus bas', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.profile.held.oric = 99; p.setHero('oric'); p.setCorps('oric', 'coffre', 'pied'); p.setCorps('oric', 'coffre', 'pied'); const hero = ctx.player(), heal = vi.fn(), max = p.stats().maxHp; Object.assign(hero, { heal, hp: max * STAND + 1 });
    p.startRun('oric'); heal.mockClear(); ctx.bus.emit('wave:end', { index: 0 }); expect(heal).not.toHaveBeenCalled(); (hero as { hp: number }).hp = 10; ctx.bus.emit('wave:end', { index: 1 }); expect(heal).toHaveBeenCalledWith(max * STAND - 10); p.endRun(true, 1); heal.mockClear(); ctx.bus.emit('wave:end', { index: 1 }); expect(heal).not.toHaveBeenCalled();
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.corps).toEqual({}); expect(cleanCorps({ brenna: [['bras', 'pied'], ['pied', 'bras'], ['bras', 'bras'], ['x', 'pied'], ['bras', 'garde'], ['coffre', 'garde'], ['coffre', 'garde']], oric: 3, sifa: [[]], y: [['bras', 'pied']] }, HERO_IDS)).toEqual({ brenna: [['bras', 'pied'], ['bras', 'garde'], ['coffre', 'garde']] });
    for (const a of Object.values(ATTRS)) for (const t of [a.apt.text, a.apt.name]) expect(t).not.toMatch(/[\d—–']/);
  });
});

function field(id: HeroId, apts: AttrId[] = []) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], ...(apts.length && { apts }) }, arts: string[] = []; let spent = 0; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); }); ctx.bus.on('player:exhausted', () => { spent++; });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero; let t = 0; const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); }; close.push(() => hero.dispose()); run(0.2);
  const raw = hero as unknown as { spend(n: number): void; perfect(id: number): void; execute(f: FakeFoe, at: THREE.Vector3): void; guard: { up: boolean; dir: string }; guardAge: number; stamina: number; airy: number };
  const foe = (x: number, z: number): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, 1e5); foes.push(f); return f; };
  return { hero, raw, run, foe, arts, st, spent: () => spent };
}
describe('les aptitudes', () => {
  it('second souffle : une fois, puis il se fait attendre', () => {
    const a = field('oric'); a.raw.spend(999); expect(a.hero.exhausted).toBe(true); expect(a.spent()).toBe(1);
    const b = field('oric', ['souffle']); b.raw.spend(999); expect(b.hero.exhausted).toBe(false); expect(b.hero.stamina).toBeCloseTo(b.st.maxStamina * APT.souffle.back); expect(b.spent()).toBe(0); expect(b.arts).toEqual(['corps_souffle']); b.raw.spend(999); expect(b.hero.exhausted).toBe(true); expect(b.spent()).toBe(1);
    b.run(APT.souffle.rest + 1); b.raw.spend(999); expect(b.hero.exhausted).toBe(false);
  });
  it('geste qui pèse : les voisins chancellent, pas les autres', () => {
    for (const on of [false, true]) { const a = field('oric', on ? ['bras'] : []), dead = a.foe(0, -2), near = a.foe(1.5, -2.5), far = a.foe(0, -9), hit = vi.spyOn(near, 'stagger'), miss = vi.spyOn(far, 'stagger'), self = vi.spyOn(dead, 'stagger'); a.raw.execute(dead, dead.position); expect(hit).toHaveBeenCalledTimes(on ? 1 : 0); expect(miss).not.toHaveBeenCalled(); expect(self).not.toHaveBeenCalled(); expect(a.arts).toEqual(on ? ['corps_bras'] : []); }
  });
  it('pied léger : courir ne coûte rien un moment', () => {
    const a = field('sifa', ['pied']); a.raw.perfect(1); expect(a.arts).toContain('corps_pied'); expect(a.raw.airy).toBeCloseTo(APT.pied); a.run(APT.pied + 0.1); expect(a.raw.airy).toBeLessThan(0); const b = field('sifa'); b.raw.perfect(1); expect(b.raw.airy).toBeLessThanOrEqual(0);
  });
  it('garde pleine : le mauvais côté passe à peine', () => {
    const lost = (apts: AttrId[]): number => { const a = field('oric', apts), had = a.hero.hp; a.raw.guard.up = true; a.raw.guard.dir = 'left'; a.raw.guardAge = 9; const hit: IncomingHit = { amount: 20, dir: 'right', kind: 'light', from: new THREE.Vector3(0, 0, -2), sourceId: 1 } as IncomingHit; expect(a.hero.receiveHit(hit)).toBe('blocked'); return had - a.hero.hp; };
    const plain = lost([]), full = lost(['garde']); expect(full).toBeGreaterThan(0); expect(full).toBeLessThan(plain * 0.35);
  });
});
