/** Le Deuxième Poste : la neige arrête quatre traits, pas cinq. De vrais carreaux, de vraies flèches, et le vrai plan. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Ctx, Level } from '../src/core/types';
import { Bolts } from '../src/foes/bolts';
import type { FoeUnit } from '../src/foes/unit';
import { HERO_BASE } from '../src/game/balance';
import { Arrows } from '../src/player/arrows';
import { createLevel } from '../src/world';
import { PLAN, WALLS } from '../src/world/neige/plan';
import { SLUMP } from '../src/world/neige/rule';
import { bareLevel } from '../src/world/plans';
import { fakeWorld } from './aide';

const owner = { id: 7 } as unknown as FoeUnit, STEP = 1 / 60;
function field(make: (ctx: Ctx) => Level = (ctx) => bareLevel(ctx, PLAN)) {
  const w = fakeWorld(), l = make(w.ctx); return ready(w, l);
}
function ready(w: ReturnType<typeof fakeWorld>, l: Level) {
  const { ctx } = w; ctx.level = () => l; ctx.player().position.set(900, 0, 900); Object.assign(ctx.player(), { eye: new THREE.Vector3(900, 1.6, 900) });
  const o = l.spawn.position, acts: number[] = [], said: string[] = [], bolts = new Bolts(ctx), arrows = new Arrows(ctx, () => false);
  ctx.bus.on('place:act', (e) => { expect(e.what).toBe('mur'); acts.push(e.k); }); ctx.bus.on('village:note', (e) => said.push(e.line));
  /** Point local au mur `i` : `u` le long, `v` en travers. */
  const at = (i: number, u: number, v: number, y = 1.3): THREE.Vector3 => { const [x, z, r] = WALLS[i]!, c = Math.cos(r), s = Math.sin(r); return new THREE.Vector3(o.x - PLAN.spawn.x + x + u * c + v * s, y, o.z - PLAN.spawn.z + z - u * s + v * c); };
  const run = (s: number): void => { for (let t = 0; t < s; t += STEP) { bolts.update(STEP); arrows.update(STEP); l.rule!.step(STEP, 0); l.update(STEP, t); } };
  const sees = (i: number): boolean => l.lineOfSight(at(i, 0, 6, 1.5), at(i, 0, -6, 1.5));
  const bolt = (i: number, u = 0, side = 1, y = 1.3): void => { const a = at(i, u, 6 * side, y); bolts.fire(a, at(i, u, -6 * side, y).sub(a).normalize(), owner, 5); run(0.6); };
  const arrow = (i: number, u = 0): void => { const a = at(i, u, 6); arrows.shoot(a, at(i, u, -6).sub(a), 40, 5, false, false); run(0.6); };
  /** Coup lourd à `d` mètres de la face du mur : cercle annoncé, puis choc. */
  const slam = (i: number, d: number, cancel = false): void => {
    const p = at(i, 0, 0.45 + d, 0); ctx.bus.emit('telegraph', { shape: 'circle', at: p, radius: 3, time: 0.8, ownerId: 3 } as never); run(0.4);
    if (cancel) ctx.bus.emit('telegraph:cancel', { ownerId: 3 }); run(0.4); ctx.bus.emit('world:clang', { point: p.clone(), surface: 'snow' });
  };
  l.rule!.start(); return { ctx, l, acts, said, at, run, sees, bolt, arrow, slam };
}

