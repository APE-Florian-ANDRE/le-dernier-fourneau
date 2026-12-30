/** De bout en bout : le vrai serveur, deux jeux complets (vrais lieux, modèles, héros, écrans, HUD et effets) qui se battent par de vrais WebSocket.
 * Seuls la carte graphique, la sortie audio et le navigateur manquent. REGLES=vraies : manches, comptes et pauses à leur vraie durée.
 * DISTANT=wss://… : les deux parcours passent par un serveur déjà en ligne, avec ses vraies durées. */
import * as THREE from 'three';
import { giftText } from '../src/game/looks';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DuelReport } from '../src/core/duel';
import { AssetLibrary } from '../src/core/assets';
import { isNight, ORIGIN, PASSAGES } from '../src/core/route';
import { mulberry32 } from '../src/core/math';
import type { Ctx, GameActions, HeroId, LevelId, ModelId, OutgoingHit } from '../src/core/types';
import { CHAMPIONS } from '../src/game/arena';
import { Bot } from '../src/game/bot';
import type { Game } from '../src/game/game';
import { MODELS, modelsOf, neededAt } from '../src/game/places';
import { loadSave } from '../src/game/profile';
import { SPOTS } from '../src/game/road';
import { GUET } from '../src/game/road/guet';
import { MemoryStore } from './aide';
import { El, fakeDocument } from './fauxdom';
import { realModels } from './modeles';

vi.mock('../src/world', async (real) => ({
  ...(await real<object>()),
  createRenderer: () => ({ renderer: { domElement: new EventTarget(), compileAsync: async () => undefined, getRenderTarget: () => null, setRenderTarget: () => undefined, renderLists: { dispose: () => undefined } }, render: () => undefined, resize: () => undefined, applySettings: () => undefined }),
}));
vi.mock('../src/game/overlay', async (real) => ({ ...(await real<object>()), showFailure: (m: string, e: unknown) => { throw new Error(m, { cause: e }); } }));

declare const process: { env: Record<string, string | undefined> };
const AWAY = process.env['DISTANT'] ?? '', TRUE = !!AWAY || process.env['REGLES'] === 'vraies', FAST = { roundTime: 60, countdown: 0.4, pause: 0.4, twin: 0.1, silence: 1.5, grace: 6 };
interface Running { port: number; close(): Promise<void> }
interface Sock { on(e: string, f: (...a: never[]) => void): void; send(d: unknown, o: object): void; terminate(): void; readyState: number }

/** Un écran ou un lieu chargé pour la première fois : sur une machine lente et mesurée, la seconde d'origine ne suffit pas. */
const LOAD = { timeout: 15_000, interval: 25 };
const DT = 1 / 60, wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
/** Clips demandés à un modèle qui ne les a pas : `play` les ignore en silence. */
const mute = new Set<string>();
const drawn = new Set<string>(), warned: string[] = [], failed: unknown[] = [], servers: { close(): unknown }[] = [], sides: Side[] = [];
class Key extends Event { code: string; repeat = false; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }

class Txt extends El { constructor(public data: string) { super('#text'); } override get textContent(): string { return this.data; } }

