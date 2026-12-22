/** Confort de la vue : l'horizon ne penche pas, la visée ne s'écarte presque pas, le champ de vision ne bouge pas. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx, Dir } from '../src/core/types';
import { defaultSettings } from '../src/game/profile';
import { TimeWarp } from '../src/game/timewarp';
import { CameraRig, VIEW_LIMIT } from '../src/player/camerarig';
import type { Movement } from '../src/player/movement';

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
  it('l’arrêt sur image rend le temps volé à la marche', () => {
    const w = new TimeWarp(); w.hitstop(50); let run = 0, got = 0;
    for (let i = 0; i < 12; i++) { got += w.step(1 / 60) + w.stolen; run += 1 / 60; }
    expect(got).toBeCloseTo(run, 6);
  });
});
