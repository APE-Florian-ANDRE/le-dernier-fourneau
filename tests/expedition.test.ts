/** L'expédition : trois feux, une seule partie. L'or des feux tenus est à l'abri ; les blessures suivent. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';
import type { Level, NightSpec } from '../src/core/types';
import { NIGHTS } from '../src/foes/nights';
import { HALT_SCRAP, HALTS, haltTitle, TRIP, tripOf, tripStops } from '../src/game/expedition';
import { cleanSave, loadSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import type { GameHost } from '../src/modes/mode';
import { createPlayer } from '../src/player';

vi.mock('../src/game/road', () => ({ createRoadLife: () => ({ awake: false, host: null, enter: vi.fn(), step: vi.fn(), use: vi.fn(), spared: vi.fn(), leave: vi.fn() }) }));
beforeAll(() => { vi.stubGlobal('window', new EventTarget()); });
afterAll(() => { vi.unstubAllGlobals(); });
const setup = (won = 4) => { const { ctx } = fakeWorld(), store = new MemoryStore(), p = new ProgressImpl(ctx, store); p.profile.nightsWon = won; return { ctx, store, p }; };
const legs = (s: NightSpec): NightSpec[] => { const l: NightSpec[] = []; for (let k: NightSpec | null = s; k; k = k.leg!.next) l.push(k); return l; };

describe('le trajet', () => {
  it('trois lieux différents et déjà connus, la Fondeuse au dernier, toujours plus durs ; il change avec les tours', () => {
    const seen = new Set<string>();
    for (const won of [4, 5]) for (let turn = 0; turn < 40; turn++) {
      const l = legs(tripOf(NIGHTS, turn, won)); expect(l).toHaveLength(TRIP.legs); expect(l.map((k) => k.index)).toEqual(tripStops(turn, won)); expect(new Set(l.map((k) => k.place)).size).toBe(3);
      l.forEach((k, i) => { expect(k.index).toBeLessThanOrEqual(won); expect(k.boss).toBe(i === 2 ? TRIP.chief : undefined); expect(k.waves).toHaveLength(i === 2 ? TRIP.last : TRIP.waves); expect(k.leg).toMatchObject({ n: i, of: 3 }); if (i) expect(k.hardness).toBeGreaterThan(l[i - 1]!.hardness); });
      seen.add(l.map((k) => k.index).join());
    }
    expect(seen.size).toBeGreaterThan(5); expect(tripOf(NIGHTS, 7, 5)).toEqual(tripOf(NIGHTS, 7, 5)); expect(NIGHTS.every((n) => !n.leg)).toBe(true);
  });
  it('ouverte à la quatrième nuit tenue ; un ancien fichier se charge', () => {
    const { p } = setup(3); expect(p.outing()).toBeNull(); p.profile.nightsWon = 4; expect(p.outing()).toMatchObject({ stops: tripStops(p.village.turn, 4), time: 0, gold: 200, shards: 5 });
    expect(cleanSave({ profile: {} }).profile.bestTrip).toBe(0); expect(haltTitle(1)).not.toBe(haltTitle(2));
  });
});

describe('les comptes', () => {
  it('un feu tenu met l’or à l’abri, garde cartes et niveau, et attend le suivant', () => {
    const { p, store } = setup(), turn = p.village.turn; p.startRun('brenna', undefined, true); expect(p.mods().food).toBeCloseTo(TRIP.food); p.addXp(400); p.pick(p.draw()[0]!);
    const { level } = p.run, held = JSON.stringify([p.run.weapons, p.run.gifts]); p.holdLeg(); expect(p.inRun).toBe(false); expect(p.trip).toMatchObject({ held: 1, shards: TRIP.shards[0] }); expect(p.profile.gold).toBeGreaterThanOrEqual(TRIP.gold[0]); expect(loadSave(store).profile.gold).toBe(p.profile.gold);
    expect(p.village.turn).toBe(turn); expect(p.resumeRun()).toBe(true); expect(p.resumeRun()).toBe(false); expect(p.run.level).toBe(level); expect(JSON.stringify([p.run.weapons, p.run.gifts])).toBe(held);
  });
  it('menée au bout : tout est payé une fois, le temps est noté, et aucune nuit n’est comptée', () => {
    const { p } = setup(); p.startRun('brenna', undefined, true); p.holdLeg(); p.resumeRun(); p.holdLeg(); p.resumeRun(); p.holdLeg(); expect(p.trip!.held).toBe(2);
    p.run.time = 500; const r = p.endRun(true, TRIP.code); expect(r).toMatchObject({ won: true, trip: { held: 3, of: 3 }, shards: 5 }); expect(p.profile.gold).toBe(r.gold); expect(p.profile.shards).toBe(5); expect(r.gold).toBeGreaterThanOrEqual(200);
    expect(p.profile.nightsWon).toBe(4); expect(p.profile.best).toEqual({}); expect(p.profile.bestTrip).toBe(500); expect(p.trip).toBeNull();
  });
  it('tomber au deuxième feu, ou rentrer en chemin : ce qui était tenu reste acquis, rien de plus', () => {
    const a = setup().p; a.startRun('brenna', undefined, true); a.holdLeg(); const { gold, shards } = a.profile; a.resumeRun(); const r = a.endRun(false, TRIP.code); expect(r).toMatchObject({ won: false, trip: { held: 1, of: 3 } }); expect(a.profile.gold).toBe(r.gold); expect(gold).toBeLessThanOrEqual(r.gold); expect(a.profile.shards).toBe(shards); expect(a.profile.bestTrip).toBe(0);
    const b = setup().p; b.startRun('brenna', undefined, true); b.holdLeg(); const paid = b.profile.gold; b.comeHome(); expect(b.trip).toBeNull(); expect(b.inRun).toBe(false); expect(b.profile.gold).toBe(paid); expect(b.resumeRun()).toBe(false); b.comeHome(); expect(b.profile.gold).toBe(paid);
  });
  it('les gestes répétés donnent leurs cartes au feu suivant, une seule fois ; la fouille, de la matière', () => {
    const { ctx, p } = setup(), up = vi.fn(); ctx.bus.on('level:up', up); p.startRun('brenna', undefined, true); p.holdLeg(); p.study(); expect(up).not.toHaveBeenCalled(); p.resumeRun(); expect(up).toHaveBeenCalledTimes(TRIP.cards); p.holdLeg(); p.resumeRun(); expect(up).toHaveBeenCalledTimes(TRIP.cards);
    p.scavenge(HALT_SCRAP); expect(p.profile.matter).toEqual(HALT_SCRAP);
  });
});

it('le héros : renouvelé avec ses blessures, il garde sa vie et retrouve son souffle', () => {
  const { ctx, foes } = fakeWorld(); foes.push(new FakeFoe(ctx.bus, 30, 30)); const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); hero.update(1 / 60, 0); const full = hero.hp; hero.hp = 20; hero.stamina = 5; hero.renew(true); hero.update(1 / 60, 0.1); expect(hero.hp).toBeLessThan(25); expect(hero.stamina).toBeGreaterThan(20); hero.renew(); hero.update(1 / 60, 0.2); expect(hero.hp).toBe(full); hero.dispose();
});

it('la halte : trois choix, un seul effet chacun, et l’on repart blessé', async () => {
  const { RoadMode } = await import('../src/modes/road'), { ctx } = fakeWorld(), level = { ...flatLevel(), id: 'neige' } as Level, renew = vi.fn(), heal = vi.fn(), show = vi.fn(), study = vi.fn(), scavenge = vi.fn(), note = vi.fn(); Object.assign(ctx.player(), { setCombat: vi.fn(), renew, heal }); ctx.level = () => level; ctx.bus.on('village:note', note);
  const host = { ctx, overlay: { fade: vi.fn() }, phase: 'night', band: null, ui: { screen: 'play', show, road: vi.fn() }, lock: { release: vi.fn() }, trek: { goal: null, fought: true, dawned: false, specAt: () => null }, progress: { trip: { held: 1 }, stats: () => ({ maxHp: 100 }), study, scavenge } };
  const next = tripOf(NIGHTS, 3, 5).leg!.next!; new RoadMode(host as unknown as GameHost).enter({ from: null, halt: next }); expect(renew).toHaveBeenCalledWith(true);
  const d = show.mock.calls.find((c) => c[0] === 'dialog')![1] as { must: boolean; speaker: string; choices: string[]; onChoice(i: number): void }; expect(d).toMatchObject({ must: true, speaker: haltTitle(1) }); expect(d.choices).toEqual(HALTS.map((h) => h.choice));
  d.onChoice(0); expect(heal).toHaveBeenCalledWith(65); expect(study).not.toHaveBeenCalled(); d.onChoice(1); expect(study).toHaveBeenCalledTimes(1); d.onChoice(2); expect(scavenge).toHaveBeenCalledWith(HALT_SCRAP); expect(heal).toHaveBeenCalledTimes(1); expect(note.mock.calls[0]![0]).toMatchObject({ title: next.name });
});
