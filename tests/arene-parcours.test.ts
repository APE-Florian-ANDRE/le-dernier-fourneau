/** Arène en ligne : attendre un voyage, renoncer, revanche refusée, panne pendant le bilan. Le lien est simulé, le jeu est le vrai. */
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DuelLink, DuelReport, NetState, ToClient, ToServer } from '../src/core/duel';
import type { GameActions, Screen, Ui } from '../src/core/types';
import type { Game } from '../src/game/game';
import { createUi } from '../src/ui';
import { flatLevel } from './aide';

const h = vi.hoisted(() => ({ actions: null as unknown, screen: 'title', data: undefined as unknown, links: [] as unknown[], mouse: [] as string[], lock: { ready: true, ignored: false, request: () => { h.mouse.push('prise'); }, release: () => { h.mouse.push('rendue'); }, insist: () => undefined } }));
vi.mock('../src/world', () => ({
  createRenderer: () => ({ renderer: { domElement: new EventTarget(), compileAsync: async () => undefined, getRenderTarget: () => null, setRenderTarget: () => undefined, renderLists: { dispose: () => undefined } }, render: () => undefined, resize: () => undefined, applySettings: () => undefined }),
  createLevel: async (id: 'arene' | 'village') => ({ ...flatLevel(9), id, spawn: { position: new THREE.Vector3(0, 0, 5), yaw: 0 } }),
}));
vi.mock('../src/fx', () => ({ createFx: () => ({ dress() {}, update: () => undefined, clear: () => undefined }) }));
vi.mock('../src/audio', () => ({ createAudio: () => ({ unlock: () => undefined, setMood: () => undefined, update: () => undefined, applySettings: () => undefined }) }));
vi.mock('../src/ui', () => ({
  createUi: (_r: unknown, _c: unknown, _p: unknown, actions: GameActions): Ui => {
    h.actions = actions;
    return { show: (s: Screen, d?: unknown) => { h.screen = s; h.data = d; }, get screen() { return h.screen as Screen; }, setLoading: () => undefined, update: () => undefined } as Ui;
  },
}));
vi.mock('../src/game/overlay', () => ({ Overlay: class { fade(): void {} prompt(): void {} announce(): void {} hush(): void {} update(): void {} }, showFailure: (m: string, e: unknown) => { throw new Error(m, { cause: e }); } }));
vi.mock('../src/game/pointer', () => ({ PointerLock: class { constructor() { return h.lock; } } }));
vi.mock('../src/net', () => ({ createLink: () => { const l = new Fake(); h.links.push(l); return l; } }));

class Fake implements DuelLink {
  state: NetState = 'connexion'; ping = 40; sent: ToServer[] = []; private ears = new Set<(m: ToClient) => void>(); private eyes = new Set<(s: NetState) => void>();
  send(m: ToServer): void { this.sent.push(m); } update(): void {} close(): void { this.go('ferme'); }
  on(f: (m: ToClient) => void): () => void { this.ears.add(f); return () => { this.ears.delete(f); }; } onState(f: (s: NetState) => void): () => void { this.eyes.add(f); return () => { this.eyes.delete(f); }; }
  go(s: NetState): void { if (this.state === s) return; this.state = s; for (const f of [...this.eyes]) f(s); } say(m: ToClient): void { for (const f of [...this.ears]) f(m); }
  has(k: ToServer['k']): number { return this.sent.filter((m) => m.k === k).length; }
  face(): void { this.go('duel'); this.say({ k: 'face', side: 0, hero: 'oric', name: 'Max' }); }
}

