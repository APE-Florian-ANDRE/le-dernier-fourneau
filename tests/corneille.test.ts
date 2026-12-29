/** La corneille : on la suit à pied, sans courir, et l'on décide devant son nid. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { Band } from '../src/game/band';
import { cleanCrow, CROW, crowDue, crowFrom, crowLine, NEST } from '../src/game/corneille';
import { curioOf, PLACES } from '../src/game/curios';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { BLADES } from '../src/game/road/armes';
import { NEST_AT, PERCHES, SHY } from '../src/game/road/corneille';
import { FOOT, POSTS } from '../src/game/road/lampes';
import { TALES } from '../src/game/road/recits';
import { ROWS } from '../src/game/road/restes';
import { SIGNS } from '../src/game/road/signes';
import { cleanTale } from '../src/game/tale';
import * as road from '../src/world/chemin/plan';
import type { Materials } from '../src/world/build/materials';
import type { Stage } from '../src/world/stage';
import { placeWayfarers } from '../src/world/voyageurs';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
type Go = { to: readonly [number, number] | null; fly: boolean };
const [OX, OZ] = ORIGIN.chemin, DT = 1 / 60, EARLY = [1, 2, 3, 4, 5, 6, 7, 8].find((l) => crowFrom(l) === 1)!, LATE = [1, 2, 3, 4, 5, 6, 7, 8].find((l) => crowFrom(l) === 3)!;
function trip(won = 1, lot = EARLY) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, unknown>(), said: Said[] = [], notes: string[] = [], went: Go[] = [], level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: unknown) => { shown.set(id, at); }, crow: (to: Go['to'], fly: boolean) => { went.push({ to, fly }); return fly ? 0.5 : 0; } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.line); }); const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number; lot: number }; p.profile.nightsWon = won; p.profile.gold = 50; v.lot = lot; p.village.road.turn = v.turn = 5;
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() });
  const enter = (out = true): void => { hero.position.set(OX + 7, 0, OZ + 31); hero.velocity.set(0, 0, 0); life.enter(out ? NIGHTS[Math.min(5, won + 1) - 1]! : null, out ? 'village' : 'forge'); life.step(DT, 0); }, next = (out = true): void => { life.leave(); foes.clear(); p.village.road.turn = ++v.turn; p.village.road.taken = []; enter(out); };
  const stand = (x: number, z: number, speed = 0): void => { hero.position.set(OX + x, 0, OZ + z); hero.velocity.set(speed, 0, 0); for (let i = 0; i < 60; i++) life.step(DT, 0); };
  const near = (k: number, d = SHY.near - 0.5): void => { const [x, z] = [...PERCHES, NEST_AT][k]!; stand(x, z + d); };
  const nest = (): Said => { said.length = 0; life.use('butin:nid'); return said.at(-1)!; };
  return { ctx, p, life, hero, said, notes, went, enter, next, stand, near, nest, sees: (id: string) => !!shown.get(id as RoadSpot), at: () => went.at(-1)!, crow: () => p.village.tale.corneille };
}

describe('la corneille', () => {
  it('un départ de nuit, tôt ou tard selon la partie, jamais le soir des deux lampes', () => {
    expect([crowDue(undefined, EARLY, 0, false), crowDue(undefined, EARLY, 1, false), crowDue(undefined, LATE, 1, false), crowDue(undefined, LATE, 3, false), crowDue(undefined, EARLY, 2, true), crowDue({ did: 2, turn: 1 }, EARLY, 4, false)]).toEqual([false, true, false, true, false, false]);
    const a = trip(1, LATE); a.enter(); expect(a.at()).toEqual({ to: null, fly: false }); expect(a.sees('butin:nid')).toBe(false);
    const b = trip(); b.enter(false); expect(b.at().to).toBeNull(); b.next(); expect(b.at()).toEqual({ to: PERCHES[0], fly: false }); expect(b.sees('butin:nid')).toBe(true); expect(b.notes).not.toContain(CROW.far); b.stand(7, 28); expect(b.notes).not.toContain(CROW.far); b.near(0, SHY.spot - 1); expect(b.notes).toContain(CROW.far); expect(b.at().fly).toBe(false);
  });
  it('elle repart quand on approche, de lanterne en lanterne, puis laisse son nid', () => {
    const t = trip(); t.enter(); t.near(0); expect(t.at()).toEqual({ to: PERCHES[1], fly: true }); expect(t.notes).toContain(CROW.hopLine);
    t.near(1); t.near(2); expect(t.at()).toEqual({ to: NEST_AT, fly: true }); expect(t.notes).toContain(CROW.homeLine); t.near(3); expect(t.at()).toEqual({ to: null, fly: true }); expect(t.crow()).toBeUndefined(); expect(t.sees('butin:tresor')).toBe(true);
  });
  it('courir ne compte qu’une fois prévenu, et seulement près d’elle', () => {
    const t = trip(), run = t.ctx.stats().speed * 1.5; t.enter(); t.stand(PERCHES[0]![0], PERCHES[0]![1] + 4, run); expect(t.crow()).toBeUndefined(); expect(t.at().to).toEqual(PERCHES[1]);
    t.stand(PERCHES[1]![0], PERCHES[1]![1] + SHY.hear + 2, run); expect(t.crow()).toBeUndefined(); t.stand(PERCHES[1]![0], PERCHES[1]![1] + SHY.hear - 1, t.ctx.stats().speed); expect(t.crow()).toBeUndefined();
    t.stand(PERCHES[1]![0], PERCHES[1]![1] + SHY.hear - 1, run); expect(t.crow()?.did).toBe(2); expect(t.at()).toEqual({ to: null, fly: true }); expect(t.notes).toContain(CROW.lostLine); expect(t.sees('butin:tresor')).toBe(false); expect(t.nest().text).toBe(CROW.empty);
  });
  it('partir sans l’avoir suivie ne ferme rien ; partir en chemin, si', () => { const t = trip(); t.enter(); t.next(); expect(t.crow()).toBeUndefined(); expect(t.at().to).toEqual(PERCHES[0]); t.near(0); t.life.leave(); expect(t.crow()?.did).toBe(2); });
  it('vider le nid paie une fois, et elle ne revient plus', () => {
    const t = trip(), paid: unknown[] = []; t.ctx.bus.on('road:nest', (e) => paid.push(e)); t.enter(); const { gold, shards } = t.p.profile, d = t.nest(); expect(d.choices).toEqual([...CROW.choices]); d.onChoice!(2); expect(t.crow()).toBeUndefined(); d.onChoice!(0); d.onChoice!(0); d.onChoice!(1);
    expect(t.p.profile.gold).toBe(gold + NEST.gold); expect(t.p.profile.shards).toBe(shards + NEST.shards); expect(paid).toHaveLength(1); expect(t.crow()?.did).toBe(0); expect(t.sees('butin:tresor')).toBe(false); t.next(); expect(t.at().to).toBeNull(); expect(t.sees('butin:nid')).toBe(true);
  });
  it('une pièce laissée : elle montre ce qui traîne, à l’aller comme au retour, et passe à la suite', () => {
    const t = trip(); t.enter(); t.p.profile.gold = NEST.coin - 1; t.nest().onChoice!(1); expect(t.crow()).toBeUndefined(); expect(t.said.at(-1)!.text).toBe(CROW.poor);
    t.p.profile.gold = NEST.coin; t.nest().onChoice!(1); expect(t.crow()?.did).toBe(1); expect(t.p.profile.gold).toBe(0); expect(t.sees('butin:tresor')).toBe(true); expect(t.nest().text).toBe(CROW.full);
    for (const out of [true, false]) { t.next(out); const { to, fly } = t.at(), [x, z] = curioOf(t.p.roadFate).at; expect(fly).toBe(false); expect(Math.hypot(to![0] - x, to![1] - z)).toBeCloseTo(1.1); t.stand(to![0], to![1] + SHY.spot - 1); expect(t.notes).toContain(CROW.guideLine); const n = t.went.length; t.stand(to![0], to![1] + 1); expect(t.went.length).toBe(n + 1); expect(t.at().fly).toBe(true); }
    t.p.village.road.taken = ['curio', 'sac', 'arme']; t.life.leave(); t.enter(); expect(t.at().to).toBeNull();
  });
  it('le journal et la sauvegarde s’en souviennent ; ce qui n’a pas de sens s’oublie', () => {
    const t = trip(); t.enter(); t.nest().onChoice!(0); expect(t.p.tale().find((l) => l.title === CROW.title)!.text).toBe(CROW.told[0]); expect(crowLine(undefined)).toBeNull(); expect(cleanTale({ corneille: { did: 1, turn: 4 } }).corneille).toEqual({ did: 1, turn: 4 });
    for (const v of [null, 3, {}, { did: 3, turn: 1 }, { did: 0 }, { did: 0, turn: -1 }, { did: 0, turn: 1.5 }]) expect(cleanCrow(v)).toBeNull(); expect('corneille' in cleanTale({ corneille: 4 })).toBe(false);
  });
  it('le nid : au sol, hors des murs, à l’écart des autres ; les perchoirs sont de vraies lanternes', () => {
    const s = road.solids(); s.seal(); const [x, z] = NEST_AT, p = new THREE.Vector3(x, 0, z); s.push(p, 1); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.02);
    for (const [a, b] of [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...TOKENS, ...POSTS, FOOT, TALES.hurt, TALES.guard, TALES.mask, ...TALES.cairns, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat(), ...Object.values(ROWS).flat(), ...Object.values(SIGNS)]) expect(Math.hypot(a - x, b - z), `${a},${b}`).toBeGreaterThan(5);
    for (const [a, b] of road.TREES) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(2); for (const [a, b] of PERCHES) expect(road.LANTERNS.some(([c, d]) => c === a && d === b)).toBe(true);
  });
  it('en vol : elle part d’où elle est, arrive où on l’envoie, sans saut', async () => {
    const { ctx } = fakeWorld(), s = road.solids(), group = new THREE.Group(), mat = new THREE.MeshBasicMaterial(), heard: string[] = []; s.seal(); await realModels(ctx, ['a_corbeau', 'a_corbeau_vol', 'p_nid', 'p_medaille']); ctx.bus.on('village:life', (e) => { heard.push(e.what); });
    const before = new Set<THREE.Object3D>(), w = placeWayfarers({ origin: ORIGIN.chemin, plan: { heightAt: road.heightAt, solids: s }, props: { group }, own: <T>(m: T): T => m, ground: new THREE.Group(), mats: { get: () => mat } as unknown as Materials } as unknown as Stage, ctx); ctx.camera.position.set(OX, 1.6, OZ + 28); ctx.camera.updateMatrixWorld(true);
    const body = (): THREE.Object3D | undefined => group.children.find((c) => c.visible && !before.has(c)); expect(body()).toBeUndefined(); expect(w.crow(PERCHES[0]!, false)).toBe(0); const [x, z] = PERCHES[0]!; expect(body()!.position.toArray()).toEqual([x, road.heightAt(x, z) + 2.268, z]);
    const was = body()!.position.clone(), time = w.crow(PERCHES[1]!, true); expect(time).toBeGreaterThan(1.5); expect(time).toBeLessThan(5); let top = 0, step = 0; for (let i = 0; i < (time + 0.2) / DT; i++) { w.update(DT); const { position } = body()!; step = Math.max(step, position.distanceTo(was)); top = Math.max(top, position.y); was.copy(position); }
    const [a, b] = PERCHES[1]!; expect(was.x).toBeCloseTo(a); expect(was.z).toBeCloseTo(b); expect(step).toBeLessThan(0.4); expect(top).toBeGreaterThan(road.heightAt(a, b) + 3); expect(heard).toEqual(['envol', 'corbeau']);
    w.show('butin:nid', NEST_AT); before.add(group.children.find((c) => c.visible && c.position.x === NEST_AT[0])!); for (let t = w.crow(NEST_AT, true) + 0.1; t > 0; t -= DT) w.update(DT); expect(body()!.position.y).toBeCloseTo(road.heightAt(...NEST_AT) + 1.03);
    for (let t = w.crow(null, true) + 0.1; t > 0; t -= DT) w.update(DT); expect(body()).toBeUndefined(); expect(w.crow(null, true)).toBe(0);
  });
  it('textes : ni chiffre, ni tiret long', () => { for (const k of Object.values(CROW).flat()) expect(k).not.toMatch(/[\d—–']/); });
});
