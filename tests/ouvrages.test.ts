/** Les ouvrages : chaque arène tenue garde ce que le joueur y a bâti, une seule chose, pour le reste de la partie. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { NIGHT_PLACES } from '../src/core/route';
import type { NightPlace } from '../src/core/types';
import { PLAIN, ruleFor, WORKS, type Works } from '../src/core/works';
import { Lieu, PEAL } from '../src/game/lieux';
import { cleanWorks, mayBuild, PLACE_WORKS, workLines, YARD as SAID, yardText } from '../src/game/ouvrages';
import { createGameProgress } from '../src/game/progress';
import { cleanTale, taleLines } from '../src/game/tale';
import { YARDS } from '../src/world/build/yard';
import { bellRule, CRACKED, WHOLE } from '../src/world/cloche/rule';
import { BELLS } from '../src/world/cloche/plan';
import { PITS } from '../src/world/fonte/plan';
import { PORTE } from '../src/world/forge/plan';
import { gateRule } from '../src/world/forge/rule';
import { WALLS } from '../src/world/neige/plan';
import { bareLevel, PLANS } from '../src/world/plans';
import { HOLES } from '../src/world/sape/plan';
import type { RuleHost } from '../src/world/build/arena-plan';
import { createLevel } from '../src/world';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const DT = 1 / 60;
async function field(id: NightPlace, works: Works | null) {
  const w = fakeWorld(3), plan = await PLANS[id](); w.ctx.works = () => works; const l = bareLevel(w.ctx, plan), said: string[] = [], acts: number[] = [], o = l.spawn.position; w.ctx.level = () => l;
  w.ctx.bus.on('place:act', (e) => acts.push(e.k)); const at = (x: number, z: number): THREE.Vector3 => { const q = new THREE.Vector3(o.x - plan.spawn.x + x, 0, o.z - plan.spawn.z + z); q.y = l.heightAt(q.x, q.z); return q; };
  w.ctx.player().position.copy(at(0, 14)); const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) l.rule!.step(DT, 0); };
  const block = (x: number, z: number): void => { w.ctx.bus.emit('telegraph', { shape: 'circle', at: at(x, z), radius: 3, time: 0.3, ownerId: 4 }); run(0.3); w.ctx.bus.emit('world:clang', { point: at(x, z), surface: 'wood' }); };
  l.rule!.start(); return { ...w, l, said, acts, at, run, block };
}
function alone(rule: (c: never, h: RuleHost) => ReturnType<ReturnType<typeof gateRule>>, works: Works) {
  const w = fakeWorld(3), on = vi.fn(), say = vi.fn(), grid = vi.fn(); w.ctx.works = () => works; w.ctx.player().position.set(0, 0, 3);
  const made = rule(w.ctx as never, { world: (x, z, y = 0) => new THREE.Vector3(x, y, z), grid, toggle: vi.fn(), lift: vi.fn(), on, act: vi.fn(), say });
  return { ...w, ...made, on, say, grid, run: (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) made.rule.step(DT, 0); } };
}

describe('les règles, avec un ouvrage', () => {
  it('sans ouvrage, et au défi du jour, chaque lieu garde ses nombres', () => {
    for (const p of NIGHT_PLACES) { expect(ruleFor({}, p)).toBe(PLAIN[p]); expect(ruleFor(null, p)).toBe(PLAIN[p]); for (const w of [0, 1] as const) expect(ruleFor({ [p]: w }, p)).toEqual(WORKS[p][w]); }
  });
  it('contrepoids : une vague plus tard, bien plus longtemps, une seule fois', () => {
    const g = alone(gateRule(PORTE), { forge: 0 }), peg = g.targets[0]!, by = WORKS.forge[0]; g.rule.start(); g.rule.wave!(2); expect(peg.enabled).toBe(false); g.rule.wave!(3); expect(peg.enabled).toBe(true);
    peg.struck(); g.run(by.time - 0.1); expect(g.grid).toHaveBeenLastCalledWith(1); g.run(0.3); expect(g.grid).toHaveBeenLastCalledWith(0); expect(peg.enabled).toBe(false);
  });
  it('second cran : deux chutes courtes, pas trois ; une nuit neuve les rend', () => {
    const g = alone(gateRule(PORTE), { forge: 1 }), peg = g.targets[0]!, by = WORKS.forge[1]; g.rule.start(); g.rule.wave!(2);
    for (const left of [true, false]) { expect(peg.enabled).toBe(true); peg.struck(); g.run(by.time - 0.1); expect(g.grid).toHaveBeenLastCalledWith(1); g.run(0.3); expect(g.grid).toHaveBeenLastCalledWith(0); expect(peg.enabled).toBe(left); }
    g.rule.stop(); g.rule.start(); g.rule.wave!(2); expect(peg.enabled).toBe(true); expect(g.say.mock.calls[0]![1]).toContain('deux fois');
  });
  it('murs de neige : les claies relèvent un mur tassé à la vague suivante, la pierre non', async () => {
    for (const w of [0, 1] as const) {
      const f = await field('neige', { neige: w }), [x, z, r] = WALLS[0]!, n = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)).multiplyScalar(5), a = f.at(x, z).add(n).setY(1.5), b = f.at(x, z).sub(n).setY(1.5);
      expect(f.l.lineOfSight(a, b)).toBe(false); f.block(x, z); expect(f.l.lineOfSight(a, b)).toBe(true); f.l.rule!.wave!(1); expect(f.l.lineOfSight(a, b)).toBe(w === 0);
    }
  });
  it('trappes : une chaîne de plus en tient trois ; les planches appellent les bêtes au plus près, jamais à moins de cinq mètres', async () => {
    const f = await field('sape', { sape: 0 }), t = f.l.targets!; for (const i of [0, 1, 2]) t[i]!.struck(); expect(t.filter((k) => !k.enabled)).toHaveLength(3); t[3]!.struck(); expect(t.map((k) => k.enabled)).toEqual([true, false, false, false, true]);
    const g = await field('sape', { sape: 1 }), mouth = (x: number, z: number): number => { const p = g.l.rule!.entry!('fouisseur', g.at(0, 0), g.at(x, z))!; return HOLES.findIndex(([a, b]) => p.distanceTo(g.at(a, b)) < 0.5); };
    for (const [i, [x, z]] of HOLES.entries()) { expect(mouth(x * 0.5, z * 0.5)).toBe(i); expect(mouth(x, z), 'dessus : le voisin').not.toBe(i); }
    g.l.targets![0]!.struck(); expect(mouth(HOLES[0]![0] * 0.5, HOLES[0]![1] * 0.5)).not.toBe(0);
  });
  it('planchers : trois coups avec des étais, un seul sans chevilles', async () => {
    for (const [w, n] of [[0, 3], [1, 1]] as const) {
      const f = await field('fonte', { fonte: w }), [x, z] = PITS[0], broken = (): boolean => f.l.heightAt(f.at(x, z).x, f.at(x, z).z) < -0.5;
      for (let i = 1; i <= n; i++) { expect(broken()).toBe(false); f.block(x, z); f.run(2); } expect(broken()).toBe(true); f.l.rule!.stop(); f.l.rule!.start(); expect(broken()).toBe(false); f.block(x, z); f.run(2); expect(broken()).toBe(n === 1);
    }
  });
  it('cloches : un long battant porte moins loin ; cerclée, elle sonne deux fois, sauf si on la brise', () => {
    const [x, z] = BELLS[0]!, near = (d: number): THREE.Vector3 => new THREE.Vector3(x + d, 0, z), a = alone(bellRule(BELLS), { cloche: 0 }); a.rule.start(); a.targets[0]!.struck(); a.run(6); expect(a.rule.lure!('rodeur', near(11))).not.toBeNull(); expect(a.rule.lure!('rodeur', near(13))).toBeNull(); a.run(1); expect(a.rule.lure!('rodeur', near(3))).toBeNull(); expect(a.targets[0]!.enabled).toBe(false);
    const b = alone(bellRule(BELLS), { cloche: 1 }), last = (): unknown => b.on.mock.calls.filter((c) => c[0] === 'cloche0').at(-1)![1]; b.rule.start(); b.targets[0]!.struck(); b.run(2.7); expect(last()).toBe(WHOLE); expect(b.targets[0]!.enabled).toBe(true); b.targets[0]!.struck(); b.run(2.7); expect(last()).toBe(CRACKED); expect(b.targets[0]!.enabled).toBe(false);
    b.targets[1]!.struck(); b.foes.push(new FakeFoe(b.ctx.bus, BELLS[1]![0], BELLS[1]![1], 900, 'sonneur')); b.run(1); expect(b.targets[1]!.enabled).toBe(false); expect(b.rule.lure!('rodeur', new THREE.Vector3(BELLS[1]![0], 0, BELLS[1]![1]))).toBeNull();
  });
});

describe('les imprévus de lieu suivent l’ouvrage', () => {
  const due = (id: NightPlace, waves: number[], works: Works | null, spend = 0): number[] => {
    const l = new Lieu(() => undefined); l.begin(works); for (let i = 0; i < spend; i++) l.act({ what: id === 'forge' ? 'herse' : 'cloche', k: id === 'forge' ? 0 : 1 });
    let turn = 0; while (!(new Lieu(() => undefined)).offer(turn, id, 4)) turn++; return waves.filter((w) => l.offer(turn, id, w));
  };
  it('la herse : pas avant que le taquet cède, et encore après une première chute s’il a deux crans', () => {
    expect(due('forge', [2, 3, 4], {})).toEqual([2, 3, 4]); expect(due('forge', [2, 3, 4], { forge: 0 })).toEqual([3, 4]); expect(due('forge', [3], {}, 1)).toEqual([]); expect(due('forge', [3], { forge: 1 }, 1)).toEqual([3]); expect(due('forge', [3], { forge: 1 }, 2)).toEqual([]);
    const l = new Lieu(() => undefined); l.begin({ forge: 1 }); l.act({ what: 'herse', k: 0 }); expect(l.lost('forge')![1]).toContain('une fois'); l.act({ what: 'herse', k: 0 }); expect(l.lost('forge')![1]).toContain('aube');
  });
  it('les cloches : deux fois plus de volées, et chacune compte sa vraie durée', () => {
    expect(due('cloche', [3], {}, 3)).toEqual([]); expect(due('cloche', [3], { cloche: 1 }, 3)).toEqual([3]);
    for (const [works, t] of [[{}, PEAL], [{ cloche: 0 }, 6.5], [{ cloche: 1 }, 2.5]] as const) { const seen: number[] = [], l = new Lieu((n) => seen.push(n)); l.begin(works); l.take('cloche'); l.act({ what: 'cloche', k: 1 }); l.tick(t - 0.1); l.death(); expect(seen).toEqual([1]); l.tick(0.2); expect(seen).toEqual([1, 0]); l.death(); expect(seen).toEqual([1, 0]); }
  });
});

describe('bâtir', () => {
  it('une fois la nuit tenue, contre sa matière, une seule chose par lieu ; et cela se garde', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); Object.assign(p.profile.matter, { fer: 9, cuir: 9, resine: 9 });
    expect(p.raise('forge', 0)).toBe(false); p.profile.nightsWon = 1; expect(p.raise('neige', 0)).toBe(false); expect(p.raise('forge', 0)).toBe(true); expect(p.profile.matter).toEqual({ fer: 4, cuir: 8, resine: 9 }); expect(p.raise('forge', 1)).toBe(false); expect(p.works).toEqual({ forge: 0 });
    p.profile.nightsWon = 2; p.profile.matter.cuir = 0; expect(p.raise('neige', 0)).toBe(false); expect(p.works).toEqual({ forge: 0 });
    expect(createGameProgress(ctx, store).works).toEqual({ forge: 0 });
  });
  it('pas pendant une nuit', () => { const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.profile.nightsWon = 5; Object.assign(p.profile.matter, { fer: 9, cuir: 9, resine: 9 }); p.startRun('brenna'); expect(p.raise('forge', 0)).toBe(false); });
  it('le bois dit d’abord d’attendre, puis ce que coûte chaque ouvrage ; le journal s’en souvient', () => {
    NIGHT_PLACES.forEach((id, i) => { expect(mayBuild(id, i)).toBe(false); expect(yardText(id, i)).toBe(SAID.early); const t = yardText(id, i + 1); for (const w of PLACE_WORKS[id]) { for (const s of [w.name, w.text, w.price]) expect(t).toContain(s); expect(w.name).not.toMatch(/\d/); } });
    const words = ['', 'un', 'deux', 'trois', 'quatre', 'cinq']; for (const two of Object.values(PLACE_WORKS)) for (const w of two) for (const [m, name] of [['fer', 'fer'], ['cuir', 'cuir'], ['resine', 'résine']] as const) { const n = w.need[m]; if (!n) expect(w.price).not.toContain(name); else expect(w.price.toLowerCase()).toContain(`${n === 1 && m === 'resine' ? 'une' : words[n]} ${name}${n > 1 ? 's' : ''}`); }
    expect(workLines(undefined)).toEqual([]); expect(taleLines({ ouvrages: { sape: 1, forge: 0 } }, 0, 'brenna').map((l) => l.text)).toEqual([PLACE_WORKS.forge[0].done, PLACE_WORKS.sape[1].done]);
  });
  it('une sauvegarde abîmée ne garde que ce qui a un sens', () => { expect(cleanWorks({ forge: 1, neige: 2, village: 0, cloche: '0' })).toEqual({ forge: 1 }); expect(cleanWorks({ fonte: null })).toBeNull(); expect(cleanWorks(3)).toBeNull(); expect(cleanTale({ ouvrages: {} })).toEqual({}); });
});

describe('le décor', () => {
  it('le bois attend à portée, hors du passage et loin des portes des Sourds ; l’ouvrage le remplace, et change si l’on change', async () => {
    for (const id of NIGHT_PLACES) {
      const { ctx } = fakeWorld(); let works: Works | null = {}; ctx.works = () => works; const l = await createLevel(id, ctx), plan = await PLANS[id](), y = YARDS[id], spot = l.interactables.find((i) => i.id === 'ouvrage')!, heap = l.group.getObjectByName('chantier')!;
      expect(spot.hidden).toBe(true); expect(heap.visible, id).toBe(true); for (const g of Object.values(l.gates).flat()) expect(g!.distanceTo(spot.position), id).toBeGreaterThan(3);
      // On passe à côté, et l'on arrive assez près pour y toucher.
      const o = l.spawn.position, at = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(o.x - plan.spawn.x + x, 0, o.z - plan.spawn.z + z), mid = at(0, y.z), q = mid.clone(); l.resolve(q, 0.36); expect(Math.hypot(q.x - mid.x, q.z - mid.z), id).toBeLessThan(0.01); const on = at(y.x, y.z), p = on.clone(); l.resolve(p, 0.36); expect(Math.hypot(p.x - on.x, p.z - on.z), id).toBeGreaterThan(0.3); expect(Math.hypot(p.x - spot.position.x, p.z - spot.position.z), id).toBeLessThan(2);
      const tris: number[] = []; for (const w of [0, 1] as const) { works = { [id]: w }; l.update(DT, 1); const g = l.group.getObjectByName('ouvrage')!; expect(heap.visible).toBe(false); let n = 0; g.traverse((k) => { const m = k as THREE.Mesh; if (m.isMesh) n += (m.geometry.index?.count ?? 0) / 3; }); expect(g.children.length, id).toBeLessThanOrEqual(3); expect(n, id).toBeGreaterThan(50); expect(n, id).toBeLessThan(9000); tris.push(n); }
      expect(tris[0]).not.toBe(tris[1]); works = null; l.update(DT, 2); expect(l.group.getObjectByName('ouvrage')).toBeUndefined(); expect(heap.visible).toBe(false);
      // Le tas parti, sa place est libre d'un bout à l'autre : il n'était posé sur rien.
      for (const e of [-0.75, 0, 0.75]) { const a = at(y.x + e * Math.cos(y.ry), y.z - e * Math.sin(y.ry)), b = a.clone(); l.resolve(b, 0.3); expect(Math.hypot(a.x - b.x, a.z - b.z), `${id} ${e}`).toBeLessThan(0.01); }
      l.dispose();
    }
  }, 60000);
});
