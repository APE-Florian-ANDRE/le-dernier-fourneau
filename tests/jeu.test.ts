/** Machine à états du jeu : rendu, interface, son et souris remplacés ; héros, Sourds et progression réels. */
import { NIGHTS, VIGIL_SPEC } from '../src/foes/nights';
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameActions, Screen, Ui } from '../src/core/types';
import type { Game } from '../src/game/game';
import { createUi } from '../src/ui';
import { CALLBACK, PACE } from '../src/foes/director';
import { nightShards, vigilGold, vigilShards } from '../src/game/challenge';
import { NEUTRAL } from '../src/core/mods';
import { Pickups } from '../src/game/pickups';
import { nightBonus } from '../src/game/balance';
import { RECALL, RECALL_SAID, recallNight } from '../src/game/rappel';
import { TimeWarp } from '../src/game/timewarp';
import { loadSave } from '../src/game/profile';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const h = vi.hoisted(() => ({
  actions: null as unknown, screen: 'title', data: undefined as unknown, moods: [] as string[], levels: [] as string[], disposed: [] as string[],
  lock: { ready: true, ignored: false, lost: () => undefined as void, request: vi.fn(), release: vi.fn(), insist: vi.fn() }, prompt: vi.fn(), announce: vi.fn(), next: vi.fn(),
}));
vi.mock('../src/world', () => ({
  createRenderer: () => ({ renderer: { domElement: new EventTarget(), compileAsync: async () => undefined, getRenderTarget: () => null, setRenderTarget: () => undefined, renderLists: { dispose: () => undefined } }, render: () => undefined, resize: () => undefined, applySettings: () => undefined }),
  createLevel: async (id: 'forge' | 'village') => { h.levels.push(id); return { ...flatLevel(), id, dispose: () => h.disposed.push(id) }; },
}));
vi.mock('../src/fx', () => ({ createFx: () => ({ dress() {}, update: () => undefined, clear: () => undefined }) }));
vi.mock('../src/audio', () => ({ createAudio: () => ({ unlock: () => undefined, setMood: (m: string) => h.moods.push(m), update: () => undefined, applySettings: () => undefined }) }));
vi.mock('../src/ui', () => ({
  createUi: (_r: unknown, _c: unknown, _p: unknown, actions: GameActions): Ui => {
    h.actions = actions;
    return { show: (s: Screen, d?: unknown) => { h.screen = s; h.data = d; }, get screen() { return h.screen as Screen; }, setLoading: () => undefined, update: () => undefined, callNext: h.next } as Ui;
  },
}));
vi.mock('../src/game/overlay', () => ({ Overlay: class { fade(): void {} prompt = h.prompt; announce = h.announce; hush(): void {} update(): void {} }, showFailure: (m: string, e: unknown) => { throw new Error(m, { cause: e }); } }));
vi.mock('../src/game/pointer', () => ({ PointerLock: class { constructor(_e: unknown, lost: () => void) { h.lock.lost = lost; return h.lock; } } }));

let game: Game; const act = (): GameActions => h.actions as GameActions;
const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) game.advance(1 / 60, false); };
const dispatchKey = (code: string): void => { window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, repeat: false, ctrlKey: false, metaKey: false, altKey: false })); };
const killAll = (): void => { for (const f of [...game.ctx.foes().list]) f.takeHit({ amount: 1e6, dir: 'up', kind: 'heavy', source: 'hero', point: new THREE.Vector3(), push: new THREE.Vector3(1, 0, 0) }); };
const hurt = (n: number): void => { game.ctx.player().receiveHit({ amount: n, dir: 'up', kind: 'area', from: new THREE.Vector3(0, 0, 2), sourceId: -1, unblockable: true }); };