/** Un joueur : son jeu, sa fenêtre, sa sauvegarde. */
class Side {
  game!: Game; bot!: Bot; actions!: GameActions; readonly ui = new El('div'); readonly app = new El('div'); readonly heard: string[] = []; readonly win: EventTarget; readonly store = new MemoryStore();
  constructor(readonly name: string) {
    this.win = Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720, matchMedia: () => ({ matches: true, addEventListener: () => undefined }), localStorage: this.store, setTimeout, clearTimeout });
    sides.push(this);
  }
  /** Le code du jeu lit `window` au moment d'agir : chacun voit la sienne. */
  as<T>(fn: () => T): T { vi.stubGlobal('window', this.win); vi.stubGlobal('localStorage', this.store); vi.stubGlobal('addEventListener', this.win.addEventListener.bind(this.win)); return fn(); }
  async open(hero: HeroId, server = ''): Promise<this> {
    this.as(() => undefined); const { Game: G } = await import('../src/game/game'), { createUi } = await import('../src/ui');
    await (await import('../src/ui/registry')).loadScreens();
    this.app.addEventListener = () => undefined;
    this.game = this.as(() => new G(this.app as unknown as HTMLElement, this.ui as unknown as HTMLElement, (r, c, p, a) => { this.actions = a; return createUi(r, c, p, a); }));
    this.game.seed(11); this.game.lock.ignored = true; await this.as(() => this.game.boot());
    this.game.progress.setHero(hero); Object.assign(this.game.ctx.settings, { server, name: this.name });
    this.bot = new Bot(this.game); this.game.onStep = (dt) => this.bot.step(dt);
    for (const k of ['duel:start', 'duel:round', 'duel:go', 'duel:end', 'duel:net'] as const) this.game.ctx.bus.on(k, (e) => { this.heard.push(k === 'duel:end' ? `fin:${(e as { final: boolean }).final}` : k === 'duel:net' ? `net:${(e as { state: string }).state}` : k.slice(5)); });
    await this.as(() => this.game.toVillage()); return this;
  }
  step(dt: number): void { this.as(() => { this.game.advance(dt, false); }); }
  key(code: string): void { this.as(() => { this.win.dispatchEvent(new Key('keydown', { code })); this.win.dispatchEvent(new Key('keyup', { code })); }); }
  get screen(): string { return this.game.ui.screen; }
  get report(): DuelReport { return this.actions.arena.last()!; }
  get fighting(): boolean { return !!this.game.duel?.opponent?.open; }
  text(sel = 'section'): string { return this.ui.querySelector(sel)?.textContent ?? ''; }
  /** Frappe l'adversaire assez fort pour l'abattre, comme le ferait un très bon coup. */
  smite(): void {
    const f = this.game.duel?.opponent, p = this.game.ctx.player().position; if (!f?.alive || !this.fighting) return;
    const hit: OutgoingHit = { amount: 900, dir: 'left', kind: 'area', source: 'hero', point: f.position.clone().setY(1.2), push: f.position.clone().sub(p).setY(0).setLength(3) };
    this.as(() => { f.takeHit(hit); });
  }
  /** Abonnés au bus et objets de la scène : un aller-retour ne doit rien laisser. */
  get weight(): [number, number] { let n = 0, o = 0; for (const s of (this.game.ctx.bus as unknown as { map: Map<string, Set<unknown>> }).map.values()) n += s.size; this.game.ctx.scene.traverse(() => { o++; }); return [n, o]; }
  /** Modèles gardés en mémoire. Hughes est de la route, et de l'arène tant qu'il peut y être emmené. */
  get kept(): Set<ModelId> { return new Set((this.game.ctx.assets as unknown as { cache: Map<ModelId, unknown> }).cache.keys()); }
  only(place: LevelId): void { const due = neededAt(place, this.game.ctx.won?.() ?? 5); for (const [id, list] of Object.keys(MODELS).map((k) => [k, modelsOf(k as LevelId)]) as [LevelId, ModelId[]][]) for (const m of list) expect(this.kept.has(m), `${place} : ${m} de ${id}`).toBe(due.includes(m) || (m === 'n_hughes' && isNight(place) && this.game.ctx.tether?.() === 'rapt')); }
}

/** Fait vivre les jeux au rythme du monde réel jusqu'à ce que `ok` soit vrai. */
async function live(who: Side[], ok: () => boolean, what: string, max = 20, each?: () => void): Promise<void> {
  const from = performance.now(); let last = from;
  while (!ok()) {
    await wait(12); const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const s of who) s.step(dt); each?.();
    if (now - from > max * 1000) throw new Error(`attendu : ${what} ; ${who.map((s) => `${s.name} ${s.game.phase}/${s.screen}/${s.actions.arena.state().net} ${s.heard.join(' ')}`).join(' | ')}`);
  }
}
/** Hors ligne, rien n'attend l'horloge. */
async function play(s: Side, ok: () => boolean, what: string, max = 200, each?: () => void): Promise<void> {
  for (let i = 0; i < max * 60 && !ok(); i++) { s.step(DT); each?.(); if (i % 240 === 0) await wait(0); }
  expect(ok(), `${what} ; ${s.game.phase}/${s.screen} ${s.heard.join(' ')}`).toBe(true);
}
const still = async (s: Side): Promise<void> => { await vi.waitFor(() => { if (s.game.busy) throw new Error('en route'); }, { timeout: 20000, interval: 5 }); };

