/** Le contrat de la route : butin et sauvegarde, pièces du décor que l'on frappe, et la vie du chemin. */
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import { EventBus } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { Ctx, HeroId, Level, PlayerSystem, Strikeable } from '../src/core/types';
import { Band } from '../src/game/band';
import { cleanSave, defaultProfile, defaultSettings, defaultVillage, loadSave, SAVE_KEY } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import type { RoadHost } from '../src/game/road';
import type { GameHost } from '../src/modes/mode';
import { createPlayer } from '../src/player';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const life = vi.hoisted(() => ({ awake: false, host: null as unknown, enter: vi.fn(), step: vi.fn(), use: vi.fn(), spared: vi.fn(), leave: vi.fn() }));
vi.mock('../src/game/road', () => ({ createRoadLife: (h: unknown) => { life.host = h; return life; } }));

const book = (save?: object) => { const store = new MemoryStore(); if (save) store.setItem(SAVE_KEY, JSON.stringify(save)); const { ctx } = fakeWorld(), p = new ProgressImpl(ctx, store); return { ctx, store, p }; };

describe('butin de la route', () => {
  it('une bourse par retour au village, seize or au plus, versés et sauvegardés aussitôt', () => {
    const { ctx, store, p } = book(), said = vi.fn(); ctx.bus.on('road:loot', said);
    expect(p.looted('bourse')).toBe(false); expect(p.takeLoot('bourse', 40)).toEqual({ gold: 16, shards: 0 }); expect(p.profile.gold).toBe(16); expect(loadSave(store).profile.gold).toBe(16);
    expect(p.looted('bourse')).toBe(true); expect(p.takeLoot('bourse', 10)).toEqual({ gold: 0, shards: 0 }); expect(said).toHaveBeenCalledTimes(1);
    // Une nuit de plus sans rentrer : rien. De retour au village, une autre ; y repasser sans s'être battu, non.
    p.village.turn++; expect(p.looted('bourse')).toBe(true); expect(p.takeLoot('bourse', 8).gold).toBe(0); p.comeHome(); expect(p.looted('bourse')).toBe(false); expect(p.takeLoot('bourse', 8)).toEqual({ gold: 8, shards: 0 }); expect(p.profile.gold).toBe(24); p.comeHome(); expect(p.looted('bourse')).toBe(true);
  });
  it('un jeton par arène, une seule fois par partie, même relue', () => {
    const { store, p } = book(); expect(p.takeLoot('jeton:neige', 0, 1)).toEqual({ gold: 0, shards: 1 }); p.village.turn += 3; p.comeHome(); p.takeLoot('bourse', 8);
    const again = new ProgressImpl(fakeWorld().ctx, store); expect(again.looted('jeton:neige')).toBe(true); expect(again.takeLoot('jeton:neige', 0, 1).shards).toBe(0); expect(again.profile.shards).toBe(1); expect(again.takeLoot('jeton:sape', 0, 1).shards).toBe(1);
  });
  it('une partie d’avant la route se charge sans rien perdre ; une route abîmée est nettoyée', () => {
    // La forme exacte qu'écrivait la version d'avant : tout, sauf `road`.
    const { road, ...village } = { ...defaultVillage(), turn: 12, hour: 17.5, sky: 4, risen: 3, freeChests: 1, marbles: [0, 2], used: ['puits'] }, profile = { ...defaultProfile(), gold: 340, hero: 'oric', nightsWon: 3, shards: 9, best: { 1: 190, 2: 240, 3: 260 }, held: { oric: 18 }, gear: ['gants_suie'], equipped: { mains: 'gants_suie' }, foes: { rodeur: { slain: 80, learned: true } }, seenGuide: true };
    const got = cleanSave(JSON.parse(JSON.stringify({ ...profile, village }))); expect(got.profile).toEqual(profile); expect(got.village).toEqual({ ...village, road: { turn: 0, taken: [], gold: 0 } }); expect(road.taken).toEqual([]);
    const { p } = book({ ...profile, village }); expect(p.takeLoot('bourse', 10).gold).toBe(10); expect(p.profile.gold).toBe(350);
    const odd = cleanSave({ village: { road: { turn: -4, gold: 900, taken: ['bourse', 'bourse', 7, 'a b', 'x'.repeat(40), 'jeton:neige', ...Array.from({ length: 60 }, (_, i) => `k${i}`)] } } }).village.road;
    expect(odd).toMatchObject({ turn: 0, gold: 16 }); expect(odd.taken).toHaveLength(32); expect(odd.taken.slice(0, 3)).toEqual(['bourse', 'jeton:neige', 'k0']);
    // La promesse de Hughes : facultative, bornée, et rien d'autre qu'un côté et un tour.
    const vow = (hughes: unknown) => cleanSave({ village: { road: { hughes } } }).village.road.hughes;
    expect(vow({ side: 1 })).toEqual({ side: 1 }); expect(vow({ side: 0, turn: 1e12, x: 1 })).toEqual({ side: 0, turn: 1e6 }); for (const v of [undefined, null, 1, { side: 2 }, { side: '0' }]) expect(vow(v)).toBeUndefined();
    expect(cleanSave({ village: { road: 'x' } }).village.road).toEqual({ turn: 0, taken: [], gold: 0 });
  });
});

