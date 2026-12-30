/** Suie : il s'attache aux caresses, suit une fois, apprend une seule chose. Et il court vraiment. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { LevelId, RoadDog, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import type { Band } from '../src/game/band';
import { CROW } from '../src/game/corneille';
import { PLACES } from '../src/game/curios';
import { LAMPS_FROM } from '../src/game/lampes';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { BLADES } from '../src/game/road/armes';
import { NEST_AT } from '../src/game/road/corneille';
import { CONTE_AT } from '../src/game/road/hiver';
import { FOOT, POSTS } from '../src/game/road/lampes';
import { TALES } from '../src/game/road/recits';
import { SIGNS } from '../src/game/road/signes';
import { COLLAR, cleanSuie, FLAIRS, flairOf, pat, PATS, SUIE, suieDue, suieLine } from '../src/game/suie';
import { cleanTale } from '../src/game/tale';
import { DOG, HEEL } from '../src/game/road/suie';
import * as road from '../src/world/chemin/plan';
import { Suie } from '../src/world/voyageurs/suie';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

type At = readonly [number, number];
interface Said { text: string; choices?: string[]; onChoice?: (i: number) => void }
const [OX, OZ] = ORIGIN.chemin, DT = 1 / 60;
/** Une partie où ni la corneille ni les lampes ne passent d'abord. */
function trip(did?: 0 | 1 | 2, pats = PATS) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, unknown>(), said: Said[] = [], notes: string[] = [], went: string[] = [];
  // Un chien qui arrive aussitôt : seul le fil de la quête est jugé ici.
  const dog = { at: new THREE.Vector3(), there: true, here: false as boolean, put(at: At | null) { dog.here = !!at; if (at) dog.at.set(at[0] + OX, 0, at[1] + OZ); }, go(what: string, at?: At) { went.push(what); if (at) dog.at.set(at[0] + OX, 0, at[1] + OZ); } } satisfies RoadDog & { here: boolean };
  const level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: unknown) => { shown.set(id, at); }, dog } };
  ctx.level = () => level; ctx.won = () => p.profile.nightsWon; ctx.bus.on('village:note', (e) => { notes.push(e.line); });
  const p = createGameProgress(ctx, new MemoryStore()), t = p.village.tale; p.profile.nightsWon = 2; t.corneille = { did: 0, turn: 0 }; t.lampes = { did: 0, turn: 0 }; if (pats) t.suie = { pats, turn: 0, ...(did !== undefined && { did }) };
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() });
  const enter = (out = true): void => { hero.position.set(OX + 7, 0, OZ + 38); life.enter(out ? NIGHTS[2]! : null, out ? 'village' : 'forge'); life.step(DT, 0); };
  const stand = (x: number, z: number, s = 0.2): void => { hero.position.set(OX + x, 0, OZ + z); for (let i = 0; i < s * 60; i++) life.step(DT, 0); };
  return { ctx, p, life, hero, foes, dog, said, notes, went, enter, stand, sees: (id: string) => !!shown.get(id as RoadSpot), suie: () => p.village.tale.suie };
}

describe('Suie s’attache', () => {
  it('une caresse comptée par retour ; la dernière se remarque', () => {
    const a = pat(undefined, 3)!; expect(a).toEqual({ next: { pats: 1, turn: 3 }, won: false }); expect(pat(a.next, 3)).toBeNull(); const b = pat(a.next, 4)!; expect(b).toEqual({ next: { pats: PATS, turn: 4 }, won: true }); expect(pat(b.next, 5)).toBeNull();
    expect([suieDue(undefined, 3), suieDue(a.next, 3), suieDue(b.next, 0), suieDue(b.next, 1), suieDue({ ...b.next, did: 2 }, 3)]).toEqual([false, false, false, true, false]);
  });
  it('sans caresses, il reste au village ; et jamais le jour d’une autre surprise', () => {
    const a = trip(undefined, 1); a.enter(); expect(a.dog.here).toBe(false); const b = trip(); b.enter(false); expect(b.dog.here).toBe(false); b.enter(); expect(b.dog.here).toBe(true);
    const c = trip(); delete c.p.village.tale.corneille; c.p.profile.nightsWon = 3; c.enter(); expect(c.dog.here).toBe(false); c.stand(-1.6, 10); expect(c.notes).toContain(CROW.far);
    const d = trip(); delete d.p.village.tale.lampes; d.p.profile.nightsWon = LAMPS_FROM; d.enter(); expect(d.dog.here).toBe(false);
  });
  it('il se lève, fait un bout de chemin, puis demande ; attendre ne ferme rien', () => {
    const t = trip(); t.enter(); expect(t.went).toEqual([]); t.stand(HEEL[0] - 2, HEEL[1] + 2); expect(t.went).toEqual(['suit']); expect(t.notes).toContain(SUIE.comeLine); t.life.use('butin:suie'); expect(t.said).toHaveLength(0); expect(t.sees('butin:suie')).toBe(false);
    t.stand(4, 24 - DOG.walk); expect(t.sees('butin:suie')).toBe(true); expect(t.notes).toContain(SUIE.waitLine); t.life.use('butin:suie'); expect(t.said.at(-1)!.choices).toEqual([...SUIE.choices]); t.said.at(-1)!.onChoice!(3); expect(t.suie()!.did).toBeUndefined();
    t.life.leave(); t.enter(); expect(t.dog.here).toBe(true); expect(t.sees('butin:suie')).toBe(false);
  });
  it('renvoyé : deux éclats une seule fois, et il ne suit plus', () => {
    const t = trip(), { shards } = t.p.profile; t.enter(); t.stand(...HEEL); t.stand(4, 10); t.life.use('butin:suie'); const { onChoice } = t.said.at(-1)!; onChoice!(2); onChoice!(0); expect(t.suie()!.did).toBe(2); expect(t.p.profile.shards).toBe(shards + COLLAR); expect(t.went.at(-1)).toBe('assis'); expect(t.sees('butin:suie')).toBe(false); t.stand(0, 0); t.life.leave(); t.enter(); expect(t.dog.here).toBe(false);
  });
});

