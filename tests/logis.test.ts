/** La maison de l'entrée : qui peut la demander, ce que la clé change au village et sur le chemin. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { HeroId, ArmId, LevelId, RoadSpot, TenantId, Ui } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { modelsOf } from '../src/game/places';
import { giftDoor } from '../src/game/errands';
import { askers, cleanLogis, FLAMES, GIVEN, HAND, HOUSE, HOUSE_ASK, HOUSE_NEWS, LEAVE, livingIn, LOGIS_FROM, MARKS, SHARE, TENANT, TENANTS, WALL } from '../src/game/logis';
import { createGameProgress } from '../src/game/progress';
import { beside, createRoadLife } from '../src/game/road';
import { PLACES } from '../src/game/curios';
import { BLADES } from '../src/game/road/armes';
import { pisteOf } from '../src/game/road/piste';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { GOODS, goodsOf, HOME, STAND } from '../src/world/village/logis';
import { doorstep, HOUSES, solids } from '../src/world/village/plan';
import { revival } from '../src/world/village/revival';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function game(won = 3, store = new MemoryStore()) {
  const { ctx } = fakeWorld(), said: Said[] = [], notes: string[] = [], shown = new Map<RoadSpot, At | null>();
  const level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: At | null, _w?: ArmId | HeroId) => { shown.set(id, at); } } }; ctx.level = () => level; ctx.won = () => won;
  const p = createGameProgress(ctx, store), v = p.village as { turn: number }; p.profile.nightsWon = Math.max(p.profile.nightsWon, won);
  ctx.bus.on('village:note', (e) => { notes.push(e.line); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); }, swap: () => undefined });
  const pick = (text: string): void => { const d = said.at(-1)!, i = d.choices!.indexOf(text); expect(i, text).toBeGreaterThanOrEqual(0); d.onChoice!(i); }, next = (): void => { v.turn++; p.comeHome(); };
  const give = (who: TenantId): void => { talk.use(`porte:${HOUSE}`); pick(TENANT[who].sign); pick(HAND); };
  return { ctx, p, talk, said, notes, shown, pick, next, give, store, walk: () => { life.enter(NIGHTS[2]!, 'village'); } };
}
const aided = (g: ReturnType<typeof game>): void => { g.p.village.tale.aubin = { did: 0, turn: 0, thanked: true }; g.p.village.tale.doux = { step: 'dit', did: 0, turn: 0 }; };

describe('qui demande la clé', () => {
  it('personne avant la troisième nuit ; ensuite, selon ce que l’on a fait sur le chemin', () => {
    expect(askers({}, LOGIS_FROM - 1)).toEqual([]); expect(askers({}, 3)).toEqual(['thecle']);
    expect(askers({ aubin: { did: 1, thanked: true }, doux: { step: 'dit', did: 1 } }, 5)).toEqual(['aubin', 'mathurin', 'thecle']);
    expect(askers({ aubin: { did: 2, thanked: true }, doux: { step: 'abattu' } }, 5)).toEqual(['thecle']); expect(askers({ aubin: { did: 0 }, doux: { step: 'dit', did: 2 } }, 5)).toEqual(['thecle']);
    expect(askers({ logis: { who: 'thecle', turn: 1 } }, 5)).toEqual([]);
  });
  it('avant, la porte répond comme avant ; après, elle propose, annonce le prix, et l’on peut laisser la clé', () => {
    const a = game(2); a.talk.use(`porte:${HOUSE}`); expect(a.said).toHaveLength(0); expect(a.notes).toHaveLength(1);
    const g = game(); aided(g); g.talk.use(`porte:${HOUSE}`); expect(g.said[0]!.text).toBe(HOUSE_ASK); expect(g.said[0]!.choices).toEqual([...TENANTS.map((w) => TENANT[w].sign), LEAVE]);
    g.pick(TENANT.mathurin.sign); expect(g.said.at(-1)!.text).toContain(TENANT.mathurin.gain); expect(g.said.at(-1)!.text).toContain(TENANT.mathurin.price); g.said.at(-1)!.onChoice!(1); expect(g.said.at(-1)!.text).toBe(HOUSE_ASK); g.pick(LEAVE); expect(g.p.village.tale.logis).toBeUndefined();
  });
  it('la clé s’annonce une fois, et ne se donne qu’une fois', () => {
    const g = game(); g.p.takeRisen(); for (let i = 0; i < 40; i++) g.talk.rise(1); expect(g.notes.filter((n) => n === HOUSE_NEWS)).toHaveLength(1);
    g.give('thecle'); expect(g.p.village.tale.logis).toEqual({ who: 'thecle', turn: 0 }); expect(g.p.lodge('thecle')).toBe(false); expect(g.p.tenant).toBeNull(); g.next(); expect(g.p.tenant).toBe('thecle');
    expect(g.p.tale().map((l) => l.text)).toContain(TENANT.thecle.told); g.p.save(); expect(createGameProgress(g.ctx, g.store).tenant).toBe('thecle');
  });
});

describe('ce que la clé change', () => {
  it('la personne quitte la route dès qu’elle a la clé, et les autres y restent', () => {
    for (const who of TENANTS) {
      const g = game(); aided(g); g.p.village.tale.aubin!.turn = 0; g.next(); g.next(); g.walk(); for (const w of TENANTS) expect(g.shown.get(`passant:${w}`), w).not.toBeNull();
      g.give(who); g.walk(); for (const w of TENANTS) expect(g.shown.get(`passant:${w}`) === null, `${who} ${w}`).toBe(w === who);
    }
  });
  it('Aubin prête une arme par tour ; elle remplace celle que l’on a', () => {
    const g = game(); aided(g); g.give('aubin'); g.next(); g.talk.use('logis'); expect(g.said.at(-1)!.choices).toHaveLength(WALL.length + 1); g.said.at(-1)!.onChoice!(1); expect(g.p.village.boons).toEqual(['arme_epaisse']); expect(g.said.at(-1)!.text).toBe(GIVEN.aubin);
    g.talk.use('logis'); expect(g.said.at(-1)!.text).toBe(TENANT.aubin.done); g.next(); g.talk.use('logis'); expect(g.said.at(-1)!.choices).toHaveLength(3);
  });
  it('Mathurin donne deux mesures, et la maison généreuse ne donne plus rien', () => {
    const g = game(); aided(g); g.give('mathurin'); g.next(); const { fer } = g.p.profile.matter; g.talk.use('logis'); g.said.at(-1)!.onChoice!(0); expect(g.p.profile.matter.fer).toBe(fer + SHARE); g.talk.use('logis'); expect(g.said.at(-1)!.text).toBe(TENANT.mathurin.done);
    expect(g.p.knock(giftDoor(g.p.fate)).gold).toBe(0); const h = game(); h.next(); expect(h.p.knock(giftDoor(h.p.fate)).gold).toBeGreaterThan(0);
  });
  it('Thècle plante sa flamme là où on le dit, pour ce tour seulement, et pas près de ce qui est déjà pris', () => {
    const g = game(); g.give('thecle'); expect(g.p.mark('curio')).toBe(false); g.next(); g.walk(); expect(g.shown.get('butin:lumignon')).toBeNull();
    g.talk.use('logis'); g.pick(FLAMES.arme); g.walk(); expect(g.shown.get('butin:lumignon')).toEqual(beside(g.shown.get('butin:arme')!)); expect(g.p.mark('cache')).toBe(false);
    g.p.village.road.taken.push('arme'); g.walk(); expect(g.shown.get('butin:lumignon')).toBeNull(); g.next(); g.walk(); expect(g.shown.get('butin:lumignon')).toBeNull();
    g.p.village.road.taken.push('cache'); g.talk.use('logis'); expect(g.said.at(-1)!.choices).not.toContain(FLAMES.cache); expect(g.said.at(-1)!.choices).toHaveLength(MARKS.length);
  });
  it('la flamme tient toujours sur un sol libre', () => {
    const s = road.solids(); s.seal(); const spots: At[] = [...PLACES, ...BLADES, ...Array.from({ length: 60 }, (_, t) => pisteOf(t, 3).at)];
    for (const at of spots) { const [x, z] = beside(at), p = new THREE.Vector3(x, 0, z); s.push(p, 0.1); expect(Math.hypot(p.x - x, p.z - z), at.join()).toBeLessThan(0.05); }
  });
  it('se relit, et ignore ce qu’il ne connaît pas', () => {
    const l = { who: 'thecle' as const, turn: 4, mark: { at: 'cache' as const, turn: 6 } }; expect(cleanLogis(l)).toEqual(l); expect(cleanLogis({ ...l, mark: { at: 'lune', turn: 6 } })).toEqual({ who: 'thecle', turn: 4 });
    for (const v of [null, 4, {}, { who: 'maud', turn: 1 }, { who: 'aubin', turn: -1 }, { who: 'aubin' }]) expect(cleanLogis(v)).toBeUndefined(); expect(livingIn(l, 4)).toBeNull();
  });
});

describe('au village', () => {
  it('la maison a du feu et plus de bougie dès qu’elle est habitée', () => { expect(HOME).toBe(HOUSE); expect(revival(3).lit(HOME)).toBe(false); expect(revival(3).candle).toBe(true); expect(revival(3, true).lit(HOME)).toBe(true); expect(revival(3, true).candle).toBe(false); expect(revival(1, true).lit(1)).toBe(false); });
  it('la personne et ses affaires tiennent dehors, sans boucher la porte', () => {
    const h = HOUSES[HOME]!, [dx, dz] = doorstep(HOME);
    for (const who of TENANTS) {
      const s = solids(true, GOODS[who].map((g) => ({ x: g.x, z: g.z, r: g.solid }))); s.seal();
      for (const [x, z] of [STAND, [dx + (STAND[0] - h.x) * 0.06, dz + (STAND[1] - h.z) * 0.06] as At]) { const p = new THREE.Vector3(x, 0, z); s.push(p, 0.32); expect(Math.hypot(p.x - x, p.z - z), who).toBeLessThan(0.35); }
      expect(Math.hypot(STAND[0] - dx, STAND[1] - dz)).toBeGreaterThan(1.1); for (const g of GOODS[who]) expect(Math.hypot(STAND[0] - g.x, STAND[1] - g.z), g.prop).toBeGreaterThan(g.solid + 0.36);
    }
  });
  it('la clé et la feuille sont sur la porte, à hauteur de main, et s’en vont avec la clé', async () => {
    const { ctx } = fakeWorld(); let on = true; ctx.won = () => 3; ctx.keyed = () => on; await realModels(ctx, [...modelsOf('village'), 'p_cle']); const spawn = ctx.assets.spawn.bind(ctx.assets); let key: THREE.Object3D | null = null;
    ctx.assets.spawn = (id) => { const m = spawn(id); if (id === 'p_cle') key = m.root; return m; }; const level = await createVillage(ctx), [dx, dz] = doorstep(HOME), k = key as THREE.Object3D | null; level.update?.(0.1, 0.1);
    expect(k?.visible).toBe(true); expect(Math.hypot(k!.position.x - dx, k!.position.z - dz)).toBeLessThan(0.6); expect(k!.position.y).toBeGreaterThan(0.6); expect(k!.position.y).toBeLessThan(1.2); on = false; level.update?.(0.1, 0.2); expect(k!.visible).toBe(false); level.dispose();
  }, 60000);
  it('le lieu montre qui l’habite, et se refait quand cela change', async () => {
    for (const who of TENANTS) {
      const { ctx } = fakeWorld(); let now: TenantId | null = who; ctx.won = () => 3; ctx.tenant = () => now; await realModels(ctx, [...new Set([...modelsOf('village'), ...goodsOf(who)])]);
      const level = await createVillage(ctx), spot = level.interactables.find((i) => i.id === 'logis')!; expect(spot.position.x).toBeCloseTo(STAND[0]); expect(level.stale?.()).toBe(false); level.update?.(0.1, 0.1);
      const p = new THREE.Vector3(STAND[0] + 0.1, 0, STAND[1]); level.resolve(p, 0.35); expect(Math.hypot(p.x - STAND[0], p.z - STAND[1])).toBeGreaterThan(0.6); now = null; expect(level.stale?.()).toBe(true); level.dispose();
    }
  }, 60000);
});
