/** Image de la nuit : corps en feu, éclats de renommée et miche, éclatement d'un ardent. Les règles, elles, ne bougent pas. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Foe, ModelId } from '../src/core/types';
import { BodyPool, FoeBody } from '../src/foes/body';
import { coalsOf } from '../src/foes/elites';
import { createFx } from '../src/fx';
import { SOOT } from '../src/fx/decals';
import { PICKUP } from '../src/game/balance';
import { LOAF_MODEL, Pickups, SLAG_MODEL } from '../src/game/pickups';
import { FakeFoe, fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const DT = 1 / 60, O = new THREE.Vector3();
const mats = (b: FoeBody): THREE.MeshStandardMaterial[] => { const l: THREE.MeshStandardMaterial[] = []; b.root.traverseVisible((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) l.push(m); }); return l; };
/** Émission uniforme : ce qui éclaire tout le corps d'un bloc. */
const flat = (b: FoeBody): number => Math.max(...mats(b).map((m) => Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity));
const look = (b: FoeBody): number[] => mats(b).flatMap((m) => [...m.emissive.toArray(), m.emissiveIntensity, ...m.color.toArray()]);
const fire = (b: FoeBody): THREE.Vector4 => (b as unknown as { fire: { value: THREE.Vector4 } }).fire.value;

describe('corps en feu', () => {
  it('la lueur uniforme reste faible, en feu comme chez l’ardent tombé ; la braise vient du motif', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['f_piocheur', 'e_hotte'] as ModelId[]);
    const b = new BodyPool(ctx.assets, ctx.scene).take('piocheur');
    let top = 0, t = 0;
    for (; t < 3; t += DT) { b.update(DT, t, O, 0, 0, true, false, true); top = Math.max(top, flat(b)); }
    expect(top).toBeGreaterThan(0.02); expect(top).toBeLessThanOrEqual(0.05); expect(fire(b).x).toBeGreaterThan(0.95);
    b.reset(); b.dress('ardent'); const alive = flat(b); b.heat = 1; top = 0;
    for (; t < 5; t += DT) { b.update(DT, t, O, 0, 0, false, true, true); top = Math.max(top, flat(b)); }
    expect(top).toBeLessThanOrEqual(alive + 0.05);
  });
  it('le coup reçu garde son éclair pâle sur un corps en feu', () => {
    const { ctx } = fakeWorld(), b = new FoeBody('rodeur', ctx.assets); b.reset();
    const blue = (): number => mats(b)[0]!.emissive.b;
    b.update(DT, 1, O, 0, 0, true, false, true); const burning = blue();
    b.recoil(0, 1, 1); b.update(DT, 1, O, 0, 0, true, false, true); const struck = blue(); expect(struck).toBeGreaterThan(burning * 4);
    // La même valeur que sur un corps qui ne brûle pas.
    const c = new FoeBody('rodeur', ctx.assets); c.reset(); c.recoil(0, 1, 1); c.update(DT, 1, O, 0, 0, false, false, true); expect(mats(c)[0]!.emissive.b).toBe(struck);
  });
  it('un corps réutilisé retrouve exactement son état de départ', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['f_piocheur', 'e_hotte'] as ModelId[]);
    const pool = new BodyPool(ctx.assets, ctx.scene), b = pool.take('piocheur'), before = look(b), f0 = fire(b).toArray();
    b.dress('ardent'); b.heat = 1; for (let i = 0; i < 90; i++) b.update(DT, i * DT, O, 0, 0, true, true, true);
    expect(look(b)).not.toEqual(before); expect(fire(b).toArray()).not.toEqual(f0);
    pool.give(b); expect(pool.take('piocheur')).toBe(b); expect(look(b)).toEqual(before); expect(fire(b).toArray()).toEqual(f0);
  });
  it('un seul programme pour tous les corps, et aucune matière créée en brûlant', () => {
    const { ctx } = fakeWorld(), a = new FoeBody('rodeur', ctx.assets), b = new FoeBody('sonneur', ctx.assets); a.reset(); b.reset();
    expect(new Set([...mats(a), ...mats(b)].map((m) => m.customProgramCacheKey())).size).toBe(1);
    const ids = mats(a).map((m) => m.id); for (let i = 0; i < 30; i++) a.update(DT, i * DT, O, 0, 0, true, false, true);
    expect(mats(a).map((m) => m.id)).toEqual(ids);
    // Le découpage suit three : si un morceau change de nom, la braise disparaîtrait sans bruit.
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    mats(a)[0]!.onBeforeCompile(s as never, null as never);
    expect(s.vertexShader).toContain('vBraise = position'); expect(s.fragmentShader).toContain('totalEmissiveRadiance += uBraise.x');
  });
  it('chaque ardent attise ses propres braises', () => {
    const shared = new THREE.MeshStandardMaterial({ emissive: 0xff5500, emissiveIntensity: 2 });
    const hod = (): THREE.Object3D => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), shared));
    const [a] = coalsOf(hod()), [b] = coalsOf(hod());
    expect(a).toBeDefined(); expect(a).not.toBe(shared); expect(a).not.toBe(b); expect(a!.userData.embers).toBe(a!.emissiveIntensity);
    a!.emissiveIntensity = 9; expect(shared.emissiveIntensity).toBe(2);
  });
});