beforeAll(() => {
  vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(THREE.ObjectLoader.prototype, 'load').mockImplementation(() => undefined);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
beforeEach(async () => {
  // Une fenêtre neuve à chaque essai : les jeux précédents n'entendent plus le clavier.
  const t = new EventTarget();
  vi.stubGlobal('window', t); vi.stubGlobal('addEventListener', t.addEventListener.bind(t)); vi.stubGlobal('document', new EventTarget());
  h.lock.ready = true; h.levels.length = h.disposed.length = h.moods.length = 0; h.announce.mockClear(); h.next.mockClear();
  const { AssetLibrary } = await import('../src/core/assets'); vi.spyOn(AssetLibrary.prototype, 'preload').mockResolvedValue(undefined);
  const { Game: G } = await import('../src/game/game');
  game = new G(new EventTarget() as unknown as HTMLElement, {} as HTMLElement, createUi); game.seed(7);
  await game.boot();
});

describe('ralenti bref', () => {
  const dt = 1 / 60;
  /** Temps réel passé au ralenti, et vitesse la plus basse. */
  const measure = (w: TimeWarp, s = 3): [number, number] => { let slow = 0, low = 1; for (let i = 0; i < s * 60; i++) { const k = w.step(dt) / dt; if (k < 0.999) slow += dt; low = Math.min(low, k); } return [slow, low]; };
  it('0,3 s au plus, même demandé plus long ou en rafale', () => {
    const w = new TimeWarp(); w.slowmo(0.45, 0.22); let [slow, low] = measure(w); expect(slow).toBeLessThanOrEqual(0.3 + dt); expect(low).toBeCloseTo(0.45);
    w.slowmo(0, 5); w.slowmo(0.1, 5); [slow, low] = measure(w); expect(slow).toBeLessThanOrEqual(0.3 + dt); expect(low).toBeGreaterThanOrEqual(0.22);
    w.slowmo(Number.NaN, 1); expect(measure(w)).toEqual([0, 1]);
  });
  it('ne creuse ni n’allonge un grand ralenti, et laisse l’arrêt sur image entier', () => {
    const a = new TimeWarp(), b = new TimeWarp(); for (const w of [a, b]) w.slow(0.22, 1, 0.8); b.slowmo(0.3, 0.3); expect(measure(b)).toEqual(measure(a));
    const w = new TimeWarp(); w.slowmo(0.5, 0.2); w.hitstop(100); expect(w.step(0.05)).toBeCloseTo(0.05 * 0.03 * 0.5); expect(w.stolen).toBeCloseTo(0.05 * 0.97 * 0.5);
  });
});

describe('le village refait sur place', () => {
  it('garde les objets du moment qu’il montre encore, et rend ceux qu’il ne montre plus', async () => {
    const { AssetLibrary } = await import('../src/core/assets'), gone: string[] = [], spy = vi.spyOn(AssetLibrary.prototype, 'release').mockImplementation((ids) => { gone.push(...ids); }), p = game.progress, again = async (): Promise<void> => { gone.length = 0; game.places.current().stale = () => true; await game.places.load('village', () => undefined); };
    p.profile.nightsWon = 4; expect(p.table).not.toBeNull(); expect(p.theft).toBe(true); await again(); await again(); expect(gone).not.toContain('p_conseil'); expect(gone).not.toContain('p_tronc');
    p.village.tale.conseil = { turn: -1, vote: 0, out: 0 }; expect(p.table).toBeNull(); await again(); expect(gone).toContain('p_conseil'); expect(gone).toContain('p_caillou'); expect(gone).not.toContain('p_tronc'); spy.mockRestore();
  });
});

describe('nuit tenue, nuit gagnée', () => {
  type Hand = { cards: Parameters<Game['pick']>[0][] };
  /** Joue la nuit 1 jusqu'à l'instant où le jour se lève. */
  const toDawn = async (): Promise<void> => {
    await game.startNight(1);
    for (let i = 0; i < 6000 && game.director.state !== 'dawn'; i++) { if (h.screen === 'cards') act().pick((h.data as Hand).cards[0]!); game.advance(1 / 60, false); if (i % 20 === 0) killAll(); }
    expect(game.director.state).toBe('dawn'); expect([game.phase, h.screen]).toEqual(['night', 'play']);
  };
  /** Le chef seul, sans attendre les vagues. */
  const duel = async (): Promise<void> => {
    game.progress.profile.nightsWon = 5; await game.startNight(5); game.director.start({ ...NIGHTS[4]!, waves: [] }); run(7.2); expect(game.director.state).toBe('boss');
  };
  /** Le bilan est gagné et payé une seule fois, même si la victoire arrive ensuite. */
  const paid = async (before: number, night: number): Promise<void> => {
    expect([game.phase, h.screen]).toEqual(['report', 'report']); expect(h.data).toMatchObject({ won: true, night });
    const gold = before + (h.data as { gold: number }).gold; expect(gold).toBeGreaterThan(before); expect(game.progress.profile.gold).toBe(gold);
    const won = vi.fn(); game.ctx.bus.on('night:won', won); run(14); expect(won).toHaveBeenCalledOnce(); expect(game.progress.profile.gold).toBe(gold);
    act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village')); expect(game.progress.profile.gold).toBe(gold);
  };
  it.each(['toVillage', 'toTitle'] as const)('aube, pause, %s : la nuit est payée', async (way) => {
    const before = game.progress.profile.gold; await toDawn(); run(1); act().pause(); expect(h.screen).toBe('pause');
    act()[way](); expect(game.progress.profile.nightsWon).toBe(1); await paid(before, 1);
  });
  it('aube, puis une autre nuit demandée : le bilan passe d’abord', async () => {
    const before = game.progress.profile.gold; await toDawn(); await game.startNight(2); await paid(before, 1);
  });
  it.each(['toVillage', 'toTitle'] as const)('entre la chute de Vorgar et l’aube, %s : la nuit est payée', async (way) => {
    game.progress.village.tale.genou = { did: 'abattu' }; const before = game.progress.profile.gold; await duel(); killAll(); run(1); expect(game.director.state).toBe('boss');
    act().pause(); act()[way](); await paid(before, 5);
  });
  it('partir pendant qu’il est à genoux : la nuit est payée, et rien n’est décidé à la place du joueur', async () => {
    const before = game.progress.profile.gold, knelt: string[] = []; game.ctx.bus.on('night:kneel', (e) => { knelt.push(e.state); }); await duel(); killAll(); run(1); expect(knelt).toEqual(['offre']); expect(game.director.state).toBe('boss');
    act().pause(); act().toVillage(); expect([game.phase, h.screen]).toEqual(['report', 'report']); expect(h.data).toMatchObject({ won: true, night: 5 }); expect(game.progress.profile.gold).toBe(before + (h.data as { gold: number }).gold);
    run(30); expect(game.progress.village.tale.genou).toBeUndefined(); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village'));
  });
  it('avant l’aube, sortir perd toujours la nuit, et la suivante ne garde rien de la précédente', async () => {
    await toDawn(); act().pause(); act().toVillage(); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village')); const { hour } = game.progress.village;
    const { gold } = game.progress.profile; await game.startNight(2); run(9); act().pause(); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village'));
    expect(game.progress.profile.nightsWon).toBe(1); expect(game.progress.profile.gold).toBe(gold + game.progress.run.gold);
    // Nuit tenue : retour au matin. Nuit quittée sans se battre : l'heure n'a pas bougé. Puis elle avance.
    expect(hour).toBeCloseTo(7, 1); const h0 = game.progress.village.hour; expect(h0).toBeCloseTo(7, 1); run(10); const slow = game.progress.village.hour - h0; expect(slow).toBeGreaterThan(0.2);
    game.ctx.level().interactables.push({ id: 'banc:0', label: '', position: new THREE.Vector3(5, 0, 5), radius: 1, seat: { at: new THREE.Vector3(5, 0, 5), yaw: 0 } });
    act().closePanel(); expect(h.screen).toBe('play'); game.ctx.bus.emit('interact:use', { id: 'banc:0' }); run(1); const h1 = game.progress.village.hour; run(10); expect(game.progress.village.hour - h1).toBeGreaterThan(slow * 8);
    game.ctx.settings.hours = false; expect(game.ctx.hour!()).toBe(9.5); game.ctx.settings.hours = true; expect(game.ctx.hour!()).toBe(game.progress.village.hour);
  });
  it('page fermée à l’aube : gagnée ; en veille : vagues tenues payées ; sinon, simple sauvegarde', async () => {
    const leave = (): void => { window.dispatchEvent(new Event('pagehide')); }, save = vi.spyOn(game.progress, 'save');
    await toDawn(); leave(); expect(h.data).toMatchObject({ won: true, night: 1 }); expect(game.progress.profile.nightsWon).toBe(1);
    game.progress.profile.nightsWon = 2; await game.startNight(7); expect(game.phase).not.toBe('night'); game.progress.profile.nightsWon = 3; await game.startNight(7); run(1); expect(game.phase).toBe('night'); expect(game.progress.mods().seed).toBeGreaterThan(0); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village')); expect(game.progress.profile).toMatchObject({ nightsWon: 3, daily: { tries: 1, held: 0 } });
    game.progress.profile.nightsWon = 5; await game.startNight(6); run(1); const { gold, shards } = game.progress.profile;
    for (let i = 0; i < 5; i++) game.ctx.bus.emit('wave:end', { index: i });
    save.mockClear(); leave(); expect(save).toHaveBeenCalled(); expect(h.data).toMatchObject({ won: false, night: VIGIL_SPEC.index, vigil: 5, record: true });
    expect(game.progress.profile).toMatchObject({ bestVigil: 5, gold: gold + (h.data as { gold: number }).gold, shards: shards + vigilShards(5) }); expect((h.data as { gold: number }).gold).toBeGreaterThanOrEqual(vigilGold(5));
    await game.startNight(2); run(1); save.mockClear(); leave(); expect(save).toHaveBeenCalledOnce(); expect(game.phase).toBe('night');
  });
  /** Un carreau à un mètre du héros, lancé droit sur lui. */
  const shoot = (): void => {
    const foes = game.ctx.foes() as unknown as { bolts: { fire(a: THREE.Vector3, d: THREE.Vector3, o: unknown, n: number): void } }, p = game.ctx.player().position;
    foes.bolts.fire(p.clone().add(new THREE.Vector3(0, 1.2, 1.5)), new THREE.Vector3(0, 0, -1), { id: -1 }, 999);
  };
  it('carreau en vol à l’aube ou à la chute de Vorgar : aucun dégât', async () => {
    await duel(); const hit = vi.fn(); game.ctx.bus.on('player:hurt', hit);
    // Témoin : sans victoire, il touche.
    const p = game.ctx.player(); p.receiveHit = (k) => { hit(k); return 'hit'; }; shoot(); run(0.3); expect(hit).toHaveBeenCalled(); Reflect.deleteProperty(p, 'receiveHit'); hit.mockClear();
    const { hp } = p; shoot(); killAll(); run(3); expect(hit).not.toHaveBeenCalled(); expect([p.hp, p.alive]).toEqual([hp, true]);
  });
  it('carreau en vol quand le jour se lève : ôté du vol', async () => {
    const seen: { alive: () => boolean }[] = []; game.ctx.bus.on('projectile', (e) => { if (e.kind === 'bolt') seen.push(e); });
    // Tiré dans l'image même où la dernière vague s'achève, donc avant la déroute.
    game.ctx.bus.on('wave:end', (e) => { if (e.index === NIGHTS[0]!.waves.length - 1) shoot(); });
    await toDawn(); expect(seen).toHaveLength(1); expect(seen[0]!.alive()).toBe(false);
    const p = game.ctx.player(), { hp } = p; run(1); expect([p.hp, p.alive]).toEqual([hp, true]);
  });
});

describe('la vague de trop', () => {
  const lot = (night: number): number => { for (let i = 1; ; i++) if (recallNight(i) === night) return i; };
  /** Le temps passe ; les cartes proposées sont prises. */
  const go = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { while (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); game.advance(1 / 60, false); } };
  /** Tient la nuit 2 jusqu'à ce qu'ils s'en aillent. */
  const reach = async (): Promise<number> => {
    game.progress.profile.nightsWon = 1; (game.progress.village as { lot: number }).lot = lot(2); await game.startNight(2);
    for (let i = 0; i < 9000 && !game.director.parting; i++) { if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); game.advance(1 / 60, false); if (i % 20 === 0) killAll(); }
    expect(game.director.parting).toBe(true); expect(game.progress.recalled).toBe('offre'); const { time } = game.progress.run; go(2); game.progress.run.gold = 100; return time;
  };
  const cleared = (): void => { for (let i = 0; i < 6000 && game.director.state !== 'dawn'; i++) { if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); game.advance(1 / 60, false); if (i % 20 === 0) killAll(); } expect(game.director.state).toBe('dawn'); };
  const matter = (): number => Object.values(game.progress.profile.matter).reduce((a, b) => a + b, 0);
  it('laissés partir : le jour se lève seul, la nuit est payée entière, et cela ne se représente pas', async () => {
    await reach(); const had = matter(); go(CALLBACK.time); expect(game.director.state).toBe('dawn'); go(12); expect(h.screen).toBe('report');
    const r = h.data as { won: boolean; gold: number; rappel: string[] }; expect(r.won).toBe(true); expect(r.gold).toBeGreaterThan(100); expect(r.rappel[0]).toBe(RECALL_SAID.let); expect(matter()).toBe(had);
    expect(game.progress.village.tale.rappel).toEqual({ did: 'laisse' }); await game.startNight(2); expect(game.progress.recallable(2)).toBeNull();
  });
  it('rappelés et abattus : la matière et les éclats, sans or d’appel, et sans allonger le temps de la nuit', async () => {
    const time = await reach(), had = matter(), { shards } = game.progress.profile, start = vi.fn(); game.ctx.bus.on('wave:start', start); go(3); dispatchKey('KeyG'); expect([game.director.parting, game.progress.recalled, game.progress.run.gold]).toEqual([false, 'prise', 100]);
    go(PACE.warn + 0.2); expect(start).toHaveBeenCalledWith(expect.objectContaining({ title: 'La vague de trop', index: 6, total: 7 })); cleared(); expect(game.progress.recalled).toBe('repris'); go(12);
    const r = h.data as { won: boolean; time: number; rappel: string[] }; expect(r).toMatchObject({ won: true, night: 2 }); expect(r.time).toBeCloseTo(time, 1); expect(r.rappel[0]).toBe(RECALL_SAID.won); expect(matter()).toBe(had + RECALL.matter); expect(game.progress.profile.shards).toBe(shards + nightShards(0, 0, 2) + RECALL.shards);
  });
  it('tombé : le héros se relève, ils repartent, la nuit tient, la moitié de l’or est perdue', async () => {
    await reach(); dispatchKey('KeyG'); go(PACE.warn + 2); expect(game.director.state).toBe('wave'); game.progress.run.gold = 100; const had = matter(); hurt(1e5); expect(game.ctx.player().alive).toBe(false); go(6);
    expect(game.ctx.player().alive).toBe(true); expect(['dawn', 'done']).toContain(game.director.state); expect(h.announce).toHaveBeenCalledWith(RECALL_SAID.fell, RECALL_SAID.fellLine, expect.any(Number)); go(14); expect(h.screen).toBe('report');
    expect(h.data).toMatchObject({ won: true, night: 2 }); expect((h.data as { gold: number }).gold).toBe(50 + nightBonus(2)); expect(matter()).toBe(had); expect(game.progress.village.tale.rappel).toEqual({ did: 'perdu' }); expect(game.progress.profile.nightsWon).toBe(2);
  });
  it('sortir au milieu de la vague rappelée la perd, mais pas la nuit', async () => {
    await reach(); dispatchKey('KeyG'); go(PACE.warn + 1); act().pause(); act().toVillage(); expect(h.data).toMatchObject({ won: true }); expect(game.progress.village.tale.rappel).toEqual({ did: 'perdu' });
  });
});

