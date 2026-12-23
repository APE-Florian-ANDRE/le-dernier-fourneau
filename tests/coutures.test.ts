/** Coutures : vrai héros, vrais Sourds, vraie progression, vrais HUD et effets, sur le même bus. Seuls le DOM, le rendu et la sortie audio sont factices. */
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { heroCues } from '../src/audio/cues/hero';
import { Later, type Kit } from '../src/audio/cues/kit';
import { worldCues } from '../src/audio/cues/world';
import { AssetLibrary } from '../src/core/assets';
import { EventBus, type GameEvents } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { Ctx, EliteId, Foe, FoeKind, FoeSystem, HeroId, HitResult, Oaths, OathId, PlayerSystem } from '../src/core/types';
import { createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { vigilHardness } from '../src/foes/director';
import { createFx } from '../src/fx';
import { nightBonus } from '../src/game/balance';
import { Arsenal } from '../src/game/arsenal';
import { Bot } from '../src/game/bot';
import { computeMods, nightShards, vigilShards } from '../src/game/challenge';
import type { Game } from '../src/game/game';
import { Pickups } from '../src/game/pickups';
import { defaultSettings, SAVE_KEY } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { COMBO, EXECUTE, PERFECT, SHOVE, STAMINA } from '../src/player/tuning';
import { flatLevel, MemoryStore } from './aide';
import { type El, fakeDocument } from './fauxdom';

const DT = 1 / 60;
let clock = 0, win: EventTarget;
class Key extends Event { code: string; repeat = false; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
beforeAll(() => {
  vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse); vi.stubGlobal('document', fakeDocument());
  vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(performance, 'now').mockImplementation(() => clock * 1000);
});
beforeEach(() => {
  // Une fenêtre neuve : les héros des essais précédents n'entendent plus rien.
  win = Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720, matchMedia: () => ({ matches: true }), localStorage: new MemoryStore() });
  vi.stubGlobal('window', win);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const key = (code: string, on = true): void => { win.dispatchEvent(new Key(on ? 'keydown' : 'keyup', { code })); };
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(new Mouse(on ? 'mousedown' : 'mouseup', { button: n })); };

