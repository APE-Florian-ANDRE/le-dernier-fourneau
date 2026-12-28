/** Passages à pied : une galerie est la même des deux côtés, aveugle au moment de l'échange, et chaque lieu se traverse. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { across, GALLERY, inGallery, mouthOf, ORIGIN, PASSAGES, passagesOf, sideOf, type Passage } from '../src/core/route';
import type { LevelId } from '../src/core/types';
import { createBody, type Body } from '../src/world/build/body';
import { gateName } from '../src/world/build/gallery';
import { Nav } from '../src/world/build/nav';
import type { Solids } from '../src/world/build/collide';
import * as road from '../src/world/chemin/plan';
import * as forge from '../src/world/forge/plan';
import * as village from '../src/world/village/plan';
import * as bell from '../src/world/cloche/plan';
import * as foundry from '../src/world/fonte/plan';
import * as post from '../src/world/neige/plan';
import * as sap from '../src/world/sape/plan';

interface Place { body: Body; solids: Solids; nav: Nav; spawn: THREE.Vector3; half: number }
const place = (id: LevelId, p: { solids(): Solids; HALF: number; heightAt(x: number, z: number): number; surfaceAt(x: number, z: number): 'stone' | 'snow' | 'dirt' | 'wood' | 'metal' }, start: THREE.Vector3, before?: (s: Solids) => void): Place => {
  const solids = p.solids(); solids.seal(); before?.(solids); const nav = new Nav(p.HALF, solids, start), origin = ORIGIN[id];
  return { body: createBody({ origin, passages: passagesOf(id), heightAt: p.heightAt, surfaceAt: p.surfaceAt }, solids, nav), solids, nav, spawn: new THREE.Vector3(start.x + origin[0], 0, start.z + origin[1]), half: p.HALF };
};
const places: Partial<Record<LevelId, Place>> = {
  neige: place('neige', post, post.START), sape: place('sape', sap, sap.START), fonte: place('fonte', { ...foundry, heightAt: (x, z) => foundry.heightAt(x, z), surfaceAt: foundry.surfaceAt }, foundry.START), cloche: place('cloche', bell, bell.START),
  village: place('village', village, village.spawn), chemin: place('chemin', road, road.START), forge: place('forge', forge, forge.START) };
/** Marche guidée par `steer` ; rend la longueur, ou NaN si l'on se perd. */
function walk(l: Place, from: THREE.Vector3, to: readonly [number, number]): number {
  const p = from.clone(), t = new THREE.Vector3(to[0], 0, to[1]), d = new THREE.Vector3(); let length = 0;
  for (let i = 0; i < 6000; i++) {
    if (Math.hypot(t.x - p.x, t.z - p.z) < 0.5) return length;
    l.nav.tick(); l.body.steer(p, t, d); if (d.lengthSq() < 0.1) return NaN;
    p.addScaledVector(d, 0.1); l.body.resolve(p, 0.35); length += 0.1;
  }
  return NaN;
}
const built = (p: Passage): boolean => !!places[p.a] && !!places[p.b];

