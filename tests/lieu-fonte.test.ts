/** La Cour des Moules : un bloc fend un plancher, le suivant le rompt ; on tombe sans mal, et personne ne reste au fond. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { Ctx, FoeKind, HeroId, HeroStats, Level } from '../src/core/types';
import { createFoes } from '../src/foes';
import { HERO_BASE } from '../src/game/balance';
import lexicon from '../src/langue/lexique';
import { createPlayer } from '../src/player';
import { Arrows } from '../src/player/arrows';
import { createLevel } from '../src/world';
import { DECK, LADLE, PIT, PITS, PLAN, SIZE } from '../src/world/fonte/plan';
import { DELAY } from '../src/world/fonte/rule';
import { bareLevel } from '../src/world/plans';
import { fakeWorld } from './aide';

beforeAll(() => { vi.stubGlobal('window', new EventTarget()); }); afterAll(() => { vi.unstubAllGlobals(); });
afterEach(() => { vi.restoreAllMocks(); });
const [OX, OZ] = ORIGIN.fonte, DT = 1 / 60;
type W = ReturnType<typeof fakeWorld>;
function yard(w: W = fakeWorld(3), l: Level = bareLevel(w.ctx, PLAN)) {
  const { ctx } = w, acts: number[] = [], said: string[] = []; ctx.level = () => l; ctx.player().position.set(OX, 0, OZ + 15);
  ctx.bus.on('place:act', (e) => { expect(e.what).toBe('plancher'); acts.push(e.k); }); ctx.bus.on('village:note', (e) => said.push(e.line));
  const at = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(OX + x, l.heightAt(OX + x, OZ + z), OZ + z);
  const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) l.rule!.step(DT, 0); };
  const ring = (x: number, z: number, id = 3): void => { ctx.bus.emit('telegraph', { shape: 'circle', at: at(x, z), radius: 3, time: 0.5, ownerId: id }); };
  const clang = (x: number, z: number, up = 0): void => { const p = at(x, z); p.y += up; ctx.bus.emit('world:clang', { point: p, surface: 'wood' }); };
  /** Bloc annoncé, puis tombé. */
  const block = (x: number, z: number): void => { ring(x, z); run(0.5); clang(x, z); };
  const open = (i: number): boolean => l.heightAt(OX + PITS[i]![0], OZ + PITS[i]![1]) < -0.5;
  /** Rompt le plancher `i`. */
  const smash = (i: number): void => { const [x, z] = PITS[i]!; block(x, z); block(x, z); run(DELAY + 0.1); };
  l.rule!.start(); return { ctx, l, acts, said, at, run, ring, clang, block, open, smash };
}

