/** La Fosse aux étincelles et son porche au village : cercle libre, départs égaux, public posé sur les degrés, accès sans recouvrement. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Level, ModelId } from '../src/core/types';
import { MODELS } from '../src/game/places';
import { createArena } from '../src/world/arena';
import { BANNERS, FREE, GATE, heightAt, LEDGE, RIVAL, seats, SPOUTS, STANDS, STANDS_AT, START, STEP, surfaceAt, WALL } from '../src/world/arena/plan';
import { createVillage } from '../src/world/village';
import { BENCHES, CHEST, doorstep, HOUSES, INNER_TREES, local, MANNEQUIN, NPC_AT, PORCH, PORCH_BANNERS, RACK, SMITHY, solids as villageSolids, spawn, stairwell, WAGON } from '../src/world/village/plan';
import { fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const v = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
const PROPS = ['p_gradin', 'p_banniere', 'p_gong', 'p_brasero'] as ModelId[], FOLK = ['n_maud', 'n_anselin', 'n_lise', 'n_tobin'] as ModelId[];
async function arena(quality: 'low' | 'medium' | 'high' = 'low') { const w = fakeWorld(); w.ctx.settings.quality = quality; await realModels(w.ctx, [...PROPS, ...FOLK]); return { ...w, level: await createArena(w.ctx) }; }
const near = (l: Level, x: number, z: number): THREE.Vector3 => { const p = v(x, z); l.resolve(p, 0.36); return p; };

describe('la Fosse', () => {
  it('onze mètres libres, sol plat, rien au centre ; la rigole reste hors d’atteinte', async () => {
    const { level } = await arena();
    for (let a = 0; a < 64; a++) for (const r of [0, 3, 6, 9, 10.9]) { const x = Math.sin(a * 0.0982) * r, z = Math.cos(a * 0.0982) * r, p = near(level, x, z); expect(Math.hypot(p.x - x, p.z - z), `${a}:${r}`).toBeLessThan(0.02); expect(level.heightAt(x, z)).toBe(0); }
    for (let a = 0; a < 64; a++) for (const r of [11.4, 12.4, 13.4]) { const p = near(level, Math.sin(a * 0.0982) * r, Math.cos(a * 0.0982) * r); expect(Math.hypot(p.x, p.z)).toBeLessThan(FREE); }
    // Longer le bord en poussant dehors ne fait jamais sauter le héros vers le centre.
    const p = v(0, 10.9); for (let i = 0; i < 600; i++) { const a = Math.atan2(p.x, p.z) + 0.02; p.x += Math.sin(a + 0.6) * 0.09; p.z += Math.cos(a + 0.6) * 0.09; const x = p.x, z = p.z; level.resolve(p, 0.36); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.2); expect(Math.hypot(p.x, p.z)).toBeGreaterThan(10.5); }
    level.dispose();
  });
  it('deux départs face à face, symétriques et en vue l’un de l’autre', async () => {
    const { level } = await arena(), other = level.gates.col![0]!;
    expect(level.spawn.position.distanceTo(START)).toBe(0); expect(other.distanceTo(RIVAL)).toBe(0); expect(other.clone().add(level.spawn.position).length()).toBeLessThan(1e-9);
    expect(-Math.cos(level.spawn.yaw)).toBeCloseTo(-1); expect(level.lineOfSight(level.spawn.position.clone().setY(1.6), other.clone().setY(1.6))).toBe(true);
    const out = new THREE.Vector3(); level.steer(level.spawn.position, other, out); expect(out.z).toBeCloseTo(-1, 3); level.dispose();
  });
  it('à ciel ouvert pour l’oreille : aucun mur ne dépasse l’œil, sauf les portes', async () => {
    const { level } = await arena(); let shut = 0;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (!level.lineOfSight(new THREE.Vector3(0, 1.66, 0), new THREE.Vector3(Math.cos(a) * 17, 1.66, Math.sin(a) * 17))) shut++; }
    expect(shut).toBeLessThanOrEqual(2); level.dispose();
  });
  it('pas sur la fonte, la pierre et la neige', () => { expect(surfaceAt(0, 0)).toBe('metal'); expect(surfaceAt(6.5, 0)).toBe('metal'); expect(surfaceAt(4, 0)).toBe('stone'); const all = new Set(Array.from({ length: 400 }, (_, i) => surfaceAt(Math.sin(i) * 10.2, Math.cos(i) * 10.2))); expect(all.has('stone')).toBe(true); expect(heightAt(16, 0)).toBeCloseTo(LEDGE); });
  it('gradins, becs, bannières et portes ne se touchent pas', () => {
    const turn = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), half = Math.atan(1.71 / (STANDS_AT + STEP.front));
    for (const [i, a] of STANDS.entries()) { for (const b of STANDS.slice(i + 1)) expect(turn(a, b)).toBeGreaterThan(2 * Math.atan(1.71 / STANDS_AT) - 0.012); for (const s of SPOUTS) expect(turn(a, s) - half - 0.35 / STANDS_AT).toBeGreaterThan(0); for (const b of BANNERS) if (b.r < 16) expect((turn(a, b.a) - half) * b.r).toBeGreaterThan(0.5); else expect(b.r).toBeGreaterThan(STANDS_AT - STEP.front + 0.4); }
    for (const b of BANNERS) if (b.r < 16) expect(Math.abs(Math.sin(b.a)) * b.r).toBeGreaterThan(GATE.w / 2 + 0.7);
    expect(STANDS_AT + STEP.front).toBeGreaterThan(WALL + 1);
  });
});
describe('le public', () => {
  it('chacun debout sur un degré, tourné vers la Fosse, sans se chevaucher ; les quatre du village une seule fois', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['p_gradin'] as ModelId[]); const size = new THREE.Box3().setFromObject(ctx.assets.spawn('p_gradin').root);
    expect(size.max.z).toBeCloseTo(-STEP.front, 1); expect(size.max.x - size.min.x).toBeLessThan(3.45);
    for (const n of [6, 10, 14]) {
      const s = seats(n); expect(s).toHaveLength(n); expect(new Set(s.slice(0, 4).map((k) => k.who)).size).toBe(4); expect(s.filter((k) => k.cast === 0)).toHaveLength(4);
      s.forEach((k, i) => { { const row = (k.y - LEDGE) / STEP.rise; expect(row).toBeCloseTo(Math.round(row), 5); }; expect(Math.sin(k.ry) * k.x + Math.cos(k.ry) * k.z).toBeLessThan(-12); for (const o of s.slice(i + 1)) expect(Math.hypot(k.x - o.x, k.z - o.z)).toBeGreaterThan(0.5); });
    }
  });
  it('peu coûteux : un squelette pour plusieurs silhouettes, et la foule réagit à la fin du duel', async () => {
    const { ctx, level } = await arena('high'), skins: THREE.SkinnedMesh[] = []; level.group.getObjectByName('public')!.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
    expect(skins).toHaveLength(14); expect(new Set(skins.map((s) => s.skeleton)).size).toBeLessThanOrEqual(8); expect(skins.some((s) => s.castShadow)).toBe(false);
    // Un sommet de la tête se retrouve bien au-dessus du degré où se tient la silhouette.
    level.group.updateMatrixWorld(true); const at = new THREE.Vector3(), foot = new THREE.Vector3();
    for (const s of skins) { let hi = -9; for (let i = 0; i < s.geometry.attributes.position!.count; i += 40) { s.getVertexPosition(i, at); at.applyMatrix4(s.matrixWorld); hi = Math.max(hi, at.y); foot.setFromMatrixPosition(s.matrixWorld); expect(Math.hypot(at.x - foot.x, at.z - foot.z)).toBeLessThan(1.1); } expect(hi - foot.y).toBeGreaterThan(1); expect(hi - foot.y).toBeLessThan(2.1); }
    const pose = (): number[] => [...new Set(skins.map((s) => s.skeleton))].map((k) => k.bones.reduce((n, b) => n + b.matrixWorld.elements.reduce((x, y) => x + y, 0), 0)), before = pose();
    ctx.bus.emit('duel:end', { winner: 'me', final: true, score: [2, 0] }); for (let i = 0; i < 90; i++) level.update(1 / 60, i / 60); expect(pose().every((p, i) => Math.abs(p - before[i]!) > 1e-4)).toBe(true); level.dispose();
  });
  it('le gong frappe au départ de la manche, puis se tait ; rien ne survit au départ du lieu', async () => {
    const { ctx, level } = await arena(), disc = level.group.getObjectByName('disque')!, still = disc.quaternion.clone(), run = (s: number, t0: number): void => { for (let i = 0; i < s * 60; i++) level.update(1 / 60, t0 + i / 60); };
    ctx.bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); run(2.9, 0); expect(disc.quaternion.angleTo(still)).toBeLessThan(1e-3); run(0.4, 3); expect(disc.quaternion.angleTo(still)).toBeGreaterThan(0.05); run(4, 4); expect(disc.quaternion.angleTo(still)).toBeLessThan(0.01);
    level.dispose(); expect(() => { ctx.bus.emit('duel:go', {}); ctx.bus.emit('duel:round', { round: 2, score: [1, 0], in: 0 }); }).not.toThrow(); expect(disc.quaternion.angleTo(still)).toBeLessThan(0.01);
  });
});
describe('poids', () => {
  it('modèles listés, présents et légers ; dessin et triangles contenus', async () => {
    for (const id of [...PROPS, ...FOLK]) expect(MODELS.arene).toContain(id); for (const id of ['p_banniere', 'p_ratelier']) expect(MODELS.village).toContain(id);
    for (const id of ['p_gradin', 'p_banniere', 'p_gong', 'p_ratelier']) expect(modelSize(id as ModelId)).toBeLessThan(700_000);
    const { level } = await arena('high'); let draws = 0, tris = 0;
    level.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.geometry) return; draws++; const g = m.geometry, n = (g.index ?? g.attributes.position!).count / 3; tris += n * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1); });
    expect(draws).toBeLessThan(110); expect(tris).toBeLessThan(620_000); level.dispose();
  });
});
describe('accès au village', () => {
  const mouth = local(PORCH, 0, PORCH.mouth);
  it('le porche s’atteint à pied depuis l’arrivée, et l’invite est au bon endroit', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, [...FOLK]); const level = await createVillage(ctx), spot = level.interactables.find((i) => i.id === 'arene')!;
    expect(spot.label).toContain('Fosse'); const foot = [spot.position.x, spot.position.z] as const, dir = new THREE.Vector3(), out = v(...local(PORCH, 0, PORCH.mouth + 1));
    // On descend soi-même, marche après marche, puis on remonte par le même escalier : aucun mur sur le passage, aucun saut du sol.
    const walk = (p: THREE.Vector3, to: THREE.Vector3): number => { let n = 0, y = level.heightAt(p.x, p.z); while (Math.hypot(p.x - to.x, p.z - to.z) > 0.4 && n++ < 900) { level.steer(p, to, dir); p.addScaledVector(dir, 0.07); level.resolve(p, 0.36); const h = level.heightAt(p.x, p.z); expect(Math.abs(h - y)).toBeLessThan(0.1); y = h; } return n; };
    const p = spawn.clone().setY(0); expect(walk(p, v(...foot))).toBeLessThan(700); expect(level.heightAt(p.x, p.z)).toBeLessThan(level.heightAt(...mouth) - 0.9);
    p.copy(spot.seat!.at); expect(Math.hypot(p.x - foot[0], p.z - foot[1])).toBeLessThan(1e-6); const q = p.clone(); level.resolve(q, 0.36); expect(q.distanceTo(p)).toBeLessThan(0.02);
    expect(-Math.sin(spot.seat!.yaw) * (out.x - p.x) - Math.cos(spot.seat!.yaw) * (out.z - p.z)).toBeGreaterThan(3); expect(walk(p, out)).toBeLessThan(120);
    // Personne d'autre ne prend l'invite devant le porche.
    for (const i of level.interactables) if (i !== spot) expect(Math.hypot(i.position.x - spot.position.x, i.position.z - spot.position.z) - i.radius, i.id).toBeGreaterThan(1);
    level.dispose();
  });
  it('ni maison, ni arbre, ni porte de voisin dans le porche ; le râtelier laisse passer', () => {
    const s = villageSolids(); s.seal(); const box = (o: { x: number; z: number; ry: number }, w: number, d: number, back = 0): [number, number][] => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => local(o, (a! * w) / 2, (b! * d) / 2 + back));
    const inside = (q: readonly [number, number], o: { x: number; z: number; ry: number }, w: number, d: number): boolean => { const dx = q[0] - o.x, dz = q[1] - o.z, c = Math.cos(o.ry), t = Math.sin(o.ry); return Math.abs(dx * c - dz * t) < w / 2 && Math.abs(dx * t + dz * c) < d / 2; };
    const porch = box(PORCH, PORCH.w + 0.7, PORCH.depth + 0.7, -PORCH.depth / 2), centre = { x: porch[4]![0], z: porch[4]![1], ry: PORCH.ry };
    for (const h of HOUSES) { for (const q of [...porch, ...PORCH_BANNERS]) expect(inside(q, h, h.w + 1.5, h.d + 1)).toBe(false); const pile = local(h, h.w / 2 + 0.75, -0.42); for (const q of [...porch, ...PORCH_BANNERS]) expect(Math.hypot(q[0] - pile[0], q[1] - pile[1])).toBeGreaterThan(1.3); for (const q of box(h, h.w + 1.2, h.d + 1)) expect(inside(q, centre, PORCH.w, PORCH.depth)).toBe(false); }
    for (const [x, z] of [...INNER_TREES, [WAGON.x, WAGON.z], [CHEST.x, CHEST.z]] as const) expect(Math.hypot(x! - centre.x, z! - centre.z)).toBeGreaterThan(3.4);
    HOUSES.forEach((_h, i) => { const [x, z] = doorstep(i); expect(Math.hypot(x - mouth[0], z - mouth[1])).toBeGreaterThan(4); });
    for (const [x, z] of [mouth, ...BENCHES]) expect(stairwell(x, z)).toBe(false); expect(stairwell(...local(PORCH, 0, -2))).toBe(true);
    expect(Math.hypot(RACK.x - MANNEQUIN.x, RACK.z - MANNEQUIN.z) - 0.75 - 0.34).toBeGreaterThan(0.85); expect(inside([RACK.x, RACK.z], SMITHY, SMITHY.w + 1.6, SMITHY.d + 1)).toBe(false);
    const cap = (x: number, z: number): number => Math.atan2(x - spawn.x, spawn.z - z); expect(cap(RACK.x, RACK.z) - 0.034 - cap(MANNEQUIN.x, MANNEQUIN.z)).toBeGreaterThan(0.015); for (const [x, z] of Object.values(NPC_AT)) expect(Math.hypot(x - RACK.x, z - RACK.z)).toBeGreaterThan(1.8);
  });
});