describe('sonner la vague', () => {
  it('« Sans attendre » : l’appel ne verse plus rien', async () => {
    game.progress.profile.attentes.brenna = { n: { appel: 20 }, on: 'appel' }; game.progress.setHero('brenna'); await game.startNight(1); run(0.5); dispatchKey('KeyG'); run(4.2); expect(game.director.state).toBe('wave');
    for (let i = 0; i < 4000 && game.director.state === 'wave'; i++) { if (i % 20 === 0) killAll(); game.advance(1 / 60, false); if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); }
    const called = vi.fn(); game.ctx.bus.on('wave:call', called); const { gold } = game.progress.run; dispatchKey('KeyG'); expect(called).toHaveBeenCalledOnce(); expect(game.progress.run.gold).toBe(gold);
  });
  it('touche G : au répit seulement, sans rien verser à la mise en place, puis 2 or par vague', async () => {
    const g = (): void => { dispatchKey('KeyG'); }, warn = vi.fn(); game.ctx.bus.on('wave:warn', warn);
    g(); await game.startNight(1); run(0.5); h.lock.ready = false; g(); h.lock.ready = true; expect(warn).not.toHaveBeenCalled();
    act().pause(); g(); expect(warn).not.toHaveBeenCalled(); act().resume();
    window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyG', repeat: true })); window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyG', ctrlKey: true })); expect(warn).not.toHaveBeenCalled();
    g(); expect(warn).toHaveBeenCalledOnce(); expect(game.progress.run.gold).toBe(0); g(); expect(warn).toHaveBeenCalledOnce();
    run(3.9); expect(game.director.state).toBe('respite'); run(0.2); expect(game.director.state).toBe('wave'); g(); expect(warn).toHaveBeenCalledOnce();
    for (let i = 0; i < 4000 && game.director.state === 'wave'; i++) { if (i % 20 === 0) killAll(); game.advance(1 / 60, false); if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); }
    const { gold } = game.progress.run; g(); g(); expect(warn).toHaveBeenCalledTimes(2); expect(game.progress.run.gold).toBe(gold + PACE.callGold);
  });
});