describe('pièces du décor', () => {
  let win: EventTarget, clock = 0;
  class Mouse extends Event { button: number; movementX = 0; movementY = 0; constructor(t: string, o: { button: number }) { super(t, { cancelable: true }); this.button = o.button; } }
  beforeAll(() => { vi.spyOn(performance, 'now').mockImplementation(() => clock * 1000); });
  beforeEach(() => { win = new EventTarget(); vi.stubGlobal('window', win); });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  /** Un vrai héros face au nord ; un geste, puis deux secondes. */
  const swing = (hero: HeroId, target: Partial<Strikeable> & { at: THREE.Vector3 }, o: { foe?: [number, number]; blind?: boolean } = {}): ReturnType<typeof vi.fn> => {
    const struck = vi.fn(), foes: FakeFoe[] = [], bus = new EventBus(), level = { ...flatLevel(40), targets: [{ id: 't', radius: 0.6, enabled: true, struck, ...target }], lineOfSight: () => !o.blind } as Level; let player: PlayerSystem, progress: ProgressImpl;
    if (o.foe) foes.push(new FakeFoe(bus, ...o.foe));
    const ctx: Ctx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), bus, assets: new AssetLibrary(), settings: defaultSettings(), level: () => level, player: () => player, foes: () => ({ list: foes, aliveCount: () => foes.length, near: () => foes }) as unknown as ReturnType<Ctx['foes']>, stats: () => progress.stats(), rng: mulberry32(3) };
    progress = new ProgressImpl(ctx, new MemoryStore()); progress.setHero(hero); player = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); player.setHero(hero); player.setCombat(true); player.teleport(new THREE.Vector3(), 0); player.setControl(true);
    const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { clock += 1 / 60; player.update(1 / 60, clock); } };
    run(1); win.dispatchEvent(new Mouse('mousedown', { button: 0 })); run(hero === 'sifa' ? 1.2 : 0.05); win.dispatchEvent(new Mouse('mouseup', { button: 0 })); run(2); player.dispose(); return struck;
  };
  it('un coup d’épée en touche une à portée, dans l’axe, en vue, une seule fois', () => {
    expect(swing('brenna', { at: new THREE.Vector3(0, 1.2, -2) })).toHaveBeenCalledTimes(1);
    for (const [why, t, o] of [['trop loin', { at: new THREE.Vector3(0, 1.2, -6) }, {}], ['dans le dos', { at: new THREE.Vector3(0, 1.2, 2) }, {}], ['éteinte', { at: new THREE.Vector3(0, 1.2, -2), enabled: false }, {}], ['cachée', { at: new THREE.Vector3(0, 1.2, -2) }, { blind: true }]] as const) expect(swing('brenna', t, o), why).not.toHaveBeenCalled();
  });
  it('un Sourd touché prend le coup pour lui', () => { expect(swing('brenna', { at: new THREE.Vector3(0, 1.2, -2.2) }, { foe: [0, -1.6] })).not.toHaveBeenCalled(); });
  it('une flèche l’actionne à douze mètres au plus', () => {
    expect(swing('sifa', { at: new THREE.Vector3(0, 1.6, -10), radius: 1 })).toHaveBeenCalledTimes(1); expect(swing('sifa', { at: new THREE.Vector3(0, 1.6, -13), radius: 1 })).not.toHaveBeenCalled(); expect(swing('sifa', { at: new THREE.Vector3(5, 1.6, -10), radius: 1 })).not.toHaveBeenCalled();
  });
});

