/** Le chemin de la montagne : longueurs, places laissées libres, portes qui s'ouvrent avec les nuits tenues, décor complet. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mouthOf, NIGHT_PLACES, ORIGIN, PASSAGES, passagesOf } from '../src/core/route';
import type { Level, ModelId } from '../src/core/types';
import { Nav } from '../src/world/build/nav';
import type { Solids } from '../src/world/build/collide';
import { createRoad } from '../src/world/chemin';
import { BANKS, BAYS, chainName, FIRES, heightAt, KEEP, LANTERNS, lampOf, SHORTCUT, snowAt, solids, START, surfaceAt, TREES, WICKETS } from '../src/world/chemin/plan';
import { fakeWorld } from './aide';
import { realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const [OX, OZ] = ORIGIN.chemin, local = (id: 'portail' | (typeof NIGHT_PLACES)[number]): [number, number] => { const [x, z] = mouthOf(PASSAGES[id], 'chemin'); return [x - OX, z - OZ]; };
const ground = (won: boolean): { s: Solids; nav: Nav } => { const s = solids(); s.seal(); if (won) s.toggle(SHORTCUT, false); return { s, nav: new Nav(48, s, START) }; };
/** Longueur à pied, guidée par `steer` seul. */
function trip(nav: Nav, from: readonly [number, number], to: readonly [number, number]): number {
  const p = new THREE.Vector3(from[0], 0, from[1]), t = new THREE.Vector3(to[0], 0, to[1]), d = new THREE.Vector3(); let l = 0;
  for (let i = 0; i < 4000; i++) { if (p.distanceTo(t) < 0.15) return l; nav.tick(); nav.steer(p, t, d); if (d.lengthSq() < 0.1) return NaN; p.addScaledVector(d, 0.1); l += 0.1; }
  return NaN;
}
const PROPS = ['p_lanterne', 'p_charrette', 'p_tonneau', 'p_wagonnet', 'p_cairn', 'p_brasero'] as ModelId[];
async function road(won: number) { const w = fakeWorld(); let held = won; w.ctx.settings.quality = 'low'; w.ctx.won = () => held; await realModels(w.ctx, PROPS); const level = await createRoad(w.ctx); return { ...w, level, hold: (n: number) => { held = n; level.update(0.016, 1); } }; }
const seen = (l: Level, name: string): boolean => l.group.getObjectByName(name)!.visible;
/** Marche droit vers la bouche d'une porte ; rend jusqu'où l'on va, en local. */
const push = (l: Level, i: number): number => { const [x, z] = local(NIGHT_PLACES[i]!), p = new THREE.Vector3(x + OX, 0, z + OZ + 4); for (let k = 0; k < 60; k++) { p.z -= 0.1; l.resolve(p, 0.35); } return p.z - OZ; };

describe('plan du chemin', () => {
  it('garde les longueurs prévues, à 10 % près, avant et après le raccourci', () => {
    const near = (got: number, want: number, what: string): void => { expect(Math.abs(got / want - 1), `${what} : ${got.toFixed(1)} m pour ${want}`).toBeLessThan(0.1); };
    for (const [won, want] of [[false, [133, 115, 100, 94, 101]], [true, [87, 72, 66, 65, 72]]] as const) { const { nav } = ground(won); NIGHT_PLACES.forEach((id, i) => { near(trip(nav, local('portail'), local(id)), want[i]!, id); if (i) near(trip(nav, local(NIGHT_PLACES[i - 1]!), local(id)), 34, `vers ${id}`); }); }
  });
  it('laisse libres les places des passants, des Sourds et du butin', () => {
    for (const won of [false, true]) { const { s, nav } = ground(won); for (const [x, z, r] of KEEP) { expect(nav.open[nav.cell(x, z)], `${x} ; ${z}`).toBe(1); expect(s.distance(x, z), `${x} ; ${z}`).toBeGreaterThan(Math.min(r, 1) * 0.6); } }
    // Autour d'un groupe de Sourds, on se bat : aucun tronc à moins de quatre mètres.
    for (const [x, z] of [[-34, 6], [34, 6]] as const) for (const t of TREES) expect(Math.hypot(t[0] - x, t[1] - z)).toBeGreaterThan(4);
  });
  it('garde le sentier libre et lisible : ni tronc ni poteau dessus, une lampe à chaque détour', () => {
    for (const [x, z] of TREES) { expect(snowAt(x, z), `${x} ; ${z}`).toBeGreaterThan(0.5); expect(BANKS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)).toBe(false); }
    expect(TREES.length).toBeGreaterThan(70);
    const { nav } = ground(false), t = new THREE.Vector3(), d = new THREE.Vector3(), lamps = LANTERNS.map(lampOf);
    for (const id of NIGHT_PLACES) { const p = new THREE.Vector3(7, 0, 31), [x, z] = local(id); t.set(x, 0, z); for (let i = 0; i < 2000 && p.distanceTo(t) > 0.3; i++) { nav.tick(); nav.steer(p, t, d); p.addScaledVector(d, 0.1); expect(Math.min(...lamps.map(([a, b]) => Math.hypot(a - p.x, b - p.z))), `${id} : ${p.x.toFixed(0)} ; ${p.z.toFixed(0)}`).toBeLessThan(17); } expect(p.distanceTo(t)).toBeLessThan(0.4); }
  });
  it('terre battue au milieu du sentier, neige à côté', () => { expect(surfaceAt(4, 24.8)).toBe('dirt'); expect(surfaceAt(-34, 6)).toBe('snow'); expect(heightAt(-39.5, -31.9)).toBeCloseTo(PASSAGES.forge.floor, 1); });
});

