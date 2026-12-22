/** Confort de la vue : l'horizon ne penche pas, la visée ne s'écarte presque pas, le champ de vision ne bouge pas. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Ctx, Dir, HeroStats } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { defaultSettings } from '../src/game/profile';
import { TimeWarp } from '../src/game/timewarp';
import { createPlayer } from '../src/player';
import { CameraRig, VIEW_LIMIT } from '../src/player/camerarig';
import type { Movement } from '../src/player/movement';
import { Bank } from '../src/audio/bank';
import { createFx } from '../src/fx';
import { eliteName, milestone, tracked, waveLabel } from '../src/ui/hud/texts';
import { Tips, TIPS_KEY } from '../src/ui/hud/tips';
import type { Foe, PlayerSystem, QuestView } from '../src/core/types';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const DIRS: Dir[] = ['left', 'right', 'up', 'down'];
function worst(shake: 0 | 0.5 | 1, sway: boolean) {
  const camera = new THREE.PerspectiveCamera(80), settings = { ...defaultSettings(), shake, sway };
  const rig = new CameraRig({ camera, settings } as unknown as Ctx), eye = new THREE.Vector3(0, 1.66, 0);
  const m = { pace: 1, stride: 0, running: true, dip: 0, dodge: 0.2, dodgeSide: 1 } as unknown as Movement;
  const w = { roll: 0, aim: 0, fov: 0, move: 0 };
  for (let i = 0; i < 1200; i++) {
    m.stride += 0.05;
    if (i % 40 === 0) { const d = DIRS[(i / 40) % 4]!; rig.windup(d, 1.5); rig.swing(d, 1.9); rig.impact(d, 2.2); rig.shake(0.8); }
    if (i % 100 === 0) rig.hurt(1.2, 2);
    rig.update(1 / 60, m, eye, 0, 0, true);
    w.roll = Math.max(w.roll, Math.abs(camera.rotation.z)); w.aim = Math.max(w.aim, Math.abs(camera.rotation.x), Math.abs(camera.rotation.y));
    w.fov = Math.max(w.fov, Math.abs(camera.fov - settings.fov)); w.move = Math.max(w.move, camera.position.distanceTo(eye));
  }
  return w;
}
describe('confort de la vue', () => {
  it('au pire du combat : aucun roulis, aucun zoom, moins d’un demi-degré d’écart', () => {
    for (const s of [0, 0.5, 1] as const) { const w = worst(s, false); expect(w.roll).toBe(0); expect(w.fov).toBeLessThan(0.02); expect(w.move).toBeLessThan(1e-6); expect(w.aim).toBeLessThanOrEqual(VIEW_LIMIT); }
  });
  it('secousses coupées : la vue ne bouge plus du tout', () => { expect(worst(0, false).aim).toBeLessThan(1e-9); });
  it('le balancement reste disponible pour qui l’aime', () => { expect(worst(0.5, true).move).toBeGreaterThan(0.01); });
  it('à la mort et à la relevée, l’œil descend et remonte tout droit : aucun angle imposé', () => {
    const camera = new THREE.PerspectiveCamera(80), settings = { ...defaultSettings(), shake: 0 as const, sway: false };
    const rig = new CameraRig({ camera, settings } as unknown as Ctx), eye = new THREE.Vector3(0, 1.66, 0), yaw = 0.7, pitch = 0.2;
    const m = { pace: 0, stride: 0, running: false, dip: 0, dodge: 0, dodgeSide: 1 } as unknown as Movement;
    const play = (alive: boolean): number => {
      for (let i = 0; i < 120; i++) {
        rig.update(1 / 60, m, eye, yaw, pitch, alive);
        expect(camera.rotation.z).toBe(0); expect(Math.abs(camera.rotation.x - pitch)).toBeLessThan(1e-9); expect(Math.abs(camera.rotation.y - yaw)).toBeLessThan(1e-9);
      }
      return camera.position.y;
    };
    expect(play(false)).toBeLessThan(0.5); expect(play(true)).toBeGreaterThan(1.6);
  });
  it('l’arrêt sur image rend le temps volé à la marche', () => {
    const w = new TimeWarp(); w.hitstop(50); let run = 0, got = 0;
    for (let i = 0; i < 12; i++) { got += w.step(1 / 60) + w.stolen; run += 1 / 60; }
    expect(got).toBeCloseTo(run, 6);
  });
});

describe('banc', () => {
  const win = new EventTarget();
  beforeAll(() => { vi.stubGlobal('window', win); });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const key = (type: 'keydown' | 'keyup'): void => { win.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code: 'KeyW' })); };
  const STAND = 1.66, SEATED = 1.06, bench = new THREE.Vector3(2, 0, 3);
  function sit() {
    const { ctx } = fakeWorld(); ctx.stats = () => HERO_BASE.brenna as HeroStats;
    const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); hero.setCombat(false);
    let t = 0; const step = (): number => { hero.update(1 / 60, t += 1 / 60); return hero.eye.y; };
    step(); hero.teleport(bench, 0.7); ctx.bus.emit('hero:sit', {});
    return { hero, step, away: () => Math.hypot(hero.position.x - bench.x, hero.position.z - bench.z) };
  }
  it('l’œil est en bas dès l’assise, et n’en bouge plus tant qu’on ne marche pas', () => {
    const { hero, step } = sit(); expect(hero.eye.y).toBeCloseTo(SEATED, 6);
    for (let i = 0; i < 120; i++) expect(step()).toBeCloseTo(SEATED, 6);
    hero.dispose();
  });
  it('les pas relèvent, jamais le temps, et la visée reste au joueur', () => {
    const { hero, step, away } = sit(); let last = hero.eye.y;
    const go = (n: number): void => { for (let i = 0; i < n; i++) { const y = step(); expect(y).toBeGreaterThanOrEqual(last - 1e-9); expect(hero.yaw).toBe(0.7); expect(hero.pitch).toBe(0); if (away() >= 1.6) expect(y).toBeCloseTo(STAND, 6); last = y; } };
    key('keydown'); go(14); key('keyup'); go(60);
    expect(last).toBeGreaterThan(SEATED + 0.02); expect(last).toBeLessThan(STAND - 0.02);
    const held = last; go(60); expect(last).toBeCloseTo(held, 4);
    // Revenir sur ses pas ne rassoit pas.
    hero.position.copy(bench); go(5); expect(last).toBeCloseTo(held, 4);
    key('keydown'); go(90); key('keyup'); expect(away()).toBeGreaterThan(1.6); expect(last).toBeCloseTo(STAND, 6);
    hero.dispose();
  });
  it('repartir du banc par un autre chemin remet debout tout de suite', () => {
    const { hero, step } = sit(); step(); hero.teleport(new THREE.Vector3(), 0); expect(hero.eye.y).toBeCloseTo(STAND, 6); expect(step()).toBeCloseTo(STAND, 6);
    hero.teleport(bench, 0); hero.setCombat(true); expect(step()).toBeCloseTo(STAND, 6); hero.dispose();
  });
});

describe('retours en jeu', () => {
  afterAll(() => { vi.restoreAllMocks(); });
  it('compte des vagues, noms des élites et quêtes suivies', () => {
    expect(waveLabel(7, 0)).toBe('Vague 7'); expect(waveLabel(2, 5)).toBe('Vague 2 sur 5'); expect(eliteName('enclume', 'ardent')).toBe('Porte-enclume ardent');
    const q = (id: string, state: QuestView['state']): QuestView => ({ id, state, npc: 'maud', title: id, text: '', goalText: '', count: 0, goal: 1, reward: '', step: 1, steps: 4 });
    expect(tracked([q('a', 'active'), q('b', 'offerte'), q('c', 'prete'), q('d', 'active')], 'd').map((x) => x.id)).toEqual(['d', 'a']);
    let shown = 0; for (let n = 1; n <= 60; n++) if (milestone(n, 60, n === 60)) shown++;
    expect(shown).toBe(4); expect(milestone(2, 3, false)).toBe(true);
  });
  it('chaque geste nouveau est expliqué une fois, au bon moment, et retenu d’une partie à l’autre', () => {
    const { ctx, foes } = fakeWorld(), store = new MemoryStore();
    Object.assign(ctx.player(), { guard: { up: false, dir: 'up', since: 0 } } satisfies Partial<PlayerSystem>);
    const run = (t: Tips, s: number): string[] => { const out: string[] = []; for (let i = 0; i < s * 20; i++) { t.update(0.05, true); if (t.current && out.at(-1) !== t.current) out.push(t.current); } return out; };
    const tips = new Tips(ctx, store); tips.start(true); expect(run(tips, 10)).toEqual([]);
    const foe = new FakeFoe(ctx.bus, 2, 0); (foe as { finishable?: boolean }).finishable = true; foes.push(foe);
    expect(run(tips, 1)).toEqual(['achever']);
    ctx.bus.emit('player:execute', { foe: foe as Foe, point: foe.position, heal: 4 }); expect(tips.ok).toBe(true);
    ctx.bus.emit('player:combo', { count: 6, tier: 1, lost: false });
    expect(run(tips, 40)).toEqual(['achever', 'elan']);
    ctx.bus.emit('player:shove', { hits: 1 });
    expect(JSON.parse(store.getItem(TIPS_KEY)!)).toEqual(['achever', 'elan', 'bourrade']);
    const again = new Tips(ctx, store); again.start(false); ctx.bus.emit('player:combo', { count: 6, tier: 1, lost: false }); expect(run(again, 30)).toEqual([]);
    store.setItem(TIPS_KEY, '{abîmé'); expect(() => new Tips(ctx, store)).not.toThrow();
  });
  it('les effets ne touchent ni à la caméra ni à l’aléa du jeu, et le sang coupé reste coupé', () => {
    const { ctx } = fakeWorld(); ctx.settings.blood = 'off'; ctx.rng = () => { throw new Error('aléa du jeu consommé'); };
    const fx = createFx(ctx), at = new THREE.Vector3(0, 1.2, -1.5), foe = new FakeFoe(ctx.bus, 0, -1.5) as Foe;
    const pose = (): number[] => [...ctx.camera.position.toArray(), ...ctx.camera.quaternion.toArray(), ctx.camera.fov], before = pose();
    fx.update(1 / 60, 0);
    const pools = ctx.scene.children.filter((o) => o.name === 'fx_particules');
    ctx.bus.emit('player:execute', { foe, point: at, heal: 4 }); fx.update(1 / 60, 0);
    expect(pools.map((o) => o.visible)).toEqual([false, true]);
    ctx.bus.emit('player:perfect', { at }); ctx.bus.emit('player:shove', { hits: 2 }); ctx.bus.emit('player:combo', { count: 26, tier: 3, lost: false }); ctx.bus.emit('elite:burst', { at, radius: 3 });
    fx.update(1 / 60, 0); expect(pose()).toEqual(before);
    ctx.settings.blood = 'full'; ctx.bus.emit('settings:changed', {}); ctx.bus.emit('player:execute', { foe, point: at, heal: 4 }); fx.update(1 / 60, 0);
    expect(pools[0]!.visible).toBe(true); fx.clear();
  });
  it('les nouveaux sons se fabriquent, audibles et sans valeur folle', () => {
    vi.stubGlobal('AudioBuffer', class { data: Float32Array; constructor(o: { length: number }) { this.data = new Float32Array(o.length); } getChannelData(): Float32Array { return this.data; } });
    const bank = new Bank();
    for (const n of ['instant', 'elan', 'bourrade', 'acheve', 'plume', 'sangle'] as const) {
      const d = bank.variant(n, 0, true)!.getChannelData(0); let top = 0; for (const x of d) top = Math.max(top, Math.abs(x));
      expect(top, n).toBeGreaterThan(0.5); expect(top, n).toBeLessThanOrEqual(1); expect(d.every(Number.isFinite), n).toBe(true);
    }
    vi.unstubAllGlobals();
  });
});