describe('galeries', () => {
  it('se raccordent au bit près : sol, matière, murs et toit', () => {
    let seen = 0;
    for (const p of Object.values(PASSAGES).filter(built)) {
      const a = places[p.a]!, b = places[p.b]!, va = new THREE.Vector3(), vb = new THREE.Vector3();
      for (let x = p.at[0] - GALLERY.offset - 1.2; x <= p.at[0] + GALLERY.offset + 1.2; x += 0.25) for (let z = p.at[1] - 1.2; z <= p.at[1] + 1.2; z += 0.25) {
        seen++; expect(a.body.heightAt(x, z)).toBe(b.body.heightAt(x, z)); expect(a.body.surfaceAt(x, z)).toBe(b.body.surfaceAt(x, z)); expect([a.body.covered(x, z), b.body.covered(x, z)]).toEqual([true, true]);
        a.body.resolve(va.set(x, 0, z), 0.35); b.body.resolve(vb.set(x, 0, z), 0.35); expect(va.distanceTo(vb)).toBeLessThan(1e-9);
        // Loin des murs, personne n'est déplacé, pas même d'un arrondi.
        if (Math.abs(x - p.at[0]) < 0.9 && Math.abs(z - p.at[1]) < 1.1) expect([va.x, va.z, vb.x, vb.z]).toEqual([x, z, x, z]);
      }
    }
    expect(seen).toBeGreaterThan(2000); expect(Object.values(PASSAGES).every(built)).toBe(true);
  });
  it('ne laissent voir aucune sortie au moment de l’échange', () => {
    for (const p of Object.values(PASSAGES).filter(built)) for (const id of [p.a, p.b]) {
      const { solids } = places[id]!, [ox, oz] = ORIGIN[id], y = p.floor + 1.6, from = new THREE.Vector3(), to = new THREE.Vector3(); let out = 0;
      for (let l = -GALLERY.slack; l <= GALLERY.slack + 0.01; l += 0.2) for (let q = -1.15; q <= 1.16; q += 0.23) for (const e of [-1, 1]) for (let m = -1.45; m <= 1.46; m += 0.29)
        if (solids.clear(from.set(p.at[0] - ox + l, y, p.at[1] - oz + q), to.set(p.at[0] - ox + e * GALLERY.offset + m, y, p.at[1] - oz - e * 8.05))) out++;
      expect(out, `${p.id} vu de ${id}`).toBe(0);
    }
  });
  it('une herse ferme son côté, et ne gêne jamais la navigation', () => {
    for (const p of Object.values(PASSAGES).filter(built)) for (const id of [p.a, p.b]) {
      const { solids } = places[id]!, [ox, oz] = ORIGIN[id], e = p.a === id ? -1 : 1, a = new THREE.Vector3(p.at[0] - ox + e * 3, p.floor + 1, p.at[1] - oz), b = a.clone(); b.x -= e * 3;
      expect(solids.clear(a, b)).toBe(true); solids.toggle(gateName(p.id), true); expect(solids.clear(a, b)).toBe(false); solids.toggle(gateName(p.id), false);
    }
  });
});
describe('lieux à pied', () => {
  it('du départ au plan d’échange, puis à la terrasse, sans se perdre', () => {
    const v = walk(places.village!, places.village!.spawn, PASSAGES.portail.at), c = walk(places.chemin!, new THREE.Vector3(...[PASSAGES.portail.at[0], 0, PASSAGES.portail.at[1]] as const), PASSAGES.forge.at), f = walk(places.forge!, new THREE.Vector3(PASSAGES.forge.at[0], 0, PASSAGES.forge.at[1]), [ORIGIN.forge[0], ORIGIN.forge[1] + 7]);
    expect(v).toBeGreaterThan(45); expect(v).toBeLessThan(62); expect(c).toBeGreaterThan(125); expect(c).toBeLessThan(175); expect(f).toBeLessThan(45);
    expect((v + c + f) / 4.3).toBeLessThan(62);
  });
  it('le raccourci s’ouvre et raccourcit', () => {
    const start = new THREE.Vector3(PASSAGES.portail.at[0], 0, PASSAGES.portail.at[1]), open = place('chemin', road, road.START, (s) => s.toggle(road.SHORTCUT, false));
    expect(walk(open, start, PASSAGES.forge.at)).toBeLessThan(walk(places.chemin!, start, PASSAGES.forge.at) - 25);
  });
  it('chaque bouche d’arène se rejoint', () => { for (const p of passagesOf('chemin')) expect(walk(places.chemin!, places.chemin!.spawn, p.at), p.id).toBeGreaterThan(5); });
  it('hauteurs du chemin entre 0 et 4 m, pentes douces', () => {
    let low = 9, high = -9, steep = 0; const { nav } = places.chemin!, h = road.heightAt;
    for (let c = 0; c < nav.open.length; c++) { if (!nav.open[c]) continue; const x = nav.at(c % nav.n), z = nav.at((c / nav.n) | 0); if (Math.abs(z) > 32) continue; const y = h(x, z); low = Math.min(low, y); high = Math.max(high, y); steep = Math.max(steep, Math.hypot(h(x + 0.5, z) - y, h(x, z + 0.5) - y) * 2); }
    expect(low).toBeGreaterThanOrEqual(-0.01); expect(high).toBeLessThan(4); expect(Math.atan(steep) * 180 / Math.PI).toBeLessThan(16);
    for (const p of passagesOf('chemin')) { const [x, z] = mouthOf(p, 'chemin'), [ox, oz] = ORIGIN.chemin; for (const d of [-1.2, 0, 1.2]) expect(Math.abs(h(x - ox + d, z - oz) - p.floor), p.id).toBeLessThan(0.06); }
  });
  it('on ne sort du village que par la galerie', () => {
    const { nav } = places.village!;
    for (let c = 0; c < nav.open.length; c++) { if (!nav.open[c]) continue; const x = nav.at(c % nav.n), z = nav.at((c / nav.n) | 0); if (Math.hypot(x, z) > 30.5) expect(inGallery(PASSAGES.portail, x, z), `${x} ${z}`).toBe(true); }
  });
  it('les passages se répondent', () => {
    for (const p of Object.values(PASSAGES)) { expect(across(p, p.a)).toBe(p.b); expect(across(p, p.b)).toBe(p.a); expect(sideOf(p, mouthOf(p, p.a)[0], 0)).toBeLessThan(0); expect(sideOf(p, mouthOf(p, p.b)[0], 0)).toBeGreaterThan(0); }
  });
});
