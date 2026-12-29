/** Empreintes : ce que la marche vers les arènes ne doit pas changer. Un écart ici est un changement de difficulté ou de lieu, jamais un détail. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NIGHTS, PACE, VIGIL_SPEC } from '../src/foes';
import { RIVAL, START } from '../src/world/arena/plan';
import { DUSK, NIGHTFALL } from '../src/world/arena';
import { createForge, DAWN, LATE, NIGHT } from '../src/world/forge';
import { ORIGIN } from '../src/core/route';
import { GATES } from '../src/world/forge/plan';
import { fakeWorld } from './aide';

afterEach(() => { vi.restoreAllMocks(); });
/** Condensé court et stable d'une valeur (FNV-1a sur son JSON). */
const print = (v: unknown): string => { let h = 0x811c9dc5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
const flat = (l: readonly THREE.Vector3[]): number[][] => l.map((v) => v.toArray().map((n) => Math.round(n * 1000) / 1000));
/** Ce qui fait la difficulté : ni les titres ni les phrases. */
const waves = (n: { waves: { gates: unknown; groups: unknown }[] }): unknown => n.waves.map((w) => [w.gates, w.groups]);

describe('empreintes', () => {
  it('vagues, dureté et rythme des cinq nuits et de la veille', () => {
    expect(NIGHTS.map((n) => [n.index, n.hardness, n.boss ?? null, print(waves(n))])).toMatchInlineSnapshot(`
      [
        [
          1,
          0.85,
          null,
          "e3ccd360",
        ],
        [
          2,
          0.95,
          null,
          "0cafa1be",
        ],
        [
          3,
          1.04,
          null,
          "47d2438a",
        ],
        [
          4,
          1.02,
          null,
          "941e7ad0",
        ],
        [
          5,
          1.08,
          "sonneur",
          "db8d498a",
        ],
      ]
    `);
    expect([VIGIL_SPEC.hardness, print(Array.from({ length: 40 }, (_, i) => { const w = VIGIL_SPEC.next!(i); return [w.gates, w.groups]; }))]).toMatchInlineSnapshot(`
      [
        0.95,
        "cb3d0b82",
      ]
    `);
    expect(print(PACE)).toMatchInlineSnapshot(`"7d278b4b"`);
  });
  it('terrasse de la veille et de l’exercice : départ, portes et ciel', async () => {
    const { ctx } = fakeWorld(), level = await createForge(ctx), [ox, oz] = ORIGIN.forge;
    // Le lieu a une place dans le monde ; chez lui, rien n'a bougé.
    const local = (l: readonly THREE.Vector3[]): THREE.Vector3[] => l.map((v) => new THREE.Vector3(v.x - ox, v.y, v.z - oz));
    expect([...local([level.spawn.position])[0]!.toArray(), level.spawn.yaw]).toEqual([0, 0, 11.5, 0]);
    expect(Object.fromEntries(Object.entries(level.gates).map(([k, l]) => [k, print(flat(local(l!)))]))).toMatchInlineSnapshot(`
      {
        "col": "125e31fd",
        "corniche": "d93cb2e9",
        "galerie": "e9455994",
      }
    `);
    for (const [k, l] of Object.entries(level.gates)) expect(flat(local(l!))).toEqual(flat(GATES[k as keyof typeof GATES]));
    expect([NIGHT, LATE, DAWN].map(print)).toMatchInlineSnapshot(`
      [
        "6c6b7c7d",
        "2ddb1e25",
        "d9296048",
      ]
    `);
    level.dispose();
  });
  it('Fosse du duel : départs et ciel', () => {
    expect([flat([START, RIVAL]), print([DUSK, NIGHTFALL])]).toMatchInlineSnapshot(`
      [
        [
          [
            0,
            0,
            5.5,
          ],
          [
            0,
            0,
            -5.5,
          ],
        ],
        "e5e86c33",
      ]
    `);
  });
});
