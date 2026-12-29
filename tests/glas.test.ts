/** La grande cloche : une question, deux règles. Pendue, elle sonne une fois par nuit au bord de la chute ; rendue, elle retient une part de la dernière vague. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { NightSpec, Ui } from '../src/core/types';
import { createDirector, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { GLAS, sinks } from '../src/foes/specs';
import { CHOICES } from '../src/game/choices';
import { GLAS_FROM, GLAS_SAID, glasLine } from '../src/game/glas';
import { Knell } from '../src/game/knell';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { voicesOf } from '../src/game/veillee';
import { VillageTalk } from '../src/game/village';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

interface Said { text: string; choices?: string[]; onChoice?: (i: number) => void }

describe('la question', () => {
  const town = (won: number) => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), said: Said[] = [], level = flatLevel(400); ctx.level = () => level; p.profile.nightsWon = won;
    const talk = new VillageTalk(ctx, p, { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, () => undefined, () => undefined);
    const pick = (re: RegExp): void => { const d = said.at(-1)!, i = d.choices!.findIndex((c) => re.test(c)); expect(i, String(re)).toBeGreaterThanOrEqual(0); d.onChoice!(i); };
    return { p, store, talk, said, pick };
  };
  it('Lise la pose une fois les cinq nuits tenues, une seule fois, et la réponse reste', () => {
    expect(town(GLAS_FROM - 1).p.asking('lise')).toBeNull();
    for (const a of [0, 1] as const) {
      const t = town(GLAS_FROM), { ask, answers } = CHOICES.glas; t.talk.use('lise'); t.pick(/grande cloche/); expect(t.said.at(-1)!.text).toBe(ask); t.pick(/y réfléchir/); expect(t.p.village.chosen.glas).toBeUndefined();
      t.talk.use('lise'); t.pick(/grande cloche/); t.pick(new RegExp(answers[a].say)); expect(t.said.at(-1)!.text).toBe(answers[a].reply); expect(t.p.asking('lise')).toBeNull(); expect(t.p.choose('glas', a === 0 ? 1 : 0)).toBe(false);
      expect(loadSave(t.store).village.chosen).toEqual({ glas: a }); expect(t.p.tale().at(-1)).toEqual(glasLine(a)); expect(voicesOf({ tale: {}, chosen: { glas: a }, hero: 'oric', vigil: 0 }).find((v) => v.who === 'lise')!.text).toMatch(/cloche/);
    }
    expect(glasLine(undefined)).toBeNull();
  });
  it('une quête de Lise rendue passe d’abord', () => { const t = town(GLAS_FROM); t.p.profile.quests.lise = { step: 2, count: 0, accepted: false }; expect(t.p.asking('lise')).toBe('lise_2'); expect(t.p.choose('lise_2', 0)).toBe(true); expect(t.p.asking('lise')).toBe('glas'); });
});

describe('pendue au village', () => {
  const night = (answer: 0 | 1 | null = 0) => {
    const { ctx, foes } = fakeWorld(), notes: string[] = [], rings: number[] = [], knell = new Knell(ctx, () => answer ?? undefined), hero = ctx.player(), max = ctx.stats().maxHp; ctx.bus.on('village:note', (e) => { notes.push(e.title); }); ctx.bus.on('place:act', (e) => { if (e.what === 'cloche') rings.push(e.k); });
    const near = new FakeFoe(ctx.bus, 2, 2), chief = new FakeFoe(ctx.bus, 4, 4); (chief as { kind: string }).kind = 'sonneur'; foes.push(near, chief); const held: [string, number][] = []; for (const f of [near, chief]) Object.assign(f, { stagger: (s: number) => { held.push([f.kind, s]); } });
    const hit = (hp: number, amount = 9): void => { hero.hp = hp * max; ctx.bus.emit('player:hurt', { amount, from: new THREE.Vector3(), dir: 'left', result: 'hit' }); };
    return { knell, hero, notes, rings, held, hit };
  };
  it('elle sonne une seule fois, au bord de la chute, et arrête tout le monde sauf le chef', () => {
    const n = night(); n.knell.start(true, false); n.hit(0.6); n.hit(GLAS.low + 0.01); n.hit(0.2, 0); expect(n.rings).toEqual([]); n.hit(0.2); expect(n.rings).toEqual([1]); expect(n.held).toEqual([['rodeur', GLAS.hold]]); expect(n.notes).toEqual([GLAS_SAID.up[0]]);
    n.hit(0.1); expect(n.rings).toHaveLength(1); n.knell.start(false, false); n.hit(0.1); expect(n.rings).toHaveLength(1); n.knell.start(true, false); n.hit(0.1); expect(n.rings).toHaveLength(2);
  });
  it('le coup qui tue ne la fait pas sonner, et sans réponse elle se tait', () => {
    const n = night(); n.knell.start(true, false); n.hit(0); n.hero.alive = false; n.hit(0.1); expect(n.rings).toEqual([]); n.hero.alive = true; n.knell.stop(); n.hit(0.1); expect(n.rings).toEqual([]);
    for (const a of [1, null] as const) { const m = night(a); m.knell.start(true, false); m.hit(0.1); expect(m.rings).toEqual([]); }
  });
});

describe('rendue au fond', () => {
  it('la dernière vague d’une nuit, une sur cinq en veille', () => {
    expect([0, 1, 2, 3].filter((i) => sinks(i, 4, false))).toEqual([3]); expect(sinks(0, 1, false)).toBe(false); expect(Array.from({ length: 11 }, (_v, i) => i).filter((i) => sinks(i, 0, true))).toEqual([4, 9]);
  });
  const queued = (spec: NightSpec, wave: number, glas?: 0 | 1): number => {
    const { ctx } = fakeWorld(); ctx.chosen = () => ({ glas }); const d = createDirector(ctx) as unknown as { night: NightSpec; wave: number; queue: unknown[]; launch(n: NightSpec, w: unknown): void };
    d.night = spec; d.wave = wave; d.launch(spec, spec.next ? spec.next(wave) : spec.waves[wave]); return d.queue.length;
  };
  it('un Sourd sur quatre n’y monte pas ; ailleurs, et au défi du jour, rien ne change', () => {
    const n = NIGHTS[2]!, last = n.waves.length - 1, full = queued(n, last); expect(queued(n, last, 1)).toBe(full - Math.floor(full / GLAS.per)); expect(queued(n, last, 0)).toBe(full); expect(queued(n, 0, 1)).toBe(queued(n, 0));
    expect(queued({ ...n, daily: {} } as unknown as NightSpec, last, 1)).toBe(full); const v = queued(VIGIL_SPEC, 4); expect(queued(VIGIL_SPEC, 4, 1)).toBe(v - Math.floor(v / GLAS.per)); expect(queued(VIGIL_SPEC, 3, 1)).toBe(queued(VIGIL_SPEC, 3));
  });
  it('on le dit quand cela arrive, et seulement là', () => {
    const { ctx } = fakeWorld(), notes: string[] = [], k = new Knell(ctx, () => 1); ctx.bus.on('village:note', (e) => { notes.push(e.title); }); k.start(true, false);
    const wave = (index: number, total: number): void => { ctx.bus.emit('wave:start', { index, total, title: '', line: '' }); }; wave(0, 3); wave(1, 3); expect(notes).toEqual([]); wave(2, 3); expect(notes).toEqual([GLAS_SAID.down[0]]); k.start(true, true); wave(4, 0); expect(notes).toHaveLength(2);
  });
});