describe('ce qu’il a appris', () => {
  it('il cherche : une trouvaille par tour, à l’aller ou au retour, qu’il faut aller prendre', () => {
    const t = trip(0), { at, what, n } = flairOf(t.p.roadFate), id = `butin:flair:${what}` as RoadSpot, had = t.p.profile.matter[what]; t.enter(); expect(t.dog.here).toBe(true); expect(t.went).toEqual(['suit']); t.stand(at[0], at[1] + DOG.smell - 1); expect(t.went.at(-1)).toBe('creuse'); expect(t.notes).toContain(SUIE.foundLine); expect(t.sees(id)).toBe(false);
    t.stand(at[0], at[1] + DOG.lose + 1); expect(t.went.at(-1)).toBe('suit'); t.stand(at[0], at[1] + 3, DOG.dig + 0.3); expect(t.sees(id)).toBe(true); expect(t.went.at(-1)).toBe('assis'); t.life.use(id); t.life.use(id); expect(t.p.profile.matter[what]).toBe(had + n); expect(t.sees(id)).toBe(false); expect(t.went.at(-1)).toBe('suit');
    t.life.leave(); t.enter(false); t.stand(at[0], at[1], DOG.dig + 1); expect(t.sees(id)).toBe(false);
  });
  /** Un Sourd endormi, et le héros à cette distance, immobile ou marchant. */
  const sleep = (did: 0 | 1 | undefined, d: number, speed = 0) => { const t = trip(did, did === undefined ? 0 : PATS); t.p.village.road.turn = 0; t.enter(); t.stand(0, -20, 0.5); const u = t.foes.list[0]!; const x = u.position.x - Math.sign(u.position.x - OX) * d; t.hero.velocity.set(speed, 0, 0); t.dog.at.set(x, 0, u.position.z); t.stand(x - OX, u.position.z - OZ, 0.8); return { ...t, u }; };
  it('ses pattes, ou son grondement, changent le sommeil des Sourds ; sans lui, rien', () => {
    expect(sleep(undefined, 2).life.awake).toBe(false); expect(sleep(0, 2).life.awake).toBe(true); expect(sleep(0, 4).life.awake).toBe(false); expect(sleep(1, 7).life.awake).toBe(true); expect(sleep(1, 10).life.awake).toBe(false); expect(sleep(0, 7, 3).life.awake).toBe(true);
    const g = sleep(1, 10); expect(g.notes).toContain(SUIE.growlLine); g.life.leave(); expect(g.notes.filter((l) => l === SUIE.growlLine)).toHaveLength(1);
  });
  it('il garde : il en tient un, souffle, puis recommence', () => {
    const t = sleep(1, 5); expect(t.went).toContain('tient'); expect(t.notes).toContain(SUIE.holdLine); expect(t.foes.list.some((f) => (f as FoeUnit).state === 'stagger')).toBe(true); t.went.length = 0; for (let i = 0; i < DOG.hold * 60 + 5; i++) t.life.step(DT, 0); expect(t.went.at(-1)).toBe('suit'); t.went.length = 0;
    for (let i = 0; i < DOG.rest * 60 - 60; i++) t.life.step(DT, 0); expect(t.went).toEqual([]); for (let i = 0; i < 120; i++) t.life.step(DT, 0); expect(t.went).toContain('tient');
  });
  it('le journal et la sauvegarde s’en souviennent ; ce qui n’a pas de sens s’oublie', () => {
    const t = trip(1); expect(t.p.tale().find((l) => l.title === SUIE.title)!.text).toBe(SUIE.told[1]); expect(suieLine({ pats: 1, turn: 2 })).toBeNull(); expect(cleanTale({ suie: { pats: 2, turn: 4, did: 0 } }).suie).toEqual({ pats: 2, turn: 4, did: 0 }); expect(cleanSuie({ pats: 1, turn: 0, did: 7 })).toEqual({ pats: 1, turn: 0 });
    for (const v of [null, 3, {}, { pats: 0, turn: 1 }, { pats: 9, turn: 1 }, { pats: 1, turn: -1 }, { pats: 1.5, turn: 1 }]) expect(cleanSuie(v)).toBeNull(); expect('suie' in cleanTale({ suie: 1 })).toBe(false);
  });
  it('où il gratte : hors des murs, dans la neige, à l’écart du reste', () => {
    const s = road.solids(); s.seal(); for (const [x, z] of FLAIRS) {
      const p = new THREE.Vector3(x, 0, z); s.push(p, 0.8); expect(Math.hypot(p.x - x, p.z - z), `${x},${z}`).toBeLessThan(0.02); expect(road.surfaceAt(x, z), `${x},${z}`).toBe('snow');
      for (const [a, b] of [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...TOKENS, ...POSTS, FOOT, TALES.hurt, TALES.guard, TALES.mask, ...TALES.cairns, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat(), ...Object.values(SIGNS), CONTE_AT, NEST_AT]) expect(Math.hypot(a - x, b - z), `${x},${z} ${a},${b}`).toBeGreaterThan(4);
    }
    const p = new THREE.Vector3(HEEL[0], 0, HEEL[1]); s.push(p, 0.4); expect(Math.hypot(p.x - HEEL[0], p.z - HEEL[1])).toBeLessThan(0.02);
  });
});

