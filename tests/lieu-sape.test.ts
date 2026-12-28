/** Le Poste muet : cinq trous, deux trappes au plus, des bêtes toujours à bonne distance, et un décor tenu sous son plafond. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameEvents } from '../src/core/events';
import { ORIGIN } from '../src/core/route';
import type { Ctx, Level, ModelId, Strikeable } from '../src/core/types';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { modelsOf } from '../src/game/places';
import lexicon from '../src/langue/lexique';
import { bareLevel } from '../src/world/plans';
import { createSap } from '../src/world/sape';
import { FLOOR, HELD, HOLES, PLAN } from '../src/world/sape/plan';
import { fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const [OX, OZ] = ORIGIN.sape, DT = 1 / 60;
const at = (l: Level, x: number, z: number): THREE.Vector3 => new THREE.Vector3(OX + x, l.heightAt(OX + x, OZ + z), OZ + z);
/** Le lieu du banc et ce que sa règle fait entendre. */
function bare(): { ctx: Ctx; level: Level; acts: number[]; traps: Strikeable[] } {
  const { ctx } = fakeWorld(3), level = bareLevel(ctx, PLAN), acts: number[] = []; ctx.level = () => level; ctx.bus.on('place:act', (e) => acts.push(e.k ?? 0));
  return { ctx, level, acts, traps: level.targets! as Strikeable[] };
}
/** Héros immobile, qui a des yeux et que rien ne blesse. */
const place = (ctx: Ctx, p: THREE.Vector3, onHit: () => string = () => 'ignored'): void => { const h = ctx.player(); h.position.copy(p); Object.assign(h, { eye: p.clone().setY(p.y + 1.66), velocity: new THREE.Vector3(), receiveHit: onHit }); };
const hit = (t: Strikeable): void => t.struck();
/** Le trou choisi pour une bête, le héros étant là. */
const mouth = (l: Level, hero: THREE.Vector3): number => { const p = l.rule!.entry!('fouisseur', l.gates.col![0]!, hero)!; return HOLES.findIndex(([x, z]) => Math.hypot(p.x - OX - x, p.z - OZ - z) < 1e-6); };
/** Toutes les places où le héros peut se tenir. */
function* stands(l: Level): Generator<THREE.Vector3> { const q = new THREE.Vector3(); for (let x = -30; x <= 30; x += 1.5) for (let z = -30; z <= 35; z += 1.5) { const p = at(l, x, z); l.resolve(q.copy(p), 0.36); if (q.distanceTo(p) < 0.01) yield p; } }

