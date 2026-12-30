/** Deux pillards : on en rattrape un, on ouvre son sac, et l'on choisit. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN, passagesOf } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import { HERO_BASE } from '../src/game/balance';
import type { Band } from '../src/game/band';
import { BAGS, cleanRaid, RAID, RAID_PAY, raidDue, raidFrom, raidLine, raidWord } from '../src/game/pillards';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife } from '../src/game/road';
import { runsOf } from '../src/game/road/pillards';
import { cleanTale, taleLines } from '../src/game/tale';
import { MOVE } from '../src/player/tuning';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(won = 3) {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); road.BAYS.forEach((_, i) => solids.toggle(road.chainName(i), i > won)); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [], notes: string[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const p = createGameProgress(ctx, new MemoryStore()), t = p.village.tale; p.profile.nightsWon = won; t.lampes = { did: 2, turn: 0 }; t.corneille = { did: 0, turn: 0 };
  const foes = createFoes(ctx), host = { ready: true }; ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => (host.ready ? ({ foes } as unknown as Band) : null), open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() });
  let clock = 0; const run = (s: number, each?: (dt: number) => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(DT); foes.update(DT, clock += DT); life.step(DT, clock); } };
  const enter = (): void => { hero.position.set(OX + 6, 0, OZ + 36); life.enter(NIGHTS[Math.min(5, won + 1) - 1]!, 'village'); run(0.1); }, thieves = (): FoeUnit[] => foes.units.filter((u) => u.bearer && u.alive);
  const kill = (u: FoeUnit): void => { u.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(1, 0, 0) }); run(DT); };
  const out = (): void => { hero.position.set(OX + 5, 0, OZ + 30); run(DT * 2); }, open = (i: 0 | 1): Said | undefined => { said.length = 0; life.use(`butin:besace:${i}`); return said.at(-1); }, bag = (i: 0 | 1): At | null => shown.get(`butin:besace:${i}`) ?? null;
  return { ctx, p, life, hero, run, enter, thieves, kill, out, open, bag, said, notes, host, nav, level, raid: () => p.village.tale.pillards };
}

describe('le soir des pillards', () => {
  it('une fois, après deux ou trois nuits tenues selon la partie, et jamais avec une autre surprise', () => {
    const lots = Array.from({ length: 40 }, (_, i) => raidFrom(i + 1)); expect(new Set(lots)).toEqual(new Set([2, 3])); const lot = lots.indexOf(3) + 1;
    expect(raidDue(undefined, lot, 2, false)).toBe(false); expect(raidDue(undefined, lot, 3, false)).toBe(true); expect(raidDue(undefined, lot, 3, true)).toBe(false); expect(raidDue({ turn: 1 }, lot, 5, false)).toBe(false);
    const a = trip(); delete a.p.village.tale.lampes; a.enter(); expect(a.thieves()).toHaveLength(0); const b = trip(1); b.enter(); expect(b.thieves()).toHaveLength(0);
  });
  it('ils attendent d’être vus, ne paraissent jamais sous ses yeux, et rien ne s’écrit avant', () => {
    const a = trip(); a.enter(); expect(a.thieves()).toHaveLength(2); const at = a.thieves().map((u) => u.position.clone()); a.run(6); a.thieves().forEach((u, i) => expect(u.position.distanceTo(at[i]!)).toBeLessThan(0.3)); expect(a.life.awake).toBe(false); expect(a.raid()).toBeUndefined();
    a.out(); expect(a.notes).toContain(RAID.title); expect(a.life.awake).toBe(true); expect(a.raid()).toEqual({ turn: a.p.village.road.turn }); a.run(2); a.thieves().forEach((u, i) => expect(u.position.distanceTo(at[i]!)).toBeGreaterThan(4));
    const b = trip(); b.host.ready = false; b.enter(); b.out(); b.host.ready = true; b.run(1); expect(b.thieves()).toHaveLength(0); expect(b.raid()).toBeUndefined();
  });
  it('si personne ne court, ils gagnent la montagne, et ne reviennent pas', () => {
    const a = trip(); a.enter(); a.out(); const t: number[] = []; let s = 0; a.ctx.bus.on('foe:escape', ({ foe }) => { t.push(s); expect(foe.position.z - OZ).toBeLessThan(-33); }); a.run(45, (dt) => { s += dt; });
    expect(t).toHaveLength(2); expect(Math.min(...t)).toBeGreaterThan(11); expect(a.life.awake).toBe(false); expect(a.bag(0)).toBeNull(); a.life.leave(); a.enter(); expect(a.thieves()).toHaveLength(0); expect(taleLines(a.p.village.tale, 1, 'brenna', 1).map((l) => l.title)).toContain(RAID.title);
  });
  it('chaque héros peut rattraper celui qu’il choisit, sans avoir le temps de flâner', () => {
    for (const h of ['brenna', 'oric', 'sifa', 'ilse'] as const) for (const i of [0, 1] as const) {
      const a = trip(); a.enter(); a.out(); const u = a.thieves()[i]!, d = new THREE.Vector3(), v = HERO_BASE[h].speed * MOVE.runFactor; let s = 0, near = 0;
      a.run(40, (dt) => { if (near || !u.alive) return; s += dt; a.level.steer(a.hero.position, u.position, d); a.hero.position.addScaledVector(d, v * dt); a.level.resolve(a.hero.position, 0.36); if (a.hero.position.distanceTo(u.position) < 2) near = s; });
      expect(near, `${h} ${i}`).toBeGreaterThan(3); expect(near, `${h} ${i}`).toBeLessThan(15);
    }
  });
  it('le premier tombé, l’autre court plus vite : on ne les a pas tous les deux', () => {
    for (const h of ['brenna', 'oric', 'sifa', 'ilse'] as const) for (const i of [0, 1] as const) {
      const a = trip(); a.enter(); a.out(); let u = a.thieves()[i]!, rest = 0, got = 0; const other = a.thieves()[1 - i]!, d = new THREE.Vector3(), v = HERO_BASE[h].speed * MOVE.runFactor;
      // Il court sans jamais s'essouffler, et met un peu plus d'une seconde à abattre celui qu'il rejoint.
      a.run(40, (dt) => { if (!u.alive) return; if (rest > 0) { if ((rest -= dt) <= 0) { got++; u.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(1, 0, 0) }); u = other; } return; }
        a.level.steer(a.hero.position, u.position, d); a.hero.position.addScaledVector(d, v * dt); a.level.resolve(a.hero.position, 0.36); if (a.hero.position.distanceTo(u.position) < 2) rest = 1.2; });
      // Seule la plus rapide, et sans jamais reprendre son souffle, peut rejoindre le second.
      if (h === 'sifa') expect(got).toBeGreaterThan(0); else expect(got, `${h} ${i}`).toBe(1);
    }
  });
});
describe('le sac', () => {
  const caught = (i: 0 | 1) => { const a = trip(); a.enter(); a.out(); a.run(1.5); const u = a.thieves()[i]!; a.hero.position.copy(u.position).add(new THREE.Vector3(0, 0, 1.5)); a.run(DT); a.kill(u); return a; };
  it('il tombe à portée, dit son prix, et ne s’ouvre qu’une fois', () => {
    const a = caught(0), b = a.bag(0)!; expect(b).not.toBeNull(); expect(a.bag(1)).toBeNull(); expect(a.life.awake).toBe(true); const q = a.open(0)!; expect(q.speaker).toBe(RAID.sacks.outils.name); expect(q.text).toContain(RAID.sacks.outils.give); expect(q.text).toContain(RAID.sacks.outils.keep);
    q.onChoice!(2); expect(a.raid()!.outils).toBeUndefined(); expect(a.bag(0)).not.toBeNull(); const had = a.p.village.freeChests; a.open(0)!.onChoice!(0); expect(a.raid()!.outils).toBe(0); expect(a.p.village.freeChests).toBe(had + RAID_PAY.chests); expect(a.bag(0)).toBeNull(); expect(a.open(0)).toBeUndefined(); expect(a.p.sack('outils', 1)).toBe(false);
  });
  it('garder les outils : un peu plus de fer à chaque tas, ce soir et les suivants', () => {
    const a = caught(0); a.open(0)!.onChoice!(1); const { fer } = a.p.profile.matter; a.run(40); const id = [0, 1].map((k) => `butin:fer:${k}` as RoadSpot); let got = 0; for (let n = 0; n < 12 && !got; n++) { for (const k of id) a.life.use(k); got = a.p.profile.matter.fer - fer; if (!got) { a.life.leave(); (a.p.village as { turn: number }).turn++; a.p.village.road.turn++; a.p.village.road.taken = []; a.enter(); } } expect(got).toBeGreaterThan(1);
  });
  it('les bocaux : de l’or, ou de quoi se remettre au premier répit, une fois par nuit', () => {
    const a = caught(1), { gold } = a.p.profile; a.open(1)!.onChoice!(1); expect(a.p.profile.gold).toBe(gold + RAID_PAY.gold);
    const b = caught(1); b.open(1)!.onChoice!(0); const { heal } = b.ctx.player() as unknown as { heal: ReturnType<typeof import('vitest').vi.fn> }; heal.mockClear(); b.p.startRun('brenna'); b.hero.hp = 40; b.ctx.bus.emit('wave:end', { index: 0 }); expect(heal).toHaveBeenCalledWith(b.p.stats().maxHp * RAID_PAY.balm); heal.mockClear(); b.ctx.bus.emit('wave:end', { index: 1 }); expect(heal).not.toHaveBeenCalled();
    b.p.endRun(false, 1); b.p.startRun('brenna'); b.ctx.bus.emit('wave:end', { index: 0 }); expect(heal).toHaveBeenCalledTimes(1);
  });
  it('quitter le chemin laisse le reste derrière soi', () => { const a = caught(1); a.life.leave(); expect(a.bag(1)).toBeNull(); expect(a.open(1)).toBeUndefined(); expect(raidLine(a.raid())!.text).toBe(`${RAID.sacks.outils.lost} ${RAID.sacks.simples.lost}`); });
});
describe('ce qu’il en reste', () => {
  it('Maud en parle une fois ; elle et personne d’autre', () => { const r = { turn: 1, outils: 1 as const }; expect(raidWord(r, 'lise')).toBeNull(); expect(raidWord(r, 'maud')).toBe(RAID.maud[1]); expect(raidWord(r, 'maud')).toBeNull(); expect(raidWord({ turn: 1, outils: 0 }, 'maud')).toBe(RAID.maud[0]); expect(raidWord({ turn: 1 }, 'maud')).toBe(RAID.maud[2]); });
  it('une sauvegarde abîmée se nettoie ; les textes tiennent la règle', () => {
    expect(cleanTale({ pillards: { turn: 4, outils: 1, simples: 0, said: true } }).pillards).toEqual({ turn: 4, outils: 1, simples: 0, said: true }); expect(cleanRaid({ turn: 2, outils: 5 })).toEqual({ turn: 2 }); for (const v of [null, 3, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanRaid(v)).toBeNull();
    for (const b of BAGS) { const s = RAID.sacks[b]; for (const x of [s.ask, s.give, s.keep, ...s.reply, ...s.told, s.lost]) expect(x).not.toMatch(/[\d—–']/); }
  });
  it('leurs routes partent en vue de la galerie et restent sur du sol libre', () => { const a = trip(); for (const r of [2, 3, 4, 5].flatMap(runsOf)) for (const [x, z] of r) { const p = new THREE.Vector3(x + OX, 0, z + OZ); a.level.resolve(p, 0.4); expect(Math.hypot(p.x - OX - x, p.z - OZ - z), `${x} ${z}`).toBeLessThan(0.6); } });
});
