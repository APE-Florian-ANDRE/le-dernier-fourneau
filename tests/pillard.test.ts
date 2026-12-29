/** Le pillard : il entre avec un imprévu, traverse les lieux de porte en porte et s'en va. Le rattraper paie, le laisser filer ne coûte rien. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fakeWorld, MemoryStore } from './aide';
import { ORIGIN } from '../src/core/route';
import type { HeroStats, NightPlace } from '../src/core/types';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { PREY } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { createGameProgress } from '../src/game/progress';
import { SURPRISES } from '../src/game/surprises';
import { bareLevel, PLANS } from '../src/world/plans';

const PLACES = Object.keys(PLANS) as NightPlace[];
const world = async (place: NightPlace = 'forge') => {
  const { ctx } = fakeWorld(7), level = bareLevel(ctx, await PLANS[place]()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN[place];
  ctx.level = () => level; ctx.foes = () => foes; ctx.player().position.set(ox, 0, oz + 7); level.rule?.start();
  const out: number[] = []; ctx.bus.on('foe:escape', ({ foe }) => { out.push(foe.id); });
  let t = 0; const run = (s: number, each?: () => void): void => { for (let i = Math.round(s * 30); i > 0; i--) { t += 1 / 30; each?.(); foes.update(1 / 30, t); } };
  return { ctx, level, foes, out, run, clock: () => t };
};
const strike = (f: { takeHit: Foes['units'][number]['takeHit']; position: THREE.Vector3 }, amount = 1e5): void => { f.takeHit({ amount, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(0, 0, -1), source: 'hero', stagger: 1 }); };

describe('le pillard', () => {
  it.each(PLACES)('%s : il traverse, ne frappe personne, et finit toujours par sortir', async (place) => {
    const w = await world(place), foe = w.foes.prey(1)!, seen = new Set<string>(); expect(foe).toMatchObject({ bearer: true, alive: true, elite: null }); w.ctx.bus.on('foe:windup', () => { throw new Error('il attaque'); });
    let far = 0; const from = foe.position.clone(); w.run(PREY.span + 1, () => { if (!foe.alive) return; far = Math.max(far, foe.position.distanceTo(from)); seen.add(`${Math.round(foe.position.x / 3)},${Math.round(foe.position.z / 3)}`); });
    expect(foe.alive).toBe(false); expect(w.out).toEqual([foe.id]); expect(w.foes.aliveCount()).toBe(0); expect(far).toBeGreaterThan(10); expect(seen.size).toBeGreaterThan(8);
  });
  it('il laisse le temps de le rattraper, et ne se laisse ni figer ni détourner', async () => {
    const w = await world(), foe = w.foes.prey(1)!; let at = 0; w.ctx.bus.on('foe:escape', () => { at = w.clock(); }); w.run(3); strike(foe, 1); w.run(0.2); expect((foe as Foes['units'][number]).state).toBe('rout'); w.run(PREY.span); expect(at).toBeGreaterThan(10); expect(at).toBeLessThan(PREY.span);
  });
  it('abattu, il ne ressort pas ; à l’aube il file sans faire de tour', async () => {
    const w = await world(), a = w.foes.prey(1)!; w.run(2); strike(a); w.run(1); expect(a.alive).toBe(false); expect(w.out).toEqual([]);
    const b = w.foes.prey(1) as Foes['units'][number]; expect(b.legs.length).toBe(PREY.legs - 1); w.foes.rout(); expect(b.legs).toHaveLength(0);
  });
  it('son sac ne reste pas sur le corps suivant', async () => {
    const w = await world(), a = w.foes.prey(1) as Foes['units'][number], sack = (u: typeof a): boolean => { let on = false; u.body.root.traverse((o) => { if (o.name === 'sac') on = o.visible; }); return on; };
    expect(sack(a)).toBe(true); const { body } = a; w.foes.clear(); let b = a; for (let i = 0; i < 30 && (b === a || b.body !== body); i++) b = w.foes.spawn('rodeur', new THREE.Vector3()) as typeof a; expect(b).not.toBe(a); expect(sack(b)).toBe(false); expect(b.bearer).toBe(false);
  });
});

describe('la course au sac', () => {
  const chase = async (what = 'offre') => {
    const w = await world(), dir = createDirector(w.ctx), p = createGameProgress(w.ctx, new MemoryStore()), seen: unknown[] = []; p.setHero('brenna'); p.profile.nightsWon = 1; p.startRun('brenna'); w.ctx.stats = (): HeroStats => p.stats();
    w.ctx.bus.on('quest:surprise', (e) => { seen.push([e.state, e.prey]); }); dir.start(NIGHTS[0]!); for (let i = 0; i < 300 && dir.state !== 'wave'; i++) dir.update(0.1);
    const thief = SURPRISES.find((s) => s.goal.on === 'thief')!, q = p as unknown as { chance: unknown; book: { side(id: string, t: string, g: unknown): void } }; q.chance = thief; q.book.side('imprevu', thief.title, thief.goal);
    w.ctx.bus.emit('quest:surprise', { state: what as 'offre', title: thief.title, text: '', goal: 1, prey: true }); return { ...w, dir, p, seen, prey: w.foes.units.find((u) => u.bearer) };
  };
  it('il entre avec l’imprévu ; tombé, son sac est à vous, une seule fois', async () => {
    const w = await chase(), was = { ...w.p.profile.matter }; expect(w.prey).toBeDefined(); strike(w.prey!); expect(w.seen.at(-1)).toEqual(['tenue', undefined]); expect(w.p.profile.matter).toEqual({ fer: was.fer + 2, cuir: was.cuir + 2, resine: was.resine + 2 }); w.ctx.bus.emit('wave:end', { index: 1 }); expect(w.seen).toHaveLength(2);
  });
  it('ressorti, l’occasion passe aussitôt, sans rien prendre', async () => {
    const w = await chase(), was = { ...w.p.profile.matter }; w.ctx.bus.emit('foe:escape', { foe: w.prey! }); expect(w.seen.at(-1)).toEqual(['passee', true]); expect(w.p.profile.matter).toEqual(was); w.ctx.bus.emit('foe:escape', { foe: w.prey! }); expect(w.seen).toHaveLength(2);
  });
  it('un imprévu tenu ou passé n’en fait pas entrer un autre', async () => { expect((await chase('passee')).prey).toBeUndefined(); });
});