/** Le jeu sans sa boucle : les systèmes sont créés dans le même ordre que `Game`. */
async function world(save?: object, seed = 7) {
  const store = new MemoryStore(); if (save) store.setItem(SAVE_KEY, JSON.stringify(save));
  const level = flatLevel(); let player: PlayerSystem, foes: FoeSystem, progress: ProgressImpl;
  const ctx: Ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(80, 16 / 9, 0.05, 400), bus: new EventBus(), assets: new AssetLibrary(), settings: defaultSettings(),
    level: () => level, player: () => player, foes: () => foes, stats: () => progress.stats(), rng: mulberry32(seed), mods: () => progress.mods(),
  };
  progress = new ProgressImpl(ctx, store); progress.arm(new Arsenal(ctx, progress.run));
  const { Hud } = await import('../src/ui/hud'), hud = new Hud(ctx, progress, (t) => { said.push(t); });
  const said: string[] = [], sounds: string[] = [];
  const voices = { play: (n: string) => { sounds.push(n); return null; }, stop: () => undefined, chance: () => false, range: (a: number) => a, distance: () => 5 };
  const kit = { ctx, voices, mix: { duck: () => undefined, ac: { currentTime: 0 } }, later: new Later() } as unknown as Kit; heroCues(kit); worldCues(kit);
  player = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); foes = createFoes(ctx);
  const director = createDirector(ctx), fx = createFx(ctx), pickups = new Pickups(ctx, (n) => progress.addXp(n));
  ctx.bus.on('wave:end', () => pickups.callAll()); ctx.bus.on('night:dawn', () => pickups.callAll());
  const bot = new Bot({ phase: 'night', ctx } as unknown as Game), log: { [K in keyof GameEvents]?: GameEvents[K][] } = {};
  const end = { won: false, dead: false, levels: 0 }; let t = 0, cards = 0;
  ctx.bus.on('night:won', () => { end.won = true; }); ctx.bus.on('player:death', () => { end.dead = true; }); ctx.bus.on('level:up', () => { end.levels++; });
  const of = <K extends keyof GameEvents>(k: K): GameEvents[K][] => (log[k] ?? []) as GameEvents[K][];
  const keep = <K extends keyof GameEvents>(...ks: K[]): void => { for (const k of ks) ctx.bus.on(k, (e) => { ((log[k] ??= []) as GameEvents[K][]).push(e); }); };
  keep('player:combo', 'player:execute', 'player:shove', 'player:perfect', 'slowmo', 'foe:spawn', 'foe:death', 'wave:end', 'elite:spawn', 'quest:progress', 'pickup');
  const step = (directed: boolean): void => {
    t += DT; clock += DT; player.update(DT, t);
    if (directed) director.update(DT, t);
    foes.update(DT, t); progress.update(DT, t); pickups.update(DT, t); fx.update(DT, t); hud.update(DT); kit.later.update(DT); bot.step(DT);
    while (cards < end.levels) { const c = bot.choose(progress.draw()); if (c) progress.pick(c); cards++; }
  };
  /** Départ de nuit, dans l'ordre de `Game.startNight`. */
  const begin = (hero: HeroId, night: number, directed = true): void => {
    end.won = end.dead = false; end.levels = cards = 0;
    progress.startRun(hero); player.setHero(hero); player.setCombat(true); player.teleport(level.spawn.position, 0); player.heal(1e4); player.setControl(true); hud.setPlace('forge');
    if (directed) director.start(night === VIGIL_SPEC.index ? VIGIL_SPEC : NIGHTS[night - 1]!);
  };
  const run = (s: number, directed = false): void => { for (let i = Math.round(s / DT); i > 0; i--) step(directed); };
  /** Le robot joue jusqu'à l'aube ou la mort. `god` : les coups sont parés ou évités normalement, mais ne tuent pas. */
  const play = (o: { god?: boolean; until?: () => boolean; max?: number } = {}): void => {
    bot.enable(true); const stop = t + (o.max ?? 1500);
    while (!end.won && !end.dead && t < stop && !o.until?.()) { step(true); if (o.god && player.alive) player.hp = Math.max(player.hp, progress.stats().maxHp * 0.6); }
    bot.enable(false);
  };
  const finish = (won: boolean, night: number) => { const r = progress.endRun(won, night); director.stop(); foes.clear(); pickups.clear(); return r; };
  const foe = (kind: FoeKind, z: number, elite?: EliteId): Foe => (foes as unknown as { spawn(k: FoeKind, p: THREE.Vector3, h: number, e?: EliteId): Foe }).spawn(kind, new THREE.Vector3(0, 0, -z), 1, elite);
  const q = (sel: string): El => (hud.el as unknown as El).querySelector(sel)!;
  const saved = (): Record<string, unknown> => JSON.parse(store.getItem(SAVE_KEY)!) as Record<string, unknown>;
  return { ctx, store, player, foes, progress, director, hud, bot, fx, said, sounds, of, begin, run, play, finish, foe, q, saved, end };
}
type World = Awaited<ReturnType<typeof world>>;
const swear = (w: World, o: Oaths): void => { for (const [id, n] of Object.entries(o)) w.progress.setOath(id as OathId, n); };
/** Vieux format : aucun des champs ajoutés par le défi, l'équipement ou les quêtes. */
const OLD = { version: 1, gold: 340, hero: 'oric', nightsWon: 3, best: { 1: 190, 2: 240, 3: 260 }, upgrades: { trempe: 2 }, gear: ['gants_suie', 'brassard_cuivre', 'plaque_ancienne'], seenGuide: true, settings: { volume: 0.4 }, village: { event: null, freeChests: 1 } };