/** Le serveur des duels : lancé ici, ou celui de DISTANT. */
async function host(): Promise<string> {
  if (AWAY) { console.info(`serveur distant : ${AWAY}`); return AWAY; }
  const path = '../server/source/serveur.ts', { startServer } = await import(/* @vite-ignore */ path) as { startServer(o: object): Promise<Running> };
  const server = await startServer({ port: 0, parAdresse: 50, ...(TRUE ? null : { rules: FAST }) }); servers.push(server);
  return `ws://127.0.0.1:${server.port}`;
}
/** Mandataire : une ligne que l'on peut couper. */
async function wire(target: string): Promise<{ url: string; cut(): void; down(v: boolean): void }> {
  const name = '../server/node_modules/ws/wrapper.mjs';
  const { WebSocket: WS, WebSocketServer } = await import(/* @vite-ignore */ name) as { WebSocket: new (u: string) => Sock; WebSocketServer: new (o: object) => Sock & { address(): { port: number } | null; close(): void } };
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' }), all = new Set<Sock>(); let off = false;
  wss.on('connection', (c: Sock) => {
    if (off) { c.terminate(); return; }
    const far = new WS(target), early: [unknown, boolean][] = []; all.add(c); all.add(far);
    c.on('message', (d: unknown, binary: boolean) => { if (far.readyState === 1) far.send(d, { binary }); else early.push([d, binary]); });
    far.on('open', () => { for (const [d, binary] of early) far.send(d, { binary }); }); far.on('message', (d: unknown, binary: boolean) => { if (c.readyState === 1) c.send(d, { binary }); });
    for (const [x, y] of [[c, far], [far, c]] as const) { x.on('error', () => undefined); x.on('close', () => y.terminate()); }
  });
  await vi.waitFor(() => { if (!wss.address()) throw new Error('mandataire'); }); servers.push({ close: () => { for (const s of all) s.terminate(); wss.close(); } });
  return { url: `ws://127.0.0.1:${wss.address()!.port}`, cut: () => { for (const s of all) s.terminate(); all.clear(); }, down: (v) => { off = v; } };
}

