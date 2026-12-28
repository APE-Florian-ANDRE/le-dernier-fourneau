/** Les cinq arènes de nuit, sur leur seul plan : tout s'y rejoint, dans chaque disposition, et le contrat des règles tient. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { mouthOf, NIGHT_PLACES, PASSAGES } from '../src/core/route';
import type { Foe, Level, NightPlace, PlaceRule } from '../src/core/types';
import { createDirector, createFoes } from '../src/foes';
import { NIGHTS, VIGIL_SPEC } from '../src/foes/nights';
import { createLevel } from '../src/world';
import { bareLevel, PLANS } from '../src/world/plans';
import type { ArenaPlan, RuleHost } from '../src/world/build/arena-plan';
import { fakeWorld, flatLevel } from './aide';

const plans = Object.fromEntries(await Promise.all(NIGHT_PLACES.map(async (id) => [id, await PLANS[id]()] as const))) as Record<NightPlace, ArenaPlan>;
const NEW = NIGHT_PLACES.filter((id) => id !== 'forge');
/** Le lieu du banc, dans la disposition demandée. */
const bare = (plan: ArenaPlan, k = 0): Level => { let host: RuleHost | null = null; const l = bareLevel(fakeWorld().ctx, { ...plan, rule: (c, h) => { host = h; return plan.rule(c, h); } }); host!.grid(k); return l; };
/** Longueur du trajet guidé par `steer`, ou NaN. */
function walk(l: Level, from: THREE.Vector3, to: THREE.Vector3, near = 0.6): number {
  const p = from.clone(), d = new THREE.Vector3();
  for (let i = 0; i < 1400; i++) { if (Math.hypot(to.x - p.x, to.z - p.z) < near) return i * 0.1; l.update(0.02, i * 0.02); l.steer(p, to, d); if (d.lengthSq() < 0.1) return NaN; p.addScaledVector(d, 0.1); l.resolve(p, 0.35); }
  return NaN;
}
const at = (plan: ArenaPlan, l: Level, x: number, z: number): THREE.Vector3 => { const o = l.spawn.position; return new THREE.Vector3(o.x - plan.spawn.x + x, 0, o.z - plan.spawn.z + z); };

describe('plans des arènes', () => {
  it('chaque nuit écrite a la sienne, la veille garde la terrasse', () => { expect(NIGHTS.map((n) => n.place)).toEqual(NIGHT_PLACES); expect(VIGIL_SPEC.place).toBe('forge'); });
  for (const id of NIGHT_PLACES) it(`${id} : bouche, portes et feu se rejoignent dans chaque disposition`, () => {
    const plan = plans[id];
    for (let k = 0; k < plan.grids.length; k++) {
      const l = bare(plan, k), m = mouthOf(PASSAGES[id], id), mouth = new THREE.Vector3(m[0], 0, m[1]), fire = at(plan, l, plan.fire.x, plan.fire.z);
      expect(walk(l, mouth, fire, 2.8), `${id} ${k} bouche`).toBeGreaterThan(15); expect(walk(l, l.spawn.position, mouth), `${id} ${k} sortie`).toBeGreaterThan(15);
      for (const [g, spots] of Object.entries(l.gates)) for (const v of spots) {
        const far = walk(l, v, fire, 2.8), now = v.clone(); l.resolve(now, 0.45);
        expect(far, `${id} ${k} ${g}`).toBeGreaterThan(id === 'forge' ? 20 : 30); expect(now.distanceTo(v), `${id} ${g} posé dans un mur`).toBeLessThan(0.01); expect(v.y).toBeCloseTo(l.heightAt(v.x, v.z), 6);
      }
    }
  });
  for (const id of NEW) it(`${id} : quatre points par porte, un relief doux, une bouche à la hauteur de la galerie`, () => {
    const plan = plans[id], solids = plan.solids(); solids.seal(); for (const l of Object.values(plan.gates)) expect(l).toHaveLength(4);
    expect(Object.keys(plan.gateNames).sort()).toEqual(['col', 'corniche', 'galerie']);
    for (const x of [-1.2, 0, 1.2]) expect(plan.heightAt(x, 36)).toBeCloseTo(PASSAGES[id].floor, 5);
    for (let k = 0; k < plan.grids.length; k++) {
      const l = bare(plan, k); let low = 9, high = -9; const o = at(plan, l, 0, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), seen = new Set<string>(), todo: [number, number][] = [[plan.spawn.x, plan.spawn.z]];
      // De proche en proche, sans jamais franchir une marche de plus de 35 cm.
      while (todo.length) {
        const [x, z] = todo.pop()!, key = `${x.toFixed(1)} ${z.toFixed(1)}`; if (seen.has(key) || z > 35) continue; seen.add(key);
        const y = plan.heightAt(x, z, k); low = Math.min(low, y); high = Math.max(high, y);
        for (const [i, j] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
          a.set(o.x + x + i, 0, o.z + z + j); b.copy(a); l.resolve(b, 0.3); if (b.distanceTo(a) > 0.01) continue;
          expect(Math.abs(plan.heightAt(x + i, z + j, k) - y), `${id} ${k} marche en ${x + i} ${z + j}`).toBeLessThan(0.36); todo.push([x + i, z + j]);
        }
      }
      expect(high - low, id).toBeLessThan(1.8); expect(seen.size).toBeGreaterThan(5000);
    }
  });
  it('la règle vide se range deux fois sans rien changer', () => { for (const id of NIGHT_PLACES) { const l = bare(plans[id]); expect(() => { l.rule!.stop(); l.rule!.start(); l.rule!.step(0.1, 0); l.rule!.stop(); l.rule!.stop(); }).not.toThrow(); } });
});

