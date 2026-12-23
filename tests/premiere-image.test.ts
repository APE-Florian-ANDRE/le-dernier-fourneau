/** Première image d'un lieu : tout est montré, puis tout est remis, et les lampes ne changent pas. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { reveal } from '../src/game/places';

it('montre ce qui est caché ou hors champ, garde le compte des lampes, puis remet tout', () => {
  const scene = new THREE.Scene(), off = new THREE.Group(), mesh = new THREE.Mesh(), inside = new THREE.PointLight(), lit = new THREE.PointLight(), dark = new THREE.PointLight(), free = new THREE.Mesh();
  off.visible = false; dark.visible = false; free.frustumCulled = false; off.add(mesh, inside); scene.add(off, lit, dark, free);
  const all = [scene, off, mesh, inside, lit, dark, free], state = () => all.map((o) => [o.visible, o.frustumCulled]), before = state();
  const lamps = (): number => { let n = 0; scene.traverseVisible((o) => { if ((o as THREE.Light).isLight) n++; }); return n; };
  expect(lamps()).toBe(1);
  const restore = reveal(scene); expect([off.visible, mesh.visible, mesh.frustumCulled]).toEqual([true, true, false]); expect(lamps()).toBe(1);
  restore(); expect(state()).toEqual(before);
});
