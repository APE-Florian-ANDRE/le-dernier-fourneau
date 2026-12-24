/** Mode photo : caméra libre, bornée, sans roulis, et rendue intacte. */
import * as THREE from 'three';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeWorld } from './aide';

let cam: THREE.PerspectiveCamera, photo: import('../src/game/photo').PhotoCam, arm: THREE.Object3D, light: THREE.PointLight, target: EventTarget;
const { PhotoCam, PHOTO, photoName, savePicture } = await import('../src/game/photo');
const hold = (code: string, on = true): void => { target.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup'), { code, ctrlKey: false, metaKey: false, altKey: false })); };
const run = (s: number): void => { for (let i = 0; i < s * 60; i++) photo.update(1 / 60); };
beforeEach(() => {
  target = new EventTarget(); vi.stubGlobal('window', target);
  const { ctx } = fakeWorld(); cam = ctx.camera; cam.clear(); cam.rotation.order = 'YXZ'; cam.position.set(1, 1.7, 2); cam.rotation.set(0.1, 0.6, 0.02);
  arm = new THREE.Object3D(); light = new THREE.PointLight(); const off = new THREE.Object3D(); off.visible = false; cam.add(arm, light, off);
  photo = new PhotoCam(ctx);
});
afterAll(() => { vi.unstubAllGlobals(); });

describe('mode photo', () => {
  it('rend la caméra, les bras et la focale exactement comme avant', () => {
    const at = cam.position.clone(), turn = cam.rotation.clone(), fov = cam.fov, shown = cam.children.map((o) => o.visible);
    photo.start(); expect(arm.visible).toBe(false); expect(light.visible).toBe(true);
    hold('KeyW'); hold('ArrowLeft'); run(1); photo.drag(200, 80); expect(cam.position.distanceTo(at)).toBeGreaterThan(1); photo.stop();
    expect(cam.position.equals(at)).toBe(true); expect(cam.rotation.equals(turn)).toBe(true); expect(cam.fov).toBe(fov); expect(cam.children.map((o) => o.visible)).toEqual(shown);
    run(1); expect(cam.position.equals(at)).toBe(true);
  });
  it('avance là où l’on regarde, sans jamais pencher', () => {
    photo.start(); const at = cam.position.clone(); hold('KeyW'); run(0.5); hold('KeyW', false);
    const went = cam.position.clone().sub(at).normalize(); expect(went.x).toBeCloseTo(-Math.sin(0.6), 3); expect(went.z).toBeCloseTo(-Math.cos(0.6), 3);
    photo.drag(300, -9000); expect(cam.rotation.x).toBe(PHOTO.tilt); expect(cam.rotation.z).toBe(0); expect(cam.fov).toBe(cam.fov);
    const still = cam.position.clone(); run(1); expect(cam.position.equals(still)).toBe(true);
  });
  it('reste près du héros, au-dessus du sol et sous son plafond', () => {
    photo.start(); const at = cam.position.clone(); hold('ShiftLeft'); hold('KeyS'); hold('KeyE'); run(12);
    expect(Math.hypot(cam.position.x - at.x, cam.position.z - at.z)).toBeLessThanOrEqual(PHOTO.reach + 0.01); expect(cam.position.y).toBeCloseTo(at.y + PHOTO.above, 5);
    hold('KeyE', false); hold('KeyQ'); run(12); expect(cam.position.y).toBeCloseTo(PHOTO.floor, 1);
    photo.reset(); expect(cam.position.equals(at)).toBe(true);
  });
  it('la manette la conduit, et seulement quand elle est ouverte', () => {
    const at = cam.position.clone(); expect(photo.sticks(0, -1, 0, 0, 1)).toBe(false); run(0.5); expect(cam.position.equals(at)).toBe(true);
    photo.start(); expect(photo.sticks(0, -1, 0, 0, 1)).toBe(true); run(0.5); expect(cam.position.y).toBeGreaterThan(at.y + 0.5);
  });
  it('enregistre un fichier au nom sûr, et dit quand c’est impossible', async () => {
    expect(photoName(new Date(2026, 0, 3, 4, 5, 6))).toBe('dernier-fourneau-2026-01-03-04h05m06.png');
    expect(await savePicture({ toBlob: (f: (b: null) => void) => f(null) } as unknown as HTMLCanvasElement)).toBe(false);
  });
});