describe('faire venir la suite', () => {
  it('touche G en vague clairsemée : aucun or, la ligne suit, prévenue au changement seulement', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(2); game.ctx.player().receiveHit = () => 'ignored'; game.progress.addXp = () => undefined;
    const dir = game.director, foes = game.ctx.foes(), g = (): void => { dispatchKey('KeyG'); }, tick = (): void => { game.advance(1 / 60, false); };
    const upTo = (n: number): void => { let up = foes.aliveCount(); for (const f of [...foes.list]) if (f.alive && up > n) { f.takeHit({ amount: 1e6, dir: 'up', kind: 'heavy', source: 'hero', point: new THREE.Vector3(), push: new THREE.Vector3(1, 0, 0) }); up--; } };
    // Les sept premiers sont là ; le groupe suivant n'arrive qu'à vingt secondes.
    for (let i = 0; i < 3000 && !(dir.state === 'wave' && foes.aliveCount() === 7); i++) tick();
    expect(foes.aliveCount()).toBe(7); expect(dir.callable).toBeNull(); expect(dir.ahead).toBe(0); g(); expect(dir.callable).toBeNull(); expect(h.next).not.toHaveBeenCalled();
    upTo(2); for (let i = 0; i < 90; i++) tick(); expect(h.screen).toBe('play'); expect(dir.callable).toBe('suite'); expect(h.next.mock.calls).toEqual([[true]]);
    act().pause(); game.advance(1 / 60, false); g(); expect(dir.callable).toBe('suite'); expect(h.next).toHaveBeenLastCalledWith(false); act().resume(); game.advance(1 / 60, false); expect(h.next).toHaveBeenLastCalledWith(true);
    h.lock.ready = false; g(); expect(dir.callable).toBe('suite'); h.lock.ready = true;
    const { gold } = game.progress.run, { wave } = dir, n = h.next.mock.calls.length; g(); g(); expect(game.progress.run.gold).toBe(gold); expect(dir.callable).toBeNull(); game.advance(1 / 60, false); expect(h.next.mock.calls.slice(n)).toEqual([[false]]);
    for (let i = 0; i < 66; i++) tick(); expect(foes.aliveCount()).toBeGreaterThan(2); expect([dir.state, dir.wave]).toEqual(['wave', wave]); expect(game.progress.run.gold).toBe(gold);
  });
  it('héros à terre : la ligne s’éteint et G ne répond plus', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(2); const dir = game.director; vi.spyOn(dir, 'ahead', 'get').mockReturnValue(9); vi.spyOn(dir, 'callable', 'get').mockReturnValue('suite');
    const hasten = vi.spyOn(dir, 'hasten').mockReturnValue(true); run(0.1); expect(h.next).toHaveBeenLastCalledWith(true); hurt(999); run(0.1); expect(h.next).toHaveBeenLastCalledWith(false);
    dispatchKey('KeyG'); expect(hasten).not.toHaveBeenCalled(); vi.restoreAllMocks();
  });
});