beforeAll(() => {
  vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse); vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('MutationObserver', class { observe(): void { /* rien */ } disconnect(): void { /* rien */ } }); vi.stubGlobal('CSS', { escape: (s: string) => s });
  for (const k of ['Element', 'HTMLElement', 'HTMLInputElement']) vi.stubGlobal(k, k === 'HTMLInputElement' ? class {} : El);
  Object.defineProperties(El.prototype, {
    parentNode: { get(this: El) { return this.parent; }, configurable: true }, clientWidth: { value: 1280, configurable: true }, clientHeight: { value: 720, configurable: true },
    isConnected: { get(this: El) { let e: El = this; while (e.parent) e = e.parent; return sides.some((s) => s.ui === e); }, configurable: true },
  });
  Object.assign(El.prototype, {
    select: () => undefined, value: '', remove(this: El) { const p = this.parent; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parent = null; } },
    replaceWith(this: El, ...l: El[]) { const p = this.parent!; p.replaceChildren(...p.kids.flatMap((k) => (k === this ? l : [k]))); }, getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  });
  vi.spyOn(console, 'warn').mockImplementation((...a: unknown[]) => { warned.push(a.map(String).join(' ')); });
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { failed.push(a.map(String).join(' ')); });
  vi.spyOn(THREE.ObjectLoader.prototype, 'load').mockImplementation(() => undefined);
  const { spawn } = AssetLibrary.prototype;
  vi.spyOn(AssetLibrary.prototype, 'spawn').mockImplementation(function watched(this: AssetLibrary, id: ModelId) { const m = spawn.call(this, id), { play: go } = m; m.play = (name, o) => { if (!m.clips.some((c) => c.name === name)) mute.add(`${id}.${name}`); go(name, o); }; return m; });
  // Les vrais modèles, lus sur le disque au lieu du réseau ; ce que le jeu oublie de demander reste absent et se fait remarquer.
  // Sans navigateur, une parure se télécharge mais ne se décode pas : une image vide suffit.
  vi.spyOn(THREE.ImageBitmapLoader.prototype, 'loadAsync').mockImplementation(async (url) => { drawn.add(url); return {} as ImageBitmap; });
  vi.spyOn(AssetLibrary.prototype, 'preload').mockImplementation(async function preload(this: AssetLibrary, ids: ModelId[]) { await realModels({ assets: this } as unknown as Ctx, ids); });
});
beforeEach(() => { vi.stubGlobal('document', Object.assign(new EventTarget(), fakeDocument(), { createTextNode: (d: string) => new Txt(d), hidden: false, exitPointerLock: () => undefined })); warned.length = failed.length = sides.length = 0; });
afterEach(async () => {
  for (const s of sides) if (s.game) s.as(() => s.actions.arena.cancel());
  await Promise.all(servers.splice(0).map((s) => s.close()));
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('de bout en bout', () => {
  it('en ligne : salon, duel, bilan, revanche, coupure et retour, abandon, puis une nuit', async () => {
    const url = await host(), line = await wire(url), a = await new Side('Maud').open('brenna', url), b = await new Side('Isaure').open('sifa', line.url), both = [a, b];
    a.only('village');

    // Le salon, par les vrais écrans et le vrai clavier.
    for (const s of both) { s.as(() => { s.game.ctx.bus.emit('interact:use', { id: 'arene' }); }); await vi.waitFor(() => expect(s.screen).toBe('arena'), LOAD); }
    a.key('KeyC'); await live(both, () => !!a.actions.arena.state().code, 'un code de salon'); const code = a.actions.arena.state().code!; expect(code).toMatch(/^[A-Z0-9]{5}$/);
    await live(both, () => (a.ui.querySelector('.code') as (El & { value?: string }) | null)?.value === code, 'le code à l’écran');
    b.as(() => { b.actions.arena.online(code); });
    await live(both, () => both.every((s) => s.game.phase === 'duel'), 'la Fosse', 30); for (const s of both) { s.only('arene'); expect(s.screen).toBe('versus'); }
    expect(a.text()).toContain('Isaure'); expect(b.text()).toContain('Maud');
    await live(both, () => both.every((s) => s.fighting), 'le combat', 15); expect(a.screen).toBe('play');
    const pa = a.game.ctx.player(), pb = b.game.ctx.player(); expect(pa.position.distanceTo(pb.position)).toBeGreaterThan(5);

    // Un vrai échange entre deux robots : chacun voit l'autre là où il est, et les coups portent des deux côtés.
    a.bot.enable(true); b.bot.enable(true); const verdicts = { a: 0, b: 0 }; a.game.ctx.bus.on('player:hurt', () => { verdicts.a++; }); b.game.ctx.bus.on('player:hurt', () => { verdicts.b++; });
    let gap = 0; const over = (): boolean => a.heard.includes('fin:false') || b.heard.includes('fin:false');
    await live(both, () => (verdicts.a > 1 && verdicts.b > 1) || over(), 'des coups des deux côtés', 45, () => { if (!over()) gap = Math.max(gap, a.game.duel!.opponent!.position.distanceTo(pb.position)); });
    expect(verdicts.a + verdicts.b).toBeGreaterThan(1); expect(gap).toBeLessThan(3.5);
    a.bot.enable(false); b.bot.enable(false);

    // Maud finit le duel ; les deux bilans se répondent.
    const finish = async (s: Side): Promise<void> => { await live(both, () => both.every((x) => x.game.phase === 'report'), 'le bilan', 60, () => { s.smite(); }); };
    await finish(a); for (const s of both) { expect(s.screen).toBe('duel'); expect(s.report).toMatchObject({ mode: 'ligne', why: 'score', rematch: true }); }
    expect(a.report.won).toBe(!b.report.won); expect(a.report.score).toEqual([...b.report.score].reverse()); expect(Math.max(...a.report.score)).toBe(2); expect(a.report.reward).toBeUndefined();
    expect(a.game.progress.profile.arena.won + a.game.progress.profile.arena.lost).toBe(1); expect(a.text()).toContain('Isaure');

    // Revanche : l'un propose, l'autre accepte.
    a.key('KeyR'); await live(both, () => false || a.text().includes('Revanche proposée'), 'la demande'); await wait(150); expect(b.game.phase).toBe('report');
    b.key('KeyR'); await live(both, () => both.every((s) => s.game.phase === 'duel' && s.fighting), 'la revanche', 20);

    // La ligne d'Isaure tombe, puis revient : même duel, même score.
    line.down(true); line.cut(); await live(both, () => b.actions.arena.state().net === 'coupe' && !a.fighting && !b.fighting, 'la coupure');
    const before = b.game.duel!.opponent; line.down(false); await live(both, () => both.every((s) => s.fighting), 'le retour', 15); expect(b.game.duel!.opponent).toBe(before); expect(b.actions.arena.state().net).toBe('duel');
    a.heard.length = b.heard.length = 0; await live(both, () => both.every((s) => s.heard.includes('fin:false')), 'une manche à Isaure', 20, () => { b.smite(); });
    await live(both, () => both.every((s) => s.fighting), 'la manche suivante', 15);

    // Isaure s'en va par le menu de pause : elle perd, Maud gagne, sans revanche.
    b.key('Escape'); expect(b.screen).toBe('pause'); await live(both, () => a.fighting, 'le duel continue derrière la pause', 2);
    const lost = b.game.progress.profile.arena.lost, won = a.game.progress.profile.arena.won; b.as(() => { b.actions.arena.leave(); });
    await live(both, () => a.game.phase === 'report', 'le bilan de Maud', 15); expect(a.report).toMatchObject({ won: true, why: 'abandon', rematch: false }); expect(a.game.progress.profile.arena.won).toBe(won + 1); expect(b.game.progress.profile.arena.lost).toBe(lost + 1);
    expect(a.text()).toContain('a quitté la Fosse'); a.key('Escape'); await Promise.all(both.map(still));
    for (const s of both) { expect(s.game.phase).toBe('village'); expect(s.actions.arena.state()).toMatchObject({ net: 'ferme', code: null, mode: null }); s.only('village'); expect(s.game.ctx.player().hp).toBe(s.game.ctx.stats().maxHp); }
    expect(loadSave(b.store).profile.arena).toEqual(b.game.progress.profile.arena);

    await a.as(() => a.game.startNight(1)); a.only('forge'); await play(a, () => a.game.ctx.foes().aliveCount() > 0, 'les premiers Sourds', 60); expect(a.game.ctx.player().alive).toBe(true);
    expect(warned.filter((w) => w.includes('non préchargé') || w.includes('indisponible'))).toEqual([]); expect([...mute]).toEqual([]); expect(failed).toEqual([]);
  }, 240_000);

  it('un code tapé puis Entrée, une panne puis Réessayer, et un inconnu déjà là', async () => {
    const url = await host(), line = await wire(url), a = await new Side('Maud').open('brenna', url), b = await new Side('Isaure').open('sifa', line.url), both = [a, b];
    const pit = async (s: Side): Promise<void> => { s.as(() => s.game.openArena()); await vi.waitFor(() => expect(s.screen).toBe('arena'), LOAD); }, retry = (s: Side): void => { s.as(() => { s.ui.querySelector('.gate')!.click(); }); };
    const type = (s: Side, code: string): void => { const f = s.ui.querySelectorAll('.pit-two input')[1] as El & { value: string }; f.value = code; let kept = true; s.as(() => { for (const fn of f.on.get('keydown')!) fn({ code: 'Enter', preventDefault: () => { kept = false; } }); }); expect(kept).toBe(false); };
    for (const s of both) await pit(s);

    // La ligne d'Isaure est morte : chaque demande est relancée telle quelle.
    line.down(true); b.key('KeyC'); await live(both, () => b.screen === 'offline', 'la panne'); expect(b.text()).toContain('Le serveur ne répond pas');
    line.down(false); retry(b); await live(both, () => b.actions.arena.state().net === 'salon', 'le salon redemandé'); expect(b.actions.arena.state().code).toMatch(/^[A-Z0-9]{5}$/); b.key('Escape'); expect(b.actions.arena.state().net).toBe('ferme');
    line.down(true); b.key('KeyV'); await live(both, () => b.screen === 'offline', 'la panne'); line.down(false); retry(b); await live(both, () => b.actions.arena.state().net === 'recherche', 'la recherche redemandée'); b.key('Escape');
    a.key('KeyC'); await live(both, () => !!a.actions.arena.state().code, 'le code'); const code = a.actions.arena.state().code!;
    line.down(true); type(b, code.toLowerCase()); await live(both, () => b.screen === 'offline', 'la panne'); expect(b.text('.gate')).toContain(code); line.down(false); retry(b);
    await live(both, () => both.every((s) => s.fighting), 'le combat', 30);

    // Le serveur oublie Isaure pour de bon : nouveau salon proposé, jamais l'ancien.
    b.as(() => { b.game.duel!.desk.link!.close(); }); await live(both, () => b.screen === 'offline', 'la coupure'); expect(b.text()).toContain('Ouvrir un nouveau salon'); expect(b.report.why).toBe('coupure');
    await live(both, () => a.game.phase === 'report', 'le bilan de Maud', 20); a.key('Escape'); await still(a); await pit(a);
    // Depuis la Fosse, avec un inconnu qui cherche et des chargements lents.
    a.key('KeyV'); await live(both, () => a.actions.arena.state().net === 'recherche', 'l’inconnu'); const { places } = b.game, load = places.load.bind(places); places.load = async (m, k) => { await wait(1000); await load(m, k); };
    b.as(() => { (b.game.duel as unknown as { offline(why: string, code: string | null): void }).offline('coupure', null); }); expect(b.text()).toContain('Chercher un autre adversaire'); retry(b);
    await live(both, () => both.every((s) => s.fighting), 'le duel malgré la lenteur', 40); expect(failed).toEqual([]);
  }, 120_000);

  it('hors ligne : un défi contre chaque champion, payé une fois, puis le village et la nuit', async () => {
    const s = await new Side('Oric').open('oric'); let gold = s.game.progress.profile.gold, weight: number[] = [];
    for (const [i, c] of CHAMPIONS.entries()) {
      s.as(() => { s.game.openArena(); }); await vi.waitFor(() => expect(s.screen).toBe('arena'), LOAD);
      expect(s.actions.arena.rivals().map((r) => r.open)).toEqual(CHAMPIONS.map((_, k) => k <= i));
      s.key(`Digit${i + 1}`); await still(s); await play(s, () => s.game.phase === 'duel', c.name, 5); expect(s.text()).toContain(c.name); s.only('arene');
      s.bot.enable(true); await play(s, () => s.fighting, 'le combat', 10); s.step(DT); s.step(DT); expect((s.ui.querySelector('.guide') as unknown as { classes: string[] }).classes.includes('on'), c.name).toBe(i === 0); await play(s, () => !s.fighting || s.game.duel!.machine!.time > 8, 'un échange', 20); s.bot.enable(false);
      await play(s, () => s.game.phase === 'report', 'le bilan', 400, () => { s.smite(); });
      expect(s.report).toMatchObject({ mode: 'defi', won: true, rival: c.name }); expect(s.report.reward).toContain(`${c.gold} or`); expect(s.report.look).toBe(giftText(c.id)); expect(s.text()).toContain('Parure gagnée'); expect(s.game.progress.profile.gold).toBe(gold += c.gold); expect(s.text()).toContain('La Fosse est à vous');
      const after = CHAMPIONS[i + 1]; if (after) expect(s.text('.page-f')).toContain(`Affronter ${after.name}`); else expect(s.text('.page-f')).not.toContain('Affronter');
      s.key('Escape'); await still(s); expect(s.game.phase).toBe('village'); s.only('village');
      if (i === 0) weight = s.weight; else expect(s.weight, c.name).toEqual(weight);
    }
    expect(s.game.progress.profile.arena).toMatchObject({ beaten: CHAMPIONS.map((c) => c.id), won: CHAMPIONS.length, lost: 0 });
    // Sans repasser par le village : présentation passée d'une touche, puis le rang suivant depuis le bilan.
    s.game.progress.profile.arena.beaten = ['perrine']; s.as(() => { s.actions.arena.fight('perrine'); }); await still(s); await play(s, () => s.screen === 'versus', 'la présentation', 5); s.key('Space'); s.step(DT); s.step(DT); expect(s.screen).toBe('play');
    await play(s, () => s.game.phase === 'report', 'le bilan', 400, () => { s.smite(); }); s.key('KeyN'); await still(s); await play(s, () => s.screen === 'versus', 'le suivant', 5); expect(s.text()).toContain(CHAMPIONS[1]!.name); s.only('arene'); s.key('Enter'); s.step(DT); s.step(DT); expect(s.screen).toBe('play');
    s.as(() => { s.actions.arena.leave(); }); await still(s); Object.assign(s.game.progress.profile.arena, { beaten: CHAMPIONS.map((c) => c.id), won: CHAMPIONS.length, lost: 0 });
    // Un champion déjà battu ne paie plus.
    s.as(() => { s.actions.arena.fight('perrine'); }); await still(s); await play(s, () => s.game.phase === 'report', 'le bilan', 400, () => { s.smite(); }); expect(s.report.mode).toBe('entrainement'); expect(s.report.reward).toBeUndefined(); expect(s.game.progress.profile.gold).toBe(gold);
    s.key('Escape'); await still(s);
    // Les outils de développement mènent au même bilan.
    await s.as(async () => {
      (await import('../src/game/dev')).install(s.game); const dev = window.__jeu!; expect((await dev.duel('entrainement:sifa')).lieu).toBe('arene'); dev.manche(true); expect(dev.manche(false).phase).toBe('duel'); expect(dev.manche(true)).toMatchObject({ phase: 'report', ecran: 'duel' }); expect(s.report).toMatchObject({ won: true, score: [2, 1] });
      await dev.duel(null, 'brenna'); while (!s.fighting) dev.tick(0.1); dev.tempsDuel(0.1); dev.tick(0.3); expect(s.fighting).toBe(false); expect((await dev.toVillage()).phase).toBe('village'); s.game.progress.setHero('oric'); s.game.progress.wear('oric', 'braise'); s.game.progress.wear('oric', 'airain');
    });
    // Celles des champions ne sont pas restées ; la nôtre se charge en montant, et le marteau la porte dès la première image.
    const looks = (): string[] => [...(s.game.ctx.assets as unknown as { looks: Map<string, unknown> }).looks.keys()]; expect(looks()).toEqual([]);
    s.game.onStep = (dt) => s.bot.step(dt); await s.as(() => s.game.startNight(1)); s.only('forge'); expect(looks()).toEqual(['w_marteau airain']); expect([...drawn].some((u) => u.includes('w_marteau_airain_color'))).toBe(true);
    let held = ''; s.game.ctx.camera.getObjectByName('hero_weapon')!.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) held = m.name; }); expect(held).toBe('w_marteau_airain');
    s.bot.enable(true); await play(s, () => s.game.progress.run.kills > 2, 'trois Sourds abattus', 120); expect(s.game.ctx.stats().maxHp).toBeLessThan(270);
    expect(warned.filter((w) => w.includes('non préchargé') || w.includes('indisponible'))).toEqual([]); expect([...mute]).toEqual([]); expect(failed).toEqual([]);
  }, 240_000);
  it('à pied : la phrase du premier départ reste à l’écran ; en courant droit sur eux, les Sourds sont là des deux côtés ; le dernier tombe et s’efface', async () => {
    const s = await new Side('Marcheur').open('brenna'), { game } = s, { ctx, places, progress } = game, at = ctx.player().position, [ox, oz] = ORIGIN.chemin;
    /** Images entières : la préparation du lieu voisin avance avec elles. */
    const go = async (ok: () => boolean, what: string, max = 60): Promise<void> => { for (let i = 0; i < max * 60 && !ok(); i++) { s.as(() => { game.advance(DT, false); places.pacer.beat(); }); if (s.screen !== 'play') s.as(() => { game.resume(); }); if (i % 2 === 0) await wait(0); } expect(ok(), `${what} ; ${game.phase}/${s.screen} en ${at.x.toFixed(1)} ; ${at.z.toFixed(1)}`).toBe(true); };
    const out = async (): Promise<void> => { const { portail } = PASSAGES; s.as(() => { s.bot.head(new THREE.Vector3(portail.at[0] + 1.5, 0, portail.at[1])); }); await go(() => places.id === 'chemin', 'le chemin', 90); };
    const line = 'Suivez le chemin. Le feu de veille vous attend au bout.'; progress.profile.seenGuide = false; await out(); s.as(() => { s.bot.head(new THREE.Vector3(ox, 0, oz + 24)); }); await go(() => at.z < -43, 'la sortie de la galerie'); expect(s.text('.announce')).toContain(line);
    progress.profile.nightsWon = 2; const list = () => ctx.foes().list.filter((f) => f.alive), corpses = (): number => (ctx.foes() as unknown as { corpses: unknown[] }).corpses.length;
    for (const side of [0, 1] as const) {
      await s.as(() => game.toVillage()); (progress.village as { turn: number }).turn = side; await out(); expect(list()).toHaveLength(2);
      const [x, z] = SPOTS.foes[side], far = (): number => Math.hypot(at.x - ox - x, at.z - oz - z), first = list().map((f) => f.position.clone()); s.as(() => { s.bot.head(new THREE.Vector3(x + ox, 0, z + oz)); });
      // Ils n'ont pas paru sous ses yeux : les mêmes, à la même place, du portail jusqu'à eux.
      await go(() => { ctx.player().heal(1e4); return far() < GUET.wake + 2.5; }, 'le groupe'); expect(list().map((f, i) => f.position.distanceTo(first[i]!) < 0.1)).toEqual([true, true]);
      await go(() => game.mode!.live.size === 1, 'l’éveil', 10); s.as(() => { s.bot.head(null); });
      s.as(() => { for (const f of list()) f.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: f.position.clone().setY(f.position.y + 1), push: new THREE.Vector3(1, 0, 0) }); }); const last = ctx.foes().list.at(-1)! as unknown as { body: { root: THREE.Object3D; sink: number } };
      await go(() => corpses() === 2, 'deux corps', 1); await go(() => corpses() === 0, 'plus un corps', 20); expect(last.body.root.parent).toBeNull();
    }
    expect(warned.filter((w) => w.includes('non préchargé') || w.includes('indisponible'))).toEqual([]); expect(failed).toEqual([]);
  }, 120_000);
});

