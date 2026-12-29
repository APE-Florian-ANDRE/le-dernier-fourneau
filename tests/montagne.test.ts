/** La montagne pendant la nuit : elle prévient, elle frappe tout le monde, et elle se tait quand il faut. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GameEvents } from '../src/core/events';
import type { FoeKind, IncomingHit, PlayerSystem } from '../src/core/types';
import { FOG_SIGHT, WIND, type WeatherId } from '../src/core/weather';
import { createFoes } from '../src/foes';
import { BLOW, FALL, Mountain, STONE } from '../src/game/mountain';
import { SKY_ASK, skyLine } from '../src/game/neighbours';
import { modelsOf } from '../src/game/places';
import { FakeFoe, fakeWorld } from './aide';

const DT = 1 / 60;
function night(sky: WeatherId) {
  const { ctx, foes } = fakeWorld(5), hurt: IncomingHit[] = [], seen: { k: string; e: unknown }[] = [];
  const hero = { position: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.6, 0), velocity: new THREE.Vector3(), alive: true, guard: { up: false, dir: 'left', since: 0 }, receiveHit: (h: IncomingHit) => { hurt.push(h); return 'hit'; } } as unknown as PlayerSystem;
  ctx.player = () => hero; ctx.weather = () => sky;
  for (const k of ['telegraph', 'telegraph:cancel', 'place:act', 'air:gust', 'village:note', 'world:clang'] as const) ctx.bus.on(k, (e) => { seen.push({ k, e }); });
  const m = new Mountain(ctx), of = <K extends keyof GameEvents>(k: K): GameEvents[K][] => seen.filter((s) => s.k === k).map((s) => s.e as GameEvents[K]);
  const at = (x: number, z: number, kind: FoeKind = 'rodeur'): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, 1e5); Object.defineProperty(f, 'kind', { value: kind }); foes.push(f); return f; };
  const wave = (index: number): void => { ctx.bus.emit('wave:start', { index, total: 6, title: '', line: '' }); };
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / DT); i++) { m.step(DT); each?.(); } };
  /** Avance jusqu'à ce que cet événement paraisse. */ const until = (k: keyof GameEvents, most = 40): boolean => { const n = of(k).length; for (let i = 0; i < most / DT; i++) { m.step(DT); if (of(k).length > n) return true; } return false; };
  const blocks = (): THREE.Object3D[] => ctx.scene.children.filter((o) => o.visible);
  return { ctx, m, hero, hurt, of, at, wave, run, until, blocks };
}

describe('neige : la corniche lâche', () => {
  it('le cercle prévient, puis le bloc frappe ceux qui y sont restés, héros ou Sourds', () => {
    const w = night('neige'), near = w.at(3.2, 0), far = w.at(20, 0); w.m.start(); w.wave(1); expect(w.until('telegraph')).toBe(true);
    const rings = w.of('telegraph'); expect(rings).toHaveLength(2); expect(rings[0]).toMatchObject({ shape: 'circle', time: FALL.warn, radius: FALL.radius, ownerId: STONE }); expect(FALL.warn).toBeGreaterThanOrEqual(1.8);
    w.run(FALL.warn - FALL.drop - 0.1); expect(w.blocks()).toHaveLength(0); expect(w.hurt).toHaveLength(0);
    w.run(0.3); expect(w.blocks()).toHaveLength(2); const y = w.blocks()[0]!.position.y; w.run(0.1); expect(w.blocks()[0]!.position.y).toBeLessThan(y);
    w.run(0.4); expect(w.hurt).toHaveLength(1); for (const b of w.blocks()) expect(b.position.y).toBeLessThan(0); w.run(FALL.stay); expect(w.blocks()).toHaveLength(0); expect(w.hurt[0]).toMatchObject({ amount: FALL.hero, unblockable: true }); expect(near.hits).toHaveLength(1); expect(near.hits[0]!.source).toBe('arsenal'); expect(far.hits).toHaveLength(0);
    expect(w.of('world:clang')).toHaveLength(2); expect(w.of('village:note')).toHaveLength(1);
  });
  it('sorti du cercle, on ne risque rien, et le Sourd qui suivait prend le bloc', () => {
    const w = night('neige'); w.m.start(); w.wave(1); w.until('telegraph'); w.hero.position.set(FALL.radius + 0.5, 0, 0); const f = w.at(0.4, 0); w.run(FALL.warn + 0.1); expect(w.hurt).toHaveLength(0); expect(f.hits).toHaveLength(1);
  });
  it('ni à la première vague, ni entre deux vagues, ni devant Vorgar ; une annonce coupée ne tombe pas', () => {
    const w = night('neige'); w.m.start(); w.wave(0); expect(w.until('telegraph')).toBe(false); w.wave(2); expect(w.until('telegraph')).toBe(true);
    w.ctx.bus.emit('boss:start', { foe: w.at(5, 5, 'sonneur'), name: 'Vorgar' }); expect(w.of('telegraph:cancel').length).toBeGreaterThan(0); w.run(40); expect(w.hurt).toHaveLength(0); expect(w.blocks()).toHaveLength(0);
    w.m.stop(); w.wave(3); expect(w.until('telegraph')).toBe(false); expect(w.ctx.scene.children).toHaveLength(0);
  });
  it('rien ne tombe sous un toit', () => { const w = night('neige'); w.ctx.level().covered = () => true; w.m.start(); w.wave(1); expect(w.until('telegraph', 90)).toBe(false); });
  it('le bloc est chargé avec chaque arène', () => { for (const id of ['forge', 'neige', 'sape', 'fonte', 'cloche'] as const) expect(modelsOf(id)).toContain('p_bloc'); });
});