describe('arènes bâties', () => {
  it('le jeu les bâtit sur le plan du banc : départ, portes, hauteurs, feu, règle, noms ; tout se rend', async () => {
    for (const id of NEW) {
      const { ctx } = fakeWorld(), l = await createLevel(id, ctx), b = bareLevel(ctx, plans[id]); expect(l.spawn).toEqual(b.spawn); expect(l.gates).toEqual(b.gates); expect(l.gateNames).toEqual(plans[id].gateNames); expect(l.rule).toBeTruthy(); expect(l.targets!.map((t) => t.id)).toEqual(b.targets!.map((t) => t.id)); expect(l.targets!.every((t) => !t.enabled)).toBe(true);
      const o = l.spawn.position; for (let x = -30; x <= 30; x += 7.3) for (let z = -30; z <= 30; z += 7.3) expect(l.heightAt(o.x + x, o.z + z)).toBe(b.heightAt(o.x + x, o.z + z));
      const feu = l.interactables.find((i) => i.id === 'feu')!; expect(feu.hidden).toBe(true); expect(feu.position.distanceTo(at(plans[id], b, plans[id].fire.x, plans[id].fire.z).setY(plans[id].fire.y))).toBeLessThan(0.01);
      expect(() => { l.setWatch!(0.5); l.setDawn(1); l.setDawn(0); l.seal!('seuil', true); for (let i = 0; i < 90; i++) l.update(1 / 60, i / 60); l.dispose(); }).not.toThrow();
    }
  }, 30_000);
  it('un plancher rompu change la hauteur et les bords, et se répare', () => {
    const plan = plans.fonte; let host: RuleHost | null = null; const l = bareLevel(fakeWorld().ctx, { ...plan, rule: (c, h) => { host = h; return plan.rule(c, h); } }), p = at(plan, l, -11, -6.5);
    expect(l.heightAt(p.x, p.z)).toBe(0); host!.grid(1); expect(l.heightAt(p.x, p.z)).toBeCloseTo(-0.8); expect(host!.world(-11, -6.5).y).toBeCloseTo(-0.8); host!.grid(2); expect(l.heightAt(p.x, p.z)).toBe(0); host!.grid(0); expect(l.heightAt(at(plan, l, 11, 8.5).x, at(plan, l, 11, 8.5).z)).toBe(0);
  });
});

describe('contrat des règles', () => {
  const ruled = (rule: Partial<PlaceRule>) => { const w = fakeWorld(), level = { ...flatLevel(), rule: { start: vi.fn(), step: vi.fn(), stop: vi.fn(), ...rule } } as Level; w.ctx.level = () => level; return { ...w, level }; };
  it('`entry` déplace l’apparition sans toucher au choix de la porte ; `wave` annonce la vague ; la veille se joue sans règle', () => {
    for (const vigil of [false, true]) {
      const hole = new THREE.Vector3(3, 0, 4), wave = vi.fn(), entry = vi.fn((): THREE.Vector3 | null => hole), { ctx } = ruled({ entry, wave }), foes = createFoes(ctx), dir = createDirector(ctx); ctx.foes = () => foes;
      const spots: THREE.Vector3[] = []; ctx.bus.on('foe:spawn', (e) => spots.push(e.foe.position.clone()));
      dir.start(vigil ? VIGIL_SPEC : NIGHTS[0]!); for (let i = 0; i < 900; i++) dir.update(1 / 30, i / 30); dir.stop(); foes.clear();
      expect(spots.length).toBeGreaterThan(0); expect(wave.mock.calls.length > 0).toBe(!vigil); expect(entry.mock.calls.length > 0).toBe(!vigil);
      expect(spots.every((p) => Math.hypot(p.x - hole.x, p.z - hole.z) < 1.6)).toBe(!vigil);
    }
  });
  it('`lure` attire, puis lâche tout près du point', () => {
    const bell = new THREE.Vector3(-12, 0, 0), { ctx } = ruled({ lure: () => bell }), foes = createFoes(ctx); ctx.foes = () => foes; ctx.player().position.set(12, 0, 0);
    const f: Foe = foes.spawn('rodeur', new THREE.Vector3(-4, 0, 0)); let near = 99; for (let i = 0; i < 600; i++) { foes.update(1 / 60, i / 60); near = Math.min(near, f.position.distanceTo(bell)); }
    expect(near).toBeLessThan(3); expect(near).toBeGreaterThan(1); foes.clear();
  });
});