describe('page fermée après la mort', () => {
  const leave = (): void => { window.dispatchEvent(new Event('pagehide')); };
  const fresh = async (): Promise<MemoryStore> => {
    const store = new MemoryStore(); vi.stubGlobal('localStorage', store); const { Game: G } = await import('../src/game/game');
    game = new G(new EventTarget() as unknown as HTMLElement, {} as HTMLElement, createUi); game.seed(7); await game.boot(); vi.stubGlobal('localStorage', undefined); return store;
  };
  const slay = (n: number): void => { for (let i = 0; i < n; i++) game.ctx.foes().spawn('rodeur', new THREE.Vector3(0, 0, 15)); killAll(); };
  it('24 Sourds, une quête, la mort, la page fermée à 1,5 s : or et quête versés, une seule fois', async () => {
    const store = await fresh(); game.progress.profile.nightsWon = 1; expect(game.progress.acceptQuest('anselin_1')).toBe(true); await game.startNight(1); run(0.2);
    slay(24); hurt(999); const { gold } = game.progress.run; expect(gold).toBeGreaterThanOrEqual(24); run(1.5); expect(game.phase).toBe('night'); expect(loadSave(store).profile.gold).toBe(0);
    leave(); const paid = loadSave(store); expect(paid.profile.gold).toBe(gold); expect(paid.profile.quests.anselin).toMatchObject({ count: 20 }); expect(h.data).toMatchObject({ won: false, night: 1, kills: 24 });
    // La page revient du cache : ni la minuterie, ni une seconde fermeture, ni le retour au village ne paient encore.
    run(5); leave(); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village')); run(3); leave(); expect(loadSave(store).profile.gold).toBe(gold); expect(loadSave(store).profile.quests).toEqual(paid.profile.quests);
  });
  it('héros vivant, ou à terre mais près de se relever : simple sauvegarde', async () => {
    const store = await fresh(); await game.startNight(1); run(0.2); slay(12); leave(); expect(game.phase).toBe('night'); expect(loadSave(store).profile.gold).toBe(0);
    hurt(999); run(0.3); expect(game.ctx.player().alive).toBe(false); leave(); expect(game.phase).toBe('night'); expect(loadSave(store).profile.gold).toBe(0); run(2); expect(game.ctx.player().alive).toBe(true);
  });
});

