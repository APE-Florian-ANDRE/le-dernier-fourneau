/** Le feu des veilleurs : un pot de braises que l'on porte, que l'on verse, ou que l'on perd. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN, passagesOf } from '../src/core/route';
import type { HeroId, LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import { HERO_BASE } from '../src/game/balance';
import type { Band } from '../src/game/band';
import { cleanEmbers, EMBER, emberDue, emberFrom, emberLine, EMBERS, emberWord } from '../src/game/braises';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS } from '../src/game/road';
import { HEARTH, POT } from '../src/game/road/braises';
import { cleanTale } from '../src/game/tale';
import { MOVE } from '../src/player/tuning';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(won = 3, hero0: HeroId = 'brenna') {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [], notes: string[] = [], carried: { on: boolean; heat?: number }[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); }, crow: () => undefined, dog: null } } as never;
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); }); ctx.bus.on('hero:carry', (e) => { carried.push(e); });
  const p = createGameProgress(ctx, new MemoryStore()), t = p.village.tale; p.profile.nightsWon = won; p.setHero(hero0); t.lampes = { did: 2, turn: 0 }; t.corneille = { did: 0, turn: 0 }; t.pillards = { turn: 0 };
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'ignored' as const });
  let clock = 0; const run = (s: number, each?: (dt: number) => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(DT); foes.update(DT, clock += DT); life.step(DT, clock); } };
  const put = (x: number, z: number): void => { hero.position.set(OX + x, 0, OZ + z); hero.velocity.set(0, 0, 0); run(DT * 2); }, enter = (): void => { hero.position.set(OX + 6, 0, OZ + 36); life.enter(NIGHTS[Math.min(5, won + 1) - 1]!, 'village'); run(0.1); put(6, 29); };
  /** Marche jusqu'à `near` mètres ; rend les secondes, ou null si l'on n'y arrive pas. */
  const walk = (to: At, k: number, near = 1.6, most = 90): number | null => { const v = p.stats().speed * k, d = new THREE.Vector3(), goal = new THREE.Vector3(to[0] + OX, 0, to[1] + OZ); let s = 0, done = false; while (!done && !life.awake && s < most) { s += DT; body.steer(hero.position, goal, d); hero.velocity.copy(d).multiplyScalar(v); hero.position.addScaledVector(d, v * DT); body.resolve(hero.position, 0.36); done = Math.hypot(hero.position.x - goal.x, hero.position.z - goal.z) < near; run(DT); } hero.velocity.set(0, 0, 0); return done ? s : null; };
  const use = (id: 'pot' | 'guet' | 'verser'): Said | undefined => { said.length = 0; life.use(`butin:${id}`); return said.at(-1); }, at = (id: 'pot' | 'guet' | 'verser'): At | null => shown.get(`butin:${id}`) ?? null;
  const grab = (): void => { put(...POT); use('pot')!.onChoice!(0); run(DT); }, sleepers = (): FoeUnit[] => foes.units.filter((u) => u.alive), bed = (): At => SPOTS.foes[p.village.road.turn % 2 === 0 ? 0 : 1];
  return { ctx, p, life, hero, run, put, enter, walk, use, at, grab, sleepers, bed, said, notes, carried, solids, tale: () => p.village.tale.braises };
}