/** Banc : DUELS=n duels du robot contre chaque champion, avec HEROS. DISTRAIT=0.5 : la moitié des coups lui échappent, comme à un joueur moyen. */
const DUELS = Number(process.env['DUELS'] ?? 0);
if (DUELS > 0) describe('banc des champions', () => {
  it('robot contre champions', async () => {
    const hero = (process.env['HEROS'] ?? 'brenna') as HeroId, s = await new Side('Robot').open(hero); s.bot.enable(true);
    const blind = Number(process.env['DISTRAIT'] ?? 0), luck = mulberry32(5), seen = (s.bot as unknown as { threats: unknown[] }); let hurt = 0;
    s.game.ctx.bus.on('foe:windup', () => { if (luck() < blind) seen.threats.pop(); }); s.game.ctx.bus.on('player:hurt', (e) => { hurt += e.amount; });
    for (const c of CHAMPIONS.filter((_, i) => (process.env['RANGS'] ?? '123456').includes(String(i + 1)))) {
      hurt = 0; let won = 0, mine = 0, his = 0, time = 0;
      for (let k = 0; k < DUELS; k++) {
        s.game.seed(101 + k * 17); s.game.progress.profile.arena.beaten = CHAMPIONS.map((x) => x.id); await s.as(() => s.game.startDuel(c.id)); await play(s, () => s.game.phase === 'report', c.name, 900);
        const r = s.report; if (r.won) won++; mine += r.score[0]; his += r.score[1]; time += r.time; s.key('Escape'); await still(s);
      }
      console.log(`DUEL ${hero} ${c.id} ${won}/${DUELS} manches ${mine}-${his} durée ${Math.round(time / DUELS)} s, ${(hurt / (mine + his)).toFixed(0)} PV perdus par manche`);
    }
  }, 900_000);
});
