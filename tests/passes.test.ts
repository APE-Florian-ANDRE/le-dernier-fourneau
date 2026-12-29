/** La compétence d'un autre : qui la montre, ce qu'elle ferme, et ce qu'elle fait dans d'autres mains. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroId, HeroStats, LevelId, Profile, RoadSpot } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { canTwin, passOf, pickArt, pickTwin, twinOf, unpicked, wornArts } from '../src/game/arts';
import { HERO_BASE } from '../src/game/balance';
import { cleanPasses, flipPass, GIVERS, learntPass, PASS, PASS_WAVES, passFrom, PASSES, takePass } from '../src/game/passes';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { RELAY } from '../src/game/releve';
import { createRoadLife } from '../src/game/road';
import { voieState } from '../src/game/voies';
import { createPlayer } from '../src/player';
import { HAUL, SKILL } from '../src/player/tuning';
import { ViewModel } from '../src/player/viewmodel';
import { HEROES, skillName } from '../src/ui/names';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const IDS: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
type Book = Pick<Profile, 'held' | 'arts' | 'twin' | 'learned' | 'voies' | 'passes'>;
const book = (held: Profile['held'], arts: Profile['arts'] = {}): Book => ({ held, arts, twin: {}, learned: {}, voies: {}, passes: {} });

describe('qui la montre', () => {
  it('un héros mené assez loin, à un élève qui a tous ses paliers', () => {
    const p = book({ brenna: 26, oric: PASS_WAVES }); expect(passFrom(p, 'oric', 'brenna')).toBe('oric'); expect(passFrom(p, 'brenna', 'brenna')).toBeNull(); expect(passFrom(p, 'brenna', 'oric')).toBeNull();
    p.held.oric = PASS_WAVES - 1; expect(passFrom(p, 'oric', 'brenna')).toBeNull(); p.held.oric = 99; p.held.brenna = 25; expect(passFrom(p, 'oric', 'brenna')).toBeNull();
  });
  it('la volée reste à l’arc ; on n’en apprend qu’une ; on ne repasse pas celle d’un autre', () => {
    const p = book({ brenna: 99, oric: 99, sifa: 99, ilse: 99 }); expect(passFrom(p, 'sifa', 'oric')).toBeNull(); expect(GIVERS).not.toContain('sifa');
    expect(takePass(p, 'ilse', 'brenna')).toBe(true); expect(takePass(p, 'oric', 'brenna')).toBe(false); expect(passFrom(p, 'brenna', 'oric')).toBeNull(); flipPass(p, 'brenna'); expect(passFrom(p, 'brenna', 'oric')).toBe('brenna');
  });
  it('son nom et son effet sont ceux de l’écran des héros', () => {
    for (const g of GIVERS) { const h = HEROES.find((x) => x.id === g)!; expect([PASSES[g].name, PASSES[g].text]).toEqual([h.skill, h.skillText]); expect(PASSES[g].done).not.toMatch(/[\d—–']/); }
  });
});
describe('ce qu’elle ferme', () => {
  it('le dernier palier et le palier doublé, le temps qu’on s’en sert', () => {
    const p = book({ brenna: 99, oric: 99 }, { brenna: ['renvoi', 'ronde', 'defi'] }); expect(wornArts(p, 'brenna')).toEqual(['renvoi', 'ronde', 'defi']); takePass(p, 'oric', 'brenna');
    expect(wornArts(p, 'brenna')).toEqual(['renvoi', 'ronde']); expect(unpicked(p, 'brenna')).toBe(0); expect(pickArt(p, 'brenna', 'serment')).toBe(false); expect(canTwin(p, 'brenna')).toBe(true); expect(pickTwin(p, 'brenna', 1)).toBe(false);
    flipPass(p, 'brenna'); expect(passOf(p, 'brenna')).toBeNull(); expect(learntPass(p, 'brenna')).toMatchObject({ by: 'oric', on: false }); expect(wornArts(p, 'brenna')).toEqual(['renvoi', 'ronde', 'defi']);
    pickTwin(p, 'brenna', 1); expect(twinOf(p, 'brenna')).toBe(1); flipPass(p, 'brenna'); expect(twinOf(p, 'brenna')).toBeNull(); expect(flipPass(p, 'oric')).toBe(false);
  });
  it('sans sa chaîne, la voie du Halage dort', () => {
    const p = book({ ilse: 99, oric: 99 }, { ilse: ['herisson', 'talon', 'treuil'] }); p.voies.ilse = { open: ['haleuse'], worn: 'haleuse' }; expect(voieState(p, 'ilse', 1)).toBe('portee'); takePass(p, 'oric', 'ilse'); expect(voieState(p, 'ilse', 1)).toBe('endormie');
  });
});
describe('sur le chemin', () => {
  interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
  function trip(waves = 26) {
    const { ctx } = fakeWorld(), said: Said[] = [], store = new MemoryStore(), level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: () => undefined } }; ctx.level = () => level; ctx.won = () => 2;
    const p = createGameProgress(ctx, store), v = p.village as { turn: number }; p.profile.nightsWon = 2; p.setHero('brenna'); p.village.road.turn = v.turn = RELAY.at + RELAY.every; p.profile.held = { brenna: waves, oric: PASS_WAVES };
    const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); } }); life.enter(NIGHTS[2]!, 'village'); const talk = (): Said => { life.use('passant:releve' as RoadSpot); return said.at(-1)!; }; talk(); return { p, store, said, talk, v };
  }
  it('on lit le prix, on peut attendre, puis elle se porte et se retire dans la maîtrise', () => {
    const t = trip(), s = t.talk(), i = s.choices!.indexOf(PASS.ask); expect(i).toBeGreaterThanOrEqual(0); s.onChoice!(i); const ask = t.said.at(-1)!; for (const k of [PASSES.oric.name, ...PASS.rule]) expect(ask.text).toContain(k);
    ask.onChoice!(1); expect(t.p.profile.passes).toEqual({}); ask.onChoice!(0); expect(t.said.at(-1)!.text).toBe(PASSES.oric.done); expect(t.p.stats().skill).toBe('oric'); expect(t.p.stats().skillCooldown).toBe(HERO_BASE.oric.skillCooldown); expect(skillName(t.p.stats())).toBe('Coup d’enclume');
    expect(loadSave(t.store).profile.passes).toEqual({ brenna: { by: 'oric', on: true } }); expect(t.talk().choices).not.toContain(PASS.ask);
    expect(t.p.flipPass('brenna')).toBe(true); expect(t.p.stats().skill).toBeUndefined(); expect(t.p.stats().skillCooldown).toBe(HERO_BASE.brenna.skillCooldown); t.p.startRun('brenna'); expect(t.p.flipPass('brenna')).toBe(false);
  });
  it('trop neuf, on ne la propose pas ; hors du chemin, on n’apprend rien', () => { expect(trip(25).talk().choices).not.toContain(PASS.ask); const t = trip(); t.v.turn++; expect(t.p.takePass()).toBe(false); });
});
describe('dans d’autres mains', () => {
  const win = new EventTarget(), key = (on: boolean): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code: 'KeyE' })); };
  beforeAll(() => { vi.stubGlobal('window', win); }); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const cast = (id: HeroId, skill: HeroId, z: number) => {
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], skill, skillCooldown: HERO_BASE[skill].skillCooldown } as HeroStats, names: string[] = []; ctx.stats = () => st; ctx.bus.on('player:skill', (e) => names.push(e.name));
    const f = new FakeFoe(ctx.bus, 0, -z, 1e5); foes.push(f); const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); let t = 0; const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
    const arts: string[] = []; ctx.bus.on('player:art', (e) => arts.push(e.id)); run(0.05); key(true); run(0.1); const waiting = hero.skill.cooldown, active = hero.skill.active; run(1.6); key(false); hero.dispose(); return { f, arts, names, waiting, active };
  };
  it('le cri, l’onde et la chaîne partent quelle que soit l’arme, avec l’attente de leur maître', () => {
    for (const id of IDS) for (const by of GIVERS) {
      if (by === id) continue; const r = cast(id, by, by === 'ilse' ? 6 : 3), what = `${id} ${by}`; expect(r.names, what).toEqual([SKILL.names[by]]); expect(r.waiting, what).toBeGreaterThan(HERO_BASE[by].skillCooldown - 0.3);
      if (by === 'brenna') expect(r.active, what).toBeGreaterThan(5); else expect(r.f.hits.length, what).toBeGreaterThan(0);
    }
  });
  it('sans la lance, la prise ouvre une riposte et tient plus longtemps ; à la lance, rien ne change', () => {
    expect(PASSES.ilse.more).toBeTruthy(); const own = cast('ilse', 'ilse', 6), lent = cast('brenna', 'ilse', 6); expect(own.arts).not.toContain('haleuse'); expect(own.f.hits[0]!.stagger).toBe(HAUL.stagger); expect(lent.arts).toContain('haleuse'); expect(lent.f.hits[0]!.stagger).toBe(HAUL.lent.stagger);
  });
  it('la chaîne part d’une main pour chacun', () => {
    const fist = vi.spyOn(ViewModel.prototype, 'fist'); for (const id of ['brenna', 'oric', 'sifa'] as const) { fist.mockClear(); cast(id, 'ilse', 6); expect(fist.mock.calls.length, id).toBeGreaterThan(0); for (const [v] of fist.mock.calls) expect(Number.isFinite((v as THREE.Vector3).x)).toBe(true); }
  });
});
it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
  expect(cleanPasses({ brenna: { by: 'ilse', on: false } }, IDS)).toEqual({ brenna: { by: 'ilse', on: false } }); expect(cleanPasses({ oric: { by: 'brenna' } }, IDS)).toEqual({ oric: { by: 'brenna', on: true } });
  for (const v of [null, 3, 'x', { brenna: 2 }, { brenna: { by: 'brenna' } }, { brenna: { by: 'sifa' } }, { maud: { by: 'oric' } }]) expect(cleanPasses(v, IDS)).toEqual({});
  const s = cleanSave({ version: 1, passes: { sifa: { by: 'oric', on: true } } }).profile; expect(s.passes).toEqual({ sifa: { by: 'oric', on: true } }); expect(cleanSave(JSON.parse(JSON.stringify(s))).profile).toEqual(s);
});
