/** Une nuit entière sans écran : vrai héros, vrais Sourds, vraie progression, joués par le robot de développement. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import { EventBus } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { Ctx, FoeSystem, HeroId, OathId, PlayerSystem } from '../src/core/types';
import { createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { Bot } from '../src/game/bot';
import type { Game } from '../src/game/game';
import { Pickups } from '../src/game/pickups';
import { defaultSettings } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { flatLevel, MemoryStore } from './aide';

class Key extends Event { code: string; repeat = false; ctrlKey = false; metaKey = false; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
/** `BILAN=1 npx vitest run tests/nuit.test.ts` joue 75 nuits pour juger l'équilibre ; BILAN=oric n'en joue que 25.
 * FERVEUR=fonte:2,meute:1 y ajoute des serments ; VEILLE=1 joue la veille sans fin à la place des nuits. */
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const ONLY = ENV['BILAN'] ?? (ENV['VEILLE'] ? '1' : undefined), VEILLE = !!ENV['VEILLE'];
const BILAN = !!ONLY;
const OATHS = (ENV['FERVEUR'] ?? '').split(',').filter(Boolean).map((s) => { const [id, n] = s.split(':'); return [id as OathId, Number(n ?? 1)] as const; });
const ACTS = { 'player:execute': 'achevés', 'player:perfect': 'parfaites', 'player:shove': 'bourrades', 'elite:spawn': 'élites' } as const;
/** GRAINES=40 : nuits jouées par case, 5 par défaut. TENUE=3 : une tenue complète, au niveau donné. */
const SEEDS = Array.from({ length: Number(ENV['GRAINES'] ?? 5) }, (_, i) => i + 1), WORN = Number(ENV['TENUE'] ?? 0);
const DRESS = { arme: 'eclat_mere_fonte', torse: 'plaque_ancienne', mains: 'gants_suie', ceinture: 'ceinture_mineur', pieds: 'sabots_plombes', talisman: 'insigne_garde' };
/** Achats plausibles à la dernière nuit. */
const LAST = { trempe: 3, plastron: 3, rivets: 1, soufflet: 1 };
let clock = 0;
beforeAll(() => {
  vi.stubGlobal('window', new EventTarget()); vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(performance, 'now').mockImplementation(() => clock * 1000);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function play(hero: HeroId, night: number, seed: number, god: boolean, bought: Record<string, number> = {}, duel = 0, oaths: typeof OATHS = []) {
  const rng = mulberry32(seed); const level = flatLevel(); let player: PlayerSystem; let foes: FoeSystem; let progress: ProgressImpl;
  const ctx: Ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), bus: new EventBus(), assets: new AssetLibrary(), settings: defaultSettings(),
    level: () => level, player: () => player, foes: () => foes, stats: () => progress.stats(), rng, mods: () => progress.mods(),
  };
  progress = new ProgressImpl(ctx, new MemoryStore()); Object.assign(progress.profile.upgrades, bought);
  if (WORN) { progress.profile.gear.push(...Object.values(DRESS)); Object.assign(progress.profile.equipped, DRESS); for (const id of Object.values(DRESS)) progress.profile.gearLevels[id] = WORN; }
  if (oaths.length) { progress.profile.nightsWon = 5; for (const [id, n] of oaths) progress.setOath(id, n); }
  player = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); foes = createFoes(ctx);
  const director = createDirector(ctx); const pickups = new Pickups(ctx, (n) => progress.addXp(n));
  ctx.bus.on('wave:end', () => pickups.callAll()); ctx.bus.on('night:dawn', () => pickups.callAll());
  const bot = new Bot({ phase: 'night', ctx } as unknown as Game); bot.enable(true);
  const seen = { won: false, dead: false, peak: 0, results: {} as Record<string, number>, levels: 0, acts: {} as Record<string, number>, tier: 0 };
  for (const k of Object.keys(ACTS) as (keyof typeof ACTS)[]) ctx.bus.on(k, () => { seen.acts[ACTS[k]] = (seen.acts[ACTS[k]] ?? 0) + 1; });
  ctx.bus.on('player:combo', (e) => { seen.tier = Math.max(seen.tier, e.tier); });
  ctx.bus.on('night:won', () => { seen.won = true; }); ctx.bus.on('player:death', () => { seen.dead = true; }); ctx.bus.on('level:up', () => { seen.levels++; });
  ctx.bus.on('player:hurt', (e) => { seen.results[e.result] = (seen.results[e.result] ?? 0) + 1; });
  if (god) player.receiveHit = () => 'ignored';
  progress.startRun(hero); player.setHero(hero); player.setCombat(true); player.teleport(level.spawn.position, 0); player.setControl(true);
  const spec = [...NIGHTS, VIGIL_SPEC].find((n) => n.index === night); if (!spec) throw new Error('nuit inconnue');
  // Duel seul : aucune vague, mais la renommée qu'elles auraient donnée.
  director.start(duel ? { ...spec, waves: [] } : spec);
  if (duel) progress.addXp(duel);
  const fight = { from: 0, windups: {} as Record<string, number>, open: 0, hp: 1 };
  ctx.bus.on('boss:start', () => { fight.from = t; });
  ctx.bus.on('foe:windup', (e) => { if (e.foe.kind === 'sonneur') fight.windups[e.kind] = (fight.windups[e.kind] ?? 0) + 1; });
  const dt = 1 / 60; let t = 0; let cards = 0;
  while (!seen.won && !seen.dead && t < (night === VIGIL_SPEC.index ? 3600 : 1500)) {
    t += dt; clock += dt;
    player.update(dt, t); director.update(dt, t); foes.update(dt, t); progress.update(dt, t); pickups.update(dt, t); bot.step(dt);
    const chief = foes.list.find((f) => f.kind === 'sonneur'); if (chief) { fight.hp = chief.hp / chief.maxHp; if ((chief as unknown as { state: string }).state === 'stagger') fight.open += dt; }
    seen.peak = Math.max(seen.peak, foes.aliveCount());
    while (cards < seen.levels) { const c = bot.choose(progress.draw()); if (c) progress.pick(c); cards++; }
    if (![player.position.x, player.position.z, player.hp].every(Number.isFinite)) throw new Error(`valeur invalide à ${t.toFixed(1)} s`);
  }
  const wave = director.wave; bot.enable(false); player.setControl(false);
  const report = progress.endRun(seen.won, night);
  director.stop(); foes.clear(); pickups.dispose(); progress.dispose(); player.dispose();
  return { ...seen, fight: { ...fight, time: t - fight.from }, t, wave, report, armes: progress.run.weapons.map((w) => `${w.unique ?? w.id}${w.level}`), dons: progress.run.gifts.map((g) => `${g.id}${g.level}`) };
}

