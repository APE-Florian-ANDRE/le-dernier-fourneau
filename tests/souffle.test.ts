/** Souffle, buée, manches et pas : ce qui fait sentir le corps du héros, sans toucher aux règles ni à la vue. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import type { GameEvents } from '../src/core/events';
import type { Ctx, Level, ModelId } from '../src/core/types';
import type { WeatherId } from '../src/core/weather';
import { createFx } from '../src/fx';
import { ParticlePool } from '../src/fx/particles';
import { M } from '../src/fx/recipes';
import { SLEEVE } from '../src/fx/body';
import { Lungs } from '../src/player/lungs';
import { ViewModel } from '../src/player/viewmodel';
import { fakeWorld } from './aide';
import { realModels } from './modeles';

const DT = 1 / 60;
const breathe = (s: number, stamina: number, exhausted = false, running = false, lungs?: Lungs, bus = new EventBus()) => {
  const l = lungs ?? new Lungs(bus), said: GameEvents['player:breath'][] = []; bus.on('player:breath', (e) => said.push({ ...e }));
  for (let t = 0; t < s; t += DT) l.update(DT, stamina, exhausted, running); return said;
};
describe('respiration', () => {
  it('alterne toujours l’air qui entre et l’air qui sort, plus vite et plus fort avec l’effort', () => {
    const rest = breathe(20, 100), run = breathe(20, 100, false, true), low = breathe(20, 10), dead = breathe(20, 0, true);
    for (const l of [rest, run, low, dead]) for (let i = 1; i < l.length; i++) expect(l[i]!.out).toBe(!l[i - 1]!.out);
    expect(rest.length).toBeLessThan(run.length); expect(run.length).toBeLessThan(low.length); expect(low.length).toBeLessThan(dead.length);
    expect([rest, run, low, dead].map((l) => l[0]!.force)).toEqual([0.2, 0.35, 0.55, 1]);
  });
  it('à bout de souffle, l’air rentre dans la demi-seconde, même au milieu d’une respiration calme', () => {
    const bus = new EventBus(), l = new Lungs(bus); breathe(1.2, 100, false, false, l, bus);
    const after = breathe(0.7, 0, true, false, l, bus); expect(after[0]).toEqual({ out: false, force: 1 });
  });
});

async function cold(o: { sky?: WeatherId; level?: Partial<Level> } = {}) {
  const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_epee', 'w_bouclier'] as ModelId[]);
  const base = { ...ctx.level(), ...o.level } as Level; ctx.level = () => base; ctx.weather = () => o.sky ?? 'calme';
  const view = new ViewModel(ctx); view.setHero('brenna'); ctx.scene.add(ctx.camera);
  const puffs: number[][] = [], real = ParticlePool.prototype.emit;
  vi.spyOn(ParticlePool.prototype, 'emit').mockImplementation(function (this: ParticlePool, ...a) { if (a[0] === M.breath) puffs.push(a.slice(1) as number[]); real.apply(this, a); });
  const fx = createFx(ctx); fx.dress?.();
  return { ctx, fx, puffs, u: uniforms(ctx), run: (s: number) => { for (let t = 0; t < s; t += 0.1) fx.update(0.1, t); } };
}
/** Valeurs lues là où la carte graphique les lira : dans la matière des bras. */
function uniforms(ctx: Ctx): { uSnow: { value: number }; uSoot: { value: number } } {
  let m: THREE.Material | null = null; ctx.camera.getObjectByName('hero_arms')!.traverse((o) => { const s = o as THREE.SkinnedMesh; if (s.isSkinnedMesh) m = s.material as THREE.Material; });
  const s = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' }; m!.onBeforeCompile(s as never, null as never); return s.uniforms as never;
}
describe('buée', () => {
  it('sort sous le regard, seulement quand l’air sort, plus fournie à bout de souffle', async () => {
    const { ctx, fx, puffs } = await cold(); fx.update(DT, 0);
    ctx.bus.emit('player:breath', { out: false, force: 1 }); expect(puffs).toHaveLength(0);
    ctx.bus.emit('player:breath', { out: true, force: 0.2 }); const calm = puffs.length; expect(calm).toBeGreaterThan(0);
    for (const p of puffs) expect(p[1]!).toBeLessThan(ctx.camera.position.y - 0.15);
    puffs.length = 0; ctx.bus.emit('player:exhausted', {}); expect(puffs.length).toBeGreaterThan(calm); fx.dispose();
  });
  it('s’efface à la course : on ne traverse pas son propre souffle', async () => {
    const { ctx, fx, puffs } = await cold(), p = ctx.player().position; for (let i = 0; i < 5; i++) { p.x += 6.5 * DT; fx.update(DT, i * DT); }
    ctx.bus.emit('player:breath', { out: true, force: 0.35 }); expect(puffs).toHaveLength(0); fx.dispose();
  });
});
describe('manches', () => {
  it('la neige s’y pose dehors selon le temps, fond sous la voûte, et rien ne tombe dans la Fosse', async () => {
    const after = async (o: Parameters<typeof cold>[0]): Promise<number> => { const w = await cold(o); w.run(120); const v = w.u.uSnow.value; w.fx.dispose(); vi.restoreAllMocks(); return v; };
    const calm = await after({}), heavy = await after({ sky: 'neige' }), clear = await after({ sky: 'clair' });
    expect(clear).toBeLessThan(calm); expect(calm).toBeLessThan(heavy); expect(heavy).toBeLessThanOrEqual(SLEEVE.snow);
    expect(await after({ sky: 'neige', level: { covered: () => true } })).toBe(0); expect(await after({ sky: 'neige', level: { id: 'arene' } })).toBe(0);
  });
  it('un brasier tout près noircit et fait fondre ; au loin, non ; tout repart propre', async () => {
    const { ctx, fx, u, run } = await cold({ sky: 'neige' }); run(60); const snow = u.uSnow.value;
    ctx.bus.emit('elite:burst', { at: new THREE.Vector3(30, 0, 0), radius: 3 }); expect(u.uSoot.value).toBe(0);
    ctx.bus.emit('elite:burst', { at: new THREE.Vector3(1, 0, 0), radius: 3 }); expect(u.uSoot.value).toBeGreaterThan(0.1); expect(u.uSnow.value).toBeLessThan(snow);
    fx.clear(); expect(u.uSnow.value + u.uSoot.value).toBe(0); fx.dispose();
  });
});
