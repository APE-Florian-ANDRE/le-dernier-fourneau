/** Deux lampes : une seule se ranime, et c'est en marchant que l'on choisit. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { Band } from '../src/game/band';
import { PLACES } from '../src/game/curios';
import { cleanLamps, LAMPS, LAMPS_FROM, lampLine, OIL, SHARE } from '../src/game/lampes';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS } from '../src/game/road';
import { BLADES } from '../src/game/road/armes';
import { FOOT, POSTS } from '../src/game/road/lampes';
import { TALES } from '../src/game/road/recits';
import { ROWS } from '../src/game/road/restes';
import { SIGNS } from '../src/game/road/signes';
import { cleanTale } from '../src/game/tale';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const [OX, OZ] = ORIGIN.chemin;
function trip(won = LAMPS_FROM) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, readonly [number, number] | null>(), said: Said[] = [], notes: string[] = [], level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: readonly [number, number] | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.line); }); const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number }; p.profile.nightsWon = won; p.village.road.turn = v.turn = 5;
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() });
  const enter = (out = true): void => { hero.position.set(OX + 7, 0, OZ + 29.5); life.enter(out ? NIGHTS[Math.min(5, won + 1) - 1]! : null, out ? 'village' : 'forge'); life.step(1 / 60, 0); }, next = (out = true): void => { life.leave(); foes.clear(); p.village.road.turn = ++v.turn; enter(out); };
  /** À pied, un demi-mètre à la fois. */
  const walk = (x: number, z: number): void => { const to = new THREE.Vector3(x + OX, 0, z + OZ), d = to.clone().sub(hero.position); let n = Math.ceil(d.length() / 0.5); const by = d.divideScalar(n); for (; n > 0; n--) { hero.position.add(by); life.step(1 / 60, 0); } };
  const use = (i: 0 | 1): Said | undefined => { said.length = 0; life.use(`butin:lampe:${i}`); return said.at(-1); }, sees = (id: string): boolean => !!shown.get(id as RoadSpot);
  return { p, life, hero, said, notes, enter, next, walk, use, sees, lamps: () => p.village.tale.lampes };
}