let game: Game, slow = 0;
const act = (): GameActions['arena'] => (h.actions as GameActions).arena, last = (): Fake => h.links.at(-1) as Fake, pause = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) game.advance(1 / 60, false); };
const until = (ok: () => boolean, max = 20): void => { for (let i = 0; i < max * 60 && !ok(); i++) game.advance(1 / 60, false); expect(ok()).toBe(true); };
const at = (s: string): Promise<void> => vi.waitFor(() => { expect(game.busy).toBe(false); expect(h.screen).toBe(s); }, { timeout: 3000 });
const call = async (code: string | null): Promise<Fake> => { const n = h.links.length; act().online(code); await vi.waitFor(() => expect(h.links.length).toBe(n + 1), { timeout: 3000 }); return last(); };
/** Un duel en ligne au premier compte. */
const meet = async (code: string | null = 'nouveau'): Promise<Fake> => { const l = await call(code); l.face(); await at('versus'); until(() => l.has('pret') === 1); l.say({ k: 'manche', round: 1, score: [0, 0], in: 0.1 }); until(() => !!game.duel!.opponent?.open); return l; };
const won = (l: Fake): void => { l.say({ k: 'fin_manche', winner: 0, score: [2, 0], why: 'ko' }); l.say({ k: 'fin', winner: 0, score: [2, 0], why: 'score' }); expect(h.screen).toBe('duel'); };

