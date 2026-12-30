/** Le temps qu'il fait : tirage, lisibilité par tous les temps, bruits, et silences avant les annonces. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PlaceSounds } from '../src/audio/place';
import type { Voices } from '../src/audio/mix/voices';
import type { Ctx, LevelId } from '../src/core/types';
import { turns, WEATHER, weatherAt, weatherOf, type WeatherId } from '../src/core/weather';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { PACE } from '../src/foes/director';
import { cleanSettings } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import type { Mountains } from '../src/world/build/terrain';
import { DAWN, LATE, NIGHT } from '../src/world/forge';
import { QUALITY } from '../src/world/quality';
import { Atmosphere, AURORA, type SkyState } from '../src/world/sky/atmosphere';
import { Weather } from '../src/world/sky/weather';
import { MOMENTS } from '../src/world/village/hours';
import { fakeWorld, flatLevel } from './aide';

const ALL = Object.keys(WEATHER) as WeatherId[];
describe('tirage', () => {
  it('les quatre temps passent à chaque tour, jamais deux fois de suite le même', () => {
    const l = Array.from({ length: 400 }, (_, i) => weatherAt(i));
    for (let b = 0; b < 100; b++) expect(new Set(l.slice(b * 4, b * 4 + 4)).size).toBe(4);
    for (let i = 1; i < l.length; i++) expect(l[i]).not.toBe(l[i - 1]); expect(l).not.toContain('calme'); expect(new Set(Array.from({ length: 25 }, (_, b) => l.slice(b * 4, b * 4 + 4).join())).size).toBeGreaterThan(6);
  });
  it('le défi du jour donne le même temps à tous, et pas toujours le même', () => { expect(weatherOf(7)).toBe(weatherOf(7)); expect(new Set(Array.from({ length: 60 }, (_, i) => weatherOf(i + 1))).size).toBe(4); });
  it('il tourne à 6 h, à 18 h et après une vraie nuit, pas quand on s’enfuit', () => {
    expect([turns(5.9, 6), turns(17, 18.1), turns(6, 6.1), turns(23.9, 0.1)]).toEqual([true, true, false, false]);
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, null); p.setHour(10); const n = p.village.sky; p.setHour(12); expect(p.village.sky).toBe(n); p.setHour(18.01); expect(p.village.sky).toBe(n + 1);
    p.startRun('brenna'); p.endRun(false, 1); expect(p.village.sky).toBe(n + 1); p.startRun('brenna'); p.run.kills = 40; p.endRun(true, 1); expect(p.village.sky).toBe(n + 2);
  });
  it('réglage gardé, valeur folle ignorée', () => { expect(cleanSettings({ weather: false }).weather).toBe(false); expect(cleanSettings({ weather: 3 }).weather).toBe(true); });
});

const shine = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
function sky(a: SkyState, b: SkyState): { at: Atmosphere; ctx: Ctx; light(): number; fog(): number } {
  const { ctx } = fakeWorld(), v = (): { value: unknown } => ({ value: new THREE.Color() }), mat = { uniforms: { uSun: { value: new THREE.Vector3() }, uSunCol: v(), uSky: v(), uHaze: v() }, dispose: () => undefined };
  const at = new Atmosphere(ctx, a, b, QUALITY.low, { mesh: new THREE.Object3D(), mat } as unknown as Mountains), hemi = at.group.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  return { at, ctx, light: () => at.sun.intensity * shine(at.sun.color) + hemi.intensity * shine(hemi.color), fog: () => at.haze.density };
}
describe('lisibilité', () => {
  it('par tous les temps et à toute heure, un corps reçoit autant de lumière', () => {
    for (const [a, b] of [[NIGHT, DAWN], [LATE, DAWN], ...MOMENTS.slice(1).map((m, i) => [MOMENTS[i]!.sky, m.sky])] as [SkyState, SkyState][]) for (const k of [0, 0.3, 0.7, 1]) {
      const s = sky(a, b); s.at.set(k); const base = s.light(); for (const id of ALL) { s.at.tune(WEATHER[id]); expect(s.light(), id).toBeCloseTo(base, 5); }
      s.at.tune(WEATHER.calme); expect(s.light()).toBeCloseTo(base, 6); s.at.dispose();
    }
  });
  it('sur la terrasse, un Sourd à 15 m garde 85 % de son contraste, la moitié à l’autre bout', () => {
    // La tourmente ne tombe que sur le chemin (`Game.sky`) : on ne s'y bat pas une nuit.
    for (const state of [NIGHT, LATE]) for (const id of ALL.filter((w) => w !== 'tourmente')) { const s = sky(state, DAWN); s.at.tune(WEATHER[id]); const seen = (d: number): number => Math.exp(-((s.fog() * d) ** 2)); expect(seen(15), id).toBeGreaterThan(0.85); expect(seen(37), id).toBeGreaterThan(0.5); s.at.dispose(); }
  });
  it('les aurores : par nuit claire seulement, et plus rien au jour', () => {
    const glow = (state: SkyState, id: WeatherId, k = 0): number => { const s = sky(state, DAWN); s.at.set(k); s.at.tune(WEATHER[id]); const m = (s.at.group.getObjectByName('ciel') as THREE.Mesh).material as THREE.ShaderMaterial, n = m.uniforms.uAurora!.value as number; s.at.dispose(); return n; };
    expect(glow(NIGHT, 'clair')).toBeCloseTo(AURORA); for (const id of ALL) if (id !== 'clair') expect(glow(NIGHT, id), id).toBe(0);
    expect(glow(LATE, 'clair')).toBe(0); expect(glow(NIGHT, 'clair', 1)).toBe(0); expect(glow(MOMENTS[0]!.sky, 'clair') === 0 || MOMENTS[0]!.sky.stars > 0.3).toBe(true);
  });
  it('les flocons suivent le vent sans jamais sauter, et leur nombre suit le temps', () => {
    const w = new Weather(100, 4, 30, new THREE.Vector4(), new THREE.Texture(), { snow: 0.3, mist: 0.2 }), scene = new THREE.Scene(), pts = w.group.children[0] as THREE.Points, u = (pts.material as THREE.ShaderMaterial).uniforms;
    w.update(500, scene, WEATHER.calme); expect(pts.geometry.drawRange.count).toBe(100); const x = (): number => (u.uDrift!.value as THREE.Vector2).x; let last = x();
    for (let i = 1; i < 60; i++) { w.update(500 + i / 60, scene, i < 30 ? WEATHER.calme : WEATHER.vent); expect(x() - last).toBeLessThan(0.1); last = x(); }
    w.update(900, scene, WEATHER.neige); expect(x() - last).toBeLessThan(0.1); expect(pts.geometry.drawRange.count).toBe(240); expect(pts.geometry.getAttribute('position').count).toBeGreaterThanOrEqual(240);
  });
});

describe('bruits et silences', () => {
  const names = (id: LevelId, weather: WeatherId): Map<string, number> => {
    let seed = 0; const heard = new Map<string, number>();
    const voices = { ear: { x: 0, y: 0, z: 0 }, range: (a: number, b: number) => a + (b - a) * ((seed = (seed * 0.618 + 0.377) % 1)), play: vi.fn((n: string) => { heard.set(n, (heard.get(n) ?? 0) + 1); return null; }) } as unknown as Voices;
    const p = new PlaceSounds(voices), level = { ...flatLevel(), id }; for (let i = 0; i < 6000; i++) p.update(0.1, level, 12, 0, false, WEATHER[weather]); return heard;
  };
  it('par grand vent les bêtes se terrent et les volets battent davantage', () => {
    const calm = names('village', 'calme'), storm = names('village', 'vent'); expect(calm.has('corbeau') && calm.has('chien')).toBe(true); expect(storm.has('corbeau') || storm.has('chien')).toBe(false);
    expect(storm.get('volet')!).toBeGreaterThan(calm.get('volet')! * 1.3); expect(names('village', 'neige').has('chien')).toBe(false);
  });
  it('la montagne se tait deux secondes avant l’annonce, plus tôt avant Vorgar, sans rien décaler', () => {
    const { ctx } = fakeWorld(), foes = createFoes(ctx), d = createDirector(ctx), log: [string, number][] = []; ctx.foes = () => foes; let t = 0;
    ctx.bus.on('wave:hush', (e) => log.push([e.boss ? 'silence chef' : 'silence', t])); ctx.bus.on('wave:warn', () => log.push(['annonce', t])); ctx.bus.on('wave:start', () => log.push(['vague', t])); ctx.bus.on('boss:start', () => log.push(['chef', t]));
    const until = (n: string): void => { for (let i = 0; i < 1500 && log.at(-1)?.[0] !== n; i++) { d.update(1 / 60); t += 1 / 60; } };
    d.start({ ...NIGHTS[4]!, waves: NIGHTS[4]!.waves.slice(0, 1) }); until('vague'); expect(log.map((x) => x[0])).toEqual(['silence', 'annonce', 'vague']);
    expect(log[1]![1] - log[0]![1]).toBeCloseTo(PACE.hush, 1); expect(log[1]![1]).toBeCloseTo(PACE.opening - PACE.warn, 1); expect(log[2]![1]).toBeCloseTo(PACE.opening, 1);
    log.length = 0; t = 0; d.start({ ...NIGHTS[4]!, waves: [] }); until('chef'); expect(log.map((x) => x[0])).toEqual(['silence chef', 'annonce', 'chef']); expect(log[2]![1]).toBeCloseTo(PACE.opening, 1);
    // Vague appelée : la cloche tombe tout de suite, et le silence l'accompagne.
    log.length = 0; t = 0; d.start(NIGHTS[0]!); expect(d.hasten()).toBe(true); until('vague'); expect(log.map((x) => x[0]).sort()).toEqual(['annonce', 'silence', 'vague']);
  });
});
