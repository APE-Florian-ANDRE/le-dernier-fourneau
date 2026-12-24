/** Arène vue et entendue : bandeau du duel, sons, effets. Et les marques des Sourds : plaque brisée, murs. */
import { Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Kit } from '../src/audio/cues/kit';
import { duelCues } from '../src/audio/cues/duel';
import { foeCues } from '../src/audio/cues/foes';
import { mulberry32 } from '../src/core/math';
import type { Progress } from '../src/core/types';
import { createFoes } from '../src/foes';
import { Bolts } from '../src/foes/bolts';
import type { FoeUnit } from '../src/foes/unit';
import { PIT } from '../src/audio/sfx/pit';
import { Arsenal } from '../src/game/arsenal';
import { FakeFoe, fakeWorld, makeRun, MemoryStore } from './aide';
import { fakeDocument, type El } from './fauxdom';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

async function stage(ping = 0) {
  vi.resetModules();
  vi.stubGlobal('window', Object.assign(new EventTarget(), { innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: true }), localStorage: new MemoryStore() }));
  vi.stubGlobal('document', Object.assign(fakeDocument(), { documentElement: {} })); vi.stubGlobal('getComputedStyle', () => ({ fontSize: '18px' }));
  const w = fakeWorld(), { ctx } = w, place = { ...ctx.level() }; ctx.level = () => place;
  Object.assign(ctx.player(), { eye: new Vector3(0, 1.7, 0), guard: { up: false, dir: 'up', since: 0 }, skill: { cooldown: 0, active: 0 }, draw: 0, exhausted: false }); ctx.camera.updateProjectionMatrix();
  const progress = { run: { level: 1, xp: 0, xpNext: 4, weapons: [], gifts: [] }, profile: { gold: 0, shards: 0, seenGuide: true }, quests: () => [], save: () => undefined } as unknown as Progress;
  const { Hud } = await import('../src/ui/hud'), hud = new Hud(ctx, progress, () => undefined, () => ping), el = hud.el as unknown as El;
  return { ...w, place, hud, el, q: (s: string): El => el.querySelector(s)!, go: (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) hud.update(1 / 60); } };
}

describe('bandeau du duel', () => {
  it('vies, manches, temps et liaison ; rien hors de l’arène', async () => {
    const w = await stage(212), { bus } = w.ctx, { foes, hud, q, go, el } = w, pips = (s: string): number => q(s).querySelectorAll('i').filter((i) => i.classes.includes('on')).length;
    hud.setPlace('arene'); go(0.1); expect(el.classes).toContain('is-duel'); expect(q('.duel').classes).not.toContain('on');
    const rival = new FakeFoe(bus, 0, -3, 200); foes.push(rival);
    bus.emit('duel:start', { rival: 'Iselin', mode: 'ligne' }); bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); go(3);
    expect(q('.duel').classes).toContain('on'); expect(q('.du-side.foe').textContent).toContain('Iselin'); expect(q('.du-t').textContent).toBe('90'); expect(q('.du-l').textContent).toBe('212 ms'); expect(q('.du-l').classes).toContain('slow');
    bus.emit('duel:go', {}); rival.hp = 50; go(10.01); expect(q('.du-t').textContent).toBe('80'); expect(q('.du-side.foe').querySelector('.fill')!.style['transform']).toBe('scaleX(0.25)');
    bus.emit('duel:net', { state: 'coupe' }); go(5); expect(q('.du-t').textContent).toBe('80'); expect(q('.du-l').textContent).toBe('Liaison coupée'); bus.emit('duel:net', { state: 'duel' });
    bus.emit('duel:end', { winner: 'me', final: false, score: [1, 0] }); go(4); expect(q('.du-t').textContent).toBe('80'); expect([pips('.du-side.me'), pips('.du-side.foe')]).toEqual([1, 0]);
    bus.emit('duel:round', { round: 2, score: [1, 0], in: 3 }); go(0.1); expect(q('.du-t').textContent).toBe('90');
    foes.length = 0; go(0.1); hud.setPlace('village'); go(0.1); expect(el.classes).not.toContain('is-duel'); expect(q('.duel').classes).not.toContain('on');
  });
});

describe('marques des Sourds', () => {
  it('la plaque brisée emporte l’étiquette, un mur cache la marque', async () => {
    const w = await stage(), f = Object.assign(new FakeFoe(w.ctx.bus, 0, -4), { elite: 'cuirasse', plated: true }), shown = (): boolean => w.el.querySelectorAll('.mark-f').some((m) => m.style['opacity'] === '1');
    w.ctx.camera.position.set(0, 1.7, 0); w.foes.push(f); w.hud.setPlace('forge'); w.go(0.3); expect(shown()).toBe(true);
    w.place.lineOfSight = () => false; w.go(0.3); expect(shown()).toBe(false);
    w.place.lineOfSight = () => true; w.go(0.3); expect(shown()).toBe(true);
    f.plated = false; w.go(0.05); expect(shown()).toBe(false);
  });
});