describe('les planchers', () => {
  it('le premier bloc fend, le second rompt après 1,2 s ; l’autre plancher n’en sait rien', () => {
    for (const i of [0, 1]) {
      const f = yard(), [x, z] = PITS[i]!; f.block(x + 2, z - 1); expect(f.acts).toEqual([0]); f.run(5); expect(f.open(i)).toBe(false);
      f.block(x - 3, z + 2); f.run(DELAY - 0.05); expect(f.open(i)).toBe(false); expect(f.acts, 'fente, coup, deux craquements').toEqual([0, 0, 0, 0]);
      f.run(0.1); expect(f.open(i)).toBe(true); expect(f.open(1 - i)).toBe(false); expect(f.acts.at(-1)).toBe(1);
      f.block(x, z); f.run(3); expect(f.acts, 'déjà rompu').toHaveLength(5); expect(f.open(i)).toBe(true);
    }
  });
  it('ne comptent ni l’annonce éteinte, ni le bloc à côté, ni l’arme qui sonne, ni un trait annoncé', () => {
    const f = yard(), [x, z] = PITS[0];
    for (let n = 0; n < 3; n++) {
      f.ring(x, z); f.run(0.3); f.ctx.bus.emit('telegraph:cancel', { ownerId: 3 }); f.run(0.2); f.clang(x, z);
      f.block(x, z + SIZE.z + 0.3); f.clang(x, z); f.ring(x, z); f.run(0.5); f.clang(x, z, 1); f.run(1); f.clang(x, z);
      f.ctx.bus.emit('telegraph', { shape: 'line', at: f.at(x, z), length: 9, yaw: 0, time: 0.5, ownerId: 5 } as never); f.run(0.5); f.clang(x, z);
    }
    expect(f.acts).toEqual([]); expect(f.said).toEqual([]);
  });
  it('un bloc de plus pendant les craquements ne hâte rien', () => {
    const f = yard(), [x, z] = PITS[1]; f.block(x, z); f.block(x, z); f.run(0.2); f.block(x, z); f.run(0.4); expect(f.open(1)).toBe(false); f.run(0.2); expect(f.open(1)).toBe(true);
  });
  it('le Coup d’enclume d’Oric compte ; la compétence des autres, non', () => {
    for (const id of ['oric', 'brenna', 'sifa', 'ilse'] as HeroId[]) {
      const w = fakeWorld(3); w.setStats(() => HERO_BASE[id] as HeroStats); const f = yard(w), [x, z] = PITS[0]; f.ctx.player().position.copy(f.at(x, z));
      f.ctx.bus.emit('player:skill', { name: '', duration: 1 }); f.run(0.4); f.clang(x, z + 1); expect(f.acts, id).toEqual(id === 'oric' ? [0] : []);
    }
  });
  it('les quatre états se tiennent ; l’arrêt remet tout, deux fois, et n’écoute plus', () => {
    const f = yard(); expect([f.open(0), f.open(1)]).toEqual([false, false]); f.smash(0); expect([f.open(0), f.open(1)]).toEqual([true, false]); f.smash(1); expect([f.open(0), f.open(1)]).toEqual([true, true]);
    f.l.rule!.stop(); f.l.rule!.stop(); expect([f.open(0), f.open(1)]).toEqual([false, false]); const n = f.acts.length; f.block(...PITS[0]); f.block(...PITS[0]); f.run(2); expect(f.acts).toHaveLength(n);
    f.l.rule!.start(); f.smash(1); expect([f.open(0), f.open(1)]).toEqual([false, true]);
  });
  it('un corps à cheval sur le bord va du côté de son centre', () => {
    for (const i of [0, 1]) for (const s of [-1, 1]) for (const d of [-0.25, -0.1, 0.1, 0.25]) {
      const f = yard(), [x, z] = PITS[i]!, p = f.ctx.player().position; p.copy(f.at(x + 1, z + s * (SIZE.z + d))); f.smash(i);
      const inside = Math.abs(p.z - OZ - z) < SIZE.z; expect(inside, `${i} ${s} ${d}`).toBe(d < 0); expect(Math.abs(p.z - OZ - z - s * (SIZE.z + d))).toBeLessThan(0.8);
      const q = p.clone(); f.l.resolve(q, 0.36); expect(q.distanceTo(p)).toBeLessThan(0.01);
    }
  });
  it('la bascule tient sous la milliseconde', () => {
    const f = yard(), times: number[] = []; for (let n = 0; n < 40; n++) { f.l.rule!.stop(); f.l.rule!.start(); f.block(...PITS[0]); f.block(...PITS[0]); f.run(DELAY - 0.05); for (let k = 0; k < 6; k++) { const t = performance.now(), was = f.open(0); f.l.rule!.step(DT, 0); if (!was && f.open(0)) times.push(performance.now() - t); } }
    times.sort((a, b) => a - b); expect(times).toHaveLength(40); console.info(`fonte : bascule ${times[20]!.toFixed(3)} ms au milieu, ${times[39]!.toFixed(3)} au pire`); expect(times[20]!).toBeLessThan(1);
  });
});

