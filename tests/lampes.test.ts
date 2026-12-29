/** Les lampes de la veille : une par porte. Éteinte, personne n'en sort ; ceux qui font le tour se hâtent ; la dernière tient ; une lampe gardée paie. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Foe, GateId, Level, Strikeable } from '../src/core/types';
import { createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { DETOUR } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { createLevel } from '../src/world';
import type { RuleHost } from '../src/world/build/arena-plan';
import { lampRule, LAMPS } from '../src/world/forge/lampes';
import { BRAZIERS, LAMPES, PLAN } from '../src/world/forge/plan';
import { bareLevel } from '../src/world/plans';
import { FakeFoe, fakeWorld } from './aide';

const lampOf = (l: { targets?: readonly Strikeable[] }, g: GateId): Strikeable => l.targets!.find((t) => t.id === `lampe:${g}`)!;
function rule() {
  const w = fakeWorld(), on = vi.fn(), act = vi.fn(), say = vi.fn();
  const host: RuleHost = { world: (x, z, y = 0) => new THREE.Vector3(x, y, z), grid: vi.fn(), toggle: vi.fn(), lift: vi.fn(), on, act, say }, { rule: r, targets } = lampRule(LAMPES)(w.ctx, host);
  const hit = (g: GateId): void => { r.step(LAMPS.rest, 0); lampOf({ targets }, g).struck(); }; return { ...w, r, targets, on, act, say, hit };
}

describe('la règle', () => {
  it('un coup éteint, un autre rallume ; la dernière reste, et le dit', () => {
    const a = rule(); a.hit('col'); expect(a.r.open!('col')).toBe(true); a.r.start(); a.hit('col'); expect([a.r.open!('col'), a.r.open!('galerie')]).toEqual([false, true]); expect(a.on).toHaveBeenLastCalledWith('lampe:4', 0); expect(a.act.mock.calls.at(-1)![0]).toBe('lampe');
    a.hit('galerie'); a.hit('corniche'); expect(a.r.open!('corniche')).toBe(true); expect(a.say.mock.calls.at(-1)![0]).toBe('La dernière lampe'); a.hit('col'); expect(a.r.open!('col')).toBe(true); a.hit('corniche'); expect(a.r.open!('corniche')).toBe(false);
    a.r.stop(); for (const l of LAMPES) expect(a.r.open!(l.gate)).toBe(true); for (const t of a.targets) expect(t.enabled).toBe(false);
  });
  it('en pleine mêlée, le coup est pour le Sourd ; deux coups trop proches n’en font qu’un', () => {
    const a = rule(); a.r.start(); const at = lampOf(a, 'galerie').at, f = new FakeFoe(a.ctx.bus, at.x + 1, at.z); a.foes.push(f); a.hit('galerie'); expect(a.r.open!('galerie')).toBe(true); f.alive = false; a.hit('galerie'); expect(a.r.open!('galerie')).toBe(false);
    lampOf(a, 'galerie').struck(); expect(a.r.open!('galerie')).toBe(false);
  });
  it('ne paie que la lampe restée allumée toute la vague', () => {
    const a = rule(); a.r.start(); expect(a.r.kept!()).toBe(0); a.r.wave!(0); expect(a.r.kept!()).toBe(3); a.hit('col'); expect(a.r.kept!()).toBe(2); a.hit('col'); expect(a.r.kept!()).toBe(2); a.r.wave!(1); expect(a.r.kept!()).toBe(3);
    expect(a.say.mock.calls.filter(([t]) => t === 'Ils marchent vers la clarté')).toHaveLength(1);
  });
  it('chaque lampe est un vrai brasero, à portée de sa porte', () => { expect(LAMPES.map((l) => l.gate).sort()).toEqual(['col', 'corniche', 'galerie']); for (const l of LAMPES) expect([l.at[0], l.at[2]]).toEqual([...BRAZIERS[l.fire]!]); });
});

describe('la vague', () => {
  const go = (dark: readonly GateId[], spec = VIGIL_SPEC) => {
    const { ctx } = fakeWorld(), l = bareLevel(ctx, PLAN); ctx.level = () => l; ctx.player().position.copy(l.spawn.position); const foes = createFoes(ctx), dir = createDirector(ctx); ctx.foes = () => foes; const born: { gate: GateId; foe: Foe }[] = [], warned: GateId[][] = [];
    ctx.bus.on('foe:spawn', (e) => { const g = (Object.keys(l.gates) as GateId[]).find((k) => l.gates[k]!.some((p) => Math.hypot(p.x - e.foe.position.x, p.z - e.foe.position.z) < 0.5)); if (g) born.push({ gate: g, foe: e.foe }); }); ctx.bus.on('wave:warn', (e) => { warned.push([...e.gates]); });
    dir.start(spec); l.vigil!.start(); for (const g of dark) { l.vigil!.step(1, 0); lampOf(l, g).struck(); }
    for (let i = 0; i < 1500; i++) dir.update(1 / 30, i / 30); const out = { born, warned, ways: new Set(born.map((b) => b.gate)) }; dir.stop(); foes.clear(); return out;
  };
  it('porte noire : ils sortent ailleurs, prévenus au bon endroit, et se hâtent ; le chef, lui, ne court pas', () => {
    const a = go([]); expect([...a.ways]).toEqual(['col']); expect(a.born.length).toBeGreaterThan(5); expect(a.born.some((b) => (b.foe as FoeUnit).hurried)).toBe(false);
    const b = go(['col']); expect(b.ways.has('col')).toBe(false); expect(b.born).toHaveLength(a.born.length); expect(b.warned[0]).not.toContain('col'); expect(b.born.every((x) => (x.foe as FoeUnit).hurried)).toBe(true); const f = b.born[0]!.foe as FoeUnit; expect(f.haste / f.pace).toBeCloseTo(DETOUR);
    expect([...go(['col', 'corniche']).ways]).toEqual(['galerie']);
  });
  it('les cinq nuits n’en savent rien', () => { const { ctx } = fakeWorld(), l = bareLevel(ctx, PLAN); l.rule!.start(); for (const x of LAMPES) expect(lampOf(l, x.gate).enabled).toBe(false); const a = go(['col'], NIGHTS[0]!); expect(a.ways.has('col')).toBe(true); });
});

it('le décor suit : la flamme du bon brasero tombe, puis revient', async () => {
  const { ctx } = fakeWorld(), l: Level = await createLevel('forge', ctx), i = LAMPES.find((x) => x.gate === 'galerie')!.fire; let at: THREE.InstancedBufferAttribute | null = null;
  l.group.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (!at && g?.attributes?.['aAt'] && g.attributes['aAt']!.itemSize === 4 && Math.abs(g.attributes['aAt']!.getW(0) - 0.85) < 0.01) at = g.attributes['aAt'] as THREE.InstancedBufferAttribute; });
  const size = (n: number): number => at!.getW(n * 3), full = size(i), other = size(i + 1); l.vigil!.start(); l.vigil!.step(1, 0); lampOf(l, 'galerie').struck(); expect(size(i)).toBeLessThan(full * 0.3); expect(size(i + 1)).toBeCloseTo(other); l.vigil!.stop(); expect(size(i)).toBeCloseTo(full); l.dispose();
});