interface Bag { items: { on: boolean; food: boolean; p: THREE.Vector3 }[]; embers: THREE.InstancedMesh; food: THREE.InstancedMesh; halo: THREE.InstancedMesh }
const BEFORE = { rolls: 360, n: 96, print: 4093625636 };
/** Une récolte complète ; rend tout ce qui dépend de l'aléa et des règles. */
async function harvest(real: boolean): Promise<{ rolls: number; gains: number[]; taken: string[]; heals: unknown[]; left: string[] }> {
  const w = fakeWorld(5); if (real) await realModels(w.ctx, [SLAG_MODEL, LOAF_MODEL]);
  const rng = w.ctx.rng; let rolls = 0; w.ctx.rng = () => { rolls++; return rng(); };
  w.hero.hp = 20; const gains: number[] = [], taken: string[] = [], p = new Pickups(w.ctx, (n) => gains.push(n)); let t = 0;
  w.ctx.bus.on('pickup', (e) => taken.push(`${e.what} ${t.toFixed(3)} ${e.at.toArray().map((v) => v.toFixed(4)).join(' ')}`));
  for (let i = 0; i < 60; i++) new FakeFoe(w.ctx.bus, Math.cos(i) * (0.4 + i * 0.12), Math.sin(i) * (0.4 + i * 0.12), 1, i % 5 ? 'rodeur' : 'enclume').takeHit({ amount: 9, dir: 'left', kind: 'light', point: O.clone(), push: O.clone(), source: 'hero' });
  for (; t < 6; t += DT) { if (t > 3) p.callAll(); p.update(DT, t); }
  const left = (p as unknown as Bag).items.filter((i) => i.on).map((i) => i.p.toArray().map((v) => v.toFixed(4)).join(' ')); p.dispose();
  return { rolls, gains, taken, heals: w.heal.mock.calls, left };
}

describe('éclats de renommée et miche', () => {
  it('à graine égale, mêmes tirages et mêmes gains, avec ou sans les modèles', async () => {
    const a = await harvest(true), b = await harvest(false);
    expect(a).toEqual(b); expect(a.gains.length).toBeGreaterThan(20); expect(a.taken.some((x) => x.startsWith('food'))).toBe(true);
    // Relevé sur la version d'avant : l'image a changé, pas la récolte.
    let print = 7; for (const c of JSON.stringify(a)) print = Math.imul(print ^ c.charCodeAt(0), 16777619) >>> 0;
    expect({ rolls: a.rolls, n: a.gains.length, print }).toEqual(BEFORE);
  });
  it('l’éclat fond dans le dernier mètre et disparaît avant la poitrine', async () => {
    const { ctx } = fakeWorld(2); await realModels(ctx, [SLAG_MODEL, LOAF_MODEL]);
    const p = new Pickups(ctx, () => undefined), bag = p as unknown as Bag, m = new THREE.Matrix4(), chest = new THREE.Vector3(0, 1, 0);
    const scale = (i: THREE.InstancedMesh): number => { i.getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixColumn(m, 0).length(); };
    new FakeFoe(ctx.bus, 3.6, 0, 1).takeHit({ amount: 9, dir: 'left', kind: 'light', point: O.clone(), push: O.clone(), source: 'hero' });
    const seen: { l: number; ember: number; halo: number }[] = [];
    for (let t = 0; t < 4; t += 1 / 240) { p.update(1 / 240, t); const i = bag.items.find((x) => x.on && !x.food); if (!i) break; seen.push({ l: i.p.distanceTo(chest), ember: scale(bag.embers), halo: scale(bag.halo) }); }
    const full = Math.max(...seen.map((s) => s.ember)), last = seen.at(-1)!;
    expect(last.l).toBeLessThan(PICKUP.grab + 0.15); expect(last.ember).toBeLessThan(full * 0.08); expect(last.halo).toBeLessThan(0.03);
    expect(seen.filter((s) => s.l > PICKUP.grab + 1).every((s) => s.ember > full * 0.99)).toBe(true); p.dispose();
  });
  it('modèles légers, à leur vraie taille ; le repli reste petit', async () => {
    const size = (g: THREE.InstancedMesh, k: string): number => { const m = new THREE.Matrix4(); g.getMatrixAt(0, m); g.geometry.computeBoundingBox(); const b = g.geometry.boundingBox!.clone().applyMatrix4(m).getSize(new THREE.Vector3()); expect(b.length(), k).toBeGreaterThan(0); return Math.max(b.x, b.y, b.z); };
    for (const real of [true, false]) {
      const w = fakeWorld(1); w.ctx.rng = () => 0; if (real) await realModels(w.ctx, [SLAG_MODEL, LOAF_MODEL]);
      const p = new Pickups(w.ctx, () => undefined), bag = p as unknown as Bag;
      new FakeFoe(w.ctx.bus, 9, 0, 1).takeHit({ amount: 9, dir: 'left', kind: 'light', point: O.clone(), push: O.clone(), source: 'hero' }); p.update(DT, 0);
      expect(bag.food.count).toBe(1); expect(size(bag.embers, 'éclat')).toBeLessThan(0.06); expect(size(bag.food, 'miche')).toBeLessThan(0.45); p.dispose();
    }
    expect(modelSize(SLAG_MODEL)).toBeLessThan(200_000); expect(modelSize(LOAF_MODEL)).toBeLessThan(400_000);
  });
});

