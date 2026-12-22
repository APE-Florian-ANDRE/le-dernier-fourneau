/** Répliques du village : elles disent ce qui est vrai. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Ui } from '../src/core/types';
import { EVENTS } from '../src/game/economy';
import { DOOR_GIFT, doorLine, DOORS, giftDoor, MARBLES } from '../src/game/errands';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import { anselinLine, marblesLost } from '../src/game/villagers';
import { BARRELS, BOARD, INNER_TREES, MARBLES_AT, spawn, WAGON, WELL } from '../src/world/village/plan';
import { fakeWorld, MemoryStore } from './aide';

const ALL = Array.from({ length: MARBLES }, (_, i) => i);
/** L'indice donné quand il ne manque que la bille `i`. */
const hint = (i: number): string => marblesLost(ALL.filter((k) => k !== i)).replace('Encore une bille ! ', '');

describe('billes de Tobin', () => {
  it('un indice par bille, qui désigne la première manquante', () => {
    expect(new Set(ALL.map(hint)).size).toBe(MARBLES);
    expect(marblesLost([])).toMatch(/^J’en avais cinq/); expect(marblesLost([])).toContain(hint(0));
    expect(marblesLost([0, 2])).toBe(`Encore 3 billes ! ${hint(1)}`);
  });
  it('chaque indice nomme le lieu réel', () => {
    const near = (i: number, x: number, z: number): void => { expect(Math.hypot(MARBLES_AT[i]![0] - x, MARBLES_AT[i]![1] - z), hint(i)).toBeLessThan(3); };
    expect(hint(0)).toContain('puits'); near(0, WELL.x, WELL.z); expect(hint(1)).toContain('charrette'); near(1, WAGON.x, WAGON.z);
    expect(hint(2)).toContain('tonneau'); near(2, ...(BARRELS[1] as [number, number])); expect(hint(3)).toContain('tableau'); near(3, BOARD.x, BOARD.z);
    const [x, z] = INNER_TREES[5]!; expect(hint(4)).toContain('sapin'); near(4, x, z); expect(MARBLES_AT[4]![1]).toBeGreaterThan(spawn.z);
  });
});

describe('portes, coffre et rebouteuse', () => {
  it('la porte qui donne ne refuse pas d’ouvrir', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), notes: string[] = []; p.profile.nightsWon = 1;
    ctx.bus.on('village:note', (e) => { notes.push(e.line); });
    const talk = new VillageTalk(ctx, p, { show: () => undefined } as unknown as Ui, () => undefined, (_at: THREE.Vector3) => undefined);
    for (let t = 0; t < DOORS.length; t++) {
      (p.village as { turn: number; used: string[] }).turn = t; p.village.used.length = 0; notes.length = 0;
      const i = giftDoor(t), { line } = doorLine(i, 1); talk.use(`porte:${i}`); talk.use(`porte:${i}`);
      expect(notes[0]).toContain(`${DOOR_GIFT} pièces`); expect(notes[0]).not.toContain(line); expect(notes[1]).toBe(line);
    }
  });
  it('le coffre offert convient aussi à celui de Tobin', () => { expect(anselinLine(1, 0)).toContain('déjà payé'); expect(anselinLine(1, 0)).not.toContain('village'); });
  it('la rebouteuse est une femme partout', () => { expect(EVENTS.blesse_du_col.text).toContain('La rebouteuse'); expect(DOORS.some((d) => d.name === 'La rebouteuse')).toBe(true); });
});
