import type * as THREE from 'three';
import { Object3D, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UniqueId, WeaponId } from '../src/core/types';
import { Arsenal } from '../src/game/arsenal';
import { RECIPES, WEAPON_IDS } from '../src/game/cards';
import { Pickups } from '../src/game/pickups';
import { FakeFoe, fakeWorld, makeRun } from './aide';

afterEach(() => { vi.restoreAllMocks(); });

const UNIQUE = Object.fromEntries(RECIPES.map((r) => [r.weapon, r.id])) as Record<WeaponId, UniqueId>;
function bench(id: WeaponId, level: number, unique = false) {
  const w = fakeWorld(3); const run = makeRun({ weapons: [{ id, level, cooldown01: 0, ...(unique ? { unique: UNIQUE[id] } : {}) }] });
  const fired = vi.fn(); w.ctx.bus.on('arsenal:fire', fired);
  // Un groupe serré, à portée de toutes les armes.
  for (const [x, z] of [[1.6, 0], [-1.7, 0.4], [0.3, 2], [2.2, 2], [6, 5], [-5, 6]] as const) w.foes.push(new FakeFoe(w.ctx.bus, x, z));
  const a = new Arsenal(w.ctx, run); let time = 0;
  for (let i = 0; i < 40 * 60; i++) { time += 1 / 60; a.update(1 / 60, time); const c = run.weapons[0]?.cooldown01 ?? -1; expect(c >= 0 && c <= 1).toBe(true); }
  const hits = w.foes.flatMap((f) => f.hits);
  return { ...w, a, fired, hits, total: hits.reduce((s, h) => s + h.amount, 0) };
}

describe('arsenal', () => {
  for (const id of WEAPON_IDS.filter((k) => k !== 'arme_heros')) it(`${id} : tire, blesse par la source arsenal, et progresse à chaque niveau`, () => {
    let last = 0;
    for (let l = 1; l <= 5; l++) {
      const b = bench(id, l);
      expect(b.fired).toHaveBeenCalled(); expect(b.fired.mock.calls[0]?.[0].id).toBe(id);
      expect(b.hits.length).toBeGreaterThan(0); expect(b.hits.every((h) => h.source === 'arsenal')).toBe(true);
      expect(b.total, `${id} niveau ${l}`).toBeGreaterThan(last); last = b.total;
      if (id === 'cor_de_brume') expect(b.hits.every((h) => (h.fear ?? 0) > 0)).toBe(true);
      b.a.dispose(); expect(b.ctx.scene.children).toHaveLength(0);
    }
  });
  for (const id of WEAPON_IDS.filter((k) => k !== 'arme_heros')) it(`${id} : l’unique frappe nettement plus fort`, () => { expect(bench(id, 5, true).total).toBeGreaterThan(bench(id, 5).total * 1.25); });
  it('Cor des profondeurs : l’onde attire, puis rejette dans la peur, sans jeter personne sur le héros', () => {
    const w = fakeWorld(), near = new FakeFoe(w.ctx.bus, 1.2, 0), far = new FakeFoe(w.ctx.bus, 9, 0), also = new FakeFoe(w.ctx.bus, 0, 1.2); w.foes.push(near, far, also);
    const a = new Arsenal(w.ctx, makeRun({ weapons: [{ id: 'cor_de_brume', level: 5, cooldown01: 0, unique: 'cor_des_profondeurs' }] }));
    for (let i = 0; i < 180; i++) a.update(1 / 60, i / 60);
    expect(far.hits.map((h) => Math.sign(h.push.x))).toEqual([-1, -1, -1]); expect(near.hits.slice(0, 3).every((h) => h.push.length() === 0)).toBe(true);
    expect(near.hits.at(-1)!.push.x).toBeGreaterThan(5); expect(near.hits.at(-1)!.fear).toBeGreaterThan(3); expect(near.hits.some((h) => h.stagger)).toBe(false);
  });
  it('Ronde de fer : le carreau ennemi tombe à l’entrée de la ronde, l’arme simple le laisse passer', () => {
    for (const unique of [undefined, 'ronde_de_fer'] as const) {
      const w = fakeWorld(), clang = vi.fn(); w.ctx.bus.on('world:clang', clang); w.foes.push(new FakeFoe(w.ctx.bus, 1.6, 0));
      const a = new Arsenal(w.ctx, makeRun({ weapons: [{ id: 'chaines', level: 5, cooldown01: 0, ...(unique ? { unique } : {}) }] }));
      const bolt = new Object3D(), late = new Object3D(); bolt.position.set(1.5, 1.4, 0); late.position.set(9, 1.4, 0);
      for (let i = 0; i < 90; i++) a.update(1 / 60, i / 60);
      for (const object of [bolt, late]) w.ctx.bus.emit('projectile', { kind: 'bolt', object, alive: () => object.position.y > 0 });
      a.update(1 / 60, 2); a.update(1 / 60, 2.02);
      expect(bolt.position.y < 0).toBe(!!unique); expect(late.position.y).toBe(1.4); expect(clang).toHaveBeenCalledTimes(unique ? 1 : 0); a.dispose();
    }
  });
  it('Tir de barrage : la salve va à qui le héros frappe, et ne s’acharne pas sur un corps déjà condamné', () => {
    const w = fakeWorld(), big = new FakeFoe(w.ctx.bus, 4, 0, 1e5, 'enclume'), prey = new FakeFoe(w.ctx.bus, -9, 0), weak = new FakeFoe(w.ctx.bus, 9, 9, 30), friend = new FakeFoe(w.ctx.bus, 10, 9); w.foes.push(big, prey, weak, friend);
    const a = new Arsenal(w.ctx, makeRun({ weapons: [{ id: 'carreaux', level: 5, cooldown01: 0, unique: 'tir_de_barrage' }] })); let time = 0;
    const strike = (foe: FakeFoe): void => w.ctx.bus.emit('foe:hit', { foe, amount: 1, point: foe.position, push: new Vector3(), dir: 'up', kind: 'light', crit: false, killed: false, source: 'hero' });
    const go = (s: number): void => { for (let i = 0; i < s * 60; i++) { time += 1 / 60; a.update(1 / 60, time); } };
    strike(prey); go(2); expect(prey.hits).toHaveLength(5); expect(big.hits).toHaveLength(0);
    strike(weak); go(2); expect(weak.alive).toBe(false); expect(friend.hits.length).toBeGreaterThan(2); a.dispose();
  });
  it('javelots et carreaux annoncent leurs projectiles', () => {
    for (const id of ['javelots', 'carreaux'] as const) {
      const w = fakeWorld(); const shot = vi.fn(); w.ctx.bus.on('projectile', shot); w.foes.push(new FakeFoe(w.ctx.bus, 8, 0));
      const a = new Arsenal(w.ctx, makeRun({ weapons: [{ id, level: 1, cooldown01: 0 }] }));
      for (let i = 0; i < 100; i++) a.update(1 / 60, i / 60);
      expect(shot).toHaveBeenCalled(); expect(shot.mock.calls[0]?.[0].alive()).toBe(false);
      const n = shot.mock.calls.length; for (let i = 0; shot.mock.calls.length === n && i < 400; i++) a.update(1 / 60, i / 60);
      const last = shot.mock.calls.at(-1)?.[0]; expect(last.alive()).toBe(true); a.clear(); expect(last.alive()).toBe(false);
    }
  });
  it('chaînes : autant de lumières avant, pendant et après, et une seule une fois rangées', () => {
    const w = fakeWorld(3), run = makeRun({ weapons: [] }), a = new Arsenal(w.ctx, run); let time = 0;
    const lamps = (): THREE.PointLight[] => { const l: THREE.PointLight[] = []; w.ctx.scene.traverseVisible((o) => { if ((o as THREE.PointLight).isPointLight) l.push(o as THREE.PointLight); }); return l; };
    const go = (s: number): number => { let top = 0; for (let i = 0; i < s * 60; i++) { time += 1 / 60; a.update(1 / 60, time); expect(lamps()).toHaveLength(1); top = Math.max(top, lamps()[0]!.intensity); } return top; };
    expect(lamps()).toHaveLength(1); expect(go(1)).toBe(0);
    run.weapons.push({ id: 'chaines', level: 5, cooldown01: 0 }); w.foes.push(new FakeFoe(w.ctx.bus, 1.6, 0)); expect(go(4)).toBeGreaterThan(5);
    w.foes.length = 0; go(12); expect(lamps()[0]!.intensity).toBeLessThan(0.01);
    a.clear(); expect(lamps()).toHaveLength(1); expect(lamps()[0]!.intensity).toBe(0); expect(w.ctx.scene.children).toHaveLength(1);
    a.dispose(); expect(lamps()).toHaveLength(0);
    expect(() => new Arsenal({ ...w.ctx, scene: {} } as unknown as typeof w.ctx, run)).not.toThrow();
  });
  it('ne tire pas sans ennemi', () => {
    const w = fakeWorld(); const fired = vi.fn(); w.ctx.bus.on('arsenal:fire', fired);
    const a = new Arsenal(w.ctx, makeRun({ weapons: WEAPON_IDS.map((id) => ({ id, level: 3, cooldown01: 0 })) }));
    for (let i = 0; i < 900; i++) a.update(1 / 60, i / 60);
    expect(fired).not.toHaveBeenCalled();
  });
});

