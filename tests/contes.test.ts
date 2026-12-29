/** Une quête par hiver : l'objet au bord du chemin, la nuit, puis la réponse qui change la règle de l'hiver. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NEUTRAL } from '../src/core/mods';
import type { ArmId, HeroId, LevelId, RoadSpot } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { cleanConte, CONTE_GOAL, conteLine, CONTES, finOf } from '../src/game/contes';
import { PLACES } from '../src/game/curios';
import { dailyPlan } from '../src/game/daily';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { BLADES } from '../src/game/road/armes';
import { CONTE_AT } from '../src/game/road/hiver';
import { NEST_AT } from '../src/game/road/corneille';
import { POSTS } from '../src/game/road/lampes';
import { TALES } from '../src/game/road/recits';
import { RELAY_AT } from '../src/game/road/releve';
import { ROWS } from '../src/game/road/restes';
import { SIGNS } from '../src/game/road/signes';
import { SAISON_IDS, SAISONS, seasoned, type SaisonId } from '../src/game/saisons';
import { cleanTale } from '../src/game/tale';
import * as road from '../src/world/chemin/plan';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(id: SaisonId | null, won = 1) {
  const { ctx } = fakeWorld(), said: Said[] = [], notes: { title: string; line: string }[] = [], shown = new Map<RoadSpot, At | null>(), level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (s: RoadSpot, at: At | null, _w?: ArmId | HeroId) => { shown.set(s, at); } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e); }); const store = new MemoryStore(), p = createGameProgress(ctx, store); p.profile.nightsWon = won;
  p.village.winters.push({ hero: 'oric', name: 'forge', tale: {}, chosen: {}, vigil: 0 }); (p.village as { saison: SaisonId | null }).saison = id;
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); }, swap: () => undefined });
  return { ctx, p, life, said, notes, shown, store, last: () => said.at(-1)!, enter: () => { life.enter(NIGHTS[1]!, 'village'); }, spot: `butin:conte:${id}` as RoadSpot, tale: () => p.village.tale.conte };
}

describe('sur le chemin', () => {
  it('chaque hiver a son objet, et les autres ne se montrent pas', () => {
    for (const id of SAISON_IDS) { const t = trip(id); t.enter(); for (const o of SAISON_IDS) expect(t.shown.get(`butin:conte:${o}`), `${id} ${o}`).toEqual(o === id ? CONTE_AT : null); }
    const a = trip(null); a.enter(); const b = trip('gel', 0); b.enter(); for (const o of SAISON_IDS) { expect(a.shown.get(`butin:conte:${o}`)).toBeNull(); expect(b.shown.get(`butin:conte:${o}`)).toBeNull(); }
  });
  it('se promet, se tient en une nuit, puis se tranche une fois pour toutes', () => {
    for (const id of SAISON_IDS) for (const did of [0, 1] as const) {
      const t = trip(id), d = CONTES[id]; t.enter(); t.life.use(t.spot); expect(t.last().text).toBe(d.find); t.last().onChoice!(1); expect(t.tale()).toBeUndefined(); t.last().onChoice!(0); expect(t.tale()).toEqual({ step: 'promis' }); expect(t.p.tale()[0]).toMatchObject({ title: d.title, text: d.goalText, state: 'encours' });
      t.life.use(t.spot); expect(t.last().text).toContain(d.goalText); t.p.village.tale.conte = { step: 'tenu' }; t.life.use(t.spot); const ask = t.last(); expect(ask.text).toBe(d.back); ask.onChoice!(2); expect(t.tale()!.step).toBe('tenu');
      ask.onChoice!(did); ask.onChoice!(1 - did); expect(t.tale()).toEqual({ step: 'dit', did }); expect(t.last().text).toBe(d.answers[did].reply); expect(t.notes.at(-1)).toMatchObject({ title: SAISONS[id].name, line: d.answers[did].now });
      expect(t.p.saison()).toEqual({ name: SAISONS[id].name, text: d.answers[did].now }); expect(t.p.tale()[0]).toMatchObject({ text: d.answers[did].told, state: 'unique' });
      t.enter(); expect(t.shown.get(t.spot)).toEqual(d.answers[did].gone ? null : CONTE_AT); if (!d.answers[did].gone) { t.life.use(t.spot); expect(t.last().text).toBe(d.answers[did].seen); }
      expect(createGameProgress(fakeWorld().ctx, t.store).village.tale.conte).toEqual({ step: 'dit', did });
    }
  });
  it('la nuit la fait avancer, pas le défi du jour', () => {
    const t = trip('gel'), n = CONTES.gel.goal.n, kill = (): void => { for (let i = 0; i < n; i++) t.ctx.bus.emit('player:execute', { foe: new FakeFoe(t.ctx.bus, 0, 1), at: new THREE.Vector3() } as never); };
    t.p.village.tale.conte = { step: 'promis' }; t.p.startRun('brenna', dailyPlan(1)); kill(); t.p.endRun(true, 1); expect(t.tale()!.step).toBe('promis');
    t.p.startRun('brenna'); kill(); const r = t.p.endRun(true, 1); expect(t.tale()!.step).toBe('tenu'); expect(r.conte).toBe(CONTES.gel.title); expect(CONTE_GOAL).toBe('conte');
  });
  it('sa place : au sol, hors des murs, à l’écart de tout', () => {
    const s = road.solids(); s.seal(); const [x, z] = CONTE_AT, p = new THREE.Vector3(x, 0, z); s.push(p, 0.6); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.02);
    for (const [a, b] of [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...SPOTS.mark, ...TOKENS, ...POSTS, TALES.hurt, TALES.guard, TALES.mask, ...TALES.cairns, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat(), ...Object.values(ROWS).flat(), ...Object.values(SIGNS), RELAY_AT, NEST_AT]) expect(Math.hypot(a - x, b - z), `${a},${b}`).toBeGreaterThan(5);
  });
});

describe('les règles et les textes', () => {
  it('chaque fin déplace l’hiver, dans un sens à elle', () => {
    for (const id of SAISON_IDS) { if (id === 'blanc') continue; const base = seasoned(NEUTRAL, id), ends = CONTES[id].answers.map((a) => seasoned(NEUTRAL, id, a)); expect(ends[0]).not.toEqual(base); expect(ends[1]).not.toEqual(base); expect(ends[0]).not.toEqual(ends[1]); for (const e of ends) { expect(e.eliteChance).toBeGreaterThanOrEqual(0); expect(e.food).toBeLessThanOrEqual(1); expect(e.respite).toBeLessThanOrEqual(1); expect(e.foeSpeed).toBeGreaterThan(0.85); expect(e.count).toBeGreaterThan(0.8); } }
  });
  it('se relit, et ce qui n’a pas de sens s’oublie', () => {
    expect(cleanTale({ conte: { step: 'dit', did: 1 } }).conte).toEqual({ step: 'dit', did: 1 }); expect(cleanConte({ step: 'dit' })).toBeUndefined(); expect(cleanConte({ step: 'tenu', did: 1 })).toEqual({ step: 'tenu' }); expect(cleanConte(3)).toBeUndefined(); expect(conteLine(null, { step: 'promis' })).toBeNull(); expect(finOf('gel', { step: 'tenu' })).toBeNull();
  });
  it('ni chiffre dans les réponses, ni tiret long, ni apostrophe droite', () => { for (const d of Object.values(CONTES)) for (const k of [d.find, d.yes, d.brief, d.back, ...d.answers.flatMap((a) => [a.say, a.reply, a.seen, a.told, a.now])]) expect(k).not.toMatch(/[\d—–']/); });
});