describe('événements', () => {
  const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  it('chaque événement du contrat est émis, et chacun a au moins un auditeur', () => {
    const contract = src['../src/core/events.ts']!, rest = Object.entries(src).filter(([f]) => !f.endsWith('core/events.ts')).map(([, t]) => t).join('\n');
    const names = [...contract.matchAll(/^ {2}'?([a-z]+(?::[a-z]+)?)'?: /gm)].map((m) => m[1]!); expect(names.length).toBe(67);
    // Contrat posé, chantiers en cours (gestes, arène, serments) : à retirer d'ici dès que l'événement vit.
    const coming = new Set(['hero:emote', 'oath:set', 'duel:start', 'duel:round', 'duel:go', 'duel:end', 'duel:net']);
    for (const k of names.filter((n) => !coming.has(n))) { expect(new RegExp(`emit\\(\\s*'${k}'`).test(rest), `${k} : jamais émis`).toBe(true); expect(new RegExp(`\\.on\\(\\s*'${k}'`).test(rest), `${k} : jamais écouté`).toBe(true); }
  });
  it('les gains annoncés au registre sont ceux que verse la progression', async () => {
    const { dawnPay, heatPays, topDawn } = await import('../src/ui/data');
    for (const o of [{}, { fonte: 2 }, { hate: 2, meute: 1, elites: 3 }] as Oaths[]) {
      const m = computeMods(o), p = heatPays(m.heat, 5); expect([p.gold, p.xp]).toEqual([Math.round((m.gold - 1) * 100), Math.round((m.xp - 1) * 100)]);
      for (const night of [1, 2, 3, 4, 5]) for (const best of [0, 4, 30]) expect(dawnPay(m.heat, night, best).total).toBe(nightShards(m.heat, best, night));
      for (const won of [0, 2, 5]) for (const best of [{}, { 1: 9, 3: 2 }] as Record<number, number>[]) expect(topDawn(m.heat, won, best).total).toBe(Math.max(...[1, 2, 3, 4, 5].filter((n) => n <= won + 1).map((n) => nightShards(m.heat, best[n] ?? 0, n))));
    }
  });
});

describe('serment, nuit, récompense, bilan', () => {
  it('le serment durcit les vrais Sourds, puis la nuit tenue paie et se sauvegarde', async () => {
    const o: Oaths = { fonte: 2, tranchant: 1, fragile: 1, elites: 3 }, plain = await world({ nightsWon: 1 }), w = await world({ nightsWon: 1 });
    swear(w, o); const m = computeMods(o); expect(m.heat).toBe(7);
    for (const x of [plain, w]) x.begin('brenna', 1);
    expect(w.said).toEqual([]); expect(w.player.hp).toBe(Math.round(110 * 0.88)); expect(plain.player.hp).toBe(110); expect(w.q('.wave').textContent).toContain('Ferveur 7');
    for (const x of [plain, w]) x.play({ until: () => x.of('foe:spawn').some((e) => !e.foe.elite) });
    const a = plain.of('foe:spawn')[0]!.foe, b = w.of('foe:spawn').find((e) => !e.foe.elite)!.foe;
    expect(b.maxHp / a.maxHp).toBeCloseTo(1.16, 1); // `might` et non `damageK` : l'aura d'un meneur voisin fausserait la mesure.
    expect((b as unknown as { might: number }).might / (a as unknown as { might: number }).might).toBeCloseTo(1.12, 5);
    w.progress.setOath('fonte', 0); expect(w.progress.mods()).toEqual(m);
    w.play({ god: true }); expect(w.end).toMatchObject({ won: true, dead: false }); expect(w.of('elite:spawn').length).toBeGreaterThan(0);
    const base = w.progress.run.gold, r = w.finish(true, 1), waves = NIGHTS[0]!.waves.flatMap((x) => x.groups).reduce((n, g) => n + g.count, 0);
    expect(r).toMatchObject({ won: true, night: 1, kills: waves, heat: 7, heatRecord: true, shards: 2 + 2 + 21, record: true });
    expect(r.gold).toBe(Math.round((base + nightBonus(1)) * m.gold)); expect(r.bestCombo).toBeGreaterThan(5); expect(r.executions).toBe(w.of('player:execute').length);
    expect(w.saved()).toMatchObject({ gold: r.gold, shards: 25, heatBest: { 1: 7 }, oaths: o, nightsWon: 1 }); expect(w.progress.mods().heat).toBe(0);
  }, 60_000);
});