describe('mur de neige', () => {
  it('le quatrième carreau le tasse, le cinquième passe ; aux six murs, des deux côtés', () => {
    const f = field();
    for (let i = 0; i < WALLS.length; i++) {
      f.acts.length = 0; for (let n = 1; n <= SLUMP; n++) { expect(f.sees(i), `mur${i} trait ${n}`).toBe(false); f.bolt(i, n * 0.4 - 1, n % 2 ? 1 : -1); }
      expect(f.acts, `mur${i}`).toEqual([0, 1]); expect(f.sees(i)).toBe(true);
      const hit = vi.fn(), off = f.ctx.bus.on('world:clang', (e) => { if (Math.hypot(e.point.x - f.at(i, 0, 0).x, e.point.z - f.at(i, 0, 0).z) < 1.5) hit(); }); f.bolt(i); expect(hit, `mur${i} cinquième`).not.toHaveBeenCalled(); off();
      const p = f.at(i, 0, 0.1, 0), q = p.clone(); f.l.resolve(q, 0.35); expect(q.distanceTo(p), 'le talus bloque').toBeGreaterThan(0.3);
    }
  });
  it('les flèches amies comptent avec les carreaux ; un mur n’use pas l’autre', () => {
    const f = field(); f.arrow(2); f.bolt(2, 0.6); f.arrow(2, -0.7); expect(f.sees(2)).toBe(false); f.bolt(3); f.arrow(2, 0.3); expect(f.sees(2)).toBe(true); expect(f.sees(3)).toBe(false);
  });
  it('ni l’épée, ni le trait tombé devant ou passé par-dessus ne l’usent', () => {
    const f = field(), p = f.at(0, 0, 0.5);
    for (let n = 0; n < 6; n++) { f.ctx.bus.emit('world:clang', { point: p.clone(), surface: 'snow' }); f.bolt(0, 0, 1, 2.3); }
    f.run(2); expect(f.acts).toEqual([]); expect(f.sees(0)).toBe(false);
  });
  it('un coup lourd à moins de 2,5 m le tasse d’un coup ; plus loin ou annulé, non', () => {
    const f = field(); f.slam(1, 2.6); expect(f.sees(1)).toBe(false); f.slam(1, 1, true); expect(f.sees(1)).toBe(false); f.slam(1, 2.4); expect(f.sees(1)).toBe(true); expect(f.acts).toEqual([1]);
    f.slam(1, 1); expect(f.acts, 'déjà tassé').toEqual([1]);
  });
  it('le Coup d’enclume d’Oric compte ; le cri de Brenna, non', () => {
    for (const hero of ['brenna', 'oric'] as const) {
      const w = fakeWorld(); w.setStats(() => HERO_BASE[hero] as never); const f = ready(w, bareLevel(w.ctx, PLAN));
      f.ctx.bus.emit('player:skill', { id: 'x' } as never); f.run(0.4); f.ctx.bus.emit('world:clang', { point: f.at(4, 0, 1.5, 0), surface: 'snow' }); expect(f.sees(4), hero).toBe(hero === 'oric');
    }
  });
  it('se range deux fois : tout est debout, plus rien n’écoute, et la nuit d’après repart de zéro', () => {
    const f = field(); for (let n = 0; n < 3; n++) f.bolt(5); f.slam(4, 1); f.l.rule!.stop(); f.l.rule!.stop(); expect(f.sees(4)).toBe(false); expect(f.sees(5)).toBe(false);
    f.acts.length = 0; for (let n = 0; n < 5; n++) f.bolt(5); expect(f.sees(5)).toBe(false); expect(f.acts).toEqual([]);
    f.l.rule!.start(); for (let n = 0; n < 3; n++) f.bolt(5); expect(f.sees(5)).toBe(false); f.bolt(5); expect(f.sees(5)).toBe(true); f.l.rule!.stop(); expect(f.sees(5)).toBe(false);
  });
});

describe('décor du Deuxième Poste', () => {
  it('montre un seul aspect par mur, suit la règle, et tient son budget', async () => {
    const w = fakeWorld(), l = await createLevel('neige', w.ctx), f = ready(w, l), looks = (i: number): string[] => [0, 1, 2].filter((s) => l.group.getObjectByName(`mur${i}:${s}`)!.visible).map(String);
    for (let i = 0; i < WALLS.length; i++) expect(looks(i)).toEqual(['0']);
    f.bolt(3); f.bolt(3); expect(looks(3)).toEqual(['1']); f.bolt(3); f.bolt(3); f.run(0.5); expect(looks(3)).toEqual(['2']); expect(looks(2)).toEqual(['0']);
    f.bolt(2); expect(f.said, 'dit une seule fois').toEqual(['La neige arrête quatre traits. Pas cinq.']);
    l.rule!.stop(); expect(looks(3)).toEqual(['0']);
    let meshes = 0, tris = 0; l.group.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry; meshes++; tris += ((g.index ?? g.attributes['position']!).count / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1); });
    console.info(`neige : ${meshes} maillages, ${Math.round(tris)} triangles`); expect(meshes).toBeLessThanOrEqual(100); expect(tris).toBeLessThan(190_000);
    l.rule!.start(); l.dispose(); f.acts.length = 0; for (let n = 0; n < 4; n++) f.bolt(1); expect(f.acts, 'un lieu rangé n’écoute plus').toEqual([]);
  }, 30_000);
});
