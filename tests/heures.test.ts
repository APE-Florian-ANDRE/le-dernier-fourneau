/** Le temps qui passe : journée du village, nuit qui pâlit, bruits propres à chaque lieu et à chaque heure. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ACCENTS, CHIMES, heardAt, PlaceSounds } from '../src/audio/place';
import type { Voices } from '../src/audio/mix/voices';
import type { Level, LevelId } from '../src/core/types';
import { createDirector, createFoes, VIGIL_SPEC } from '../src/foes';
import { NIGHTS } from '../src/foes/nights';
import { HOURS, later, wrap } from '../src/game/hours';
import { cleanSettings, defaultSettings } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { DAWN, LATE, NIGHT } from '../src/world/forge';
import { mixSky, type SkyState } from '../src/world/sky/atmosphere';
import { MOMENTS, momentsAt } from '../src/world/village/hours';
import { fakeWorld, flatLevel } from './aide';

const lum = (hex: number): number => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
/** Lumière reçue par un corps debout : l'astre et le ciel. */
const lit = (s: SkyState): number => s.sunPower * lum(s.sunColor) + s.hemiPower * lum(s.hemiSky);

describe('horloge', () => {
  it('une journée dure quatorze minutes, dix fois moins sur un banc, et passe minuit', () => {
    let h = HOURS.first; for (let i = 0; i < 14 * 60; i++) h = later(h, 1, false); expect(h).toBeCloseTo(HOURS.first, 6);
    expect(later(12, 1, true) - 12).toBeCloseTo((later(12, 1, false) - 12) * HOURS.seated, 6); expect(later(23.99, 1, false)).toBeLessThan(1); expect(wrap(-1)).toBe(23);
  });
  it('réglages : le temps passe et les bruits s’entendent d’origine ; une valeur folle revient à l’origine', () => {
    expect(defaultSettings()).toMatchObject({ hours: true, ambience: 1 }); expect(cleanSettings({ hours: 'x', ambience: 9 })).toMatchObject({ hours: true, ambience: 1 }); expect(cleanSettings({ hours: false, ambience: 0 })).toMatchObject({ hours: false, ambience: 0 });
  });
});

describe('ciel', () => {
  it('les étapes du village se suivent sans saut, minuit compris', () => {
    for (let i = 1; i < MOMENTS.length; i++) expect(MOMENTS[i]!.at).toBeGreaterThan(MOMENTS[i - 1]!.at);
    expect(MOMENTS.at(-1)).toMatchObject({ at: 24, sky: MOMENTS[0]!.sky, fires: MOMENTS[0]!.fires });
    for (let h = 0; h < 48; h += 0.05) { const t = momentsAt(h); expect(t.k).toBeGreaterThanOrEqual(0); expect(t.k).toBeLessThanOrEqual(1); expect(Math.abs(t.fires - momentsAt(h + 0.05).fires)).toBeLessThan(0.05); }
  });
  it('au village, la nuit est plus sombre que le jour, et les feux y comptent davantage', () => {
    const noon = momentsAt(12), night = momentsAt(23); expect(lit(night.a.sky)).toBeLessThan(lit(noon.a.sky) * 0.5); expect(night.fires).toBeGreaterThan(noon.fires); expect(lit(night.a.sky)).toBeGreaterThan(0.8);
  });
  it('sur la terrasse, la lumière ne baisse jamais à mesure que la nuit avance', () => {
    const out: SkyState = { ...NIGHT, sun: [...NIGHT.sun] }; let last = lit(NIGHT);
    for (let k = 0; k <= 1; k += 0.05) { const now = lit(mixSky(NIGHT, LATE, k, out)); expect(now).toBeGreaterThanOrEqual(last - 0.012); last = now; }
    expect(NIGHT.sun).toEqual([-0.45, 0.62, 0.6]); expect(lum(LATE.horizon)).toBeGreaterThan(lum(NIGHT.horizon)); expect(lum(DAWN.horizon)).toBeGreaterThan(lum(LATE.horizon)); expect(LATE.sun[1]).toBeLessThan(NIGHT.sun[1]);
  });
});