describe('quête, pièce, valeurs, sauvegarde', () => {
  it('une quête de parade avance sous les vrais coups, se rend, et ouvre la suivante', async () => {
    const w = await world({ nightsWon: 1, seenGuide: true }); expect(w.progress.acceptQuest('maud_1')).toBe(true);
    w.begin('brenna', 1);
    let n = 0; const s = w.player;
    while (n < 6) { const f = w.foe('piocheur', 1.4); button(2); w.run(DT * 2); const hit = s.receiveHit({ amount: 8, dir: s.guard.dir, kind: 'light', from: f.position, sourceId: f.id }); expect(hit).toBe('parried'); n++; button(2, false); w.foes.clear(); w.run(0.5); }
    expect(w.of('quest:progress').at(-1)).toMatchObject({ id: 'maud_1', count: 6, ready: true }); w.run(3); expect(w.said.some((t) => t.startsWith('Objectif atteint'))).toBe(true); expect(w.sounds).toContain('plume');
    const r = w.finish(true, 1); expect(r.quests).toEqual([{ title: 'Le son de l’acier', count: 6, goal: 6, ready: true }]);
    const gold = w.progress.profile.gold; expect(w.progress.claimQuest('maud_1')).toBeTruthy(); expect(w.progress.profile.gold).toBe(gold + 25);
    expect(w.progress.quests().find((k) => k.id === 'maud_2')!.state).toBe('offerte'); expect(w.saved()['quests']).toMatchObject({ maud: { step: 1, accepted: false } });
  });
  it('la dernière quête donne sa pièce ; portée, elle change le vrai coup, et la sauvegarde relue la garde', async () => {
    const w = await world({ nightsWon: 5, gear: ['contrepoids_plomb'], equipped: { arme: 'contrepoids_plomb' }, shards: 40, gold: 900, quests: { maud: { step: 4, count: 0, accepted: false } } });
    expect(w.progress.acceptQuest('maud_5')).toBe(true); w.begin('brenna', 5, false); const chief = w.foe('sonneur', 3) as Foe & { attack: unknown; state: string };
    // Il sonne pour de bon à 66 % ; on brise sa cloche à coups d'épée.
    chief.takeHit({ amount: chief.maxHp * 0.36, dir: 'left', kind: 'light', point: chief.position.clone(), push: new THREE.Vector3(0, 0, -1), source: 'hero' });
    for (let i = 0; i < 1800 && !w.of('quest:progress').length; i++) {
      w.run(DT); w.player.hp = 110;
      if ((chief.attack as { shape?: string } | null)?.shape === 'bell' && chief.state === 'windup') chief.takeHit({ amount: 40, dir: 'left', kind: 'light', point: chief.position.clone(), push: new THREE.Vector3(0, 0, -1), source: 'hero' });
    }
    expect(w.of('quest:progress').at(-1)).toMatchObject({ id: 'maud_5', ready: true }); w.finish(true, 5);
    expect(w.progress.claimQuest('maud_5')).toBeTruthy(); expect(w.progress.profile.gear).toContain('trempe_perdue'); expect(w.progress.profile.equipped.arme).toBe('contrepoids_plomb');
    const strike = (): number => { w.begin('brenna', 1, false); const f = w.foe('enclume', 1.7), hp = f.hp; button(0); w.run(0.05); button(0, false); w.run(0.7); const d = hp - f.hp; w.finish(false, 1); expect(d).toBeGreaterThan(0); return d; };
    const before = strike(); expect(w.progress.equip('trempe_perdue')).toBe(true); expect(w.sounds).toContain('sangle'); expect(strike() / before).toBeCloseTo(1.06, 2);
    expect(w.progress.improveGear('trempe_perdue')).toBe(true); const damage = w.progress.stats().damage; expect(damage).toBeCloseTo(19 * 1.075, 5);
    const again = await world(w.saved()); again.progress.setHero('brenna'); expect(again.progress.stats().damage).toBeCloseTo(damage, 5);
    expect(again.progress.gear().items.find((i) => i.id === 'trempe_perdue')).toMatchObject({ equipped: true, level: 2 }); expect(again.progress.quests().filter((k) => k.npc === 'maud').every((k) => k.state === 'faite')).toBe(true);
  }, 30_000);
});

