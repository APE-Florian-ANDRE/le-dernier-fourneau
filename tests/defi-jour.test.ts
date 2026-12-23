/** Le défi du jour : même date, mêmes tirages, quoi que fasse le joueur ; payé une fois, à part de l'histoire. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mulberry32, stream } from '../src/core/math';
import { NEUTRAL } from '../src/core/mods';
import type { Card } from '../src/core/types';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { heatOf, OATHS } from '../src/game/challenge';
import { DAILY, dailyPlan, dailySpec, dailyView, emptyRecord, today } from '../src/game/daily';
import { cleanSave, loadSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';
import { DAILY as CODE } from '../src/ui/names';

const DAY = 86_400_000, D0 = 20_810;
afterEach(() => { vi.useRealTimers(); });
const setup = (seed = 1) => { const { ctx } = fakeWorld(seed), store = new MemoryStore(), p = new ProgressImpl(ctx, store); p.profile.nightsWon = 3; return { ctx, store, p }; };

describe('le tirage du jour', () => {
  it('même jour, même défi ; chaque nuit une fois tous les quatre jours ; ferveur bornée', () => {
    expect(today(D0 * DAY)).toBe(D0); expect(today(D0 * DAY + DAY - 1)).toBe(D0); expect(CODE).toBe(DAILY.code);
    const kinds = new Set<string>(), seeds = new Set<number>();
    for (let b = 0; b < 100; b++) {
      const four = [0, 1, 2, 3].map((i) => dailyPlan(D0 - (D0 % 4) + b * 4 + i)); expect(four.map((x) => x.night).sort()).toEqual([1, 2, 3, 4]);
      for (const x of four) {
        expect(dailyPlan(x.day)).toEqual(x); const heat = heatOf(x.oaths), ids = Object.keys(x.oaths); expect(heat).toBeGreaterThanOrEqual(2); expect(heat).toBeLessThanOrEqual(7 - x.night); expect(ids.length).toBeLessThanOrEqual(3);
        for (const [id, r] of Object.entries(x.oaths)) { expect(r).toBeLessThanOrEqual(2); expect(r).toBeLessThanOrEqual(OATHS[id as keyof typeof OATHS].max); }
        kinds.add(JSON.stringify([x.night, x.oaths])); seeds.add(x.seed); expect(x.seed).toBeGreaterThan(0);
      }
    }
    expect(kinds.size).toBeGreaterThan(150); expect(seeds.size).toBe(400);
    const plan = dailyPlan(D0), spec = dailySpec(NIGHTS, plan); expect(spec).toMatchObject({ index: plan.night, daily: plan }); expect(spec.name).toContain('Défi du jour'); expect(NIGHTS.every((n) => !n.daily)).toBe(true);
  });
  it('mêmes choix, mêmes cartes, même si le combat a tiré autrement', () => {
    const plan = dailyPlan(D0), play = (seed: number, burn: number, trial = true): string[] => {
      const { ctx, p } = setup(seed), out: string[] = [], note = (l: Card[] | null): Card[] => { out.push((l ?? []).map((c) => c.id + c.level).join()); return l ?? []; };
      p.startRun('brenna', trial ? plan : undefined);
      for (let i = 0; i < 8; i++) { for (let k = 0; k < burn * i; k++) ctx.rng(); let l = note(p.draw()); if (i === 2) l = note(p.reroll()); if (i === 4) l = note(p.banish(l[0]!)); p.pick(l[i % l.length]!); }
      return out;
    };
    expect(play(1, 0)).toEqual(play(99, 7)); expect(new Set(play(1, 0)).size).toBeGreaterThan(6); expect(play(1, 0, false)).not.toEqual(play(99, 7, false));
    expect(stream(5, 1, 2)()).toBe(stream(5, 1, 2)()); expect(stream(5, 1, 2)()).not.toBe(stream(5, 2, 1)());
  });
  it('mêmes élites et mêmes entrées, sur des combats différents', () => {
    const plan = dailyPlan(D0), night = (seed: number, burn: boolean): string[] => {
      const { ctx } = fakeWorld(seed), rng = mulberry32(seed), out: string[] = []; ctx.rng = rng; const m = { ...NEUTRAL, eliteChance: 0.3, seed: plan.seed }; ctx.mods = () => m;
      const col = ctx.level().gates.col!; col.splice(0, col.length, ...[0, 1, 2, 3].map((i) => new THREE.Vector3(i * 3 - 5, 0, -18)));
      const foes = createFoes(ctx), d = createDirector(ctx); ctx.foes = () => foes; ctx.bus.on('foe:spawn', (e) => out.push(`${e.foe.kind} ${e.foe.elite ?? ''} ${e.foe.position.x}`));
      d.start({ ...NIGHTS[0]!, waves: NIGHTS[0]!.waves.slice(0, 1) }); for (let t = 0; t < 45; t += 0.05) { if (burn) rng(); d.update(0.05); } return out;
    };
    const a = night(1, false); expect(a).toHaveLength(11); expect(night(77, true)).toEqual(a); expect(new Set(a.map((x) => x.split(' ')[2])).size).toBeGreaterThan(1); expect(a.some((x) => !x.includes('  '))).toBe(true);
  });
});

describe('les comptes du défi', () => {
  it('fermé avant la nuit 3 ; ses serments remplacent ceux du joueur', () => {
    const { p } = setup(); p.profile.nightsWon = 2; expect(p.daily()).toBeNull(); p.profile.nightsWon = 3; expect(p.daily()).toMatchObject({ tries: 0, paid: false, gold: 60, shards: 3 });
    p.setOath('fragile', 2); const plan = dailyPlan(D0); p.startRun('brenna', plan); expect(p.mods()).toMatchObject({ heat: heatOf(plan.oaths), seed: plan.seed }); p.endRun(false, plan.night); expect(p.mods()).toEqual(NEUTRAL);
    p.startRun('brenna'); expect(p.mods().heat).toBe(2); expect(p.mods().seed).toBeUndefined(); p.endRun(false, 1); expect(p.profile.oaths).toEqual({ fragile: 2 });
  });
  it('payé à la première réussite, meilleur temps gardé, histoire et records intacts', () => {
    vi.useFakeTimers({ now: D0 * DAY + 5 * 3_600_000, toFake: ['Date'] });
    const { p, store } = setup(), plan = dailyPlan(today()), go = (won: boolean, time: number) => { const { gold, shards } = p.profile; p.startRun('oric', plan); p.update(time, 0); const r = p.endRun(won, plan.night); return { r, gold: p.profile.gold - gold, shards: p.profile.shards - shards }; };
    const lost = go(false, 40); expect(lost.r).toMatchObject({ won: false, record: false, daily: { tries: 1, gold: 0, shards: 0 } }); expect(lost.gold).toBe(0);
    const first = go(true, 300), again = go(true, 200), slow = go(true, 400);
    expect(first.r).toMatchObject({ record: true, shards: 3, daily: { tries: 2, gold: 60, shards: 3 } }); expect(first.gold).toBe(first.r.gold); expect(first.gold - again.gold).toBe(60); expect([first.shards, again.shards, slow.shards]).toEqual([3, 0, 0]);
    expect(again.r.record).toBe(true); expect(slow.r.record).toBe(false); expect(p.profile).toMatchObject({ nightsWon: 3, best: {}, heatBest: {}, daily: { tries: 4, time: 200, held: 1 } });
    expect(p.daily()).toMatchObject({ time: 200, tries: 4, paid: true, hours: 19 }); expect(loadSave(store).profile.daily).toEqual(p.profile.daily);
    // Le lendemain, tout repart ; une horloge ramenée en arrière ne paie pas deux fois.
    vi.setSystemTime((D0 + 1) * DAY); expect(p.daily()).toMatchObject({ time: 0, tries: 0, paid: false, hours: 24 });
    vi.setSystemTime((D0 - 1) * DAY); const old = dailyPlan(today()); expect(p.daily()!.paid).toBe(true); p.startRun('oric', old); expect(p.endRun(true, old.night).daily).toMatchObject({ gold: 0, shards: 0 });
  });
  it('sauvegarde ancienne ou abîmée', () => {
    expect(cleanSave({}).profile.daily).toEqual(emptyRecord()); expect(cleanSave({ daily: { day: -4, tries: 'x', time: Number.NaN, waves: 1e9, paid: 3.7, held: 2 } }).profile.daily).toEqual({ day: 0, tries: 0, time: 0, waves: 99, paid: 3, held: 2 });
    expect(dailyView(emptyRecord(), D0 * DAY).oaths.every((o) => o.rank > 0)).toBe(true);
  });
});
