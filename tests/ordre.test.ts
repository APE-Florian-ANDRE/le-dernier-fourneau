/** L'arme à l'ordre : l'arme la plus nourrie s'offre, attend un geste, et ne part qu'à ce geste. */
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { OrderId, RunState, Signal } from '../src/core/types';
import { Arsenal } from '../src/game/arsenal';
import { HERO_IDS } from '../src/game/balance';
import { drawCards, makeCard } from '../src/game/cards';
import { cleared } from '../src/game/hivers';
import { cleanOrders, feed, HEARD, offeredOrder, ORDER_IDS, setOrder, SIGNAL_IDS, wornOrder } from '../src/game/ordre';
import { marksOn } from '../src/game/portrait';
import { createGameProgress } from '../src/game/progress';
import { FakeFoe, fakeWorld, makeRun, MemoryStore } from './aide';

const arms = (...l: [OrderId, number][]): RunState['weapons'] => [{ id: 'arme_heros', level: 5, cooldown01: 0 }, ...l.map(([id, level]) => ({ id, level, cooldown01: 0 }))];
/** Un arsenal d'une seule arme, à l'ordre, au milieu d'un groupe serré. */
function field(id: OrderId, by: Signal, level = 1) {
  const w = fakeWorld(), fired = vi.fn(), { bus } = w.ctx; bus.on('arsenal:fire', fired); for (const [x, z] of [[1.6, 0], [-1.7, 0.4], [0.3, 2]] as const) w.foes.push(new FakeFoe(bus, x, z));
  const a = new Arsenal(w.ctx, makeRun({ weapons: [{ id, level, cooldown01: 0 }], ordre: { id, by } })); let time = 0;
  const signals: Record<Signal, () => void> = {
    parade: () => bus.emit('player:hurt', { amount: 0, from: new Vector3(), dir: 'up', result: 'parried' }), esquive: () => bus.emit('player:dodge', { way: 'cote' }),
    mort: () => bus.emit('foe:hit', { foe: w.foes[0]!, amount: 9, point: new Vector3(), push: new Vector3(), dir: 'up', kind: 'light', crit: false, killed: true, source: 'hero' }),
  };
  return { ...w, a, fired, signals, go: (s: number): void => { for (let i = 0; i < s * 60; i++) { time += 1 / 60; a.update(1 / 60, time); } } };
}

describe('se faire obéir', () => {
  it('l’arme la plus nourrie s’offre après quelques nuits ; elle garde le signal qu’on lui donne', () => {
    const p = { ordres: {} } as Parameters<typeof feed>[0]; expect(setOrder(p, 'oric', 'javelots', 'mort')).toBe(false); expect(feed(p, 'oric', arms(['javelots', 4], ['chaines', 2]))).toBeNull(); expect(offeredOrder(p, 'oric')).toBeNull();
    feed(p, 'oric', arms(['javelots', 5])); expect(feed(p, 'oric', arms(['javelots', 5]))).toBeNull(); expect(feed(p, 'oric', arms(['javelots', 5]))).toBe('javelots'); expect(offeredOrder(p, 'oric')).toBe('javelots'); expect(offeredOrder(p, 'ilse')).toBeNull();
    expect(setOrder(p, 'oric', 'javelots')).toBe(false); expect(setOrder(p, 'oric', 'chaines', 'mort')).toBe(false); expect(wornOrder(p, 'oric')).toBeNull();
    expect(setOrder(p, 'oric', 'javelots', 'mort')).toBe(true); expect(setOrder(p, 'oric', 'javelots', 'mort')).toBe(false); expect(setOrder(p, 'oric', 'javelots', 'parade')).toBe(true); expect(wornOrder(p, 'oric')).toEqual({ id: 'javelots', by: 'parade' });
    expect(setOrder(p, 'oric', null)).toBe(true); expect(setOrder(p, 'oric', null)).toBe(false); expect(wornOrder(p, 'oric')).toBeNull(); expect(p.ordres.oric).not.toHaveProperty('by');
  });
  it('une sauvegarde abîmée se nettoie : pas d’arme sans signal, ni de signal sans arme', () => {
    const n = { javelots: 30 }; expect(cleanOrders({ oric: { n, on: 'javelots', by: 'mort' } }, HERO_IDS)).toEqual({ oric: { n, on: 'javelots', by: 'mort' } });
    for (const bad of [{ n, on: 'javelots' }, { n, on: 'javelots', by: 'rire' }, { n, by: 'mort' }, { n, on: 'arme_heros', by: 'mort' }]) expect(cleanOrders({ oric: bad }, HERO_IDS)).toEqual({ oric: { n } });
    for (const bad of [null, 3, { oric: 3 }, { oric: { on: 'javelots', by: 'mort' } }]) expect(cleanOrders(bad, HERO_IDS)).toEqual({});
  });
});