describe('la chute et la sortie', () => {
  it('le héros tombe sans perdre un point de vie, et la vue ne plonge pas de plus de dix centimètres', () => {
    let worst = 0;
    // Tous les décalages possibles entre l'image et le pas de simulation.
    for (let n = 0; n < 12; n++) {
      const w = fakeWorld(3); w.ctx.stats = () => HERO_BASE.brenna as HeroStats; const l = bareLevel(w.ctx, PLAN); w.ctx.level = () => l; const hero = createPlayer(w.ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); w.ctx.player = () => hero; const f = yard(w, l);
      hero.teleport(f.at(PITS[0][0], PITS[0][1]), 0); const hp = hero.hp, dt = 1 / (50 + n * 8); for (let i = 0; i < 20; i++) hero.update(dt, i * dt);
      f.smash(0); let low = 0, rolled = 0; for (let i = 0; i < 2 / dt; i++) { hero.update(dt, 1 + i * dt); low = Math.max(low, hero.position.y + 1.66 - w.ctx.camera.position.y); rolled = Math.max(rolled, Math.abs(w.ctx.camera.rotation.z)); }
      expect(hero.position.y).toBeCloseTo(PIT, 2); expect(hero.hp).toBe(hp); expect(rolled).toBeLessThan(1e-6); worst = Math.max(worst, low);
    }
    console.info(`fonte : la vue plonge de ${worst.toFixed(4)} m au plus`); expect(worst).toBeLessThanOrEqual(0.1);
  });
  it('aucun Sourd ne reste six secondes au fond, d’où qu’il parte et où que soit le héros', () => {
    // `stay` : au fond sans frapper ; `total` : au fond tout court, coups portés d'en bas compris.
    let longest = 0, whole = 0;
    for (const kind of ['rodeur', 'piocheur', 'fouisseur', 'enclume'] as FoeKind[]) for (const i of [0, 1]) for (const [hx, hz] of [[0, 15], [0, -14], [-22, -12], [26, 0], [PITS[i]![0], PITS[i]![1] + 5]] as const) for (const [dx, dz] of [[-3.8, -2.8], [3.8, 2.8], [0, 0]] as const) {
      const f = yard(), foes = createFoes(f.ctx); f.ctx.foes = () => foes; f.smash(0); f.smash(1);
      const p = f.at(hx, hz); f.ctx.player().position.copy(p); Object.assign(f.ctx.player(), { eye: p.clone().setY(p.y + 1.66), velocity: new THREE.Vector3(), receiveHit: () => 'ignored' });
      const foe = foes.spawn(kind, f.at(PITS[i]![0] + dx, PITS[i]![1] + dz)); let stay = 0, total = 0;
      for (let t = 0; t < 60 * 12; t++) { foes.update(DT, t * DT); const deep = f.l.heightAt(foe.position.x, foe.position.z) < PIT + 0.05; if (deep) { total += DT; if ((foe as unknown as { state: string }).state === 'move') stay += DT; } else if (foe.position.distanceTo(p) < 40) break; }
      longest = Math.max(longest, stay); whole = Math.max(whole, total); expect(total).toBeLessThan(12); expect(stay, `${kind} ${i} ${hx} ${hz} ${dx}`).toBeLessThan(6);
    }
    console.info(`fonte : au fond ${longest.toFixed(2)} s sans frapper au plus, ${whole.toFixed(2)} s coups compris`);
  }, 60_000);
  it('le héros au fond n’y est pas à l’abri : ceux d’en haut descendent par la pente', () => {
    for (const i of [0, 1]) for (const [dx, dz] of [[0, 5.2], [0, -5.2]] as const) {
      const f = yard(), foes = createFoes(f.ctx); f.ctx.foes = () => foes; f.smash(i); const [x, z] = PITS[i]!, p = f.at(x, z); let hits = 0;
      f.ctx.player().position.copy(p); Object.assign(f.ctx.player(), { eye: p.clone().setY(p.y + 1.66), velocity: new THREE.Vector3(), receiveHit: () => { hits++; return 'hit'; } });
      foes.spawn('rodeur', f.at(x + dx, z + dz)); for (let t = 0; t < 60 * 12 && !hits; t++) foes.update(DT, t * DT); expect(hits, `${i} ${dz}`).toBeGreaterThan(0);
    }
  });
  it('de la passerelle, on voit et on tire dans la fosse', () => {
    const f = yard(); f.smash(1); const [x, z] = PITS[1], eye = f.at(26, 6).add(new THREE.Vector3(0, 1.66, 0)); expect(eye.y).toBeCloseTo(DECK + 1.66, 1);
    for (const [dx, dz] of [[0, 0], [-3.5, -2.5], [-3.5, 2.5], [3.5, 0]] as const) expect(f.l.lineOfSight(eye, f.at(x + dx, z + dz).add(new THREE.Vector3(0, 1.1, 0))), `${dx} ${dz}`).toBe(true);
    const arrows = new Arrows(f.ctx, () => false), to = f.at(x, z).add(new THREE.Vector3(0, 0.05, 0)); let fell: THREE.Vector3 | null = null; f.ctx.bus.on('world:clang', (e) => { fell = e.point.clone(); });
    arrows.shoot(eye.clone(), to.sub(eye), 60, 5, false, false); for (let i = 0; i < 90; i++) arrows.update(DT); expect(fell).not.toBeNull(); expect(fell!.y).toBeLessThan(-0.5); expect(Math.abs(fell!.x - OX - x)).toBeLessThan(SIZE.x);
  });
});