describe('gestes reliés au HUD, aux effets et aux sons', () => {
  const ready = async (): Promise<World> => { const w = await world({ nightsWon: 1, seenGuide: true }); w.begin('brenna', 1, false); w.run(0.1); return w; };
  it('élan : la jauge suit le héros, le palier sonne, la blessure l’entame', async () => {
    const w = await ready(), f = w.foe('enclume', 1.7); expect(w.q('.combo').classes).not.toContain('on');
    for (let i = 0; i < 600 && w.player.combo!.tier < 1; i++) { button(0); w.run(DT); f.hp = f.maxHp; w.player.hp = 110; w.player.stamina = 100; } button(0, false); w.run(DT);
    expect(w.player.combo!.count).toBeGreaterThanOrEqual(COMBO.steps[1]!); expect(w.q('.combo').classes).toContain('on'); expect(w.q('.combo').dataset['tier']).toBe('1'); expect(w.sounds).toContain('elan');
    w.foes.clear(); w.player.receiveHit({ amount: 5, dir: 'up', kind: 'area', from: new THREE.Vector3(0, 0, -2), sourceId: -1, unblockable: true });
    expect(w.of('player:combo').at(-1)).toMatchObject({ tier: 0, lost: true }); w.run(DT); expect(w.q('.combo').classes).not.toContain('on');
  });
  it('mise à mort : la marque paraît sur le Sourd ébranlé, le coup l’achève et rend la vie', async () => {
    const w = await ready(), f = w.foe('piocheur', 1.6); f.hp = f.maxHp * 0.3; f.stagger(3); w.run(DT); expect(f.finishable).toBe(true);
    const mark = w.q('.mark-f'); expect(mark.classes).toContain('kill'); expect(mark.textContent).toContain('Achever');
    w.player.hp = 60; button(0); w.run(0.05); button(0, false); w.run(0.7);
    expect(f.alive).toBe(false); expect(w.of('player:execute')[0]).toMatchObject({ foe: f, heal: EXECUTE.heal }); expect(w.player.hp).toBe(60 + EXECUTE.heal); expect(w.sounds).toContain('acheve'); expect(w.progress.run.kills).toBe(1);
  });
  it('bourrade : le vrai Sourd recule, chancelle, perd sa plaque ; le lourd tient bon', async () => {
    const w = await ready(), f = w.foe('piocheur', 1.7, 'cuirasse') as Foe & { state: string; plated: boolean }, d = f.position.length(), sp = w.player.stamina;
    expect(w.said.length).toBe(0); w.run(0.3); f.position.set(0, 0, -1.7); button(2); w.run(0.1); button(0); w.run(0.15);
    expect(w.of('player:shove')).toEqual([{ hits: 1 }]); expect([f.state, f.plated]).toEqual(['stagger', false]); expect(f.hp).toBe(f.maxHp); expect(w.player.stamina).toBeLessThan(sp - SHOVE.cost + 1); expect(w.sounds).toContain('bourrade');
    w.run(0.3); expect(f.position.length()).toBeGreaterThan(d); button(0, false); button(2, false); w.foes.clear(); w.run(1.5);
    const big = w.foe('enclume', 1.9) as Foe & { state: string }; button(2); w.run(0.1); button(0); w.run(0.15); expect(w.of('player:shove')).toHaveLength(2); expect(big.state).not.toBe('stagger'); button(0, false); button(2, false);
  });
  it('esquive parfaite : au dernier instant, le souffle revient, le monde ralentit, le mot s’affiche', async () => {
    const w = await ready(), sp = w.player.stamina, hit = (): HitResult => w.player.receiveHit({ amount: 12, dir: 'left', kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 9 });
    key('Space'); w.run(0.1); key('Space', false); expect(w.player.stamina).toBeLessThanOrEqual(sp - STAMINA.dodge + 1); expect(hit()).toBe('dodged');
    expect(w.of('player:perfect')).toHaveLength(1); expect(w.of('slowmo')).toEqual([{ rate: PERFECT.slow, time: PERFECT.slowTime }]); expect(w.player.stamina).toBeGreaterThanOrEqual(sp - 0.5);
    expect(w.player.combo!.count).toBe(COMBO.dodge); expect(w.q('.riposte').textContent).toContain('Esquive parfaite'); expect(w.sounds).toContain('instant');
    w.run(1); key('Space'); w.run(PERFECT.window + 0.05); key('Space', false); expect(hit()).toBe('dodged'); expect(w.of('player:perfect')).toHaveLength(1);
  });
  it('soin réduit : une provision ramassée ne subit la règle qu’une fois', async () => {
    const w = await ready(), m = { ...w.progress.mods(), healing: 0.5 }; w.ctx.mods = () => m; w.player.hp = 40;
    const chief = w.foe('sonneur', 3); w.ctx.bus.emit('boss:phase', { foe: chief, phase: 1 }); w.foes.clear();
    for (let x = -4; x <= 4 && w.player.hp === 40; x += 0.8) for (let z = -7; z <= 1 && w.player.hp === 40; z += 0.8) { w.player.position.set(x, 0, z); w.run(0.1); }
    expect(w.player.hp).toBe(49);
  });
});