describe('machine à états', () => {
  it('titre → héros → village → nuit, en libérant chaque lieu', async () => {
    expect([game.phase, h.screen]).toEqual(['title', 'title']); expect(game.ctx.camera.parent).toBeNull(); run(1);
    act().newGame(); expect(h.screen).toBe('hero');
    act().chooseHero('oric'); await vi.waitFor(() => expect(game.phase).toBe('village')); expect(game.progress.profile.hero).toBe('oric'); expect(h.levels).toEqual(['village']);
    run(1); expect(h.screen).toBe('dialog'); act().closePanel(); expect(h.screen).toBe('play');
    game.ctx.bus.emit('interact:use', { id: 'maud' });
    // Une quête à proposer passe avant la boutique : la première réponse y mène.
    if (h.screen === 'dialog') (h.data as { onChoice(i: number): void }).onChoice(0);
    expect(h.screen).toBe('shop'); act().closePanel();
    game.ctx.bus.emit('interact:use', { id: 'portail' }); expect(h.screen).toBe('nights');
    await game.startNight(3); expect(game.phase).toBe('village');
    await game.startNight(1); expect([game.phase, h.screen]).toEqual(['night', 'play']); expect(h.disposed).toEqual(['village']); expect(game.ctx.player().hp).toBe(135);
    run(8); expect(game.ctx.foes().aliveCount()).toBeGreaterThan(0); expect(h.moods).toEqual(expect.arrayContaining(['calm', 'village', 'combat']));
    await game.toVillage(); expect(h.disposed).toEqual(['village', 'forge']); expect(game.ctx.foes().aliveCount()).toBe(0); expect(game.progress.inRun).toBe(false);
  });
  it('nuit 1 déjà tenue : plus de relève gratuite', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(1); run(1); hurt(999); run(4);
    expect(h.announce).not.toHaveBeenCalled(); expect([game.phase, h.screen]).toEqual(['report', 'report']); expect(h.data).toMatchObject({ won: false });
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
  it('veille sans fin : fermée avant la nuit 5, et l’abandon mène au bilan', async () => {
    await game.startNight(6); expect(game.phase).toBe('title');
    game.progress.profile.nightsWon = 5; await game.startNight(6); expect(game.phase).toBe('night'); run(8); expect(game.ctx.foes().aliveCount()).toBeGreaterThan(0);
    act().pause(); expect(h.screen).toBe('pause'); act().toVillage(); expect([game.phase, h.screen]).toEqual(['report', 'report']);
    expect(h.data).toMatchObject({ won: false, night: VIGIL_SPEC.index }); expect(game.progress.inRun).toBe(false); expect(game.progress.profile.nightsWon).toBe(5);
    act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('village'));
    await game.startNight(6); run(1); hurt(999); run(4); expect(h.screen).toBe('report');
  });
  it('veille : la chute de Vorgar n’arrête pas la nuit', async () => {
    game.progress.profile.nightsWon = 5; await game.startNight(6); run(8); const { ctx } = game;
    expect(h.moods.at(-1)).toBe('combat'); ctx.foes().spawn('sonneur', new THREE.Vector3(0, 0, 8)); run(0.1); expect(h.moods.at(-1)).toBe('boss');
    killAll(); run(0.1); expect(h.moods.at(-1)).not.toBe('boss'); game.progress.addXp(40); run(5); expect(h.screen).toBe('cards');
  });
  it('touche J : le journal s’ouvre au village, derrière lui la vie continue, Échap le ferme', async () => {
    const press = (code: string): void => { dispatchKey(code); };
    press('KeyJ'); expect(h.screen).toBe('title');
    game.progress.profile.seenGuide = true; await game.toVillage(); run(1); press('KeyJ'); expect(h.screen).toBe('journal');
    const seen = vi.fn(); game.onStep = seen; run(0.5); expect(seen).toHaveBeenCalled(); press('Escape'); expect(h.screen).toBe('play');
    press('KeyJ'); press('KeyJ'); expect(h.screen).toBe('play');
    await game.startNight(1); press('KeyJ'); expect(h.screen).toBe('play');
  });
  it('provisions et renommée : élite double, serment de disette, soin laissé au héros', () => {
    const w = fakeWorld(3); const mods = { ...NEUTRAL }; w.ctx.mods = () => mods; let xp = 0; const p = new Pickups(w.ctx, (n) => { xp += n; });
    const settle = (): void => { p.callAll(); for (let i = 0; i < 240; i++) p.update(1 / 60, i / 60); };
    const die = (elite: 'enrage' | null): void => { const foe = new FakeFoe(w.ctx.bus, 0, 1, 1, 'piocheur'); w.ctx.bus.emit('foe:death', { foe: Object.assign(foe, { elite }), point: foe.position }); };
    die(null); settle(); expect(xp).toBe(2); die('enrage'); settle(); expect(xp).toBe(6);
    mods.food = 0; w.hero.hp = 10; w.heal.mockClear(); for (let i = 0; i < 80; i++) { die(null); settle(); } expect(w.heal).not.toHaveBeenCalled();
    mods.healing = 0.5; const chief = new FakeFoe(w.ctx.bus, 0, 1, 1, 'sonneur'); w.ctx.bus.emit('boss:phase', { foe: chief, phase: 1 });
    w.ctx.player().position.copy(chief.position); for (let i = 0; i < 600 && !w.heal.mock.calls.length; i++) { p.update(1 / 60, i / 60); const f = (p as unknown as { items: { on: boolean; food: boolean; p: THREE.Vector3 }[] }).items.find((k) => k.on && k.food); if (f) w.ctx.player().position.copy(f.p).setY(0); }
    expect(w.heal).toHaveBeenCalledWith(18); p.dispose();
  });
  it('window.__jeu : le robot joue une nuit entière par tick()', async () => {
    class Key extends Event { code: string; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
    class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
    vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse); h.lock.ready = false;
    (await import('../src/game/dev')).install(game); const jeu = window.__jeu; if (!jeu) throw new Error('__jeu absent');
    expect(jeu.serments({ fonte: 1 }).find((o) => o.id === 'fonte')?.rank).toBe(1); const piece = game.progress.gear().items[0]!.id; expect(jeu.equiper(piece)).toBe(true); expect(game.progress.gear().items[0]!.equipped).toBe(true); expect(jeu.equiper('rien')).toBe(false);
    expect(jeu.quete('prete', 'maud').some((q) => q.npc === 'maud' && q.state === 'prete')).toBe(true); expect(jeu.quete('faite', 'maud').some((q) => q.npc === 'maud' && q.state === 'faite')).toBe(true);
    await jeu.startNight(1); expect(jeu.etat.ferveur).toBe(1); const { mods, rng } = game.ctx; for (const t of ['cuirasse', 'enrage', 'ardent', 'meneur'] as const) expect(jeu.elite(t)).toBe(t); expect(jeu.etat.elites).toBe(4); expect([game.ctx.mods, game.ctx.rng]).toEqual([mods, rng]); await jeu.toVillage(); jeu.serments({ fonte: 0 });
    await jeu.startNight(2, 'brenna'); jeu.god(true); jeu.bot(true);
    expect(jeu.tick(20)).toMatchObject({ phase: 'night', lieu: 'neige', heros: 'brenna' }); expect(jeu['état'].temps).toBeGreaterThan(5);
    expect(jeu.tick(600)).toMatchObject({ phase: 'report', ecran: 'report', vivant: true }); expect(h.data).toMatchObject({ won: true, night: 2 });
    expect(game.progress.run.weapons.length + game.progress.run.gifts.length).toBeGreaterThan(1);
    await jeu.startNight(5); jeu.god(false); jeu.bot(false); jeu.tick(9); expect(jeu.killAll()).toBeGreaterThan(0); expect(jeu.etat.victimes).toBeGreaterThan(0);
  });
});

