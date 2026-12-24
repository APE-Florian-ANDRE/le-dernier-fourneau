/** Halage d'Ilse : qui est pris, où il finit, ce qui arrête la chaîne ; et la hampe de près. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FoeKind } from '../src/core/types';
import { Chain } from '../src/player/chain';
import { Haul, type Cast } from '../src/player/haul';
import { HAUL } from '../src/player/tuning';
import { FakeFoe, fakeWorld, flatLevel } from './aide';

afterEach(() => { vi.restoreAllMocks(); });
class Pulled extends FakeFoe { to: [number, number] | null = null; haul(x: number, z: number): void { this.to = [x, z]; } }
function throwAt(cast: Cast, list: [number, number, FoeKind?, number?][], wall?: number) {
  const { ctx, foes } = fakeWorld(), feet = new THREE.Vector3(), all = list.map(([x, z, k, hp]) => { const f = new Pulled(ctx.bus, x, z, hp ?? 1e5, k); foes.push(f); return f; });
  if (wall !== undefined) { const l = { ...flatLevel(), lineOfSight: (a: THREE.Vector3, b: THREE.Vector3) => !(Math.min(a.z, b.z) < -wall && Math.max(a.z, b.z) > -wall) }; ctx.level = () => l; }
  const seen = { thrown: 0, caught: 0, touched: 0 }, haul = new Haul(ctx, { thrown: () => { seen.thrown++; }, caught: (_, n) => { seen.caught = n; }, touched: () => { seen.touched++; }, hand: () => false });
  haul.begin(cast); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) haul.update(1 / 60, feet, 0, 20); };
  return { haul, run, all, seen, feet, held: () => all.filter((f) => f.hits.length > 0) };
}

describe('Halage droit', () => {
  it('s’arme d’abord, puis prend au plus trois Sourds, du plus proche au plus loin, une seule fois chacun', () => {
    const t = throwAt('droit', [[0, -8], [0.2, -3], [0, -5], [-0.2, -6.5]]); t.run(0.2); expect(t.haul.arming).toBe(true); expect(t.seen.thrown).toBe(0);
    t.run(0.5); expect(t.held()).toEqual([t.all[1], t.all[2], t.all[3]]); expect(t.seen).toEqual({ thrown: 1, caught: 3, touched: 3 }); expect(t.all.every((f) => f.hits.length <= 1)).toBe(true);
    for (const f of t.held()) { expect(f.hits[0]!.push.z).toBeGreaterThan(0); expect(Math.abs(f.to![1])).toBeLessThanOrEqual(HAUL.near + 0.01); }
    const x = t.held().map((f) => f.to![0]).sort((a, b) => a - b); expect(x[1]! - x[0]!).toBeCloseTo(HAUL.apart, 5);
    t.run(1); expect(t.haul.busy).toBe(false);
  });
  it('ne prend ni derrière, ni sur le côté, ni trop loin, ni un mort', () => {
    const dead: [number, number] = [0, -4], t = throwAt('droit', [[0, 3], [2, -4], [0, -HAUL.range - 2], dead]); t.all[3]!.alive = false; t.run(2); expect(t.held()).toEqual([]); expect(t.seen.caught).toBe(0); expect(t.haul.busy).toBe(false);
  });
  it('un Sourd de fonte l’arrête : celui de derrière n’est pas pris', () => { for (const k of ['enclume', 'sonneur'] as const) { const t = throwAt('droit', [[0, -4, k], [0, -6]]); t.run(1); expect(t.held()).toEqual([t.all[0]]); } });
  it('ne traverse pas un mur', () => { const t = throwAt('droit', [[0, -3], [0, -7]], 5); t.run(1); expect(t.held()).toEqual([t.all[0]]); });
  it('une prise tuée n’est pas ramenée', () => { const t = throwAt('droit', [[0, -4, 'rodeur', 1]]); t.run(1); expect(t.all[0]!.alive).toBe(false); expect(t.all[0]!.to).toBeNull(); });
});
describe('Rafle et Treuil', () => {
  it('la Rafle prend un groupe étalé, mais moins loin', () => { const t = throwAt('rafle', [[-2, -3], [0, -4], [2, -3], [0, -7]]); t.run(1); expect(t.held()).toEqual(t.all.slice(0, 3)); for (const f of t.held()) expect(Math.hypot(...f.to!)).toBeLessThanOrEqual(HAUL.near + 0.01); });
  it('le Treuil n’en prend qu’un, l’emporte elle, et la lâche à portée', () => {
    const t = throwAt('treuil', [[0, -6], [0, -7.5]]); t.run(0.55); expect(t.held()).toEqual([t.all[0]]); expect(t.all[0]!.to).toBeNull(); expect(t.haul.winch).toBe(t.all[0]!.position);
    t.feet.z = -4.5; t.run(0.05); expect(t.haul.winch).toBeNull(); expect(t.haul.busy).toBe(false);
  });
  it('un Treuil bloqué finit par lâcher ; tout lâcher vaut à tout moment', () => { const t = throwAt('treuil', [[0, -6]]); t.run(2.2); expect(t.haul.busy).toBe(false); const u = throwAt('droit', [[0, -4]]); u.run(0.5); u.haul.clear(); expect(u.haul.busy).toBe(false); u.haul.dispose(); });
});
describe('chaîne', () => {
  it('sans modèle chargé, elle se passe d’image et ne casse rien', () => { const { ctx } = fakeWorld(), c = new Chain(ctx); expect(() => { c.show(new THREE.Vector3(), new THREE.Vector3(0, 0, -5), 0.1); c.hide(); c.dispose(); }).not.toThrow(); });
  it('ses maillons vont du poing au crochet, sans dépasser leur nombre', () => {
    const { ctx } = fakeWorld(); vi.spyOn(ctx.assets, 'spawn').mockImplementation(() => ({ root: new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()) }) as never);
    const c = new Chain(ctx), links = (): THREE.InstancedMesh => ctx.scene.getObjectByName('chaine') as THREE.InstancedMesh, to = new THREE.Vector3(0, 1, -5); c.show(new THREE.Vector3(0, 1, 0), to, 0.1);
    const n = links().count, m = new THREE.Matrix4(), p = new THREE.Vector3(); links().getMatrixAt(n - 1, m); p.setFromMatrixPosition(m); expect(p.distanceTo(to)).toBeLessThan(0.1); expect(ctx.scene.getObjectByName('grappin')!.position).toEqual(to);
    c.show(new THREE.Vector3(), new THREE.Vector3(0, 0, -90), 0); expect(links().count).toBe(150); c.hide(); expect(links().visible).toBe(false); c.dispose(); expect(links()).toBeUndefined();
  });
});