describe('avancée de la nuit', () => {
  it('part de zéro, ne recule jamais, et finit à un ; la veille n’atteint pas l’aube', () => {
    const { ctx } = fakeWorld(), foes = createFoes(ctx), d = createDirector(ctx); ctx.foes = () => foes; expect(d.progress).toBe(0); d.start(NIGHTS[0]!); expect(d.progress).toBe(0);
    let last = 0; for (let i = 0; i < 60 * 600 && d.state !== 'done'; i++) { d.update(1 / 20, i / 20); for (const f of [...foes.list]) if (f.alive) f.takeHit({ amount: 1e6, dir: 'up', kind: 'area', source: 'arsenal', point: f.position.clone(), push: new THREE.Vector3() }); expect(d.progress).toBeGreaterThanOrEqual(last); last = d.progress; }
    expect(d.state).toBe('done'); expect(last).toBe(1);
    d.start(VIGIL_SPEC); d.wave = 500; expect(d.progress).toBeLessThan(0.61); d.stop(); expect(d.progress).toBe(0);
  });
});

/** Lieu écouté pendant `s` secondes : tout ce qui s'y joue. */
function listen(id: LevelId, hour: number, s = 400, o: { inside?: number; busy?: boolean; places?: Level['interactables'] } = {}) {
  const heard: { n: string; at: { x: number; y: number; z: number }; bus?: string }[] = []; let seed = 0;
  const voices = { ear: { x: 0, y: 1.7, z: 0 }, range: (a: number, b: number) => a + (b - a) * ((seed = (seed * 0.618 + 0.377) % 1)), play: vi.fn((n: string, p: { at: { x: number; y: number; z: number }; bus?: string }) => { heard.push({ n, at: p.at, bus: p.bus }); return null; }) } as unknown as Voices;
  const place = new PlaceSounds(voices), level = { ...flatLevel(), id, interactables: o.places ?? [] };
  const run = (sec: number, h = hour): void => { for (let i = 0; i < sec * 10; i++) place.update(0.1, level, h, o.inside ?? 0, !!o.busy); };
  run(s); return { heard, names: new Set(heard.map((x) => x.n)), run };
}
describe('bruits du lieu', () => {
  it('corbeaux et chien le jour, chouette et loup la nuit', () => {
    const day = listen('village', 12).names, night = listen('village', 23).names;
    expect(day.has('corbeau') && day.has('chien')).toBe(true); expect(day.has('chouette') || day.has('loup')).toBe(false);
    expect(night.has('chouette') && night.has('loup')).toBe(true); expect(night.has('corbeau')).toBe(false);
    const owl = ACCENTS.village.find((a) => a.name === 'chouette')!; expect([19, 20, 0, 5.5, 6].map((h) => heardAt(owl, h))).toEqual([false, true, true, true, false]);
  });
  it('à la forge, l’eau goutte sous la voûte et la glace craque dehors', () => {
    const hall = listen('forge', 0, 200, { inside: 1 }).names, out = listen('forge', 0, 200).names;
    expect(hall.has('goutte') && !hall.has('glace')).toBe(true); expect(out.has('glace') && !out.has('goutte')).toBe(true); expect(listen('arene', 0).names.has('goutte')).toBe(true);
  });
  it('pendant une vague, le lieu se tait', () => { for (const id of ['forge', 'arene', 'village'] as const) expect(listen(id, 12, 400, { busy: true }).heard).toEqual([]); });
  it('les volets battent aux portes, tout passe par le volume des bruits du lieu', () => {
    const at = new THREE.Vector3(5, 0, 6), l = listen('village', 12, 200, { places: [{ id: 'porte:0', label: '', position: at, radius: 1 }] }).heard;
    const v = l.filter((x) => x.n === 'volet'); expect(v.length).toBeGreaterThan(0); for (const x of v) expect([x.at.x, x.at.z]).toEqual([5, 6]); expect(l.every((x) => x.bus === 'ambience')).toBe(true);
  });
  it('la chapelle sonne quand l’heure passe, jamais quand on la saute', () => {
    const p = listen('village', 11.9, 0.1), rings = (): number => p.heard.filter((x) => x.n === 'heure').length;
    p.run(0.1, 12.01); expect(rings()).toBe(CHIMES[1]![1]); p.run(1, 12.02); expect(rings()).toBe(5); p.run(0.1, 20); expect(rings()).toBe(5); p.run(0.1, 7.01); expect(rings()).toBe(5);
  });
});
describe('retour au village', () => {
  it('au matin d’une nuit tenue, avant le jour d’une nuit perdue ; s’enfuir aussitôt ne change pas l’heure', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, null), end = (won: boolean, kills: number): number => { p.setHour(15); p.startRun('brenna'); p.run.kills = kills; p.endRun(won, 1); return p.village.hour; };
    expect(end(true, 30)).toBe(HOURS.won); expect(end(false, 30)).toBe(HOURS.lost); expect(end(false, 0)).toBe(15);
  });
});