describe('vieille sauvegarde', () => {
  it('se charge, s’habille, joue une nuit et se relit au nouveau format', async () => {
    const w = await world(OLD), p = w.progress.profile;
    expect(p).toMatchObject({ gold: 340, hero: 'oric', nightsWon: 3, upgrades: { trempe: 2 }, shards: 0, oaths: {}, heatBest: {}, bestVigil: 0, equipped: { torse: 'plaque_ancienne', mains: 'brassard_cuivre' }, gearLevels: { brassard_cuivre: 2 } });
    expect(p.settings.volume).toBe(0.4); expect(w.progress.stats().armor).toBeCloseTo(0.1 + 0.06 + 0.03 * 1.25, 5); expect(w.progress.unlocked('serments')).toBe(true); expect(w.progress.unlocked('veille')).toBe(false);
    w.begin('oric', 4); w.play({ god: true }); expect(w.end.won).toBe(true); const r = w.finish(true, 4); expect(r).toMatchObject({ won: true, shards: 2 }); expect(r.heat).toBeUndefined();
    const again = (await world(w.saved())).progress; expect(again.profile).toEqual(p); expect(again.profile.nightsWon).toBe(4); expect(again.village.freeChests).toBe(1);
  }, 60_000);
});

describe('veille sans fin', () => {
  it('compte ses vagues au HUD, passe Vorgar, puis la mort mène à un bilan payé', async () => {
    const w = await world({ nightsWon: 5, gold: 0, best: { 5: 300 }, seenGuide: true }); w.begin('brenna', 6);
    w.play({ god: true, until: () => w.of('wave:end').length >= 10 && w.director.state === 'wave', max: 2400 });
    expect(w.of('foe:death').some((e) => e.foe.kind === 'sonneur')).toBe(true); expect(w.end.won).toBe(false); expect(w.q('.wave').textContent).toContain('Vague 11'); expect(w.q('.wave').textContent).not.toContain('sur');
    expect(w.said.some((t) => t.includes('La veille continue'))).toBe(true); expect(w.of('elite:spawn').length).toBeGreaterThanOrEqual(3);
    w.player.receiveHit({ amount: 9999, dir: 'up', kind: 'area', from: new THREE.Vector3(0, 0, 1), sourceId: -1, unblockable: true }); expect(w.end.dead).toBe(true);
    const r = w.finish(false, 6); expect(r).toMatchObject({ won: false, night: 6, vigil: 10, record: true, shards: vigilShards(10) }); expect(r.gold).toBeGreaterThan(64);
    expect(w.saved()).toMatchObject({ bestVigil: 10, nightsWon: 5, best: { 5: 300 }, shards: 8, gold: r.gold, heatBest: {} });
  }, 120_000);
  it('la dureté monte doucement jusqu’à Vorgar, puis s’emballe', () => {
    for (let i = 1; i < 60; i++) expect(vigilHardness(i)).toBeGreaterThan(vigilHardness(i - 1));
    expect(vigilHardness(9)).toBeLessThan(1.25); expect(vigilHardness(29)).toBeGreaterThan(5);
  });
});
