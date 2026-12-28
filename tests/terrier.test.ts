/** Sortie de terre du Fouisseur : un terrier par bête, posé au bon endroit, qui s'efface tout seul et ne touche ni aux règles ni à la caméra. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../src/core/types';
import { createFx } from '../src/fx';
import { BURROW } from '../src/fx/burrows';
import { Foes } from '../src/foes/system';
import { modelsOf } from '../src/game/places';
import { fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

const DT = 1 / 60;
const mounds = (ctx: Ctx): THREE.Object3D[] => { const l: THREE.Object3D[] = []; ctx.scene.traverse((o) => { if (o.name === 'fx_terrier') l.push(o); }); return l; };
async function world(): Promise<{ ctx: Ctx; fx: ReturnType<typeof createFx>; foes: Foes }> {
  const { ctx } = fakeWorld(3); await realModels(ctx, ['f_fouisseur', 'f_rodeur', 'p_terrier']);
  return { ctx, fx: createFx(ctx), foes: new Foes(ctx) };
}

describe('terrier', () => {
  it('s’ouvre sous le Fouisseur seulement, là où il sort, puis s’affaisse et disparaît', async () => {
    const { ctx, fx, foes } = await world();
    foes.spawn('rodeur', new THREE.Vector3(2, 0, 2)); expect(mounds(ctx).filter((m) => m.visible)).toHaveLength(0);
    foes.spawn('fouisseur', new THREE.Vector3(-3, 0, 5));
    const [m] = mounds(ctx).filter((o) => o.visible); expect(m).toBeDefined(); expect([m!.position.x, m!.position.z]).toEqual([-3, 5]);
    const low = m!.scale.y; for (let i = 0; i < 40; i++) fx.update(DT, i * DT);
    expect(m!.scale.y).toBeGreaterThan(low + 0.5); expect(m!.scale.y).toBeLessThanOrEqual(1);
    for (let t = 0; t < BURROW.stay + BURROW.sink; t += 0.05) fx.update(0.05, t);
    expect(m!.visible).toBe(false); fx.dispose();
  });
  it('garde un nombre fixe de terriers et rend tout au vidage', async () => {
    const { ctx, fx, foes } = await world();
    for (let i = 0; i < BURROW.max + 4; i++) { foes.spawn('fouisseur', new THREE.Vector3(i, 0, 5)); fx.update(DT, i * DT); }
    expect(mounds(ctx)).toHaveLength(BURROW.max);
    expect(mounds(ctx).some((m) => m.position.x === BURROW.max + 3)).toBe(true);
    fx.clear(); expect(mounds(ctx)).toHaveLength(0); expect(() => fx.update(DT, 9)).not.toThrow(); fx.dispose();
  });
  it('ne consomme pas l’aléa du jeu et ne bouge pas la caméra', async () => {
    const { ctx, fx, foes } = await world(), foe = foes.spawn('fouisseur', new THREE.Vector3(0, 0, 5));
    const pose = (): number[] => [...ctx.camera.position.toArray(), ...ctx.camera.quaternion.toArray(), ctx.camera.fov], before = pose();
    ctx.rng = () => { throw new Error('aléa du jeu consommé'); };
    ctx.bus.emit('foe:spawn', { foe }); for (let i = 0; i < 60; i++) fx.update(DT, i * DT);
    expect(pose()).toEqual(before); fx.dispose();
  });
  it('sans modèle chargé, aucun volume de remplacement ne se montre', () => {
    const { ctx } = fakeWorld(3), fx = createFx(ctx), foe = new Foes(ctx).spawn('fouisseur', new THREE.Vector3(0, 0, 5));
    expect(foe.alive).toBe(true); expect(mounds(ctx)).toHaveLength(0); fx.dispose();
  });
  it('est chargé avec la forge et reste léger', () => { expect(modelsOf('forge')).toContain('p_terrier'); expect(modelSize('p_terrier')).toBeLessThan(4e5); });
});
