/** Machine à états du jeu : rendu, interface, son et souris remplacés ; héros, Sourds et progression réels. */
import { NIGHTS } from '../src/foes/nights';
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameActions, Screen, Ui } from '../src/core/types';
import type { Game } from '../src/game/game';
import { flatLevel } from './aide';

const h = vi.hoisted(() => ({
  actions: null as unknown, screen: 'title', data: undefined as unknown, moods: [] as string[], levels: [] as string[], disposed: [] as string[],
  lock: { ready: true, ignored: false, lost: () => undefined as void, request: vi.fn(), release: vi.fn(), insist: vi.fn() }, prompt: vi.fn(), announce: vi.fn(),
}));
vi.mock('../src/world', () => ({
  createRenderer: () => ({ renderer: { domElement: new EventTarget(), compileAsync: async () => undefined, renderLists: { dispose: () => undefined } }, render: () => undefined, resize: () => undefined, applySettings: () => undefined }),
  createLevel: async (id: 'forge' | 'village') => { h.levels.push(id); return { ...flatLevel(), id, dispose: () => h.disposed.push(id) }; },
}));
vi.mock('../src/fx', () => ({ createFx: () => ({ update: () => undefined, clear: () => undefined }) }));
vi.mock('../src/audio', () => ({ createAudio: () => ({ unlock: () => undefined, setMood: (m: string) => h.moods.push(m), update: () => undefined, applySettings: () => undefined }) }));
vi.mock('../src/ui', () => ({
  createUi: (_r: unknown, _c: unknown, _p: unknown, actions: GameActions): Ui => {
    h.actions = actions;
    return { show: (s: Screen, d?: unknown) => { h.screen = s; h.data = d; }, get screen() { return h.screen as Screen; }, setLoading: () => undefined, update: () => undefined };
  },
}));
vi.mock('../src/game/overlay', () => ({ Overlay: class { fade(): void {} prompt = h.prompt; announce = h.announce; hush(): void {} update(): void {} }, showFailure: (m: string, e: unknown) => { throw new Error(m, { cause: e }); } }));
vi.mock('../src/game/pointer', () => ({ PointerLock: class { constructor(_e: unknown, lost: () => void) { h.lock.lost = lost; return h.lock; } } }));

let game: Game; const act = (): GameActions => h.actions as GameActions;
const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) game.advance(1 / 60, false); };
const killAll = (): void => { for (const f of [...game.ctx.foes().list]) f.takeHit({ amount: 1e6, dir: 'up', kind: 'heavy', source: 'hero', point: new THREE.Vector3(), push: new THREE.Vector3(1, 0, 0) }); };
const hurt = (n: number): void => { game.ctx.player().receiveHit({ amount: n, dir: 'up', kind: 'area', from: new THREE.Vector3(0, 0, 2), sourceId: -1, unblockable: true }); };

