import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import { Timers } from '../src/game/timers';
import { stepsFor, TimeWarp } from '../src/game/timewarp';

describe('bus', () => {
  it('livre, puis se désabonne', () => {
    const b = new EventBus(); const f = vi.fn();
    const off = b.on('level:up', f);
    b.emit('level:up', { level: 2 }); off(); b.emit('level:up', { level: 3 });
    expect(f).toHaveBeenCalledTimes(1); expect(f).toHaveBeenCalledWith({ level: 2 });
  });
  it('supporte un désabonnement pendant l’émission', () => {
    const b = new EventBus(); const g = vi.fn();
    const off = b.on('ui:click', () => off()); b.on('ui:click', g);
    b.emit('ui:click', {}); b.emit('ui:click', {});
    expect(g).toHaveBeenCalledTimes(2);
  });
});

describe('aléa', () => {
  it('même graine, même suite ; valeurs dans [0, 1[ et bien réparties', () => {
    const a = mulberry32(42); const b = mulberry32(42); const c = mulberry32(43);
    let sum = 0; let differ = false;
    for (let i = 0; i < 5000; i++) { const v = a(); expect(v).toBe(b()); if (v !== c()) differ = true; expect(v >= 0 && v < 1).toBe(true); sum += v; }
    expect(differ).toBe(true); expect(sum / 5000).toBeCloseTo(0.5, 1);
  });
});

describe('temps', () => {
  it('l’arrêt sur image fige presque tout, sans cumul, et reste plafonné', () => {
    const w = new TimeWarp();
    w.hitstop(50); w.hitstop(50);
    expect(w.step(0.05)).toBeCloseTo(0.0015, 4);
    expect(w.step(0.05)).toBeCloseTo(0.05, 6);
    w.hitstop(5000);
    let t = 0; for (let i = 0; i < 20; i++) t += w.step(1 / 60);
    expect(t).toBeGreaterThan(0.2);
  });
  it('le ralenti revient à la vitesse normale sans à-coup', () => {
    const w = new TimeWarp(); w.slow(0.25, 0.5, 0.5);
    expect(w.step(0.1)).toBeCloseTo(0.025, 5);
    let last = 0; for (let i = 0; i < 100; i++) { const v = w.step(1 / 60); expect(v).toBeGreaterThanOrEqual(last - 1e-9); expect(v).toBeGreaterThan(0); last = v; }
    expect(last).toBeCloseTo(1 / 60, 6);
  });
  it('découpe les longues images', () => { expect(stepsFor(0, 0.03)).toBe(0); expect(stepsFor(1 / 60, 1 / 30)).toBe(1); expect(stepsFor(0.1, 1 / 30)).toBe(3); });
  it('déclenche les rendez-vous une fois et accepte qu’ils en créent', () => {
    const t = new Timers(); const seen: string[] = [];
    t.after(0.2, () => { seen.push('a'); t.after(0.1, () => seen.push('b')); }); t.after(9, () => seen.push('jamais'));
    t.update(0.1); expect(seen).toEqual([]); t.update(0.11); t.update(0.11); t.update(0.11);
    expect(seen).toEqual(['a', 'b']); t.clear(); t.update(20); expect(seen).toHaveLength(2);
  });
});
