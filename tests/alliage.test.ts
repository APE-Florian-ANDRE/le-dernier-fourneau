/** L'alliage : deux habitudes choisies se répondent. L'ordre dit ce qu'il donne et ce qu'il coûte. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Alloy, AlloyPart, HeroStats, Metal, Profile } from '../src/core/types';
import { ALLOY_FROM, ALLOY_PARTS, ALLOY_TEXT, alloyCard, ALLOYS, canAlloy, cleanAlloys, METALS, ownAlloy, partsOn, setAlloy, wornAlloy } from '../src/game/alliage';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { Alliage } from '../src/player/alliage';
import { ALLIAGE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], IDS = Object.keys(ALLOY_PARTS) as AlloyPart[], KINDS = Object.keys(METALS) as Metal[];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const learn = (p: Profile): void => { p.souffles.oric = { n: { pose: 12 }, on: 'pose' }; p.regards.oric = { n: { blesse: 40 }, on: 'blesse' }; p.convictions.oric = 'don'; };

describe('le choix', () => {
  it('il faut trois habitudes ; deux se choisissent, dans un ordre, au village', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()), p = g.profile; g.setHero('oric'); expect(partsOn(p, 'oric')).toEqual([]); expect(g.setAlloy('oric', { a: 'souffle', b: 'regard' })).toBe(false); learn(p); expect(partsOn(p, 'oric')).toHaveLength(ALLOY_FROM); expect(canAlloy(p, 'oric')).toBe(true); expect(canAlloy(p, 'ilse')).toBe(false);
    for (const bad of [{ a: 'regard', b: 'regard' }, { a: 'regard', b: 'fin' }, { a: 'serie', b: 'regard' }] as Alloy[]) expect(g.setAlloy('oric', bad)).toBe(false); g.startRun('oric'); expect(g.setAlloy('oric', { a: 'souffle', b: 'regard' })).toBe(false); g.endRun(true, 1); const before = g.stats().maxStamina;
    expect(g.setAlloy('oric', { a: 'souffle', b: 'regard' })).toBe(true); expect(g.setAlloy('oric', { a: 'souffle', b: 'regard' })).toBe(false); expect(g.stats().alliage).toEqual({ a: 'souffle', b: 'regard' }); expect(g.stats().maxStamina).toBeCloseTo(before * 0.95); expect(marksOn(p, 'oric').find((m) => m.what === 'Alliage')!.names).toEqual(['Souffle de lame']); expect(g.setAlloy('oric', { a: 'regard', b: 'souffle' })).toBe(true); expect(g.stats().maxStamina).toBeCloseTo(before);
    // Une habitude rendue l'endort, prix compris ; il se réveille avec elle.
    delete p.regards.oric!.on; g.setHero('oric'); expect(wornAlloy(p, 'oric')).toBeNull(); expect(ownAlloy(p, 'oric')).not.toBeNull(); expect(g.stats().alliage).toBeUndefined(); p.regards.oric!.on = 'blesse'; g.setHero('oric'); expect(g.stats().alliage).toBeDefined(); expect(g.setAlloy('oric', null)).toBe(true); expect(setAlloy(p, 'oric', null)).toBe(false); g.dispose();
  });
  it('neuf alliages, chacun son nom ; une frappe muette ne s’allie pas', () => {
    expect(new Set(KINDS.flatMap((a) => KINDS.map((b) => ALLOYS[a][b]))).size).toBe(9); for (const a of IDS) for (const b of IDS) if (a !== b) { const c = alloyCard({ a, b }); expect(c.text).toBe(METALS[ALLOY_PARTS[b].metal].gives); expect(c.cost).toBe(METALS[ALLOY_PARTS[a].metal].costs); }
    expect(JSON.stringify([ALLOY_PARTS, ALLOYS, ALLOY_TEXT, METALS])).not.toMatch(/[\d—–']/); const { profile } = cleanSave({}); for (const [on, n] of [['haut', 0], ['estoc', 0], ['cote', 1], ['vif', 1], ['plein', 1]] as const) { profile.frappes.oric = { n: { [on]: 99 }, on }; expect(partsOn(profile, 'oric'), on).toHaveLength(n); }
    for (const id of IDS) expect(ALLIAGE.metal[id]).toBe(ALLOY_PARTS[id].metal);
  });
  it('l’arène l’ignore, l’hiver l’efface, une sauvegarde ancienne ou abîmée se charge', () => {
    for (const id of HERO_IDS) expect(duelSheet(id).alliage).toBeUndefined(); expect(cleared('affaires').alliages).toEqual({}); expect(cleanSave({}).profile.alliages).toEqual({}); expect(cleanAlloys({ oric: { a: 'fin', b: 'regard', c: 1 }, sifa: { a: 'fin', b: 'fin' }, ilse: { a: 'rien', b: 'fin' }, brenna: 3 }, HERO_IDS)).toEqual({ oric: { a: 'fin', b: 'regard' } }); expect(cleanAlloys(null, HERO_IDS)).toEqual({});
  });
});

describe('au combat', () => {
  it('la seconde doit suivre la première, à temps, et il se repose ensuite', () => {
    const a = new Alliage(() => ({ a: 'appui', b: 'regard' })); expect(a.heard('regard_seul')).toBe(false); expect(a.heard('appui_cote')).toBe(false); expect(a.heard('fin_foule')).toBe(false); expect(a.heard('regard_seul')).toBe(true); a.heard('appui_cote'); expect(a.heard('regard_seul')).toBe(false); a.tick(ALLIAGE.rest); a.heard('appui_cote'); a.tick(ALLIAGE.window); expect(a.heard('regard_seul')).toBe(false); a.heard('appui_cote'); a.clear(); expect(a.heard('regard_seul')).toBe(false);
    expect(a.bite()).toBe(1); a.whet(); expect(a.bite()).toBe(ALLIAGE.fil.more); expect(a.bite()).toBe(1); a.whet(); a.tick(ALLIAGE.fil.keep); expect(a.bite()).toBe(1); const none = new Alliage(() => undefined); none.heard('appui_cote'); expect(none.heard('regard_seul')).toBe(false);
  });
  function field(alliage: Alloy) {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, critChance: 0, conviction: 'prise', souffle: 'force', alliage } as HeroStats, arts: string[] = []; ctx.stats = () => st; const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('alliage_')) arts.push(e.id); }); close.push(() => p.dispose());
    const near = new FakeFoe(ctx.bus, 0, -2.5, 1e4), weak = new FakeFoe(ctx.bus, 9, 9, 1); foes.push(near, weak); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(1 / 60, t += 1 / 60); }; run(0.1);
    const kill = (): void => { ctx.bus.emit('foe:hit', { foe: weak, amount: 5, killed: true, crit: false, source: 'hero', kind: 'light', point: weak.position.clone() } as never); }, press = (): void => { p.stamina = 0; p.exhausted = true; for (const type of ['keydown', 'keyup']) { win.dispatchEvent(Object.assign(new Event(type), { code: 'KeyF' })); run(0.05); } }; return { p, st, arts, near, run, kill, press };
  }
  it('le souffle revient, ou les Sourds proches chancellent, selon la seconde', () => {
    const a = field({ a: 'conviction', b: 'souffle' }); a.kill(); a.press(); expect(a.arts).toEqual(['alliage_souffle']); expect(a.p.stamina).toBeGreaterThan(ALLIAGE.souffle * 0.6); close.splice(0)[0]!();
    const b = field({ a: 'souffle', b: 'conviction' }), stun = vi.spyOn(b.near, 'stagger'); b.kill(); expect(b.arts).toEqual([]); b.press(); stun.mockClear(); b.kill(); expect(b.arts).toEqual(['alliage_poids']); expect(stun).toHaveBeenCalledWith(ALLIAGE.poids.stagger);
  });
});
