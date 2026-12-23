/** Première image d'un lieu : tout est montré, puis tout est remis, et les lampes ne changent pas. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { WeaponFx } from '../src/fx/weapon';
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

it('dessine aussi les séries encore vides, comme les taches de sang', () => {
  const scene = new THREE.Scene(), empty = new THREE.InstancedMesh(undefined, undefined, 4), full = new THREE.InstancedMesh(undefined, undefined, 4);
  empty.count = 0; full.count = 3; scene.add(empty, full);
  const restore = reveal(scene); expect([empty.count, full.count]).toEqual([1, 3]);
  restore(); expect([empty.count, full.count]).toEqual([0, 3]);
});

it("garde la matière de combat d'une arme reprise en main, au lieu de la refaire", () => {
  const camera = new THREE.PerspectiveCamera(), steel = new THREE.MeshStandardMaterial();
  const fx = new WeaponFx({ ctx: { camera } } as never, {} as never);
  const grip = (): THREE.Mesh => {
    const w = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(), steel);
    w.name = 'hero_weapon'; w.add(m); camera.add(w); fx.dress();
    return m;
  };
  const first = grip(), worn = first.material; expect(worn).not.toBe(steel);
  first.parent!.removeFromParent();
  const second = grip(); expect(second.material).toBe(worn); expect(first.material).toBe(steel);
  let gone = 0; (worn as THREE.Material).addEventListener('dispose', () => { gone++; });
  fx.dispose(); expect(gone).toBe(1);
});