describe('le décor', () => {
  const build = async (): Promise<{ ctx: Ctx; f: ReturnType<typeof yard>; l: Level }> => { const w = fakeWorld(5), l = await createLevel('fonte', w.ctx); return { ctx: w.ctx, l, f: yard(w, l) }; };
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  it('dans ses quatre états, sous les plafonds ; les planches suivent la règle et se relèvent à l’arrêt', async () => {
    const { f, l } = await build(), boards = l.group.getObjectByName('madriers') as THREE.InstancedMesh, shards = l.group.getObjectByName('echardes') as THREE.InstancedMesh, half = boards.count / 2;
    const lows = (i: number): number => { let n = 0; for (let k = 0; k < half; k++) { boards.getMatrixAt(i * half + k, m4); if (v.setFromMatrixPosition(m4).y < PIT / 2) n++; } return n; }, up = (i: number): number => { let n = 0; for (let k = 0; k < shards.count / 2; k++) { shards.getMatrixAt(i * shards.count / 2 + k, m4); if (m4.determinant() > 1e-4) n++; } return n; };
    const cost = (): [number, number] => { let mesh = 0, tri = 0; l.group.traverseVisible((o) => { const m = o as THREE.InstancedMesh; if (!(m as THREE.Mesh).isMesh) return; const g = m.geometry; mesh++; tri += (g.index?.count ?? g.attributes['position']!.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return [mesh, tri]; };
    const run = (s: number): void => { for (let i = 0; i < s * 60; i++) l.update(DT, i * DT); }, seen: number[][] = [], look = (): void => { run(1); const [mesh, tri] = cost(); expect(mesh).toBeLessThanOrEqual(100); expect(tri).toBeLessThan(19e4); seen.push([lows(0), lows(1), up(0), up(1)]); };
    look(); f.block(...PITS[0]); look(); expect(f.said).toEqual(['Le bois a fendu. Encore un bloc et il cède.']); f.block(...PITS[0]); f.run(DELAY + 0.1); look(); f.smash(1); look(); const [mesh, tri] = cost(); console.info(`fonte : ${mesh} maillages, ${Math.round(tri)} triangles`);
    const all = shards.count / 2; expect(seen).toEqual([[0, 0, 0, 0], [0, 0, all, 0], [half, 0, 0, 0], [half, half, 0, 0]]);
    l.rule!.stop(); look(); expect(seen.at(-1)).toEqual([0, 0, 0, 0]); l.rule!.start(); l.dispose(); f.acts.length = 0; f.block(...PITS[0]); expect(f.acts, 'un lieu rangé n’écoute plus').toEqual([]);
  }, 30_000);
  it('rien de visible ne barre un passage libre, et rien de solide n’est invisible', async () => {
    const { l } = await build(), ray = new THREE.Raycaster(), bad: string[] = [], ghosts: string[] = []; l.group.updateMatrixWorld(true); ray.far = 1.35; const q = new THREE.Vector3();
    const solid = (o: THREE.Object3D): boolean => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; const m = o as THREE.Mesh; return m.isMesh && !(m.material as THREE.Material).transparent; };
    for (let x = -29; x <= 29; x += 1) for (let z = -19; z <= 22; z += 1) {
      const y = l.heightAt(OX + x, OZ + z), p = new THREE.Vector3(OX + x, y, OZ + z); l.resolve(q.copy(p), 0.36); const free = q.distanceTo(p) < 0.01;
      ray.set(p.clone().setY(y + 1.85), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObject(l.group, true).find((h) => solid(h.object)); if (free && hit) bad.push(`${x} ${z} ${hit.object.name} ${hit.point.y.toFixed(2)}`);
      // Un point pris dans un solide de la cour doit montrer quelque chose au-dessus du sol.
      if (!free && q.distanceTo(p) > 0.6) { ray.far = 12; ray.set(p.clone().setY(y + 10), new THREE.Vector3(0, -1, 0)); if (!ray.intersectObject(l.group, true).some((h) => solid(h.object) && h.point.y > y + 0.2)) ghosts.push(`${x} ${z}`); ray.far = 1.35; }
    }
    expect(bad).toEqual([]); expect(ghosts).toEqual([]); l.dispose();
  }, 60_000);
  it('aucun métal en fusion au sol à moins de six mètres d’un plancher ; tout est traduit', async () => {
    const { l } = await build(); l.group.updateMatrixWorld(true); let near = 99;
    l.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !/\|metal/.test(o.name)) return; const g = m.geometry.attributes['position']!; for (let n = 0; n < g.count; n++) { v.fromBufferAttribute(g, n).applyMatrix4(m.matrixWorld); if (v.y > 0.35) continue; for (const [x, z] of PITS) near = Math.min(near, Math.hypot(Math.max(0, Math.abs(v.x - OX - x) - SIZE.x), Math.max(0, Math.abs(v.z - OZ - z) - SIZE.z))); } });
    console.info(`fonte : métal au sol le plus proche d’un plancher, ${near.toFixed(1)} m ; poche à ${LADLE.x} ${LADLE.z}`); expect(near).toBeGreaterThanOrEqual(6);
    for (const s of ['Le plancher', 'Le bois a fendu. Encore un bloc et il cède.', ...Object.values(PLAN.gateNames)]) expect((lexicon as Record<string, string>)[s], s).toBeTruthy(); l.dispose();
  });
});
