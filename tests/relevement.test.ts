/** Val-Tison se relève : une étape visible par nuit tenue, annoncée une fois, sans gêner personne. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { RISEN_LINES } from '../src/game/errands';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import type { Ui } from '../src/core/types';
import { Nav } from '../src/world/build/nav';
import { BARRELS, BENCHES, BOARD, CHEST, doorstep, HALF, HOUSES, local, MANNEQUIN, MARBLES_AT, NPC_AT, PORCH, PORTAL, solids, spawn, STALL, WELL } from '../src/world/village/plan';
import { revival } from '../src/world/village/revival';
import { fakeWorld } from './aide';

const NIGHTS = [0, 1, 2, 3, 4, 5];
const sight = (won: number): string => { const r = revival(won); return JSON.stringify([HOUSES.map((_h, i) => [r.lit(i), r.holed(i)]), r.candle, r.stall, r.flags, r.lanterns]); };

describe('relèvement', () => {
  it('chaque nuit tenue change ce que l’on voit, et rien ne s’éteint', () => {
    expect(new Set(NIGHTS.map(sight)).size).toBe(6); expect(RISEN_LINES).toHaveLength(5);
    const lit = NIGHTS.map((n) => HOUSES.filter((_h, i) => revival(n).lit(i)).length); expect(lit).toEqual([3, 5, 6, 6, 6, 7]);
    // Deux cheminées de plus après la première nuit : c'est ce que dit l'annonce.
    expect(lit[1]! - lit[0]!).toBe(2);
    for (const n of NIGHTS) { const r = revival(n); expect(r.candle && r.lit(5)).toBe(false); }
  });
  it('annoncée une fois par étape, puis plus rien, même après relecture', () => {
    const { ctx } = fakeWorld(), map = new Map<string, string>(), store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const p = createGameProgress(ctx, store), notes: string[] = []; ctx.bus.on('village:note', (e) => { notes.push(e.line); });
    const talk = new VillageTalk(ctx, p, { screen: 'play', show: vi.fn() } as unknown as Ui, () => undefined, () => undefined);
    talk.rise(); expect(notes).toEqual([]);
    for (let n = 1; n <= 5; n++) { p.startRun('brenna'); p.endRun(true, n); talk.rise(); talk.rise(); expect(notes).toEqual(RISEN_LINES.slice(0, n)); }
    p.startRun('brenna'); p.endRun(true, 2); talk.rise(); expect(notes).toHaveLength(5);
    expect(createGameProgress(ctx, store).takeRisen()).toBeNull(); p.resetProfile(); expect(p.takeRisen()).toBeNull();
  });
  it('une ancienne partie n’est pas annoncée après coup, une valeur folle est bornée', () => {
    expect(cleanSave({ gold: 0, nightsWon: 4 }).village.risen).toBe(4); expect(cleanSave({ gold: 0, nightsWon: 4, village: { risen: 2 } }).village.risen).toBe(2);
    expect(cleanSave({ gold: 0, nightsWon: 1, village: { risen: 99 } }).village.risen).toBe(1);
  });
  it('l’étal ne touche rien, et tout reste accessible à pied avec ou sans lui', () => {
    for (const at of [...HOUSES.map((_h, i) => doorstep(i)), ...BARRELS, ...BENCHES, ...MARBLES_AT, ...Object.entries(NPC_AT).filter(([id]) => id !== 'odile').map(([, at]) => at), [BOARD.x, BOARD.z] as const, [CHEST.x, CHEST.z] as const, [WELL.x, WELL.z] as const, [MANNEQUIN.x, MANNEQUIN.z] as const])
      expect(Math.hypot(at[0] - STALL.x, at[1] - STALL.z), at.join()).toBeGreaterThan(2.4);
    // Odile tient l'étal : à côté, sans être dedans.
    { const d = Math.hypot(NPC_AT.odile[0] - STALL.x, NPC_AT.odile[1] - STALL.z); expect(d).toBeGreaterThan(1.8); expect(d).toBeLessThan(2.4); }
    // Le chemin du portail garde sa largeur.
    for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) expect(local(STALL, x, z)[0]).toBeGreaterThan(2);
    for (const stall of [false, true]) {
      const s = solids(stall); s.seal(); const nav = new Nav(HALF, s, spawn), dir = new THREE.Vector3();
      const goals: (readonly [number, number])[] = [local(STALL, 0, 1.3), local(PORCH, 0, PORCH.mouth + 0.6), [PORTAL.x, PORTAL.z + 2.2], ...HOUSES.map((h, i) => { const [x, z] = doorstep(i); return [x + Math.sin(h.ry) * 0.8, z + Math.cos(h.ry) * 0.8] as const; })];
      for (const [x, z] of goals) {
        const at = spawn.clone().setY(0), to = new THREE.Vector3(x, 0, z); let n = 0;
        while (Math.hypot(at.x - x, at.z - z) > 0.9 && n++ < 1200) { nav.tick(); nav.steer(at, to, dir); at.addScaledVector(dir, 0.08); s.push(at, 0.36); }
        expect(n, `${stall} ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(1200);
      }
    }
  });
});
