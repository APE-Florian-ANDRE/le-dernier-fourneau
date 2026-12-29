/** L'arme d'un garde, trouvée sur la route : où, laquelle, et ce qu'elle fait à la nuit suivante. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { ArmId, HeroId, HeroStats, Interactable, LevelId, RoadSpot } from '../src/core/types';
import { ARM_IDS, BOONS, isArm } from '../src/game/errands';
import { PLACES } from '../src/game/curios';
import { LODES, MATTERS, noMatter, PACKS } from '../src/game/matter';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { BLADES, bladeOf, SHARDS } from '../src/game/road/armes';
import { computeStats } from '../src/game/stats';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { WORN } from '../src/fx/body';
import { GEAR } from '../src/game/economy';
import { ARMS, SHAPES } from '../src/core/looks';
import { SwingMachine } from '../src/player/swing';
import { ViewModel } from '../src/player/viewmodel';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type At = readonly [number, number];
type Said = { text: string; choices?: string[]; onChoice?: (i: number) => void };
function trip(turn = 0, won = 1) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), shown = new Map<RoadSpot, At | null>(), said: Said[] = [];
  const level = { ...flatLevel(), id: 'chemin' as LevelId, interactables: [] as Interactable[], road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; (p.village as { turn: number }).turn = turn; p.comeHome();
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); } }); life.enter(null, 'village');
  return { ctx, p, store, shown, said, life };
}
const stats = (hero: HeroId, boons: Parameters<typeof computeStats>[1]['boons']): HeroStats => {
  const { p } = trip(); return computeStats({} as HeroStats, { hero, run: p.run, upgrades: {}, equipped: {}, gearLevels: {}, blessed: false, boons });
};

describe('l’arme plantée dans la neige', () => {
  it('se rejoint à pied, à l’écart de tout le reste, et loin des murs', () => {
    const s = road.solids(); s.seal(); const nav = new Nav(road.HALF, s, road.START);
    const busy = [...Object.values(SPOTS).flatMap((v) => (Array.isArray(v[0]) ? v : [v]) as unknown as At[]), ...TOKENS, ...MATTERS.flatMap((m) => LODES[m]), ...PACKS, ...PLACES];
    BLADES.forEach(([x, z], i) => {
      expect(road.surfaceAt(x, z)).toBe('snow'); expect(s.distance(x, z)).toBeGreaterThan(0.6);
      const c = nav.nearest[nav.cell(x, z)]!; expect(Math.hypot(nav.at(c % nav.n) - x, nav.at(Math.floor(c / nav.n)) - z)).toBeLessThan(1.6);
      for (const [a, b] of [...busy, ...BLADES.filter((_, j) => j !== i)]) expect(Math.hypot(a - x, b - z), `${x},${z} et ${a},${b}`).toBeGreaterThan(3);
    });
  });
  it('attend la première nuit tenue, puis change à chaque tour : quatre sortes en quatre tours', () => {
    expect(bladeOf(3, 0)).toBeNull(); expect(trip(0, 0).shown.get('butin:arme')).toBeNull();
    for (let b = 0; b < 12; b++) expect(new Set([0, 1, 2, 3].map((i) => bladeOf(b * 4 + i, 1)!.arm)).size).toBe(4);
    expect(new Set(Array.from({ length: 40 }, (_, t) => bladeOf(t, 1)!.at.join())).size).toBe(4); expect(bladeOf(7, 1)).toEqual(bladeOf(7, 4));
  });
  it('chacune donne et reprend : aucune n’est un simple cadeau', () => {
    const base = stats('brenna', []), good = (s: HeroStats): number[] => [s.damage / base.damage, base.swingTime / s.swingTime, s.reach / base.reach, s.guardEfficiency / base.guardEfficiency, s.parryWindow / base.parryWindow];
    for (const a of ARM_IDS) { const k = good(stats('brenna', [a])); expect(Math.max(...k), a).toBeGreaterThan(1.05); expect(Math.min(...k), a).toBeLessThan(0.96); expect(k[0]! * k[1]!, a).toBeGreaterThan(0.94); expect(k[0]! * k[1]!, a).toBeLessThan(1.03); }
  });
});

describe('ce que l’on en fait', () => {
  it('l’emporter la garde pour la nuit suivante, une fois par tour, et la sauvegarde s’en souvient', () => {
    const j = trip(), { arm, at } = bladeOf(0, 1)!; expect(j.shown.get('butin:arme')).toEqual(at);
    j.life.use('butin:arme'); expect(j.said[0]!.choices).toHaveLength(3); expect(j.said[0]!.text).toContain(BOONS[arm].text); j.said[0]!.onChoice!(0);
    expect(j.p.village.boons).toEqual([arm]); expect(j.shown.get('butin:arme')).toBeNull(); expect(loadSave(j.store).village.boons).toEqual([arm]);
    j.life.use('butin:arme'); expect(j.said).toHaveLength(1); expect(j.p.takeArm('arme', arm)).toBe(false);
    const sum = (): number => { const s = j.p.stats(); return s.damage * s.reach * s.swingTime * s.parryWindow; }, before = sum(); j.p.startRun('brenna'); expect(j.p.village.boons).toEqual([]);
    expect(sum()).not.toBeCloseTo(before, 6);
  });
  it('la briser rend de la ferraille ; la laisser ne change rien', () => {
    const j = trip(); j.life.use('butin:arme'); j.said[0]!.onChoice!(2); expect(j.p.looted('arme')).toBe(false); expect(j.p.profile.matter).toEqual(noMatter());
    j.life.use('butin:arme'); j.said[1]!.onChoice!(1); expect(j.p.profile.matter).toEqual({ ...noMatter(), ...SHARDS }); expect(j.p.village.boons).toEqual([]); expect(j.shown.get('butin:arme')).toBeNull();
  });
  it('une seule à la fois : la nouvelle remplace l’ancienne, on en est prévenu, et l’eau du puits reste', () => {
    const j = trip(); j.p.prepare('puits'); j.p.takeArm('autre', ARM_IDS.find((a) => a !== bladeOf(0, 1)!.arm)!);
    j.life.use('butin:arme'); expect(j.said[0]!.text).toContain('remplacera'); j.said[0]!.onChoice!(0);
    expect(j.p.village.boons.filter(isArm)).toEqual([bladeOf(0, 1)!.arm]); expect(j.p.village.boons).toContain('eau');
  });
  it('une sauvegarde qui en porterait deux n’en garde qu’une', () => {
    const j = trip(); j.p.takeArm('arme', 'arme_lourde'); (j.p.village as { boons: string[] }).boons.push('arme_limee', 'eau'); j.p.prepare('foyer');
    expect(loadSave(j.store).village.boons.filter(isArm)).toEqual(['arme_lourde']);
  });
});

describe('la silhouette', () => {
  const HEROES: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
  it('l’arme en main la prend pour la nuit et la rend ensuite ; ni la main gauche ni la flèche ne bougent', () => {
    for (const hero of HEROES) {
      const { ctx } = fakeWorld(), st = stats(hero, []), view = new ViewModel(ctx), box = new THREE.Box3(), size = new THREE.Vector3(); ctx.stats = () => st; view.setHero(hero);
      const rig = ctx.camera, body = (): THREE.Object3D => rig.getObjectByName(hero === 'sifa' ? 'hero_offhand' : 'hero_weapon')!, other = (): THREE.Object3D | undefined => rig.getObjectByName(hero === 'sifa' ? 'hero_weapon' : 'hero_offhand');
      const measure = (o: THREE.Object3D | undefined): number[] => { if (!o) return []; const up = o.parent!, k = o.clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.scale.set(1, 1, 1); expect(up).toBeTruthy(); return box.setFromObject(k).getSize(size).toArray(); };
      const go = (arm?: ArmId): number[] => { if (arm) st.arm = arm; else delete st.arm; view.update(1 / 60, { swing: new SwingMachine(), guardUp: false, guardDir: 'left', running: false, pace: 0, stride: 0, lookX: 0, lookY: 0, drawing: false, draw: 0, vy: 0, lowered: false, bare: false, nearWall: false, flaming: false, boosted: false }); return measure(body()); };
      const forged = go(), left = measure(other());
      for (const arm of ARM_IDS) { const now = go(arm); expect(now[1]! / forged[1]!, `${hero} ${arm}`).toBeCloseTo(SHAPES[arm][1], 1); expect(now).not.toEqual(forged); expect(measure(other())).toEqual(left); }
      go().forEach((n, i) => expect(n).toBeCloseTo(forged[i]!, 6)); expect(ARMS[hero][0]).toBeTruthy();
    }
  });
  it('chaque pièce portée aux mains se voit sur les bras, et s’en va avec elle', () => {
    expect(Object.keys(WORN).sort()).toEqual(GEAR.filter((g) => g.slot === 'mains').map((g) => g.id).sort());
    const { p } = trip(), out = {} as HeroStats, i = { hero: 'brenna' as const, run: p.run, upgrades: {}, gearLevels: {}, blessed: false };
    expect(computeStats(out, { ...i, equipped: { mains: 'gants_suie' } }).hands).toBe('gants_suie'); expect('hands' in computeStats(out, { ...i, equipped: {} })).toBe(false);
  });
  it('la nuit finie, les chiffres ne portent plus d’arme', () => {
    const { p } = trip(), out = {} as HeroStats, i = { hero: 'brenna' as const, run: p.run, upgrades: {}, equipped: {}, gearLevels: {}, blessed: false };
    for (const a of ARM_IDS) expect(computeStats(out, { ...i, boons: [a] }).arm).toBe(a); expect('arm' in computeStats(out, { ...i, boons: ['eau'] })).toBe(false);
  });
});