describe('éclatement d’un ardent', () => {
  const stains = (scene: THREE.Scene): { mesh: THREE.InstancedMesh; soot(): number; blood(): number } => {
    const mesh = scene.children.find((o) => o.name === 'fx_taches') as THREE.InstancedMesh, kind = mesh.geometry.getAttribute('aLook');
    const on = (i: number): boolean => i < mesh.count && mesh.visible && [0, 1, 2].some((k) => mesh.instanceMatrix.array[i * 16 + k] !== 0);
    const count = (want: number): number => { let n = 0; for (let i = 0; i < mesh.count; i++) if (on(i) && kind.getW(i) === want) n++; return n; };
    return { mesh, soot: () => count(1), blood: () => count(0) };
  };
  it('la suie reste sans le sang, ne le chasse pas, et n’occupe que ses places', () => {
    const { ctx } = fakeWorld(), fx = createFx(ctx), s = stains(ctx.scene), at = new THREE.Vector3(0, 0, -4);
    const kill = (): void => { ctx.bus.emit('foe:death', { foe: new FakeFoe(ctx.bus, 1, -4) as Foe, point: at }); fx.update(DT, 0); };
    for (let i = 0; i < 12; i++) kill();
    const blood = s.blood(); expect(blood).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) { ctx.bus.emit('elite:burst', { at, radius: 3 }); fx.update(DT, 0); }
    expect(s.soot()).toBe(SOOT); expect(s.blood()).toBe(blood);
    ctx.settings.blood = 'off'; ctx.bus.emit('settings:changed', {}); fx.update(DT, 0);
    expect(s.blood()).toBe(0); expect(s.soot()).toBe(SOOT);
    ctx.settings.blood = 'full'; ctx.bus.emit('settings:changed', {}); for (let i = 0; i < 400; i++) kill();
    expect(s.soot()).toBe(SOOT); fx.clear(); fx.update(DT, 0); expect(s.soot() + s.blood()).toBe(0); fx.dispose();
  });
  it('mèche, flammes et éclatement ne consomment pas l’aléa du jeu, ne bougent pas la caméra et s’arrêtent au vidage', () => {
    const { ctx } = fakeWorld(); ctx.rng = () => { throw new Error('aléa du jeu consommé'); };
    const fx = createFx(ctx), foe = new FakeFoe(ctx.bus, 0, -4) as unknown as Foe & { elite?: string; alive: boolean }; foe.elite = 'ardent';
    const pose = (): number[] => [...ctx.camera.position.toArray(), ...ctx.camera.quaternion.toArray(), ctx.camera.fov], before = pose();
    ctx.bus.emit('foe:hit', { foe, amount: 3, kind: 'area', dir: 'up', point: foe.position.clone(), push: new THREE.Vector3(), source: 'arsenal' } as never);
    for (let i = 0; i < 20; i++) fx.update(DT, i * DT);
    foe.alive = false; ctx.bus.emit('foe:death', { foe, point: foe.position });
    const ring = { shape: 'circle', at: foe.position.clone(), radius: 3, time: 1.3, ownerId: foe.id } as never;
    ctx.bus.emit('telegraph', ring); for (let i = 0; i < 78; i++) fx.update(DT, i * DT);
    const marks = ctx.scene.getObjectByName('fx_annonces')!; expect(marks.visible).toBe(true);
    // Le cercle s'efface avec l'éclatement : pas d'éclair blanc par-dessus les flammes.
    ctx.bus.emit('elite:burst', { at: foe.position, radius: 3 }); fx.update(DT, 1.3); expect(marks.visible).toBe(false); for (let i = 0; i < 60; i++) fx.update(DT, i * DT);
    expect(pose()).toEqual(before); expect(stains(ctx.scene).soot()).toBe(1);
    fx.clear(); expect(() => fx.update(DT, 9)).not.toThrow(); fx.dispose();
  });
});