describe('les trappes', () => {
  it('au repos rien ne se frappe ; la nuit, un coup ferme le trou et le bruit le dit', () => {
    const { level, acts, traps } = bare(); expect(traps).toHaveLength(5); expect(traps.every((t) => !t.enabled)).toBe(true); hit(traps[0]!); expect(acts).toEqual([]);
    level.rule!.start(); expect(traps.every((t) => t.enabled)).toBe(true); hit(traps[0]!); expect(traps.map((t) => t.enabled)).toEqual([false, true, true, true, true]); expect(acts).toEqual([1]);
    // Une trappe déjà fermée ne sent plus rien.
    hit(traps[0]!); expect(acts).toEqual([1]);
  });
  it('la troisième rouvre la première, jamais plus de deux ne tiennent', () => {
    const { level, acts, traps } = bare(); level.rule!.start(); hit(traps[3]!); hit(traps[1]!); expect(traps.filter((t) => !t.enabled)).toHaveLength(HELD);
    hit(traps[4]!); expect(traps.map((t) => t.enabled)).toEqual([true, false, true, true, false]); expect(acts).toEqual([1, 1, 1, 0]);
    hit(traps[3]!); expect(traps.map((t) => t.enabled)).toEqual([true, true, true, false, false]);
  });
  it('l’arrêt rouvre tout, deux fois sans bruit de plus ; une nouvelle nuit repart de zéro', () => {
    const { level, acts, traps } = bare(), hero = at(level, 0, 10); level.rule!.start(); hit(traps[0]!); hit(traps[1]!); const n = acts.length;
    level.rule!.stop(); level.rule!.stop(); expect(traps.every((t) => !t.enabled)).toBe(true); hit(traps[2]!); expect(acts).toHaveLength(n);
    level.rule!.start(); expect(traps.every((t) => t.enabled)).toBe(true); expect(mouth(level, hero)).toBeGreaterThanOrEqual(0);
  });
  it('seules les bêtes de sape prennent les trous ; les autres gardent leur porte', () => {
    const { level } = bare(), hero = at(level, 0, 10); level.rule!.start();
    for (const k of ['rodeur', 'piocheur', 'arbaletrier', 'enclume'] as const) expect(level.rule!.entry!(k, level.gates.col![0]!, hero)).toBeNull();
    expect(level.rule!.entry!('fouisseur', level.gates.col![0]!, hero)).not.toBeNull();
  });
  it('quelles que soient les deux trappes fermées et la place du héros, la bête sort à douze mètres au moins, d’un trou ouvert', () => {
    const { level, traps } = bare(), places = [...stands(level)]; expect(places.length).toBeGreaterThan(900); let near = 99;
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      level.rule!.stop(); level.rule!.start(); hit(traps[a]!); hit(traps[b]!);
      for (const p of places) { const i = mouth(level, p), [x, z] = HOLES[i]!; expect([a, b]).not.toContain(i); near = Math.min(near, Math.hypot(OX + x - p.x, OZ + z - p.z)); }
    }
    expect(near).toBeGreaterThanOrEqual(12);
  });
  it('chaque trappe se frappe du fond, sans mur entre elle et le héros', () => {
    const { level, traps } = bare();
    for (const [i, [x, z]] of HOLES.entries()) { const r = Math.hypot(x, z), p = at(level, x * (r - 1.2) / r, z * (r - 1.2) / r), q = p.clone(); level.resolve(q, 0.36); expect(q.distanceTo(p)).toBeLessThan(0.01); expect(p.distanceTo(traps[i]!.at)).toBeLessThan(2.3); expect(level.lineOfSight(p.setY(p.y + 1.66), traps[i]!.at)).toBe(true); }
  });
});

describe('les Sourds du Poste muet', () => {
  /** Une nuit de vagues sans héros qui frappe : qui naît, et quand. */
  const births = (use: boolean): { list: string[]; holes: number } => {
    const { ctx, level, traps } = bare(), foes = createFoes(ctx), dir = createDirector(ctx), list: string[] = []; ctx.foes = () => foes; place(ctx, at(level, 0, 9)); let t = 0, holes = 0;
    ctx.bus.on('foe:spawn', ({ foe }) => { list.push(`${foe.kind} ${t.toFixed(2)}`); if (foe.kind === 'fouisseur') { holes++; expect(HOLES.some(([x, z]) => Math.hypot(foe.position.x - OX - x, foe.position.z - OZ - z) < 0.6)).toBe(true); } });
    level.rule!.start(); if (use) { hit(traps[0]!); hit(traps[3]!); } dir.start(NIGHTS[2]!);
    // Chaque bête tombe deux secondes après sa sortie : les vagues s'enchaînent à l'identique.
    const age = new Map<number, number>();
    for (let i = 0; i < 60 * 420 && dir.state !== 'done'; i++) { t = i * DT; for (const f of foes.list) if (f.alive) { const a = (age.get(f.id) ?? 0) + DT; age.set(f.id, a); if (a > 2) f.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: f.position.clone(), push: new THREE.Vector3() }); } dir.update(DT); foes.update(DT, t); }
    return { list, holes };
  };
  it('fermer des trappes ne change ni le nombre ni l’heure des bêtes', () => {
    const open = births(false), shut = births(true); expect(open.holes).toBeGreaterThan(8); expect(shut).toEqual(open);
  });
  it('un Arbalétrier de la couronne tire sur un héros au fond', () => {
    for (const [hx, hz] of [[7, 4], [-6, 8], [8, -7]] as const) {
      const { ctx, level } = bare(), foes = createFoes(ctx), lines: GameEvents['telegraph'][] = []; ctx.foes = () => foes; let struck = 0;
      place(ctx, at(level, hx, hz), () => { struck++; return 'hit'; }); expect(ctx.player().position.y).toBeCloseTo(FLOOR, 5); ctx.bus.on('telegraph', (e) => { if (e.shape === 'line') lines.push(e); });
      const l = Math.hypot(hx, hz); const foe = foes.spawn('arbaletrier', at(level, hx / l * 22, hz / l * 22)); expect(foe.position.y).toBeCloseTo(0, 1);
      for (let i = 0; i < 60 * 14 && !struck; i++) foes.update(DT, i * DT);
      expect(lines.length, `${hx} ${hz}`).toBeGreaterThan(0); expect(lines[0]!.at.y, `${hx} ${hz}`).toBeGreaterThan(-0.3); expect(struck, `${hx} ${hz}`).toBeGreaterThan(0);
    }
  });
});