describe('mode route', () => {
  const setup = async (id: Level['id'] = 'chemin') => {
    const { RoadMode } = await import('../src/modes/road'); Object.values(life).forEach((f) => { if (typeof f === 'function') (f as ReturnType<typeof vi.fn>).mockClear(); }); life.awake = false;
    const { ctx } = fakeWorld(), level = { ...flatLevel(), id } as Level, player = Object.assign(ctx.player(), { setCombat: vi.fn(), renew: vi.fn() }); ctx.level = () => level;
    const crowd = { list: [] as unknown[], update: vi.fn() }, band = { ready: true, foes: crowd, quiet: vi.fn(), tidy: vi.fn() }, go = vi.fn(async () => true), show = vi.fn(), release = vi.fn(), fade = vi.fn();
    const host = { ctx, overlay: { fade }, phase: 'loading', band, ui: { screen: 'play', show, road: vi.fn() }, lock: { release }, trek: { goal: null, fought: true, dawned: false, specAt: () => null }, go, slip: vi.fn(), closePanel: vi.fn(), progress: {} };
    return { mode: new RoadMode(host as unknown as GameHost), host, band, crowd, player, go, show, release, fade, ctx };
  };
  it('le chemin fait vivre la route ; une arène au calme, non', async () => {
    const a = await setup(); a.mode.enter({ from: 'village' }); a.mode.step(0.1, 0); expect(life.enter).toHaveBeenCalledWith(null, 'village'); expect(life.step).toHaveBeenCalledTimes(1);
    a.ctx.bus.emit('interact:use', { id: 'passant:hughes' }); a.ctx.bus.emit('interact:use', { id: 'butin:bourse' }); a.ctx.bus.emit('interact:use', { id: 'puits' }); expect(life.use.mock.calls).toEqual([['passant:hughes'], ['butin:bourse']]);
    a.mode.leave(); expect(life.leave).toHaveBeenCalledTimes(1); expect(a.band.tidy).toHaveBeenCalled();
    const b = await setup('neige'); b.mode.enter({ from: 'chemin' }); b.mode.step(0.1, 0); b.mode.leave(); expect(life.enter).not.toHaveBeenCalled(); expect(life.step).not.toHaveBeenCalled(); expect(life.leave).not.toHaveBeenCalled();
  });
  it('un Sourd éveillé fait sortir l’arme, et ne laisse rien', async () => {
    const a = await setup(); a.mode.enter({ from: 'village' }); a.player.setCombat.mockClear(); a.crowd.list.push({}); expect(a.mode.foes).toBe(a.crowd);
    a.mode.step(0.1, 0); expect(a.band.quiet).toHaveBeenLastCalledWith(true); expect(a.crowd.update).toHaveBeenCalledTimes(1); expect(a.player.setCombat).not.toHaveBeenCalled();
    life.awake = true; a.mode.step(0.1, 0); a.mode.step(0.1, 0); expect(a.player.setCombat.mock.calls).toEqual([[true, true]]); life.awake = false; a.mode.step(0.1, 0); expect(a.player.setCombat).toHaveBeenLastCalledWith(false, true);
    a.band.ready = false; expect(a.mode.foes.list).toEqual([]); expect((life.host as RoadHost).band()).toBeNull();
  });
  it('tomber en route : on se relève au même endroit, une seule fois, jamais transporté ailleurs', async () => {
    const a = await setup(), at = a.player.position.set(12, 0, -80).clone(), teleport = vi.fn(); Object.assign(a.player, { teleport }); a.mode.enter({ from: 'village' }); a.ctx.bus.emit('player:death', { by: 'rodeur' }); for (let i = 0; i < 20; i++) a.mode.step(0.1, 0); expect(a.fade).not.toHaveBeenCalled(); expect(life.spared).not.toHaveBeenCalled();
    for (let i = 0; i < 40; i++) a.mode.step(0.1, 0); expect(a.fade.mock.calls).toEqual([[true], [false]]); expect(a.band.tidy).toHaveBeenCalledTimes(1); expect(life.spared).toHaveBeenCalledTimes(1); expect(a.player.renew).toHaveBeenCalledTimes(1); expect(teleport.mock.calls.map(([p]) => (p as THREE.Vector3).toArray())).toEqual([at.toArray()]); expect(a.go).not.toHaveBeenCalled();
  });
  it('un Sourd éveillé fige la route derrière tout écran ; au calme, elle continue ; dans une arène, rien ne menace', async () => {
    const a = await setup(), panels = ['dialog', 'gear', 'journal', 'carnet', 'faits', 'maitrise']; a.mode.enter({ from: 'village' }); expect(panels.every((s) => a.mode.live.has(s))).toBe(true); expect(a.mode.live.has('pause')).toBe(false);
    life.awake = true; expect(panels.filter((s) => a.mode.live.has(s))).toEqual([]); expect(a.mode.live.has('play')).toBe(true); a.mode.leave(); expect(a.mode.live.has('journal')).toBe(true);
  });
  it('un dialogue s’ouvre en rendant la souris', async () => { const a = await setup(), d = { speaker: 'Hughes', text: 'Bon.' }; (life.host as RoadHost).open(d); expect(a.show).toHaveBeenCalledWith('dialog', d); expect(a.release).toHaveBeenCalled(); });
  it('en route, un Sourd abattu ne laisse ni or ni renommée ; la nuit suivante, si', () => {
    const { ctx } = fakeWorld(), xp = vi.fn(), band = new Band(ctx, { addXp: xp, arm: () => undefined, run: {} } as never); band.prepare(['rodeur']); expect(band.ready).toBe(true); const slay = (): void => { const f = new FakeFoe(ctx.bus, 1, 0, 1); ctx.bus.emit('foe:death', { foe: f, point: f.position }); for (let i = 0; i < 300; i++) band.pickups!.update(1 / 60, i / 60); };
    band.quiet(true); slay(); expect(xp).not.toHaveBeenCalled(); band.tidy(); slay(); expect(xp).toHaveBeenCalled(); band.release(); expect(band.ready).toBe(false);
  });
  it('ceux de la route viennent avec le chemin : l’arène voisine s’en va sans les emporter', () => {
    const { ctx } = fakeWorld(), band = new Band(ctx, { addXp: () => undefined, arm: () => undefined, run: {} } as never), at = new THREE.Vector3(3, 0, 0); band.scout(['rodeur', 'piocheur']); expect(band.ready).toBe(true);
    const u = band.foes.spawn('rodeur', at); band.prepare(['rodeur']); band.release(); expect(u.alive).toBe(true); expect(band.foes.list).toContain(u); expect(band.ready).toBe(true);
    band.recall(); expect(u.alive).toBe(false); expect(band.foes.list).toHaveLength(0); expect(band.ready).toBe(false);
    // L'arène où l'on se bat garde les siens quand le chemin s'en va.
    band.scout(['rodeur']); band.prepare(['rodeur']); const v = band.foes.spawn('rodeur', at); band.recall(); expect(v.alive).toBe(true); band.release(); expect(v.alive).toBe(false);
  });
});
