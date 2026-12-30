/** Le feu au village : deux feux, un seul puits, et les mains nues. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Interactable, Screen } from '../src/core/types';
import { BLAZE, BLAZE_PAY, blazeDue, blazeFrom, blazeLine, blazeWord, cleanBlaze, FIRE } from '../src/game/brasier';
import { createGameProgress } from '../src/game/progress';
import type { GameHost } from '../src/modes/mode';
import { VillageMode } from '../src/modes/village';
import { BARRELS, spawn, WAGON, WELL } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

function village(lot = 1, won = 5) {
  const w = fakeWorld(), { ctx } = w, store = new MemoryStore(), progress = createGameProgress(ctx, store); progress.profile.nightsWon = won; Object.assign(progress.village, { lot }); progress.takeRisen(); progress.takeOpened();
  // Rien d'autre ne parle à ce retour.
  progress.retell((t) => { t.logis = { who: 'aubin', turn: 0 } as never; t.enquete = { turn: 0, who: 'odile', did: 0 } as never; t.noms = { brenna: 'veille' } as never; });
  for (const k of ['veillee', 'letter', 'ember', 'billed', 'theft', 'keyed', 'invited', 'meeting']) Object.defineProperty(progress, k, { get: () => null, configurable: true });
  const level = flatLevel(), done = vi.fn(), oats = BARRELS.slice(2, 4), at = [new THREE.Vector3(WAGON.x, 1, WAGON.z), new THREE.Vector3((oats[0]![0] + oats[1]![0]) / 2, 1, (oats[0]![1] + oats[1]![1]) / 2)] as const;
  const place = [new THREE.Vector3(WELL.x, 0, WELL.z), at[0], at[1], at[0], at[1]]; level.interactables = place.map((position, i): Interactable => ({ id: `brasier:${i}`, label: '', position, radius: 2.6, hidden: true })); level.blaze = { at: [at[0], at[1]], done }; ctx.level = () => level;
  let data: { text: string; choices?: string[]; onChoice?: (i: number) => void } | null = null; const notes: string[] = [], fires: { heat: number; wet?: boolean }[] = [], carry: boolean[] = [];
  const ui = { screen: 'title' as Screen, show(s: Screen, d?: unknown) { ui.screen = s; data = d as typeof data; } };
  const host = { ctx, progress, ui, phase: 'title', lock: { release: () => undefined }, place: () => undefined, trek: { fought: false }, openArena: () => undefined } as unknown as GameHost, mode = new VillageMode(host);
  ctx.bus.on('village:note', (e) => notes.push(e.title)); ctx.bus.on('village:fire', (e) => fires.push(e)); ctx.bus.on('hero:carry', (e) => carry.push(e.on));
  const run = (s: number): void => { for (let i = Math.round(s * 30); i > 0; i--) { mode.step(1 / 30); if (ui.screen !== 'play' && !data) ui.show('play'); } }, use = (n: number): void => ctx.bus.emit('interact:use', { id: `brasier:${n}` });
  const open = (): number[] => level.interactables.filter((o) => !o.hidden).map((o) => Number(o.id.slice(8)));
  const begin = (): void => { mode.enter({ back: false, onFoot: false }); for (let i = 0; i < 900 && !notes.includes(FIRE.title); i++) { mode.step(1 / 30); if (ui.screen !== 'play') ui.show('play'); } };
  const pick = (i: number): void => { const d = data!; ui.show('play'); d.onChoice?.(i); };
  return { ...w, store, progress, mode, level, done, notes, fires, carry, ui, run, use, open, begin, pick, data: () => data };
}
const blaze = (v: ReturnType<typeof village>) => v.progress.village.tale.brasier;

describe('le feu prend', () => {
  it('une à trois nuits tenues selon la partie, et une seule fois', () => {
    const from = new Set(Array.from({ length: 60 }, (_v, i) => blazeFrom(i + 1))); expect([...from].sort()).toEqual([1, 2, 3]);
    for (const lot of [1, 7, 23]) { const n = blazeFrom(lot); expect(blazeDue(undefined, lot, n - 1)).toBe(false); expect(blazeDue(undefined, lot, n)).toBe(true); expect(blazeDue({ turn: 1 }, lot, 5)).toBe(false); }
  });
  it('il s’annonce, n’offre que les gestes possibles, et se noie en deux seaux', () => {
    const v = village(); v.begin(); expect(v.notes).toContain(FIRE.title); expect(v.open()).toEqual([0, 3, 4]); v.run(1); expect(v.fires.length).toBeGreaterThan(3);
    v.use(1); expect(v.fires.some((f) => f.wet)).toBe(false);
    v.use(0); expect(v.open()).toEqual([1, 2]); expect(v.carry).toEqual([true]); v.run(3); v.use(1); expect(v.notes.at(-1)).toBe(FIRE.less); expect(v.open()).toEqual([0, 3, 4]); expect(v.done).not.toHaveBeenCalled();
    v.use(0); v.use(1); expect(v.done.mock.calls).toEqual([[0, 0]]); expect(v.open()).toEqual([0, 4]); expect(blaze(v)).toBeUndefined();
    v.run(60); expect(v.done.mock.calls).toEqual([[0, 0], [1, null]]); expect(blaze(v)).toEqual({ turn: v.progress.village.turn, chariot: 0 }); expect(v.open()).toEqual([]);
    v.notes.length = 0; v.run(30); expect(v.notes).not.toContain(FIRE.title);
  });
  it('les mains nues : tout de suite, une seule fois, et cela se paie', () => {
    const v = village(), was = { ...v.progress.stats() }; v.begin(); v.use(3); expect(v.data()!.text).toContain(FIRE.rule); expect(v.data()!.choices).toEqual([...FIRE.choices]);
    const hot = v.fires.length; v.pick(1); expect(v.done).not.toHaveBeenCalled(); expect(v.fires.length).toBe(hot);
    v.run(3); v.use(4); v.pick(0); expect(v.done.mock.calls).toEqual([[1, 1]]); expect(v.open()).toEqual([0]); v.use(0); v.use(1); v.use(0); v.use(1);
    expect(blaze(v)).toMatchObject({ chariot: 0, tonneaux: 1, sore: true }); expect(v.progress.profile.traits).toContain('mains_brulees');
    const bent = v.progress.profile.bent; delete bent.brenna; const s = v.progress.stats(); expect(s.maxHp).toBe(was.maxHp - BLAZE_PAY.sore); expect(s.maxStamina).toBe(was.maxStamina + BLAZE_PAY.stamina);
    v.progress.startRun('brenna'); expect(v.progress.stats().maxHp).toBe(was.maxHp - BLAZE_PAY.sore); v.progress.endRun(true, 5); expect(blaze(v)!.sore).toBeUndefined(); expect(v.progress.stats().maxHp).toBeGreaterThanOrEqual(was.maxHp);
  });
  it('le jeu en pause dans un dialogue, le feu attend ; partir le laisse finir', () => {
    const v = village(); v.begin(); v.ui.show('journal'); for (let i = 0; i < 3000; i++) v.mode.step(1 / 30); expect(v.done).not.toHaveBeenCalled();
    v.ui.show('play'); v.use(0); v.mode.leave(); expect(v.done.mock.calls).toEqual([[0, null], [1, null]]); expect(blaze(v)).toEqual({ turn: v.progress.village.turn }); expect(v.carry.at(-1)).toBe(false); expect(v.progress.ashes).toEqual([null, null]);
  });
  it('à pied, à l’allure du héros : un feu se sauve sans peine, les deux en courant sans une erreur', () => {
    const trip = (order: readonly (0 | 1)[], speed: number, think: number): (0 | 1 | null)[] => {
      const v = village(); v.begin(); v.run(think); let at = new THREE.Vector3(spawn.x, 0, spawn.z); const go = (n: number): void => { const to = v.level.interactables[n]!.position; v.run(Math.max(0, at.distanceTo(to) - 2.4) / speed + 0.4); at = to.clone(); v.use(n); };
      for (const i of order) { go(0); go(i + 1); } v.run(60); const b = blaze(v)!; return [b.chariot ?? null, b.tonneaux ?? null];
    };
    expect(trip([0, 0], 4, 4)).toEqual([0, null]); expect(trip([1, 1], 4, 4)).toEqual([null, 0]);
    const all = Array.from({ length: 64 }, (_v, k) => [0, 1, 2, 3, 4, 5].map((i) => ((k >> i) & 1) as 0 | 1)), both = (speed: number, think: number): boolean => all.some((o) => !trip(o, speed, think).includes(null));
    expect(both(6.4, 0.5)).toBe(true); expect(both(6.4, 6)).toBe(false); expect(both(4.3, 0.5)).toBe(false);
  });
  it('les coffres coûtent moins cher, l’avoine non', () => {
    const v = village(), was = v.progress.chestPrice(); v.progress.quench({ tonneaux: 0 }); expect(v.progress.chestPrice()).toBe(was);
    const w = village(); w.progress.quench({ chariot: 0 }); expect(w.progress.chestPrice()).toBeLessThan(was); w.progress.quench({ tonneaux: 0 }); expect(blaze(w)!.tonneaux).toBeUndefined();
  });
  it('chacun en parle une fois, le journal garde tout, la relecture écarte le reste', () => {
    const b = { turn: 2, chariot: 1 as const }; expect(blazeWord(b, 'maud')).toBeNull(); expect(blazeWord(b, 'anselin')).toBe(FIRE.fires.chariot.word[1]); expect(blazeWord(b, 'anselin')).toBeNull(); expect(blazeWord(b, 'lise')).toBe(FIRE.fires.tonneaux.word[2]);
    expect(blazeLine(b)!.text).toBe(`${FIRE.fires.chariot.told[1]} ${FIRE.fires.tonneaux.toldLost}`); expect(blazeLine(undefined)).toBeNull();
    expect(cleanBlaze(JSON.parse(JSON.stringify(b)))).toEqual(b); expect(cleanBlaze({ turn: 1, chariot: 4, tonneaux: 1, sore: true, said: ['maud', 'lise'] })).toEqual({ turn: 1, tonneaux: 1, sore: true, said: ['lise'] });
    for (const bad of [null, 3, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanBlaze(bad)).toBeNull(); expect(BLAZE.bucket * 2).toBeGreaterThan(BLAZE.start);
  });
});
