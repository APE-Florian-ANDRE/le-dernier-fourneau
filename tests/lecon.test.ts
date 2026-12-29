/** La leçon : un geste passe d'un héros à l'autre, une fois, pour toujours. */
import { describe, expect, it } from 'vitest';
import type { ArtId, HeroId, LevelId, Profile, RoadSpot } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { ARTS, pickArt, pickTwin, TWIN_WAVES, twinOf, unpicked, wornArts } from '../src/game/arts';
import { FROM, learn, LESSON_WAVES, lessonOf, offered, PASSED, TAUGHT, taught, teacherOf } from '../src/game/lecons';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { RELAY } from '../src/game/releve';
import { createRoadLife } from '../src/game/road';
import { leaning } from '../src/game/voies';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const HEROES = Object.keys(TAUGHT) as HeroId[];
const book = (held: Profile['held'], arts: Profile['arts']): Pick<Profile, 'held' | 'arts' | 'twin' | 'learned' | 'voies'> => ({ held, arts, twin: {}, learned: {}, voies: {} });
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(waves = LESSON_WAVES, art: ArtId = 'belier') {
  const { ctx } = fakeWorld(), said: Said[] = [], store = new MemoryStore(), level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: () => undefined } }; ctx.level = () => level; ctx.won = () => 2;
  const p = createGameProgress(ctx, store), v = p.village as { turn: number }; p.profile.nightsWon = 2; p.setHero('brenna'); p.village.road.turn = v.turn = RELAY.at + RELAY.every;
  p.profile.held = { brenna: waves, oric: RELAY.waves }; p.setArt('oric', art); p.setArt('brenna', 'renvoi');
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); } }); life.enter(NIGHTS[2]!, 'village');
  const talk = (): Said => { life.use('passant:releve' as RoadSpot); return said.at(-1)!; }; talk(); return { p, store, said, talk };
}