describe('deux lampes', () => {
  it('un soir de départ, après deux nuits tenues, et pas avant', () => {
    const a = trip(LAMPS_FROM - 1); a.enter(); expect(a.sees('butin:lampe:0')).toBe(false); a.next(); expect(a.lamps()).toBeUndefined();
    const b = trip(); b.enter(false); expect(b.sees('butin:lampe:0')).toBe(false); b.next(); expect([0, 1].map((i) => b.sees(`butin:veilleuse:${i}`))).toEqual([true, true]); expect(b.notes).toContain(LAMPS.far);
  });
  it('rejoindre l’une éteint l’autre, à n’importe quelle allure', () => {
    for (const i of [0, 1] as const) {
      const t = trip(); t.enter(); t.walk(...POSTS[i]); expect(t.sees(`butin:veilleuse:${i}`)).toBe(true); expect(t.sees(`butin:veilleuse:${1 - i}`)).toBe(false); expect(t.notes).toContain(LAMPS.otherLine);
      expect(t.use((1 - i) as 0 | 1)!.choices).toBeUndefined(); expect(t.lamps()).toBeUndefined();
      const s = t.use(i)!; expect(s.text).toContain(LAMPS.each[i].rule); s.onChoice!(1); expect(t.lamps()).toBeUndefined(); s.onChoice!(0); s.onChoice!(0); expect(t.lamps()).toEqual({ did: i, turn: 5 });
      expect(t.sees(`butin:flamme:${i}`)).toBe(true); expect(t.sees(`butin:flamme:${1 - i}`)).toBe(false); t.next(); expect(t.sees(`butin:flamme:${i}`)).toBe(true); expect(t.use(i)!.text).toBe(LAMPS.each[i].lit); expect(t.use((1 - i) as 0 | 1)!.text).toBe(LAMPS.each[1 - i]!.out); expect(t.notes.filter((n) => n === LAMPS.far)).toHaveLength(1);
    }
  });
  it('s’arrêter ne coûte rien, flâner les éteint toutes les deux, pour toujours', () => {
    const t = trip(); t.enter(); for (let i = 0; i < 9000; i++) t.life.step(1 / 60, 0); expect(t.sees('butin:veilleuse:0')).toBe(true);
    for (let d = 0; d <= OIL + 10; d += 5) t.walk(d % 10 ? 7 : 2, 29.5); expect(t.lamps()).toEqual({ did: 2, turn: 5 }); expect(t.notes).toContain(LAMPS.lateLine); expect(t.use(0)!.text).toBe(LAMPS.each[0].out); t.next(); expect([0, 1].some((i) => t.sees(`butin:veilleuse:${i}`) || t.sees(`butin:flamme:${i}`))).toBe(false); expect(t.sees('butin:part')).toBe(false);
  });
  it('dans la galerie, rien n’est dit et rien ne brûle ; faire demi-tour laisse la soirée entière', () => {
    const t = trip(); t.enter(); t.notes.length = 0; t.life.leave(); delete t.p.village.tale.lampes; t.hero.position.set(OX + 4.5, 0, OZ + 40); t.life.enter(NIGHTS[2]!, 'village'); t.life.step(1 / 60, 0); expect(t.notes).not.toContain(LAMPS.far); t.life.leave(); expect(t.lamps()).toBeUndefined();
    t.life.enter(NIGHTS[2]!, 'village'); t.walk(7, 32); expect(t.notes).not.toContain(LAMPS.far); t.walk(7, 30); expect(t.notes).toContain(LAMPS.far);
  });
  it('quitter le chemin sans choisir, c’est choisir', () => { const t = trip(); t.enter(); t.walk(...POSTS[1]); t.life.leave(); expect(t.lamps()?.did).toBe(2); });
  it('chacune se rejoint à pied depuis la galerie, avec de la marge', () => { for (const [x, z] of POSTS) expect(Math.hypot(x - 7, z - 29.5)).toBeLessThan(OIL * 0.65); });
  it('la lampe du mineur : une part au pied, un tour sur deux, une fois par tour', () => {
    const t = trip(); t.enter(); t.walk(...POSTS[0]); t.use(0)!.onChoice!(0); expect(t.sees('butin:part')).toBe(false); const due: boolean[] = [];
    for (let i = 0; i < 4; i++) { t.next(); due.push(t.sees('butin:part')); } expect(due).toEqual([true, false, true, false]);
    // Un nouveau tour rouvre ce qui était pris : au village, c'est le retour qui s'en charge.
    t.next(); const was = { ...t.p.profile.matter }; t.life.use('butin:part'); t.life.use('butin:part'); expect(t.p.profile.matter.fer).toBe(was.fer + SHARE.fer!); expect(t.p.profile.matter.resine).toBe(was.resine + SHARE.resine!); expect(t.sees('butin:part')).toBe(false);
  });
  it('la lanterne du guet : tomber en route ne coûte plus rien', () => {
    const left = (did: 0 | 1): number => { const t = trip(); t.enter(); t.walk(...POSTS[did]); t.use(did)!.onChoice!(0); t.p.profile.matter.fer = 8; t.life.spared(); expect(t.p.looted('bourse')).toBe(did === 0); expect(t.notes.includes(LAMPS.saved)).toBe(did === 1); return t.p.profile.matter.fer; };
    expect(left(1)).toBe(8); expect(left(0)).toBe(4);
  });
  it('le journal s’en souvient, la sauvegarde aussi, et ce qui n’a pas de sens s’oublie', () => {
    const t = trip(); t.enter(); t.walk(...POSTS[0]); t.use(0)!.onChoice!(0); expect(t.p.tale().find((l) => l.title === LAMPS.title)!.text).toBe(LAMPS.each[0].told); expect(lampLine(undefined)).toBeNull(); expect(lampLine({ did: 2, turn: 1 })!.text).toBe(LAMPS.lateLine);
    expect(cleanTale({ lampes: { did: 1, turn: 4 } }).lampes).toEqual({ did: 1, turn: 4 }); for (const v of [null, 3, {}, { did: 3, turn: 1 }, { did: 0 }, { did: 0, turn: -1 }, { did: 0, turn: 1.5 }]) expect(cleanLamps(v)).toBeNull();
  });
  it('leurs places : au sol, hors des murs, à l’écart des autres', () => {
    const s = road.solids(); s.seal(); const others = [SPOTS.hughes, SPOTS.tobin, SPOTS.alone, TALES.hurt, TALES.guard, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat(), ...Object.values(ROWS).flat(), ...Object.values(SIGNS)];
    for (const [x, z] of [...POSTS, FOOT]) { const p = new THREE.Vector3(x, 0, z); s.push(p, 0.3); expect(Math.hypot(p.x - x, p.z - z), `${x}`).toBeLessThan(0.02); for (const [a, b] of others) expect(Math.hypot(a - x, b - z), `${x} ${a},${b}`).toBeGreaterThan(2); for (const [a, b] of road.TREES) expect(Math.hypot(a - x, b - z), `sapin ${x}`).toBeGreaterThan(1.5); }
    // L'invite d'un voisin ne doit pas couvrir celle de la lampe.
    for (const at of [TALES.hurt, SPOTS.tobin]) for (const p of POSTS) expect(Math.hypot(at[0] - p[0], at[1] - p[1])).toBeGreaterThan(5);
  });
  it('textes : ni chiffre, ni tiret long', () => { for (const k of [LAMPS.title, LAMPS.far, LAMPS.lateLine, LAMPS.otherLine, LAMPS.saved, ...LAMPS.each.flatMap((e) => Object.values(e))]) expect(k).not.toMatch(/[\d—–']/); });
});