describe('exercice contre un Sourd', () => {
  const blow = (n: number): void => hurt(n), hero = () => game.ctx.player(), foes = () => game.ctx.foes().list.filter((f) => f.alive);
  const enter = async (kind: 'rodeur' | 'arbaletrier' = 'rodeur', night?: number): Promise<void> => { await game.practice(kind, night); expect(game.phase).toBe('essai'); };
  it('un seul Sourd, remplacé à sa mort, sans or, ni braise, ni page comptée', async () => {
    await game.toVillage(); const gold = game.progress.profile.gold; await enter(); expect(foes()).toHaveLength(0);
    for (let i = 0; i < 3; i++) { run(3); expect(foes()).toHaveLength(1); killAll(); }
    run(3); expect(game.progress.profile.gold).toBe(gold); expect(game.progress.run).toMatchObject({ gold: 0, kills: 0, xp: 0 }); expect(game.progress.profile.foes.rodeur?.slain ?? 0).toBe(0);
  });
  it('on n’y meurt pas, même d’un coup énorme, et la vie revient au calme', async () => {
    await game.toVillage(); await enter(); run(1);
    for (let i = 0; i < 6; i++) { blow(60); run(0.7); expect(hero().alive).toBe(true); }
    blow(1e5); run(0.2); expect(hero().alive).toBe(true); expect([game.phase, h.screen]).toEqual(['essai', 'play']);
  });
  it('on en repart à pied, de l’endroit même', async () => {
    await game.toVillage(); await enter(); run(3); const at = hero().position.clone(); act().pause(); act().walkHome(); await vi.waitFor(() => expect(game.phase).toBe('route')); run(0.2);
    expect(hero().position.distanceTo(at)).toBeLessThan(0.5); expect(foes()).toHaveLength(0); expect([h.screen, game.busy, game.ctx.level().id]).toEqual(['play', false, 'forge']);
  });
  it('un Sourd jamais vu ne se répète pas, et l’exercice ne coupe pas une nuit', async () => {
    await game.toVillage(); await game.practice('arbaletrier'); expect(game.phase).toBe('village');
    await game.startNight(1); await game.practice('rodeur'); expect(game.phase).toBe('night');
  });
  it('nuit, exercice, nuit, village : même terrasse, population rendue vide à chaque fois', async () => {
    await game.startNight(1); run(1); await game.toVillage(); await enter('rodeur', 1); run(3); expect(foes()).toHaveLength(1);
    await game.startNight(1); expect(game.phase).toBe('night'); expect(foes()).toHaveLength(0);
    run(1); await game.toVillage(); expect(game.phase).toBe('village'); await enter(); run(3); expect(foes()).toHaveLength(1);
    act().pause(); expect(h.screen).toBe('pause'); act().resume(); await game.toVillage(); expect(game.phase).toBe('village');
  });
});

describe('mode photo en jeu', () => {
  it('s’ouvre depuis la pause seulement, fige la nuit et y ramène', async () => {
    await game.startNight(1); run(3); const cam = game.ctx.camera;
    act().photo.start(); expect(h.screen).toBe('play');
    act().pause(); const at = cam.position.clone(), foes = (): string => game.ctx.foes().list.map((f) => f.position.toArray().join()).join('|'), was = foes();
    act().photo.start(); expect(h.screen).toBe('photo'); act().photo.drag(90, 40); run(2); expect(foes()).toBe(was);
    act().photo.stop(); expect(h.screen).toBe('pause'); expect(cam.position.equals(at)).toBe(true);
    // Changer de lieu depuis la photo ne garde pas la caméra libre.
    act().photo.start(); await game.toVillage(); act().photo.drag(500, 0); const yaw = cam.rotation.y; act().photo.drag(500, 0); expect(cam.rotation.y).toBe(yaw);
  });
});