describe('le décor', () => {
  const build = async () => { const w = fakeWorld(5); await realModels(w.ctx, ['p_trappe'] as ModelId[]); return { ...w, level: await createSap(w.ctx) }; };
  it('sous le plafond : triangles, maillages, poids de la trappe', async () => {
    const { level } = await build(); let tri = 0, mesh = 0;
    level.group.traverseVisible((o) => { const m = o as THREE.InstancedMesh; if (!(m as THREE.Mesh).isMesh) return; const g = m.geometry; mesh++; tri += (g.index?.count ?? g.attributes.position!.count) / 3 * (m.isInstancedMesh ? m.count : 1); });
    expect(tri).toBeGreaterThan(60e3); expect(tri).toBeLessThan(19e4); expect(mesh).toBeLessThanOrEqual(100); expect(modelsOf('sape')).toContain('p_trappe'); expect(modelSize('p_trappe')).toBeLessThan(3e5); level.dispose();
  });
  it('le vantail tombe, sa lampe s’éteint, puis la chaîne le relève', async () => {
    const { level } = await build(), traps = level.targets! as Strikeable[], leaves: THREE.Object3D[] = []; level.group.traverse((o) => { if (o.name === 'vantail') leaves.push(o); }); expect(leaves).toHaveLength(5);
    const lamps = level.group.getObjectByName('lampes') as THREE.InstancedMesh, links = level.group.getObjectByName('chaines') as THREE.InstancedMesh, m = new THREE.Matrix4(), lit = (i: number): boolean => { lamps.getMatrixAt(i, m); return m.determinant() > 0.5; };
    const run = (s: number): void => { for (let i = 0; i < s * 60; i++) level.update(DT, i * DT); }, pose = (): THREE.Quaternion[] => leaves.map((l) => l.quaternion.clone()), chain = (): number[] => [...links.instanceMatrix.array];
    run(1); const open = pose(), still = chain(); level.rule!.start(); run(1); expect(pose().every((q, i) => q.angleTo(open[i]!) < 1e-3)).toBe(true);
    hit(traps[2]!); run(1); const turned = pose().map((q, i) => q.angleTo(open[i]!)); expect(turned.filter((a) => a > 1.7)).toHaveLength(1); expect([0, 1, 2, 3, 4].map(lit)).toEqual([true, true, false, true, true]); expect(chain()).not.toEqual(still);
    hit(traps[0]!); hit(traps[4]!); run(3); expect([0, 1, 2, 3, 4].map(lit)).toEqual([false, true, true, true, false]);
    level.rule!.stop(); run(3); expect(pose().every((q, i) => q.angleTo(open[i]!) < 1e-3)).toBe(true); chain().forEach((v, i) => { expect(Math.abs(v - still[i]!)).toBeLessThan(1e-4); }); level.dispose();
  });
  it('aucune maille ne barre une rampe : la chaîne passe au-dessus des têtes, la phrase est traduite', async () => {
    const { level } = await build(), ray = new THREE.Raycaster(); level.group.updateMatrixWorld(true);
    // À hauteur de tête, d'un bout à l'autre de chaque rampe.
    for (const d of [0, 140, 232]) { const a = d * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); for (let r = 14.6; r < 20; r += 0.4) for (const s of [-1.5, 0, 1.5]) { const p = at(level, dir.x * r + s * dir.z, dir.z * r - s * dir.x).add(new THREE.Vector3(0, 0.4, 0)); ray.set(p, new THREE.Vector3(0, 1, 0)); ray.far = 1.9; expect(ray.intersectObject(level.group, true).map((h) => h.object.name).filter((n) => n && !/ciel|brume/.test(n)), `${d} ${r}`).toEqual([]); } }
    expect((lexicon as Record<string, string>)['Deux trappes tiennent. La troisième rouvre la première.']).toBeTruthy(); level.dispose();
  });
});
