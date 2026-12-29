/** La relève : qui attend sur le chemin, ce qu'il montre, et comment on passe d'un héros à l'autre. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ArmId, HeroId, LevelId, RoadSpot } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { PLACES } from '../src/game/curios';
import { dailyPlan } from '../src/game/daily';
import { LODES, PACKS } from '../src/game/matter';
import { PLI_IDS, PLIS } from '../src/game/pli';
import { createGameProgress } from '../src/game/progress';
import { cleanRelay, RELAY, relayOf, SHOWN, VOICES } from '../src/game/releve';
import { createRoadLife, SPOTS } from '../src/game/road';
import { BLADES } from '../src/game/road/armes';
import { PLACES_OF } from '../src/game/road/mathurin';
import { TALES } from '../src/game/road/recits';
import { RELAY_AT } from '../src/game/road/releve';
import { ROWS } from '../src/game/road/restes';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const TURN = RELAY.at + RELAY.every;
function trip(pli = true) {
  const { ctx } = fakeWorld(), said: Said[] = [], shown: [RoadSpot, At | null, unknown][] = [], level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: At | null, which?: ArmId | HeroId) => { shown.push([id, at, which]); } } };
  ctx.level = () => level; ctx.won = () => 2; const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number }; p.profile.nightsWon = 2; p.setHero('brenna');
  p.village.road.turn = v.turn = TURN; p.profile.held = { brenna: 20, oric: RELAY.waves }; if (pli) p.profile.plis.oric = { n: { bourrade: 60 }, on: 'bourrade' };
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); }, swap: (who, _at, then) => { expect(p.handOver()).toBe(who); then([1, 2]); } });
  const enter = (): void => { life.enter(NIGHTS[2]!, 'village'); }, talk = (): Said => { life.use('passant:releve'); return said.at(-1)!; }, seen = () => shown.filter(([id]) => id === 'passant:releve').at(-1)!;
  return { p, v, enter, talk, seen, said, life };
}

describe('qui attend', () => {
  it('un héros déjà mené, un tour sur trois, jamais celui que l’on mène', () => {
    const held = { brenna: 30, oric: 12, sifa: 9, ilse: 10 }, met = Array.from({ length: 12 }, (_, t) => relayOf({ held }, undefined, t, 'brenna'));
    expect(met.filter(Boolean)).toHaveLength(4); expect(new Set(met)).toEqual(new Set([null, 'oric', 'ilse'])); expect(relayOf({ held: { brenna: 99 } }, undefined, RELAY.at, 'brenna')).toBeNull();
  });
  it('ni avant la première nuit, ni en expédition, ni une fois la nuit passée', () => {
    const t = trip(); expect(t.p.relay).toBe('oric'); expect(t.p.pair.map((r) => r.hero)).toEqual(['oric', 'brenna']); t.p.profile.nightsWon = 0; expect(t.p.relay).toBeNull(); t.p.profile.nightsWon = 2;
    t.v.turn++; expect(t.p.relay).toBeNull(); expect(t.p.pair).toHaveLength(2); t.v.turn--; t.p.startRun('brenna', undefined, true); expect(t.p.relay).toBeNull(); expect(t.p.pair).toEqual([]);
  });
});

describe('sur le chemin', () => {
  it('il se tient là, se présente, puis montre son pli pour une nuit', () => {
    const t = trip(); t.enter(); expect(t.seen()).toEqual(['passant:releve', RELAY_AT, 'oric']); expect(t.talk()).toEqual({ speaker: 'Oric', text: VOICES.oric.meet });
    const s = t.talk(); expect(s.choices).toHaveLength(3); expect(s.text).toContain(PLIS.bourrade.text); expect(s.text).toContain(PLIS.bourrade.cost); s.onChoice!(2); expect(t.p.stats().pli).toBeUndefined();
    s.onChoice!(0); expect(t.said.at(-1)!.text).toBe(SHOWN.bourrade); expect(t.p.stats().pli).toBe('bourrade'); expect(t.p.borrowed).toBe('bourrade'); expect(t.talk().choices).toHaveLength(2);
    t.p.startRun('brenna'); expect(t.p.stats().pli).toBe('bourrade'); t.p.endRun(true, 3); t.p.comeHome(); expect(t.p.stats().pli).toBeUndefined();
  });
  it('le défi du jour ignore le prêt', () => { const t = trip(); t.enter(); t.talk(); t.talk().onChoice!(0); t.p.startRun('brenna', dailyPlan(1)); expect(t.p.borrowed).toBeNull(); });
  it('sans pli, ou avec le même, il n’a rien à montrer', () => {
    const a = trip(false); a.enter(); a.talk(); expect(a.talk().choices).toHaveLength(2); const b = trip(); b.p.profile.plis.brenna = { n: { bourrade: 60 }, on: 'bourrade' }; b.enter(); b.talk(); expect(b.talk().choices).toHaveLength(2);
  });
  it('il prend la suite, et l’on peut revenir en arrière', () => {
    const t = trip(); t.enter(); t.talk(); t.talk().onChoice!(1); expect(t.p.profile.hero).toBe('oric'); expect(t.p.stats().hero).toBe('oric'); expect(t.p.stats().pli).toBe('bourrade'); expect(t.seen()).toEqual(['passant:releve', [1, 2], 'brenna']);
    const s = t.talk(); expect(s.speaker).toBe('Brenna'); expect(s.choices).toHaveLength(2); s.onChoice!(0); expect(t.p.profile.hero).toBe('brenna'); expect(t.p.relay).toBe('oric');
  });
  it('choisir au village celui qui attendait vide le chemin', () => { const t = trip(); t.enter(); t.talk(); t.talk().onChoice!(1); t.p.setHero('brenna'); expect(t.p.relay).toBeNull(); t.enter(); expect(t.seen()[1]).toBeNull(); });
  it('sa place : au sol, hors des murs, à l’écart des autres', () => {
    const s = road.solids(); s.seal(); const [x, z] = RELAY_AT, p = new THREE.Vector3(x, 0, z); s.push(p, 0.45); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.02);
    for (const [a, b] of [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...SPOTS.mark, ...Object.values(PLACES_OF), TALES.hurt, TALES.guard, TALES.mask, ...TALES.cairns, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat(), ...Object.values(ROWS).flat()]) expect(Math.hypot(a - x, b - z), `${a},${b}`).toBeGreaterThan(2.6);
  });
});

describe('mémoire et textes', () => {
  it('se relit, et ce qui n’a pas de sens s’oublie', () => {
    const ok = { turn: 4, who: 'sifa', lent: 'coup', to: 'brenna' }; expect(cleanRelay(ok)).toEqual(ok); expect(cleanRelay({ turn: 4, who: 'sifa', lent: 'autre' })).toEqual({ turn: 4, who: 'sifa' });
    for (const v of [null, 3, {}, { turn: -1, who: 'sifa' }, { turn: 2, who: 'maud' }]) expect(cleanRelay(v)).toBeUndefined();
  });
  it('ni chiffre, ni tiret long, ni apostrophe droite', () => { for (const k of [...Object.values(VOICES).flatMap((o) => Object.values(o) as string[]), ...PLI_IDS.map((i) => SHOWN[i])]) expect(k).not.toMatch(/[\d—–']/); });
});