describe('nuit perdue : on redescend à pied', () => {
  const rise = async (): Promise<void> => { act().walkHome(); await vi.waitFor(() => expect(game.phase).toBe('route')); run(0.2); };
  const fire = () => game.ctx.level().interactables.find((i) => i.id === 'feu')!;
  /** Le décor factice n'a ni grille ni feu : on les lui donne. */
  const furnish = (): void => { const l = game.ctx.level(); Object.assign(l, { doors: [{ id: 'seuil', at: l.spawn.position.clone() }] }); if (!fire()) l.interactables.push({ id: 'feu', label: 'Feu', position: l.spawn.position.clone(), radius: 2 }); };
  it('tombé, on se relève au même endroit, sans Sourds, et le feu peut se rallumer', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(1); furnish(); run(9); const p = game.ctx.player(); p.position.x += 3; run(0.1); hurt(999); run(4);
    expect(h.data).toMatchObject({ won: false, onFoot: { next: false } }); const { x, z } = p.position, { disposed } = h, n = disposed.length;
    await rise(); expect([p.alive, h.screen]).toEqual([true, 'play']); expect(p.hp).toBe(game.progress.stats().maxHp); expect(Math.hypot(p.position.x - x, p.position.z - z)).toBeLessThan(0.05);
    expect(disposed).toHaveLength(n); expect(game.ctx.foes().aliveCount()).toBe(0); expect(game.progress.inRun).toBe(false); expect(game.progress.profile.nightsWon).toBe(1); expect(game.trek.goal).toBeNull();
    expect(fire().hidden).toBeFalsy(); game.ctx.bus.emit('interact:use', { id: 'feu' }); expect(game.phase).toBe('night'); expect(game.progress.inRun).toBe(true);
  });
  it('le bois d’un ouvrage : on choisit au calme, on paie, et il ne se propose plus ; rien pendant la nuit', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(1); furnish(); const l = game.ctx.level(); l.interactables.push({ id: 'ouvrage', label: 'Bois', position: l.spawn.position.clone(), radius: 2 }); const spot = l.interactables.at(-1)!, said: string[] = []; game.ctx.bus.on('village:note', (e) => said.push(e.title));
    run(9); hurt(999); run(4); await rise(); expect(spot.hidden).toBe(false); const pick = (i: number): void => { game.ctx.bus.emit('interact:use', { id: 'ouvrage' }); expect(h.screen).toBe('dialog'); (h.data as { onChoice(i: number): void }).onChoice(i); act().closePanel(); };
    const { matter } = game.progress.profile; Object.assign(matter, { fer: 0, cuir: 0, resine: 0 }); said.length = 0; pick(2); expect(said).toEqual([]); pick(0); expect(said).toContain('Il vous manque de la matière'); expect(game.progress.works).toEqual({});
    Object.assign(matter, { fer: 5, cuir: 5, resine: 5 }); pick(1); await vi.waitFor(() => expect(game.progress.works).toEqual({ forge: 1 })); expect(matter).toEqual({ fer: 2, cuir: 5, resine: 3 }); expect(said).toContain('Un second cran'); run(0.1); expect(spot.hidden).toBe(true); expect(game.ctx.works!()).toEqual({ forge: 1 });
  });
  it('veille achevée : on la quitte à pied, et aucun mot ne parle de nuit perdue', async () => {
    game.progress.profile.nightsWon = 5; await game.startNight(6); furnish(); run(9); const said: string[] = [], off = game.ctx.bus.on('village:note', (e) => { said.push(e.title); });
    await game.toVillage(); expect(h.screen).toBe('report'); expect(h.data).toMatchObject({ won: false, onFoot: { next: false } }); const { x, z } = game.ctx.player().position;
    await rise(); expect([game.phase, h.screen]).toEqual(['route', 'play']); expect(Math.hypot(game.ctx.player().position.x - x, game.ctx.player().position.z - z)).toBeLessThan(0.05); expect(said).toEqual(['La veille est finie']); off();
  });
  it('retentée depuis le bilan, elle reprend sur place ; devant une porte, elle repart du feu', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(1); furnish(); run(9); const p = game.ctx.player(), l = game.ctx.level(), gate = Object.values(l.gates)[0]![0]!;
    const fall = (): void => { hurt(999); run(4); expect(h.screen).toBe('report'); }, retry = async (): Promise<void> => { act().startNight(1); act().startNight(1); await vi.waitFor(() => expect(game.phase).toBe('night')); };
    let far = l.spawn.position.clone(); for (const dx of [3, -3]) { const at = l.spawn.position.clone(); at.x += dx; if (Object.values(l.gates).every((g) => g.every((k) => k.distanceTo(at) > 13))) far = at; }
    p.position.copy(far); fall(); const { x, z } = p.position; await retry();
    expect(Math.hypot(p.position.x - x, p.position.z - z)).toBeLessThan(0.05); expect([p.alive, p.hp, game.ctx.foes().aliveCount(), game.progress.inRun]).toEqual([true, game.progress.stats().maxHp, 0, true]);
    run(9); expect(game.ctx.foes().aliveCount()).toBeGreaterThan(0);
    p.position.set(gate.x, 0, gate.z); fall(); await retry(); expect(Math.hypot(p.position.x - l.spawn.position.x, p.position.z - l.spawn.position.z)).toBeLessThan(0.05);
  });
  it('abandonnée depuis la pause, elle est perdue une seule fois, même en insistant', async () => {
    game.progress.profile.nightsWon = 1; await game.startNight(1); furnish(); run(9); const end = vi.spyOn(game.progress, 'endRun'); act().walkHome(); expect(game.busy).toBe(false);
    act().pause(); act().walkHome(); act().walkHome(); act().toVillage(); await vi.waitFor(() => expect(game.phase).toBe('route'));
    expect(end).toHaveBeenCalledOnce(); expect(end.mock.calls[0]![0]).toBe(false); run(1); expect(h.screen).toBe('play');
  });
  it('déjà tenue, la nuit passe par son bilan et le jour reste levé', async () => {
    await game.startNight(1); furnish(); for (let i = 0; i < 400 && h.screen !== 'report'; i++) { if (h.screen === 'cards') act().pick((h.data as { cards: Parameters<Game['pick']>[0][] }).cards[0]!); run(0.5); killAll(); }
    await rise(); expect(game.trek.dawned).toBe(true); expect(fire().hidden).toBe(true);
  });
});

describe('panneaux en route', () => {
  it('ouvert depuis la pause, le journal y ramène ; ouvert en marchant, il rend la main', async () => {
    act().chooseHero('brenna'); await vi.waitFor(() => expect(game.phase).toBe('village')); game.slip('route', { from: null }); expect(game.phase).toBe('route'); run(0.1);
    dispatchKey('KeyJ'); expect(h.screen).toBe('journal'); run(0.1); dispatchKey('KeyJ'); expect(h.screen).toBe('play'); run(0.1);
    act().pause(); game.ui.show('journal'); run(0.1); dispatchKey('KeyJ'); expect(h.screen).toBe('pause');
    game.ui.show('gear'); run(0.1); act().closePanel(); expect(h.screen).toBe('pause'); act().resume(); run(0.1); dispatchKey('KeyJ'); run(0.1); dispatchKey('Escape'); expect(h.screen).toBe('play');
  });
});

describe('lieu périmé', () => {
  it('une nouvelle partie depuis un village d’une autre partie le reconstruit, sans se bloquer', async () => {
    act().chooseHero('brenna'); await vi.waitFor(() => expect(game.phase).toBe('village')); const old = game.ctx.level(), n = h.levels.length; old.stale = () => true;
    await game.toVillage(); expect(game.phase).toBe('village'); expect(game.ctx.level()).not.toBe(old); expect(h.levels.slice(n)).toEqual(['village']);
  });
});