beforeAll(() => {
  const t = new EventTarget();
  vi.stubGlobal('window', t); vi.stubGlobal('addEventListener', t.addEventListener.bind(t)); vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(THREE.ObjectLoader.prototype, 'load').mockImplementation(() => undefined);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
beforeEach(async () => {
  h.lock.ready = true; h.levels.length = h.disposed.length = h.moods.length = 0; h.announce.mockClear();
  const { AssetLibrary } = await import('../src/core/assets'); vi.spyOn(AssetLibrary.prototype, 'preload').mockResolvedValue(undefined);
  const { Game: G } = await import('../src/game/game');
  game = new G(new EventTarget() as unknown as HTMLElement, {} as HTMLElement); game.seed(7);
  await game.boot();
});

describe('machine à états', () => {
  it('titre → héros → village → nuit, en libérant chaque lieu', async () => {
    expect([game.phase, h.screen]).toEqual(['title', 'title']); expect(game.ctx.camera.parent).toBeNull(); run(1);
    act().newGame(); expect(h.screen).toBe('hero');
    act().chooseHero('oric'); await vi.waitFor(() => expect(game.phase).toBe('village')); expect(game.progress.profile.hero).toBe('oric'); expect(h.levels).toEqual(['village']);
    run(1); expect(h.screen).toBe('dialog'); act().closePanel(); expect(h.screen).toBe('play');
    game.ctx.bus.emit('interact:use', { id: 'maud' }); expect(h.screen).toBe('shop'); act().closePanel();
    game.ctx.bus.emit('interact:use', { id: 'portail' }); expect(h.screen).toBe('nights');
    await game.startNight(3); expect(game.phase).toBe('village');
    await game.startNight(1); expect([game.phase, h.screen]).toEqual(['night', 'play']); expect(h.disposed).toEqual(['village']); expect(game.ctx.player().hp).toBe(135);
    run(8); expect(game.ctx.foes().aliveCount()).toBeGreaterThan(0); expect(h.moods).toEqual(expect.arrayContaining(['calm', 'village', 'combat']));
    await game.toVillage(); expect(h.disposed).toEqual(['village', 'forge']); expect(game.ctx.foes().aliveCount()).toBe(0); expect(game.progress.inRun).toBe(false);
  });
  it('perte de la souris : pause, et rien n’avance avant la reprise', async () => {
    await game.startNight(1); run(9); h.lock.ready = false; h.lock.lost(); expect(h.screen).toBe('pause');
    const t = game.progress.run.time; run(1); expect(game.progress.run.time).toBe(t);
    act().resume(); expect(h.screen).toBe('play'); run(1); expect(game.progress.run.time).toBe(t); expect(h.prompt).toHaveBeenLastCalledWith(true);
    h.lock.ready = true; run(1); expect(game.progress.run.time).toBeGreaterThan(t); expect(h.prompt).toHaveBeenLastCalledWith(false);
  });
  it('montée de niveau : jeu figé, une carte par niveau', async () => {
    await game.startNight(1); run(1); game.progress.addXp(4 + 6); run(0.5); expect(h.screen).toBe('cards');
    const t = game.progress.run.time; run(1); expect(game.progress.run.time).toBe(t);
    for (let i = 0; i < 2; i++) { expect(h.screen).toBe('cards'); const c = (h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]; if (!c) throw new Error('main vide'); act().pick(c); }
    expect(h.screen).toBe('play'); run(1); expect(h.screen).toBe('play');
  });
  it('nuit 1 : « Encore debout » une fois, puis défaite et conseil', async () => {
    await game.startNight(1); run(1); hurt(999); expect(game.ctx.player().alive).toBe(false); run(2);
    expect(game.ctx.player().alive).toBe(true); expect(h.announce).toHaveBeenCalledOnce(); expect(game.ctx.player().hp).toBe(55); expect(h.screen).toBe('play');
    hurt(999); run(4); expect([game.phase, h.screen]).toEqual(['report', 'report']); expect(h.data).toMatchObject({ won: false, night: 1 }); expect((h.data as { hint: string }).hint).toBeTruthy();
    act().startNight(1); await vi.waitFor(() => expect(game.phase).toBe('night')); expect(game.ctx.player().hp).toBe(110);
  });
  it('tenir jusqu’à l’aube ouvre la nuit suivante', async () => {
    await game.startNight(1);
    for (let i = 0; i < 400 && h.screen !== 'report'; i++) { if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0] as Parameters<Game['pick']>[0]); run(0.5); killAll(); }
    expect(h.data).toMatchObject({ won: true, night: 1, record: true, kills: NIGHTS[0]!.waves.flatMap((w) => w.groups).reduce((n, x) => n + x.count, 0) }); expect(game.progress.profile.nightsWon).toBe(1); run(3); expect(h.moods.at(-1)).toBe('dawn');
    act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village')); await game.startNight(2); expect(game.phase).toBe('night');
    hurt(999); run(4); expect(h.screen).toBe('report');
  });
  it('window.__jeu : le robot joue une nuit entière par tick()', async () => {
    class Key extends Event { code: string; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
    class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
    vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse); h.lock.ready = false;
    (await import('../src/game/dev')).install(game); const jeu = window.__jeu; if (!jeu) throw new Error('__jeu absent');
    await jeu.startNight(2, 'brenna'); jeu.god(true); jeu.bot(true);
    expect(jeu.tick(20)).toMatchObject({ phase: 'night', lieu: 'forge', heros: 'brenna' }); expect(jeu['état'].temps).toBeGreaterThan(5);
    expect(jeu.tick(600)).toMatchObject({ phase: 'report', ecran: 'report', vivant: true }); expect(h.data).toMatchObject({ won: true, night: 2 });
    expect(game.progress.run.weapons.length + game.progress.run.gifts.length).toBeGreaterThan(1);
    await jeu.startNight(5); jeu.god(false); jeu.bot(false); jeu.tick(9); expect(jeu.killAll()).toBeGreaterThan(0); expect(jeu.etat.victimes).toBeGreaterThan(0);
  });
});
