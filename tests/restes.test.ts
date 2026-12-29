/** Pioches et masques au bord du chemin : ce que laissent ceux qui se sont arrêtés, et ce que l'on en fait. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import type { Band } from '../src/game/band';
import { PLACES } from '../src/game/curios';
import { LODES, PACKS } from '../src/game/matter';
import { createGameProgress } from '../src/game/progress';
import { cleanRestes, closed, PILE, PILE_IDS, PILE_IRON, PILES, type PileId } from '../src/game/restes';
import { createRoadLife, SPOTS } from '../src/game/road';
import { GUET } from '../src/game/road/guet';
import { BLADES } from '../src/game/road/armes';
import { PLACES_OF } from '../src/game/road/mathurin';
import { TALES } from '../src/game/road/recits';
import { ROWS } from '../src/game/road/restes';
import { cleanTale } from '../src/game/tale';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip() {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, readonly [number, number] | null>(), said: Said[] = [], notes: string[] = [], level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: readonly [number, number] | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => 5; ctx.bus.on('village:note', (e) => { notes.push(e.line); }); const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number }; p.profile.nightsWon = 5; p.village.road.turn = v.turn = 5; p.village.tale.noms = { brenna: 'rang' };
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), [ox, oz] = ORIGIN.chemin, hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3() }); hero.position.set(ox, 0, oz + 26);
  const enter = (): void => { life.enter(NIGHTS[4]!, 'village'); for (let i = 1; i < 8; i++) { foes.update(1 / 60, i / 60); life.step(1 / 60, i / 60); } }, next = (): void => { life.leave(); foes.clear(); p.village.road.turn = ++v.turn; enter(); };
  const end = (state: 'parti' | 'abattu', n = 1): void => { p.startRun('brenna'); for (let i = 0; i < n; i++) ctx.bus.emit('foe:yield', { foe: { yielded: true } as never, state }); p.endRun(false, 1); };
  const count = (id: PileId): number => [0, 1, 2].filter((i) => shown.get(`butin:${id}:${i}`)).length, look = (id: PileId): Said => { life.use(`butin:${id}:0`); return said.at(-1)!; };
  const troop = (): number => foes.list.filter((f) => f.alive && SPOTS.foes.some(([x, z]) => Math.hypot(f.position.x - ox - x, f.position.z - oz - z) < 6)).length;
  return { ctx, p, life, foes, hero, notes, said, enter, next, end, count, look, troop, tale: p.village.tale };
}

describe('au bord du chemin', () => {
  it('une pioche par Sourd laissé partir, un masque par Sourd abattu, trois au plus', () => {
    const t = trip(); t.enter(); expect(PILE_IDS.map(t.count)).toEqual([0, 0]); t.end('parti'); t.next(); expect(PILE_IDS.map(t.count)).toEqual([1, 0]); expect(t.look('pioches').choices).toBeUndefined();
    t.end('abattu', 2); t.end('parti'); t.next(); expect(PILE_IDS.map(t.count)).toEqual([2, 2]); t.end('parti', 4); t.next(); expect(t.count('pioches')).toBe(PILE); expect(t.look('pioches').choices).toHaveLength(3);
  });
  it('on lit ce que chaque geste change avant de choisir, et l’on peut attendre', () => {
    for (const id of PILE_IDS) { const t = trip(); t.end(id === 'pioches' ? 'parti' : 'abattu', 3); t.enter(); const s = t.look(id); for (const d of PILES[id].deeds) expect(s.text).toContain(d.rule); s.onChoice!(2); expect(t.tale.restes![id]!.did).toBeUndefined(); expect(t.look(id).choices).toHaveLength(3); }
  });
  it('laissées debout : les dormeurs n’entendent plus que de près', () => {
    const wakes = (did: boolean, at: number): boolean => {
      const t = trip(); t.end('parti', 3); t.enter(); if (did) { t.look('pioches').onChoice!(0); expect(t.count('pioches')).toBe(3); expect(t.look('pioches').choices).toBeUndefined(); } t.next(); const u = t.foes.list.find((f) => f.alive)!;
      const side = Math.sign(u.position.x - ORIGIN.chemin[0]); t.hero.position.set(u.position.x - side * at, 0, u.position.z); t.hero.velocity.set(3, 0, 0); for (let i = 0; i < 40; i++) t.life.step(1 / 60, i / 60); return t.life.awake;
    };
    const between = (GUET.deep + GUET.wake) / 2; expect(wakes(false, between)).toBe(true); expect(wakes(true, between)).toBe(false); expect(wakes(true, GUET.deep - 1)).toBe(true);
  });
  it('portées à la forge : du fer une seule fois, et plus personne ne s’arrête', () => {
    const t = trip(); t.end('parti', 3); t.enter(); const was = t.p.profile.matter.fer, s = t.look('pioches'); s.onChoice!(1); s.onChoice!(1); expect(t.p.profile.matter.fer).toBe(was + PILE_IRON); expect(t.count('pioches')).toBe(0);
    t.p.startRun('brenna'); expect(t.p.renown).toBeNull(); t.p.endRun(false, 1); expect(t.p.tale().find((l) => l.title === 'Ils connaissent votre nom')!.text).toContain('Plus aucun'); t.next(); expect(t.count('pioches')).toBe(0);
  });
  it('une porte fermée ferme l’autre rangée, et le journal ne promet plus rien de faux', () => {
    const t = trip(); t.end('parti', 3); t.end('abattu', 2); t.enter(); t.look('masques'); t.look('pioches').onChoice!(1); expect(t.count('masques')).toBe(0); expect(t.p.tale().map((l) => l.title)).not.toContain(PILES.masques.title); t.next(); expect(t.count('masques')).toBe(0);
    const b = trip(); b.end('parti', 3); b.end('abattu', 3); b.enter(); b.look('masques').onChoice!(0); b.look('pioches').onChoice!(1); expect(b.p.tale().find((l) => l.title === PILES.masques.title)!.text).not.toContain('arrêter');
  });
  it('enterrés : un mort ne condamne plus les suivants ; en vue : un Sourd de moins sur la route', () => {
    const a = trip(); a.end('abattu', 3); a.enter(); expect(a.p.forgiven).toBe(false); a.look('masques').onChoice!(0); expect(a.p.forgiven).toBe(true); expect(a.count('masques')).toBe(0); a.p.startRun('brenna'); expect(a.p.renown).toBe('crainte');
    const b = trip(); b.end('abattu', 3); b.enter(); const n = b.troop(); expect(n).toBeGreaterThan(1); b.look('masques').onChoice!(1); b.next(); expect(b.troop()).toBe(n - 1); expect(b.count('masques')).toBe(3); expect(closed(b.tale.restes)).toBe(true);
  });
  it('le journal n’en parle qu’une fois vues ; au village, quelqu’un en dit un mot, une seule fois', () => {
    const t = trip(), titles = (): string[] => t.p.tale().map((l) => l.title); t.end('parti', 3); t.enter(); expect(titles()).not.toContain(PILES.pioches.title); t.look('pioches').onChoice!(1); expect(titles()).toContain(PILES.pioches.title);
    expect(t.p.word('lise')).toBeNull(); expect(t.p.word('maud')).toBe(PILES.pioches.deeds[1].word); expect(t.p.word('maud')).toBeNull();
  });
  it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
    const ok = { pioches: { n: 3, seen: true, did: 1, said: true }, masques: { n: 2 } }; expect(cleanTale({ restes: ok }).restes).toEqual(ok); expect(cleanRestes({ pioches: { n: 2, did: 1 } })).toEqual({ pioches: { n: 2 } });
    for (const v of [null, 3, {}, { pioches: 3 }, { masques: { n: 7 } }]) expect(cleanRestes(v)).toBeUndefined();
  });
  it('leurs places : au sol, hors des murs, à l’écart des autres, et tout près du sentier', () => {
    const s = road.solids(); s.seal(); const others = [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...SPOTS.mark, ...Object.values(PLACES_OF), TALES.hurt, TALES.guard, TALES.mask, ...TALES.cairns, ...PLACES, ...PACKS, ...BLADES, ...Object.values(LODES).flat()];
    for (const [x, z] of Object.values(ROWS).flat()) { const p = new THREE.Vector3(x, 0, z); s.push(p, 0.3); expect(Math.hypot(p.x - x, p.z - z), `${x}`).toBeLessThan(0.02); for (const [a, b] of others) expect(Math.hypot(a - x, b - z), `${x} ${a},${b}`).toBeGreaterThan(2); }
  });
  it('textes : ni chiffre, ni tiret long, et chaque choix a son prix', () => { for (const d of Object.values(PILES)) for (const k of [d.title, d.later, d.after, ...d.look, ...d.count, ...d.deeds.flatMap((e) => [e.say, e.reply, e.rule, e.told, e.word])]) expect(k).not.toMatch(/[\d—–']/); });
});
