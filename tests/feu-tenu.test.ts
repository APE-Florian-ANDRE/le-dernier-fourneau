/** Le feu d'une expédition : près de lui il reprend, seul il baisse, étouffé il meurt. Ce qu'il en reste paie et soigne. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';
import { haltLine, TRIP } from '../src/game/expedition';
import { FIRESIDE, Fireside, payOf, restOf } from '../src/game/fireside';
import { ProgressImpl } from '../src/game/progress';
import { Fires } from '../src/world/fire/flames';

const setup = (first = true, carries = false) => {
  const { ctx, foes } = fakeWorld(), level = ctx.level(), warmth = vi.fn(), heat = vi.fn(), note = vi.fn(), hearth = vi.fn(); level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(0, 0, 0), radius: 3 }]; level.hearth = hearth;
  ctx.bus.on('fire:heat', heat); ctx.bus.on('village:note', note); const fire = new Fireside(ctx, warmth, () => carries), at = ctx.player().position; at.set(20, 0, 0); fire.start(first);
  return { ctx, foes, fire, at, warmth, heat, note, hearth, wave: (on: boolean, index = 0) => { if (on) ctx.bus.emit('wave:start', { index } as never); else ctx.bus.emit('wave:end', { index } as never); }, run: (s: number) => { for (let i = Math.round(s * 10); i > 0; i--) fire.step(0.1); } };
};

describe('le feu', () => {
  it('ne baisse que pendant une vague ; il s’éteint, le froid prend, puis on le ranime', () => {
    const a = setup(); a.run(30); expect(a.fire.heat).toBe(1); a.wave(true); expect(a.note).toHaveBeenCalledTimes(1); a.run(FIRESIDE.fade / 2); expect(a.fire.heat).toBeCloseTo(0.5, 1); a.run(FIRESIDE.fade); expect(a.fire.heat).toBe(0);
    expect(a.warmth).toHaveBeenLastCalledWith(-1); expect(a.hearth).toHaveBeenLastCalledWith(0); const turns = (): unknown[] => a.heat.mock.calls.map(([e]) => e.turn).filter(Boolean); expect(turns()).toEqual(['bas', 'mort']);
    a.wave(false); a.at.set(2, 0, 0); a.run(0.5); expect(a.warmth).toHaveBeenLastCalledWith(-1); a.run(FIRESIDE.feed); expect(turns()).toEqual(['bas', 'mort', 'repris']); expect(a.fire.heat).toBe(1); expect(a.warmth).toHaveBeenLastCalledWith(1); a.at.set(9, 0, 0); a.run(0.2); expect(a.warmth).toHaveBeenLastCalledWith(0);
  });
  it('la braise d’Ysaure rallume une fois par expédition, pas deux, et la halte n’en rend pas', () => {
    const a = setup(true, true), turns = (): unknown[] => a.heat.mock.calls.map(([e]) => e.turn).filter(Boolean); a.wave(true); a.run(FIRESIDE.fade + 0.5); expect(a.fire.heat).toBeGreaterThan(FIRESIDE.spare - 0.05); expect(turns()).toEqual(['bas', 'repris']); expect(a.warmth).not.toHaveBeenCalledWith(-1);
    expect(a.note.mock.calls.some(([e]) => /braise d’Ysaure/.test(e.title))).toBe(true); a.fire.stop(); a.fire.start(false); a.wave(true); a.run(FIRESIDE.fade * 2); expect(a.fire.heat).toBe(0); expect(a.warmth).toHaveBeenLastCalledWith(-1);
    const b = setup(false, true); b.wave(true); b.run(FIRESIDE.fade * 2); expect(b.fire.heat).toBe(0);
  });
  it('les Sourds autour l’étouffent ; à quatre, le tenir reste possible', () => {
    const lost = (n: number, near: boolean): number => { const a = setup(false); for (let i = 0; i < n; i++) a.foes.push(new FakeFoe(a.ctx.bus, 2, i * 0.3)); a.fire.heat = 0.5; a.wave(true); expect(a.note).not.toHaveBeenCalled(); if (near) a.at.set(0, 0, 2); a.run(2); return a.fire.heat - 0.5; };
    expect(lost(2, false)).toBeLessThan(lost(0, false)); expect(lost(9, false)).toBeCloseTo(lost(4, false)); expect(lost(4, true)).toBeGreaterThan(0); expect(lost(4, true)).toBeLessThan(lost(0, true));
  });
  it('à l’aube il ne bouge plus ; arrêté, plus aucun effet, et il se tait', () => {
    const a = setup(); a.wave(true); a.run(20); const { heat } = a.fire; a.ctx.bus.emit('night:dawn', { still: true }); a.run(20); expect(a.fire.heat).toBe(heat); a.fire.stop(); expect(a.fire.heat).toBe(1); a.warmth.mockClear(); a.wave(true); a.run(200); expect(a.fire.heat).toBe(1); expect(a.warmth).not.toHaveBeenCalled();
  });
  it('plus il est vif, mieux il paie et soigne', () => {
    expect([payOf(40, 0), payOf(40, 1), payOf(40, 7)]).toEqual([20, 40, 40]); expect([restOf(0), restOf(1)]).toEqual([...FIRESIDE.rest]); expect(haltLine(0.1)).not.toBe(haltLine(0.9));
    const gold = (heat: number): number => { const { ctx } = fakeWorld(), p = new ProgressImpl(ctx, new MemoryStore()); p.profile.nightsWon = 4; p.startRun('brenna', undefined, true); p.embers(heat); p.holdLeg(); expect(p.trip!.heat).toBe(heat); p.resumeRun(); p.holdLeg(); p.resumeRun(); return p.endRun(true, TRIP.code).gold; };
    expect(gold(1)).toBe(200); expect(gold(0)).toBe(100);
  });
  it('le souffle : plus lent dans le froid, plus vif près du feu, comme avant ensuite', () => {
    const { ctx } = fakeWorld(), p = new ProgressImpl(ctx, new MemoryStore()); p.startRun('brenna', undefined, true); const base = p.stats().staminaRegen, at = (k: -1 | 0 | 1): number => { p.warmth(k); return p.stats().staminaRegen / base; };
    expect(at(-1)).toBeCloseTo(FIRESIDE.cold); expect(at(1)).toBeCloseTo(FIRESIDE.warm); expect(at(0)).toBe(1); p.warmth(-1); p.holdLeg(); expect(p.stats().staminaRegen).toBe(base);
  });
  it('à l’image, un seul foyer change de taille, et revient exactement', () => {
    const f = new Fires([{ x: 0, y: 0, z: 0, size: 1 }, { x: 5, y: 0, z: 0, size: 2 }], [], new THREE.Texture()), sizes = (): number[][] => f.group.children.map((o) => { const a = (o as THREE.Mesh).geometry.getAttribute('aAt'); return Array.from({ length: a.count }, (_, i) => a.getW(i)); });
    const was = sizes(); f.strength(1, 0); const now = sizes(); expect(now[0]!.slice(0, 3)).toEqual(was[0]!.slice(0, 3)); expect(now[0]![3]!).toBeLessThan(was[0]![3]! * 0.2); f.strength(1, 1); sizes().forEach((l, i) => l.forEach((v, k) => expect(v).toBeCloseTo(was[i]![k]!, 5)));
  });
});