describe('sons de l’arène', () => {
  const cues = () => {
    vi.stubGlobal('document', { querySelector: () => null });
    const w = fakeWorld(), heard: string[] = [], place = { ...w.ctx.level(), id: 'arene' as const }; w.ctx.level = () => place;
    const kit = { ctx: w.ctx, voices: { play: (n: string) => { heard.push(n); return { done: false }; }, stop: (v: { done: boolean }) => { v.done = true; }, chance: () => true, range: (a: number) => a, distance: () => 5 }, mix: { duck: () => undefined, hush: () => undefined, lift: () => undefined, ac: { currentTime: 0 } }, later: { add: () => undefined, cancel: () => undefined, clear: () => undefined } } as unknown as Kit;
    return { ...w, kit, heard, take: (): string[] => heard.splice(0) };
  };
  it('gong, compte, public et issue ; le serment a le sien', () => {
    const w = cues(), { bus } = w.ctx, c = duelCues(w.kit), go = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) c.update(1 / 60); };
    go(1); expect(w.take()).toEqual([]); bus.emit('duel:start', { rival: 'R', mode: 'defi' }); go(0.1); expect(w.take()).toEqual(['gong', 'rumeur']);
    bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); go(3); expect(w.take()).toEqual(['marteau_enclume', 'marteau_enclume', 'marteau_enclume']);
    bus.emit('duel:go', {}); expect(w.take()).toEqual(['gong', 'clameur']); bus.emit('duel:end', { winner: 'rival', final: false, score: [0, 1] }); expect(w.take()).toEqual(['gong', 'soupir']);
    bus.emit('duel:end', { winner: 'me', final: true, score: [2, 1] }); expect(w.take()).toEqual(['victoire', 'clameur']); bus.emit('duel:end', { winner: 'rival', final: true, score: [1, 2] }); expect(w.take()).toEqual(['defaite', 'soupir']);
    bus.emit('oath:set', { id: 'hate', rank: 1 }); expect(w.take()).toEqual(['serment']); c.dispose();
  });
  it('un duelliste crie comme un humain', () => {
    const w = cues(); foeCues(w.kit); const f = Object.assign(new FakeFoe(w.ctx.bus, 0, -2), { duelist: 'oric' as const }), g = new FakeFoe(w.ctx.bus, 0, -2);
    w.ctx.bus.emit('foe:death', { foe: f, point: f.position }); expect(w.take()).toContain('agonie'); w.ctx.bus.emit('foe:death', { foe: g, point: g.position }); expect(w.take()).toContain('sourd_mort');
  });
  it('chaque recette rend un son franc, sans valeur folle', () => {
    for (const [name, r] of Object.entries(PIT)) for (let v = 0; v < r.n; v++) {
      const d = r.make(r.sr ?? 44100, mulberry32(9 + v), v); let peak = 0, sum = 0; for (const x of d) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
      expect(Number.isFinite(sum), name).toBe(true); expect(peak, name).toBeGreaterThan(0.6); expect(peak, name).toBeLessThan(1.05); expect(Math.sqrt(sum / d.length), name).toBeGreaterThan(0.02);
    }
  });
});

describe('Cor de brume', () => {
  it('terrifie vraiment un Sourd : il lâche tout et s’éloigne', () => {
    for (const unique of [undefined, 'cor_des_profondeurs'] as const) {
      const w = fakeWorld(), { ctx } = w; Object.assign(ctx.player(), { eye: new Vector3(0, 1.7, 0), receiveHit: () => 'hit' });
      const foes = createFoes(ctx); ctx.foes = () => foes;
      const all = [1.5, -1.5].map((x) => foes.spawn('piocheur', new Vector3(x, 0, 0), 50)), a = new Arsenal(ctx, makeRun({ weapons: [{ id: 'cor_de_brume', level: 5, cooldown01: 0, ...(unique ? { unique } : {}) }] })); let t = 0;
      // Le cor sonne à la deuxième seconde ; les Sourds, eux, attendent.
      for (let i = 0; i < 118; i++) a.update(1 / 60, (t += 1 / 60));
      for (let i = 0; i < 90; i++) { a.update(1 / 60, (t += 1 / 60)); foes.update(1 / 60, t); }
      for (const f of all) { expect((f as unknown as { state: string }).state).toBe('fear'); expect(f.position.length()).toBeGreaterThan(3); }
      foes.clear(); a.dispose();
    }
  });
});

describe('Ronde de fer', () => {
  it('arrête un vrai carreau avant qu’il touche le héros', () => {
    for (const unique of [undefined, 'ronde_de_fer'] as const) {
      const w = fakeWorld(), { ctx } = w, receiveHit = vi.fn(() => 'hit'); Object.assign(ctx.player(), { eye: new Vector3(0, 1.7, 0), receiveHit });
      const a = new Arsenal(ctx, makeRun({ weapons: [{ id: 'chaines', level: 5, cooldown01: 0, ...(unique ? { unique } : {}) }] })), bolts = new Bolts(ctx); w.foes.push(new FakeFoe(ctx.bus, 1.6, 0)); let t = 0;
      const go = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { t += 1 / 60; bolts.update(1 / 60); a.update(1 / 60, t); } };
      go(1.5); bolts.fire(new Vector3(0, 1.4, -12), new Vector3(0, 0, 1), { id: 1 } as FoeUnit, 10); go(2); expect(receiveHit).toHaveBeenCalledTimes(unique ? 0 : 1); a.dispose();
    }
  });
});