describe('ramassages', () => {
  it('toute la renommée d’un ennemi parvient au héros, même loin, à l’appel de fin de vague', () => {
    const w = fakeWorld(2); let xp = 0; const p = new Pickups(w.ctx, (n) => { xp += n; });
    const f = new FakeFoe(w.ctx.bus, 12, 9, 1, 'sonneur'); w.ctx.bus.emit('foe:death', { foe: f, point: f.position });
    for (let i = 0; i < 120; i++) p.update(1 / 60, i / 60);
    expect(xp).toBe(0); p.callAll();
    for (let i = 0; i < 300; i++) p.update(1 / 60, i / 60);
    expect(xp).toBe(30); p.dispose();
  });
  it('une braise tombée à l’instant de l’appel n’est pas oubliée', () => {
    const w = fakeWorld(2); let xp = 0; const p = new Pickups(w.ctx, (n) => { xp += n; });
    const f = new FakeFoe(w.ctx.bus, 14, 0, 1, 'rodeur'); w.ctx.bus.emit('foe:death', { foe: f, point: f.position }); p.callAll();
    for (let i = 0; i < 300; i++) p.update(1 / 60, i / 60);
    expect(xp).toBe(1);
  });
  it('au-delà du plafond, la renommée fusionne au lieu de se perdre', () => {
    const w = fakeWorld(4); let xp = 0; const p = new Pickups(w.ctx, (n) => { xp += n; });
    const f = new FakeFoe(w.ctx.bus, 15, 0, 1, 'piocheur'); for (let i = 0; i < 120; i++) w.ctx.bus.emit('foe:death', { foe: f, point: f.position });
    for (let i = 0; i < 40; i++) p.update(1 / 60, 0);
    p.callAll(); for (let i = 0; i < 300; i++) p.update(1 / 60, 0);
    expect(xp).toBe(240);
  });
});