describe('nuit simulée', () => {
  for (const [hero, night] of [['brenna', 1], ['oric', 4], ['sifa', 3], ['brenna', 5]] as const) it(`${hero}, nuit ${night} : va jusqu’à l’aube`, () => {
    const r = play(hero, night, 11 + night, true);
    if (BILAN) console.log(hero, night, r);
    expect(r.won).toBe(true); expect(r.peak).toBeLessThanOrEqual(28); expect(r.levels).toBeGreaterThanOrEqual(5);
    expect(r.report).toMatchObject({ won: true, night }); expect(r.report.kills).toBeGreaterThan(30);
  }, 60_000);
  it('un héros mortel peut perdre ou gagner, sans blocage', () => {
    const r = play('brenna', 2, 5, false);
    if (BILAN) console.log(r);
    expect(r.won || r.dead).toBe(true); expect(Object.keys(r.results).length).toBeGreaterThan(1);
    if (r.dead) expect(r.report.hint).toBeTruthy();
  }, 60_000);
  it('le chef joue toutes ses attaques, y compris la masse après le cercle', () => {
    const seen: Record<string, number> = {};
    for (const h of ['sifa', 'oric'] as const) { const r = play(h, 5, 100, true, {}, 220); expect(r.won).toBe(true); expect(r.fight.open).toBeGreaterThan(0); for (const [k, n] of Object.entries(r.fight.windups)) seen[k] = (seen[k] ?? 0) + n; }
    for (const k of ['heavy', 'spin', 'area', 'leap', 'slam']) expect(seen[k] ?? 0, k).toBeGreaterThan(0);
  }, 60_000);
  if (VEILLE) it('veille', () => {
    for (const h of (['brenna', 'oric', 'sifa'] as const).filter((x) => ONLY === '1' || ONLY === x)) {
      const l = SEEDS.map((s) => play(h, VIGIL_SPEC.index, s * 7, false, LAST, 0, OATHS));
      console.log('VEILLE', h, l.map((r) => `${r.dead ? 'mort' : 'debout'} v${r.wave + 1} ${Math.round(r.t)}s niv${r.levels + 1} ${JSON.stringify(r.acts)} ${r.report.gold} or ${r.report.shards ?? 0} éclats`).join(' | '));
    }
  }, 3_000_000);
  if (BILAN && !VEILLE) it('duel', () => {
    for (const h of (['brenna', 'oric', 'sifa'] as const).filter((x) => ONLY === '1' || ONLY === x)) {
      const l = Array.from({ length: 12 }, (_, i) => play(h, 5, 100 + i * 7, false, LAST, 220, OATHS));
      console.log('DUEL', h, `${l.filter((r) => r.won).length}/12`, l.map((r) => `${r.won ? 'G' : `m${Math.round(r.fight.hp * 100)}%`} ${Math.round(r.fight.time)}s ouv${r.fight.open.toFixed(1)}`).join(' | '), JSON.stringify(l[0]!.fight.windups), 'niv', l[0]!.levels + 1);
    }
  }, 3_000_000);
  if (BILAN && !VEILLE) it('équilibre', () => {
    // Achats plausibles avec l'or des nuits précédentes.
    const shop: Record<string, number>[] = [{}, { trempe: 1 }, { trempe: 2, plastron: 1 }, { trempe: 2, plastron: 2, rivets: 1 }, LAST];
    for (const h of (['brenna', 'oric', 'sifa'] as const).filter((x) => ONLY === '1' || ONLY === x)) for (let n = 1; n <= 5; n++) {
      const l = SEEDS.map((s) => play(h, n, s * 7, false, shop[n - 1], 0, OATHS));
      console.log('TOTAL', h, n, `${l.filter((r) => r.won).length}/${l.length}`);
      console.log(h, n, l.map((r) => `${r.won ? 'GAGNE' : 'mort'} v${r.wave + 1} ${Math.round(r.t)}s niv${r.levels + 1} élan${r.tier} ${JSON.stringify({ ...r.results, ...r.acts })}`).join(' | '));
    }
  }, 3_000_000);
});
