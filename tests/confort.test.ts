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
import { fakeWorld } from './aide';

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