describe('vent : la bourrasque', () => {
  const blow = (guard: boolean) => {
    const w = night('vent'), f = w.at(0, 6), big = w.at(0, -6, 'enclume'); w.m.start(); w.wave(1); expect(w.until('air:gust')).toBe(true); expect(w.of('air:gust')[0]).toMatchObject({ strong: true });
    w.run(BLOW.warn - 0.1); expect(w.hero.position.length()).toBe(0); w.hero.guard.up = guard; let top = 0, last = 0;
    w.run(BLOW.time + 0.3, () => { const d = w.hero.position.length(); top = Math.max(top, (d - last) / DT); last = d; }); return { w, f, big, top };
  };
  it('elle siffle d’abord, puis pousse dans le sens de la neige, sans secousse', () => {
    const { w, f, big, top } = blow(false), p = w.hero.position; expect(p.length()).toBeGreaterThan(1.5); expect(p.length()).toBeLessThan(4); expect(p.x / p.length()).toBeCloseTo(WIND.x, 1); expect(top).toBeLessThanOrEqual(BLOW.hero + 0.01);
    expect(f.position.x).toBeGreaterThan(1.5); expect(big.position.x).toBe(0);
  });
  it('la garde tient le héros, pas les Sourds', () => { const { w, f } = blow(true); expect(w.hero.position.length()).toBe(0); expect(f.position.x).toBeGreaterThan(1.5); });
  it('elle ne jette personne dans un trou', () => { const w = night('vent'); w.ctx.level().heightAt = (x) => (x > 0.8 ? -4 : 0); w.m.start(); w.wave(1); w.until('air:gust'); w.run(BLOW.warn + BLOW.time + 0.2); expect(w.hero.position.x).toBeLessThan(0.8); });
});

describe('brume et temps clair', () => {
  it('par la brume, l’arbalétrier ne voit qu’à douze mètres ; les autres ne changent pas', () => {
    const sees = (sky: WeatherId, kind: FoeKind, d: number): boolean => { const { ctx } = fakeWorld(5); ctx.weather = () => sky; ctx.player = () => ({ position: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.6, 0), alive: true, yaw: 0, guard: { up: false } }) as never; const foes = createFoes(ctx); ctx.foes = () => foes; const f = foes.spawn(kind, new THREE.Vector3(0, 0, -d)); for (let i = 0; i < 30; i++) foes.update(DT, i * DT); return (f as unknown as { seesHero: boolean }).seesHero; };
    expect(sees('brume', 'arbaletrier', FOG_SIGHT + 6)).toBe(false); expect(sees('brume', 'arbaletrier', FOG_SIGHT - 2)).toBe(true); expect(sees('clair', 'arbaletrier', FOG_SIGHT + 6)).toBe(true); expect(sees('brume', 'rodeur', FOG_SIGHT + 6)).toBe(true);
  });
  it('par temps clair ou d’origine, elle se tait', () => { for (const sky of ['clair', 'calme'] as const) { const w = night(sky); w.at(2, 0); w.m.start(); w.wave(1); w.run(90); expect(w.of('telegraph').length + w.of('air:gust').length + w.hurt.length).toBe(0); } });
  it('Brémond le dit d’avance, et ne dit rien de l’air d’origine', () => { expect(skyLine('calme')).toBeNull(); const l = (['neige', 'vent', 'brume', 'clair'] as const).map(skyLine); expect(new Set(l).size).toBe(4); expect(l[2]).toContain(String(FOG_SIGHT)); expect(SKY_ASK).not.toMatch(/[—']/); });
});