describe('le soir du feu éteint', () => {
  it('une fois, après une à trois nuits tenues selon la partie, et jamais avec une autre surprise', () => {
    const lots = Array.from({ length: 40 }, (_, i) => emberFrom(i + 1)); expect(new Set(lots)).toEqual(new Set([1, 2, 3])); const lot = lots.indexOf(3) + 1;
    expect(emberDue(undefined, lot, 2, false)).toBe(false); expect(emberDue(undefined, lot, 3, false)).toBe(true); expect(emberDue(undefined, lot, 3, true)).toBe(false); expect(emberDue({ did: 2, turn: 1 }, lot, 5, false)).toBe(false);
    const a = trip(); a.enter(); expect(a.at('pot')).toEqual(POT); expect(a.at('guet')).toEqual(HEARTH); expect(a.notes).toContain(EMBERS.title);
    const b = trip(); delete b.p.village.tale.pillards; (b.p.village as { lot: number }).lot = 1; b.enter(); expect(b.at('pot')).toBeNull();
  });
  it('sans y toucher, rien ne s’écrit : le pot attend une autre montée', () => { const a = trip(); a.enter(); a.put(...POT); a.use('pot')!.onChoice!(1); a.life.leave(); expect(a.tale()).toBeUndefined(); a.enter(); expect(a.at('pot')).toEqual(POT); expect(a.use('guet')!.text).toBe(EMBERS.cold); });
  it('le pot et le feu sont sur du sol libre, à l’écart des arbres et de ce qui se ramasse', () => {
    for (const [x, z] of [POT, HEARTH]) { const q = new THREE.Vector3(x, 0, z); trip().solids.push(q, 0.7); expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(0.02); for (const [a, b, k] of road.TREES) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(1 + k * 0.5); }
  });
});
describe('porter', () => {
  it('chaque héros y arrive en marchant ; en courant tout du long, personne', () => {
    for (const h of ['brenna', 'oric', 'sifa', 'ilse'] as const) {
      const a = trip(3, h); a.enter(); a.grab(); expect(a.carried[0]).toMatchObject({ on: true, what: 'braises' }); expect(a.walk(HEARTH, 1), h).not.toBeNull(); expect(a.tale(), h).toBeUndefined(); a.use('guet'); expect(a.tale()).toMatchObject({ did: 0 }); expect(a.carried.at(-1)!.on).toBe(false);
      const b = trip(3, h); b.enter(); b.grab(); b.walk(HEARTH, MOVE.runFactor); expect(b.tale(), h).toMatchObject({ did: 2 }); expect(b.notes).toContain(EMBERS.late); expect(HERO_BASE[h].speed).toBeGreaterThan(0);
    }
  });
  it('s’arrêter ne coûte rien, et l’éclat baisse par paliers', () => {
    const a = trip(); a.enter(); a.grab(); a.run(120); expect(a.tale()).toBeUndefined(); a.walk(HEARTH, 1); const heats = a.carried.flatMap((c) => c.heat ?? []); expect(heats[0]).toBe(1); expect(heats.length).toBeGreaterThan(3); expect(heats.length).toBeLessThan(12); expect([...heats].sort((x, y) => y - x)).toEqual(heats);
  });
  it('un Sourd se lève : le pot va dans la neige, refroidit, et se reprend après', () => {
    const a = trip(); a.enter(); a.grab(); const [x, z] = a.bed(); a.walk([x, z], 1, 1); expect(a.life.awake).toBe(true); a.run(0.1); expect(a.carried.at(-1)!.on).toBe(false); expect(a.at('pot')).not.toBeNull(); expect(a.notes).toContain(EMBERS.down); a.use('pot'); expect(a.carried.at(-1)!.on).toBe(false);
    for (const u of a.sleepers()) u.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: u.position.clone(), push: new THREE.Vector3() }); a.run(0.2); expect(a.life.awake).toBe(false); a.use('pot'); expect(a.carried.at(-1)!.on).toBe(true); expect(a.at('pot')).toBeNull();
    const b = trip(); b.enter(); b.grab(); b.walk(b.bed(), 1, 1); b.run(1 / EMBER.idle + 1); expect(b.tale()).toMatchObject({ did: 2 }); expect(b.at('pot')).toBeNull();
  });
  it('quitter le chemin avec, c’est les perdre', () => { const a = trip(); a.enter(); a.grab(); a.life.leave(); expect(a.tale()).toMatchObject({ did: 2 }); expect(a.carried.at(-1)!.on).toBe(false); a.enter(); expect(a.use('guet')!.text).toBe(EMBERS.dead); });
});
describe('ce que l’on en fait', () => {
  it('versées à pas légers : ils brûlent sans se lever, et le trait reste', () => {
    const a = trip(); a.enter(); a.grab(); const n = a.sleepers().length; expect(n).toBeGreaterThan(0); expect(a.at('verser')).toBeNull(); a.walk(a.bed(), 1, 11); expect(a.walk(a.bed(), MOVE.softFactor, 5)).not.toBeNull(); expect(a.life.awake).toBe(false); expect(a.at('verser')).not.toBeNull();
    a.use('verser'); a.run(0.1); expect(a.sleepers()).toHaveLength(0); expect(a.tale()).toMatchObject({ did: 1 }); expect(a.p.profile.traits).toContain('feu_verse'); expect(a.life.awake).toBe(false); expect(a.at('verser')).toBeNull();
  });
  it('rallumé, il brûle à chaque montée ; s’y chauffer donne une carte, une fois', () => {
    const a = trip(), ups: number[] = []; let puffs = 0; a.ctx.bus.on('level:up', (e) => { ups.push(e.level); }); a.ctx.bus.on('village:fire', (e) => { if (e.heat > 0) puffs++; }); a.enter(); expect(puffs).toBe(0); a.grab(); a.walk(HEARTH, 1); a.use('guet'); a.run(2); expect(puffs).toBeGreaterThan(3);
    expect(a.use('guet')).toBeUndefined(); expect(a.tale()!.warm).toBe(true); expect(a.use('guet')!.text).toBe(EMBERS.again); a.life.leave();
    a.p.startRun('brenna'); expect(ups).toEqual([2]); a.p.endRun(true, 4); expect(a.tale()!.warm).toBeUndefined(); a.p.startRun('brenna'); expect(ups).toEqual([2]);
  });
  it('Tobin en parle une fois ; une sauvegarde abîmée se nettoie ; les textes tiennent la règle', () => {
    for (const did of [0, 1, 2] as const) { const e = { did, turn: 1 }; expect(emberWord(e, 'maud')).toBeNull(); expect(emberWord(e, 'tobin')).toBe(EMBERS.tobin[did]); expect(emberWord(e, 'tobin')).toBeNull(); expect(emberLine(e)!.text).toBe(EMBERS.told[did]); }
    expect(cleanTale({ braises: { did: 0, turn: 4, warm: true, said: true } }).braises).toEqual({ did: 0, turn: 4, warm: true, said: true }); expect(cleanEmbers({ did: 1, turn: 2, warm: true })).toEqual({ did: 1, turn: 2 }); for (const v of [null, 3, {}, { did: 5, turn: 1 }, { did: 1, turn: -1 }]) expect(cleanEmbers(v)).toBeNull();
    for (const x of Object.values(EMBERS).flat()) expect(x).not.toMatch(/[\d—–']/);
  });
});