describe('son corps', () => {
  async function body() {
    const { ctx } = fakeWorld(); await realModels(ctx, ['a_chien']); const level = flatLevel(400); ctx.level = () => level; const hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() }), g = new THREE.Group(), dog = new Suie(ctx, g, [OX, OZ]); hero.position.set(OX, 0, OZ); let leap = 0;
    const run = (s: number, vx = 0, vz = 0): void => { hero.velocity.set(vx, 0, vz); for (let i = 0; i < s * 60; i++) { hero.position.x += vx * DT; hero.position.z += vz * DT; const { x, z } = dog.at; dog.update(DT); leap = Math.max(leap, Math.hypot(dog.at.x - x, dog.at.z - z)); } };
    return { dog, hero, run, root: g.children[0]!, leap: () => leap, gap: () => Math.hypot(dog.at.x - hero.position.x, dog.at.z - hero.position.z) };
  }
  it('absent, il ne fait rien ; posé, il attend assis', async () => { const b = await body(); b.run(1, 3); expect(b.root.visible).toBe(false); b.dog.put([4, 0]); expect(b.root.visible).toBe(true); expect(b.dog.there).toBe(true); const x = b.dog.at.x; b.run(1); expect(b.dog.at.x).toBeCloseTo(x); });
  it('il passe devant qui marche, tient la course, et ne se téléporte jamais', async () => {
    const b = await body(); b.dog.put([-2, 1]); b.dog.go('suit'); b.run(4, 0, -4.3); expect(b.dog.at.z).toBeLessThan(b.hero.position.z - 1); expect(b.gap()).toBeLessThan(5); b.run(4, 6.6, 0); expect(b.dog.at.x).toBeGreaterThan(b.hero.position.x); expect(b.gap()).toBeLessThan(5.5); expect(b.leap()).toBeLessThan(8.2 / 60);
    b.run(3); const { x, z } = b.dog.at; expect(b.gap()).toBeGreaterThan(2); expect(b.gap()).toBeLessThan(4.8); b.run(2); expect(Math.hypot(b.dog.at.x - x, b.dog.at.z - z)).toBeLessThan(0.05);
  });
  it('envoyé quelque part, il y va, dit qu’il y est, et reste au bord', async () => {
    const b = await body(); b.dog.put([0, 2]); b.dog.go('creuse', [9, 2]); expect(b.dog.there).toBe(false); b.run(5); expect(b.dog.there).toBe(true); const d = Math.hypot(b.dog.at.x - OX - 9, b.dog.at.z - OZ - 2); expect(d).toBeGreaterThan(0.3); expect(d).toBeLessThan(1.1);
    b.dog.go('tient', [b.dog.at.x - OX, b.dog.at.z - OZ + 0.1]); b.run(1); expect(b.leap()).toBeLessThan(8.2 / 60); b.dog.go('tient', [9, 2]); b.run(1); expect(Math.hypot(b.dog.at.x - OX - 9, b.dog.at.z - OZ - 2)).toBeGreaterThan(0.6);
    b.dog.go('assis'); const { x } = b.dog.at; b.run(1); expect(b.dog.at.x).toBeCloseTo(x, 1); expect(b.dog.there).toBe(true);
  });
});
