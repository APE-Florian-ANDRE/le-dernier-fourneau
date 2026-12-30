/** Vorgar à genoux : frappé, laissé libre, ou appelé pour sonner la relève. Une seule fois, et les nuits suivantes s'en souviennent. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { BellRule, NightSpec, WaveSpec } from '../src/core/types';
import { createDirector, createFoes } from '../src/foes';
import { BELL, KNEEL } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { cleanKneel, KNEEL_SAID } from '../src/game/genou';
import { createGameProgress } from '../src/game/progress';
import { cleanTale, taleLines } from '../src/game/tale';
import { voicesOf } from '../src/game/veillee';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, ENDS: readonly BellRule[] = ['abattu', 'parti', 'sonne'];
const WAVE: WaveSpec = { title: 'v', line: 'l', gates: ['col'], groups: [{ kind: 'piocheur', count: 14, delay: 0 }] };
function scene(o: { waves?: WaveSpec[]; allow?: boolean; bell?: BellRule; spec?: Partial<NightSpec> } = {}) {
  const w = fakeWorld(), { ctx } = w, level = flatLevel(60); level.gates = { col: [new THREE.Vector3(0, 0, -20)], galerie: [], corniche: [] }; ctx.level = () => level; ctx.kneels = () => o.allow ?? true; ctx.bell = () => o.bell ?? null;
  const foes = createFoes(ctx), hero = { ...ctx.player(), alive: true, position: new THREE.Vector3(), velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.65, 0), receiveHit: () => 'hit' } as unknown as ReturnType<typeof ctx.player>; ctx.foes = () => foes; ctx.player = () => hero;
  const said: string[] = [], deaths: string[] = [], dawn = vi.fn(), d = createDirector(ctx); ctx.bus.on('night:kneel', (e) => { said.push(e.state); }); ctx.bus.on('foe:death', (e) => { deaths.push(e.foe.kind); }); ctx.bus.on('night:dawn', dawn);
  d.start({ index: 5, name: 'n', intro: '', place: 'cloche', hardness: 1, waves: o.waves ?? [], boss: 'sonneur', ...o.spec } as never); let t = 0;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s / DT); i++) { t += DT; d.update(DT, t); foes.update(DT, t); } }, until = (ok: () => boolean): void => { for (let i = 0; i < 12000; i++) { if (ok()) return; run(DT); } throw new Error('rien'); };
  const chief = (): FoeUnit => { until(() => d.state === 'boss'); run(4); return foes.list.find((f) => f.kind === 'sonneur') as FoeUnit; };
  const hit = (f: FoeUnit, amount: number, source: 'hero' | 'arsenal' = 'hero'): number => f.takeHit({ amount, dir: 'left', kind: 'light', source, point: f.position.clone(), push: new THREE.Vector3() });
  return { ctx, d, foes, said, deaths, dawn, run, until, chief, hit };
}

describe('la scène', () => {
  it('le coup qui devait l’abattre le met à genoux ; les siens s’en vont, et un coup déjà parti ne l’atteint pas', () => {
    const s = scene(), v = s.chief(), other = s.foes.spawn('rodeur', new THREE.Vector3(4, 0, -4), 1) as FoeUnit; s.hit(v, 1e6); expect([v.alive, v.kneels, v.hp]).toEqual([true, true, 1]); expect(s.said).toEqual(['offre']); expect(other.state).toBe('rout');
    expect(s.hit(v, 50)).toBe(0); s.run(KNEEL.grace + 0.2); expect(s.hit(v, 50, 'arsenal')).toBe(0); expect(s.hit(v, 0)).toBe(0); expect(v.alive).toBe(true); expect(s.dawn).not.toHaveBeenCalled();
    const p = v.position.clone(); s.run(3); expect(v.position.distanceTo(p)).toBeLessThan(0.3); expect(s.said).toEqual(['offre']);
  });
  it('le frapper l’achève, et la nuit est gagnée', () => { const s = scene(), v = s.chief(); s.hit(v, 1e6); s.run(2); s.hit(v, 9); expect(v.alive).toBe(false); expect(s.said).toEqual(['offre', 'abattu']); expect(s.deaths).toContain('sonneur'); s.until(() => s.dawn.mock.calls.length > 0); expect(s.d.toll()).toBe(false); });
  it('attendre le laisse repartir à pied par la porte, sans mort, et la nuit est gagnée', () => {
    const s = scene(), v = s.chief(); s.hit(v, 1e6); s.run(KNEEL.wait + 0.2); expect(s.said).toEqual(['offre', 'parti']); const z = v.position.z; s.run(3); expect(v.alive).toBe(true); expect(v.position.z).toBeLessThan(z - 0.5); s.until(() => s.dawn.mock.calls.length > 0); s.until(() => !v.alive); expect(s.deaths).not.toContain('sonneur');
  });
  it('l’appeler lui fait sonner trois coups, puis il se couche', () => {
    const s = scene(), v = s.chief(); expect(s.d.toll()).toBe(false); s.hit(v, 1e6); s.run(2); expect(s.d.toll()).toBe(true); expect(s.d.toll()).toBe(false); expect(s.hit(v, 99)).toBe(0); s.run(KNEEL.toll + 0.1); expect(s.said).toEqual(['offre', 'appel', 'sonne']); expect(v.alive).toBe(false); s.until(() => s.dawn.mock.calls.length > 0);
  });
  it('quand l’histoire est déjà dite, il tombe comme avant ; un feu aussi peut le faire plier', () => {
    const a = scene({ allow: false }), v = a.chief(); a.hit(v, 1e6); expect(v.alive).toBe(false); expect(a.said).toEqual([]);
    const b = scene(), u = b.chief(); u.hp = 1.5; u.burn = 3; b.until(() => b.said.length > 0); expect(b.said).toEqual(['offre']); expect(u.burn).toBeLessThanOrEqual(0);
  });
});

describe('ce qui en reste', () => {
  it('les vagues suivent ce qu’il est devenu', () => {
    const size = (bell?: BellRule) => { const s = scene({ waves: [WAVE, WAVE], ...(bell && { bell }) }); s.until(() => s.d.state === 'wave'); const q = (s.d as unknown as { queue: { at: number }[] }).queue; return { n: q.length, last: q.at(-1)!.at }; }, plain = size();
    expect(plain.n).toBe(14); expect(size('abattu').n).toBe(14 + 2); expect(size('parti').n).toBe(14 * BELL.parti.first); const quick = size('sonne'); expect(quick.n).toBe(14); expect(quick.last).toBeCloseTo(plain.last * BELL.sonne.pace);
    const day = scene({ waves: [WAVE], bell: 'parti', spec: { daily: true } as never }); day.until(() => day.d.state === 'wave'); expect((day.d as unknown as { queue: unknown[] }).queue).toHaveLength(14);
  });
  it('sa mort à genoux n’est pas celle de l’homme aux mains vides', () => {
    const go = (kind: 'sonneur' | 'piocheur') => { const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); const foe = new FakeFoe(ctx.bus, 0, -2, 1, kind); Object.assign(foe, { mild: true }); ctx.bus.emit('foe:death', { foe, point: foe.position }); return p.village.tale.doux; };
    expect(go('sonneur')).toBeUndefined(); expect(go('piocheur')?.step).toBe('abattu');
  });
  it('une seule fois par partie ; l’histoire le garde, la veillée le raconte', () => {
    for (const did of ENDS) {
      const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), notes: string[] = []; p.setHero('oric'); expect(p.kneels).toBe(false); ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.startRun('oric'); expect([p.kneels, p.bell]).toEqual([true, null]);
      ctx.bus.emit('night:kneel', { state: 'offre', foe: null as never }); expect(p.village.tale.genou).toBeUndefined(); ctx.bus.emit('night:kneel', { state: did, foe: null as never }); expect([p.kneels, p.bell]).toEqual([false, did]); expect(notes).toEqual([KNEEL_SAID.offre[0], KNEEL_SAID[did][0]]); p.endRun(true, 5); expect(p.bell).toBeNull();
      const t = cleanTale({ genou: { did, x: 1 } }); expect(t.genou).toEqual({ did }); expect(taleLines(t, 0, 'oric').some((l) => l.title === 'Vorgar à genoux')).toBe(true);
      expect(voicesOf({ tale: t, chosen: {}, hero: 'oric', vigil: 0 }).find((v) => v.who === 'bremond')!.text).toContain('La nuit du Sonneur');
    }
    for (const v of [null, 3, {}, { did: 'toString' }]) expect(cleanKneel(v)).toBeNull(); for (const said of Object.values(KNEEL_SAID)) for (const x of said) expect(x).not.toMatch(/[\d—–']/);
  });
});