describe('portes du chemin', () => {
  it('avant la première nuit : une porte ouverte, son feu allumé, quatre chaînes, le raccourci fermé', async () => {
    const { level } = await road(0);
    for (const i of BAYS.keys()) { expect(seen(level, chainName(i)), `${i}`).toBe(i > 0); expect(seen(level, `feu_porte${i}`)).toBe(i === 0); if (i) expect(push(level, i)).toBeGreaterThan(-30.7); else expect(push(level, i)).toBeLessThan(-33); }
    expect(seen(level, 'raccourci_ferme')).toBe(true); expect(seen(level, 'raccourci_ouvert')).toBe(false); level.dispose();
  });
  it('une nuit tenue pendant que le chemin attend ouvre la suivante et le raccourci ; la partie reprise de zéro les referme', async () => {
    const { level, hold } = await road(0), [x0, x1, z0] = WICKETS[0]!, cross = (): number => { const p = new THREE.Vector3((x0 + x1) / 2 + OX, 0, z0 + 2 + OZ); for (let k = 0; k < 60; k++) { p.z -= 0.1; level.resolve(p, 0.35); } return p.z - OZ; };
    expect(cross()).toBeGreaterThan(z0); hold(1); expect(cross()).toBeLessThan(z0 - 1); expect(seen(level, 'raccourci_ouvert')).toBe(true);
    expect(seen(level, chainName(1))).toBe(false); expect(seen(level, 'feu_porte1')).toBe(true); expect(push(level, 1)).toBeLessThan(-33); expect(seen(level, chainName(2))).toBe(true);
    hold(5); for (const i of BAYS.keys()) { expect(seen(level, chainName(i))).toBe(false); expect(seen(level, `feu_porte${i}`)).toBe(true); }
    hold(0); expect(seen(level, 'raccourci_ferme')).toBe(true); expect(seen(level, chainName(1))).toBe(true); expect(push(level, 1)).toBeGreaterThan(-30.7); level.dispose();
  });
});

describe('décor du chemin', () => {
  it('chaque porte a sa pièce, sous les plafonds, sans volume invalide ni chute sous le sol', async () => {
    const { level } = await road(5); let triangles = 0, meshes = 0; const names = new Set<string>();
    // Passants absents et butin déjà pris sont là, mais cachés : seul ce qui se dessine compte.
    level.group.traverseVisible((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; meshes++; names.add(m.name.split('|')[0]!); const g = m.geometry, many = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
      triangles += ((g.index?.count ?? g.attributes.position!.count) / 3) * many; const { array } = g.attributes.position!; for (let i = 0; i < array.length; i++) if (!Number.isFinite(array[i]!)) throw new Error(`sommet invalide : ${m.name}`);
    });
    for (const i of BAYS.keys()) expect(names, `porte ${i}`).toContain(`porte${i}`); for (const n of ['portail', 'lavoir', 'voie', 'murets', 'talus_sud', 'talus_nord', 'eperons']) expect(names).toContain(n);
    expect(triangles).toBeLessThan(400_000); expect(meshes).toBeLessThan(175); expect(passagesOf('chemin').length).toBe(6); expect(FIRES.length).toBe(5); level.dispose();
  });
  it('rend tout ce qu’il a pris : ni feu, ni pièce ne reste dans la scène', async () => {
    const { ctx, level } = await road(1); ctx.scene.add(level.group); const freed = vi.fn(); (level.group.getObjectByName('feu_porte0')!.children[0] as THREE.Mesh).geometry.addEventListener('dispose', freed);
    level.dispose(); expect(freed).toHaveBeenCalled(); expect(ctx.scene.getObjectByName('chemin')).toBeUndefined();
  });
});