describe('au combat', () => {
  for (const id of ORDER_IDS) for (const by of SIGNAL_IDS) it(`${id}, ${by} : muette sans le geste, une salve par geste`, () => {
    const f = field(id, by); f.go(6); expect(f.fired).not.toHaveBeenCalled(); for (const s of SIGNAL_IDS) if (s !== by) f.signals[s](); f.go(1); expect(f.fired).not.toHaveBeenCalled();
    f.signals[by](); f.go(0.1); expect(f.fired).toHaveBeenCalled(); const n = f.fired.mock.calls.length; f.go(14); expect(f.fired).toHaveBeenCalledTimes(n); f.signals[by](); f.go(0.1); expect(f.fired.mock.calls.length).toBeGreaterThan(n); f.a.dispose();
  });
  it('un geste reste entendu un moment, puis s’oublie ; une arme sans ordre part toujours seule', () => {
    const late = field('chaines', 'parade'), away = late.foes.splice(0); late.go(2); late.signals.parade(); late.go(HEARD - 1); late.foes.push(...away); late.go(0.1); expect(late.fired).toHaveBeenCalledTimes(1);
    const lost = field('chaines', 'parade'), gone = lost.foes.splice(0); lost.go(2); lost.signals.parade(); lost.go(HEARD + 0.2); lost.foes.push(...gone); lost.go(1); expect(lost.fired).not.toHaveBeenCalled();
    const w = fakeWorld(), shot = vi.fn(); w.ctx.bus.on('arsenal:fire', shot); w.foes.push(new FakeFoe(w.ctx.bus, 1.6, 0)); const a = new Arsenal(w.ctx, makeRun({ weapons: arms(['javelots', 1], ['chaines', 1]), ordre: { id: 'chaines', by: 'mort' } }));
    for (let i = 0; i < 300; i++) a.update(1 / 60, i / 60); expect(new Set(shot.mock.calls.map(([e]) => (e as { id: string }).id))).toEqual(new Set(['javelots'])); a.dispose();
  });
  it('une fois l’arsenal rendu, plus aucun geste ne l’atteint', () => { const f = field('carreaux', 'mort'); f.a.dispose(); f.signals.mort(); f.go(1); expect(f.fired).not.toHaveBeenCalled(); });
});

describe('dans la nuit', () => {
  it('elle se présente dès la première main, et sa carte rappelle le geste', () => {
    for (const id of ORDER_IDS) for (let k = 0; k < 20; k++) { const run = makeRun({ weapons: arms(), ordre: { id, by: 'mort' } }); let n = k / 20; const hand = drawCards(run, 'oric', () => (n = (n * 7.13 + 0.37) % 1)); expect(hand.find((c) => c.id === id)?.signal, id).toBe('mort'); }
    expect(makeCard(makeRun({ weapons: arms(), ordre: { id: 'javelots', by: 'mort' } }), 'javelots', 'oric').text).not.toContain('seul'); expect(makeCard(makeRun({ weapons: arms() }), 'javelots', 'oric').text).toContain('seul');
    expect(makeCard(makeRun({ ordre: { id: 'chaines', by: 'mort' } }), 'javelots', 'oric')).not.toHaveProperty('signal');
  });
  it('portée toute la nuit, sauf au défi du jour ; ce que l’on y nourrit s’ajoute ; un hiver refermé l’efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.profile.ordres.oric = { n: { chaines: 30 }, on: 'chaines', by: 'esquive' }; p.setHero('oric'); expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Arme à l’ordre')?.names).toEqual(['Chaînes ardentes', 'À l’esquive']);
    p.startRun('oric'); expect(p.run.ordre).toEqual({ id: 'chaines', by: 'esquive' }); expect(p.setOrder('oric', null)).toBe(false); p.run.weapons.push({ id: 'javelots', level: 5, cooldown01: 0 }); p.endRun(true, 1); expect(p.profile.ordres.oric!.n).toEqual({ chaines: 30, javelots: 5 });
    p.startRun('brenna'); expect(p.run.ordre).toBeUndefined(); p.endRun(true, 1); expect(p.setOrder('oric', null)).toBe(true); expect(cleared('or' as never)).toMatchObject({ ordres: {} });
  });
});
