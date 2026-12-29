/** Pistes dans la neige : où elles mènent, ce qu'elles disent, ce qu'on y trouve. */
import { describe, expect, it } from 'vitest';
import type { Interactable, LevelId, RoadSpot, TrailStep } from '../src/core/types';
import { ORIGIN } from '../src/core/route';
import { PLACES } from '../src/game/curios';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { GUET } from '../src/game/road/guet';
import { pisteOf, PISTES } from '../src/game/road/piste';
import { FxKit } from '../src/fx/kit';
import { Tracks } from '../src/fx/tracks';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type At = readonly [number, number];
const TURNS = Array.from({ length: 60 }, (_, t) => t);
describe('la piste', () => {
  it('se suit à pied d’un bout à l’autre, surtout dans la neige, et finit loin de tout le reste', () => {
    const s = road.solids(); s.seal(); const nav = new Nav(road.HALF, s, road.START), others: At[] = [...Object.values(LODES).flat(), ...PACKS, ...PLACES, ...TOKENS, ...Object.values(SPOTS).flatMap((v) => (Array.isArray(v[0]) ? v : [v]) as unknown as At[])];
    for (const t of TURNS) {
      const { at: [x, z], steps, foe } = pisteOf(t, 3); expect(steps.length).toBeGreaterThan(10); expect(steps.length).toBeLessThanOrEqual(40);
      for (const p of steps) expect(s.distance(p.x, p.z), `${t} : ${p.x},${p.z}`).toBeGreaterThan(0.36); expect(steps.filter((p) => road.surfaceAt(p.x, p.z) === 'snow').length / steps.length, `${t}`).toBeGreaterThan(0.55);
      const c = nav.nearest[nav.cell(x, z)]!; expect(Math.hypot(nav.at(c % nav.n) - x, nav.at(Math.floor(c / nav.n)) - z)).toBeLessThan(1.6); expect(s.distance(...(foe as [number, number]))).toBeGreaterThan(0.3);
      const last = steps.at(-1)!; expect(Math.hypot(last.x - x, last.z - z)).toBeLessThan(2.1); for (const [a, b] of others) expect(Math.hypot(a - x, b - z), `${t}`).toBeGreaterThan(3);
    }
  });
  it('celui qui attend dort trop loin du sentier pour se lever sur un passant', () => { for (const { from, to } of PISTES) expect(Math.hypot(from[0] - to[0], from[1] - to[1])).toBeGreaterThan(GUET.wake + 2); });
  it('un pied traîne si et seulement si quelqu’un attend ; jamais avant la première nuit tenue', () => {
    for (const t of TURNS) { const p = pisteOf(t, 3); expect(p.steps.some((s) => s.drag)).toBe(p.lame); expect(pisteOf(t, 0).lame).toBe(false); expect(pisteOf(t, 3)).toEqual(p); if (t) expect(p.at).not.toEqual(pisteOf(t - 1, 3).at); }
    const lame = TURNS.filter((t) => pisteOf(t, 3).lame).length; expect(lame).toBeGreaterThan(15); expect(lame).toBeLessThan(42);
  });
  it('gardée, la cache rend plus', () => { const sum = (t: number): number => Object.values(pisteOf(t, 3).got).reduce((a, b) => a + b, 0); for (const t of TURNS) expect(sum(t)).toBe(pisteOf(t, 3).lame ? 6 : 3); });
});

function trip(turn: number, won = 0) {
  const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), shown = new Map<RoadSpot, At | null>(), laid: (readonly TrailStep[])[] = [];
  const level = { ...flatLevel(), id: 'chemin' as LevelId, interactables: [] as Interactable[], road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; (p.village as { turn: number }).turn = turn; p.comeHome(); ctx.bus.on('road:trail', (e) => { laid.push(e.steps); });
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: () => undefined }); life.enter(null, 'village'); return { ctx, p, shown, laid, life };
}
describe('la cache', () => {
  it('se vide une fois par tour ; les pas restent, et s’effacent quand on quitte le chemin', () => {
    const j = trip(0), w = pisteOf(0, 0); expect(j.shown.get('butin:cache')).toEqual(w.at); expect(j.laid[0]![0]!.x).toBeCloseTo(w.steps[0]!.x + ORIGIN.chemin[0], 6);
    j.life.use('butin:cache'); j.life.use('butin:cache'); expect(j.p.profile.matter).toMatchObject(w.got); expect(Object.values(j.p.profile.matter).reduce((a, b) => a + b, 0)).toBe(3); expect(j.shown.get('butin:cache')).toBeNull();
    j.life.leave(); expect(j.laid.at(-1)).toEqual([]); j.life.enter(null, 'forge'); expect(j.shown.get('butin:cache')).toBeNull(); expect(j.laid.at(-1)).toHaveLength(w.steps.length);
  });
});
describe('les empreintes de la piste', () => {
  it('attendent sans se combler, ne sont jamais chassées par celles du héros, et un pied qui traîne creuse plus long', () => {
    const { ctx } = fakeWorld(); ctx.level().surfaceAt = () => 'snow'; const kit = new FxKit(ctx), t = new Tracks(kit), turn = TURNS.find((k) => pisteOf(k, 3).lame)!, { steps } = pisteOf(turn, 3); kit.forward.set(0, 0, -1);
    t.trail(steps); t.update(0); expect(t.waiting).toBe(steps.length); expect(t.mesh.visible).toBe(true); const m = t.mesh.instanceMatrix.array, long = (i: number): number => Math.hypot(m[i * 16 + 4]!, m[i * 16 + 5]!, m[i * 16 + 6]!); expect(long(0)).toBeGreaterThan(long(1) * 2);
    const before = Array.from(m.slice(0, steps.length * 16)); for (let i = 0; i < 700; i++) { ctx.player().position.z = -i; t.step(); } t.update(500); expect(Array.from(m.slice(0, steps.length * 16))).toEqual(before); expect(t.mesh.geometry.getAttribute('aMark').getY(0)).toBeGreaterThan(1e6);
    t.trail([]); expect(t.waiting).toBe(0); expect(long(0)).toBe(0);
  });
});