describe('ce qui s’enseigne', () => {
  it('le geste que l’autre porte, et rien d’autre', () => {
    const p = book({ brenna: 30, oric: 10 }, {}); expect(offered(p, 'oric', 'brenna')).toBeNull(); pickArt(p, 'oric', 'contrecoup'); expect(offered(p, 'oric', 'brenna')).toBe('contrecoup'); pickArt(p, 'oric', 'belier'); expect(offered(p, 'oric', 'brenna')).toBe('belier');
    expect(offered(p, 'brenna', 'brenna')).toBeNull(); p.held.brenna = LESSON_WAVES - 1; expect(offered(p, 'oric', 'brenna')).toBeNull();
  });
  it('un geste d’arc reste à l’arc, et un geste reçu ne se repasse pas', () => {
    const p = book({ brenna: 30, sifa: 30, oric: 30 }, { sifa: ['encoche'], brenna: ['percee'] }); expect(offered(p, 'sifa', 'oric')).toBeNull(); expect(learn(p, 'brenna', 'sifa', 'percee')).toBe(true); expect(offered(p, 'sifa', 'oric')).toBeNull();
  });
  it('chaque geste a un seul maître, au premier palier, et se dit sans arme', () => {
    const all = HEROES.flatMap((h) => TAUGHT[h]); expect(new Set(all).size).toBe(all.length);
    for (const h of HEROES) for (const id of TAUGHT[h]) { expect(ARTS[h][0].arts.some((a) => a.id === id)).toBe(true); expect(teacherOf(id)).toBe(h); expect(taught(id).text).not.toMatch(/bouclier|pointe|lame|hampe|arc /); }
    for (const t of [...Object.values(PASSED), ...Object.values(FROM)]) expect(t).not.toMatch(/[\d—–']/);
  });
});
describe('ce qu’elle change', () => {
  it('elle tient lieu de premier palier, et les deux gestes d’avant se ferment', () => {
    const p = book({ brenna: 99, oric: 10 }, { brenna: ['renvoi', 'ronde', 'defi'], oric: ['belier'] }); pickTwin(p, 'brenna', 0); expect(leaning(p, 'brenna', 0)).toBe(2);
    expect(learn(p, 'oric', 'brenna', 'contrecoup')).toBe(false); expect(learn(p, 'oric', 'brenna', 'belier')).toBe(true); expect(wornArts(p, 'brenna')).toEqual(['belier', 'ronde', 'defi']); expect(p.arts.brenna).toEqual(['ronde', 'defi']); expect(twinOf(p, 'brenna')).toBeNull();
    for (const id of ['renvoi', 'percee', 'belier'] as const) expect(pickArt(p, 'brenna', id)).toBe(false); expect(pickTwin(p, 'brenna', 0)).toBe(false); expect(p.held.brenna).toBeGreaterThan(TWIN_WAVES); expect(pickTwin(p, 'brenna', 1)).toBe(true); expect(wornArts(p, 'brenna')).toEqual(['belier', 'ronde', 'fente']);
    pickTwin(p, 'brenna', 1); expect(leaning(p, 'brenna', 0)).toBe(2); pickArt(p, 'brenna', 'ronde'); expect(unpicked(p, 'brenna')).toBe(1); expect(lessonOf(p, 'brenna')!.by).toBe('oric');
  });
  it('une seule fois par héros', () => { const p = book({ brenna: 30, oric: 10, ilse: 10 }, { oric: ['belier'], ilse: ['moulinet'] }); learn(p, 'oric', 'brenna', 'belier'); expect(offered(p, 'ilse', 'brenna')).toBeNull(); expect(learn(p, 'ilse', 'brenna', 'moulinet')).toBe(false); });
});
describe('sur le chemin', () => {
  it('on lit le prix, on peut attendre, puis c’est pour toujours', () => {
    const t = trip(), s = t.talk(), i = s.choices!.indexOf('Lui demander une leçon'); expect(i).toBeGreaterThanOrEqual(0); s.onChoice!(i); const ask = t.said.at(-1)!;
    for (const k of ['Bélier', taught('belier').cost, 'Renvoi, Percée', 'pas']) expect(ask.text).toContain(k); ask.onChoice!(1); expect(t.p.profile.learned).toEqual({}); ask.onChoice!(0); expect(t.said.at(-1)!.text).toBe(PASSED.oric);
    expect(t.p.stats().arts).toEqual(['belier']); expect(loadSave(t.store).profile.learned).toEqual({ brenna: 'belier' }); expect(loadSave(t.store).profile.arts.brenna).toEqual([]); expect(t.talk().choices).not.toContain('Lui demander une leçon');
  });
  it('trop neuf, on ne la propose pas ; hors du chemin, on n’apprend rien', () => {
    expect(trip(LESSON_WAVES - 1).talk().choices).not.toContain('Lui demander une leçon'); const t = trip(); (t.p.village as { turn: number }).turn++; expect(t.p.learn('belier')).toBe(false);
  });
});
it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
  const read = (learned: unknown, held: unknown = { oric: 40, sifa: 3 }): Profile['learned'] => cleanSave({ version: 1, held, arts: { oric: ['belier', 'fracas'] }, twin: { oric: 0 }, learned }).profile.learned;
  expect(read({ oric: 'bond' })).toEqual({ oric: 'bond' }); for (const v of [null, 3, { oric: 'belier' }, { oric: 'encoche' }, { oric: 'ronde' }, { oric: 7 }, { sifa: 'belier' }]) expect(read(v)).toEqual({});
  const s = cleanSave({ version: 1, held: { oric: 99 }, arts: { oric: ['belier', 'fracas'] }, twin: { oric: 0 }, learned: { oric: 'bond' } }).profile; expect(s.arts.oric).toEqual(['fracas']); expect(s.twin).toEqual({}); expect(cleanSave(JSON.parse(JSON.stringify(s))).profile).toEqual(s);
});