beforeAll(() => { vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('requestAnimationFrame', () => 0); vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(THREE.ObjectLoader.prototype, 'load').mockImplementation(() => undefined); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
beforeEach(async () => {
  const t = new EventTarget(); vi.stubGlobal('window', t); vi.stubGlobal('addEventListener', t.addEventListener.bind(t)); vi.stubGlobal('document', new EventTarget()); h.links.length = h.mouse.length = slow = 0;
  const { AssetLibrary } = await import('../src/core/assets'); vi.spyOn(AssetLibrary.prototype, 'preload').mockResolvedValue(undefined);
  const { Game: G } = await import('../src/game/game'); game = new G(new EventTarget() as unknown as HTMLElement, {} as HTMLElement, createUi); game.seed(7); await game.boot(); await game.toVillage();
  const { places } = game, load = places.load.bind(places); places.load = async (m, k) => { if (slow) await pause(slow); await load(m, k); };
  game.openArena(); await at('arena');
});

describe('de la demande au duel', () => {
  it('depuis la Fosse, attend le village avant d’appeler ; l’inconnu déjà là ne se perd pas', async () => {
    const l = await meet(null); l.go('ferme'); expect(h.screen).toBe('offline'); expect(h.data).toMatchObject({ why: 'coupure', code: null });
    slow = 300; act().online(null); await pause(100); expect(h.links).toHaveLength(1); expect(act().state().net).toBe('connexion');
    await vi.waitFor(() => expect(h.links).toHaveLength(2), { timeout: 3000 }); expect(game.phase).toBe('village'); expect(h.screen).toBe('arena'); last().face(); await at('versus'); expect(game.phase).toBe('duel'); expect(last().has('chercher')).toBe(1);
  });
  it('un départ reçu pendant un autre voyage attend son tour', async () => {
    const l = await call('nouveau'); slow = 200; void game.startNight(1); l.face(); await at('versus'); expect(game.phase).toBe('duel'); expect(l.state).toBe('duel');
  });
  it('annuler vaut jusqu’à l’entrée dans la Fosse : on raccroche et l’on revient au salon', async () => {
    const l = await call('nouveau'); slow = 200; l.face(); await pause(50); expect(game.busy).toBe(true); act().cancel(); expect(l.state).toBe('ferme'); expect(act().state()).toMatchObject({ net: 'ferme', code: null });
    await vi.waitFor(() => expect(game.phase).toBe('village'), { timeout: 3000 }); await at('arena'); expect(game.progress.profile.arena).toMatchObject({ won: 0, lost: 0 });
  });
  it('annuler pendant le retour au village n’appelle personne', async () => {
    const l = await meet(); l.go('ferme'); slow = 200; act().online('nouveau'); await pause(50); act().cancel(); await at('arena'); await pause(50); expect(h.links).toHaveLength(1); expect(act().state().net).toBe('ferme');
  });
  it('panne puis Réessayer : la même demande repart du salon', async () => {
    for (const code of ['nouveau', 'K7M2P', null]) { const l = await call(code); l.go('ferme'); expect(h.screen).toBe('offline'); expect(h.data).toMatchObject({ why: 'serveur', code }); (h.data as { retry(): void }).retry(); await at('arena'); expect(h.data).toEqual({ ask: { code } }); }
  });
  it('un refus reçu en voyage se dit à l’arrivée', async () => {
    const l = await call('K7M2P'); slow = 200; void game.go('village', false); l.say({ k: 'faute', why: 'salon_plein' }); expect(h.screen).not.toBe('offline'); await vi.waitFor(() => expect(h.data).toEqual({ fault: 'salon_plein' }), { timeout: 3000 }); expect(h.screen).toBe('arena');
  });
});

describe('après le duel', () => {
  it('revanche : la souris attend la nouvelle manche, et reste libre si l’autre s’en va', async () => {
    const l = await meet(); won(l); h.mouse.length = 0; act().rematch(); expect(l.has('revanche')).toBe(1); expect(h.mouse).toEqual([]);
    l.say({ k: 'manche', round: 1, score: [0, 0], in: 3 }); expect(h.mouse).toEqual(['prise']); expect(h.screen).toBe('play'); won(l);
    h.mouse.length = 0; act().rematch(); l.say({ k: 'absent', left: 0 }); expect(h.mouse).toEqual(['rendue']); expect(h.screen).toBe('duel'); expect((h.data as DuelReport).rematch).toBe(false);
  });
  it('liaison perdue entre la dernière manche et le bilan : le bilan vient quand même', async () => {
    const l = await meet(); l.say({ k: 'fin_manche', winner: 0, score: [2, 0], why: 'ko' }); run(1); expect(h.screen).toBe('play'); l.go('ferme'); expect(h.screen).toBe('duel'); expect(h.data).toMatchObject({ won: true, rematch: false }); expect(game.progress.profile.arena.won).toBe(1);
  });
  it('revanche contre un champion battu : un entraînement, sans compte', async () => {
    await game.startDuel('perrine'); const finish = (): void => { until(() => { const f = game.duel!.opponent; if (f?.open && f.alive) f.takeHit({ amount: 1e4, dir: 'left', kind: 'area', source: 'hero', point: new THREE.Vector3(), push: new THREE.Vector3(0, 0, -1) }); return game.phase === 'report'; }, 60); };
    finish(); const { arena } = game.progress.profile, before = { ...arena }; expect(before).toMatchObject({ won: 1, lost: 0 }); act().rematch(); finish(); expect(h.data).toMatchObject({ mode: 'entrainement', won: true }); expect(arena).toEqual(before);
  });
});

describe('pendant le duel', () => {
  it('en ligne, le temps ne ralentit pas ; l’arrêt sur image reste', async () => {
    const slowed = (): number => { game.warp.reset(); game.ctx.bus.emit('slowmo', { rate: 0.45, time: 0.5 }); let t = 0; for (let i = 0; i < 12; i++) t += game.warp.step(1 / 60); return t; };
    await meet(); expect(slowed()).toBeCloseTo(0.2); game.ctx.bus.emit('hitstop', { ms: 80 }); expect(game.warp.step(0.05)).toBeLessThan(0.01);
    act().leave(); await vi.waitFor(() => expect(game.phase).toBe('village')); await game.startDuel('perrine'); expect(slowed()).toBeLessThan(0.18);
  });
  it('un déséquilibre prend les ordres, pas le souffle', async () => {
    const l = await meet(), p = game.ctx.player(), daze = vi.spyOn(p as { daze(s: number): void }, 'daze'), pose = { t: 1, x: 0, y: 0, z: -2, yaw: Math.PI, pitch: 0, vx: 0, vz: 0, hp: 270, maxHp: 270, stamina: 100, anim: 'idle' as const, dir: 'left' as const, guard: false, draw: 0 }, had = p.stamina;
    l.say({ k: 'pose', p: { ...pose } }); l.say({ k: 'coup', h: { n: 1, amount: 0, dir: 'left', kind: 'area', from: [0, 0, 3], push: [0, 0, 2], stagger: 0.5 } }); for (let i = 1; i < 25 && !daze.mock.calls.length; i++) { l.say({ k: 'pose', p: { ...pose, t: 1 + i / 60 } }); run(1 / 60); }
    expect(daze).toHaveBeenCalledOnce(); expect(p.exhausted).toBe(false); expect(p.stamina).toBeGreaterThan(had - 10);
  });
});
