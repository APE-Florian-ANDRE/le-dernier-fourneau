/** Démarche des Sourds, sur les vrais modèles : pied posé qui ne glisse pas, pas choisi selon la direction, bras visibles. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import type { Ctx, FoeKind } from '../src/core/types';
import { FoeBody } from '../src/foes/body';
import { SPECS } from '../src/foes/specs';
import { realModels } from './modeles';

const DT = 1 / 60, ORIGIN = new THREE.Vector3();
const HUMANS: FoeKind[] = ['rodeur', 'piocheur', 'arbaletrier', 'enclume', 'sonneur', 'fondeuse', 'bouclier', 'lanterne'];
const WAYS = [['Walk', 0], ['Side_L', Math.PI / 2], ['Side_R', -Math.PI / 2], ['Back', Math.PI]] as const;

async function body(kind: FoeKind): Promise<FoeBody> {
  const assets = new AssetLibrary();
  await realModels({ assets } as unknown as Ctx, [SPECS[kind].model]);
  const b = new FoeBody(kind, assets); b.reset();
  return b;
}
const at = (b: FoeBody, bone: string): THREE.Vector3 => b.root.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3());
function tick(b: FoeBody, angle: number, speed: number): void {
  const s = SPECS[b.kind];
  b.walk(angle, speed, { Walk: s.clipWalk, Back: s.clipBack, Side_L: s.clipSide, Side_R: s.clipSide });
  b.update(DT, 0, ORIGIN, 0, speed, false, false, true); b.root.updateMatrixWorld(true);
}
/** Glissement moyen (m/s) du pied d'appui quand le corps avance à `speed` dans la direction `angle`. */
function slip(b: FoeBody, angle: number, speed: number): number {
  const vx = Math.sin(angle) * speed, vz = Math.cos(angle) * speed;
  for (let i = 0; i < 90; i++) tick(b, angle, speed);
  let sum = 0, n = 0, l = at(b, 'toe_l'), r = at(b, 'toe_r');
  for (let i = 0; i < 180; i++) {
    tick(b, angle, speed);
    const l2 = at(b, 'toe_l'), r2 = at(b, 'toe_r'), [a, c] = l2.y < r2.y ? [l, l2] : [r, r2];
    sum += Math.hypot((c.x - a.x) / DT + vx, (c.z - a.z) / DT + vz); n++; l = l2; r = r2;
  }
  return sum / n;
}

describe('démarche', () => {
  it.each(HUMANS)('%s : le pied posé ne patine dans aucune direction', async (kind) => {
    const b = await body(kind), s = SPECS[kind];
    for (const [name, angle] of WAYS) {
      const speed = Math.min(s.walk, name === 'Walk' ? s.clipWalk : name === 'Back' ? s.clipBack : s.clipSide);
      expect(slip(b, angle, speed) / speed, `${kind} ${name}`).toBeLessThan(0.4);
      expect((b as unknown as { step: string }).step).toBe(name);
    }
  });
  it('fouisseur : quatre pattes, et le bon pas dans chaque direction', async () => {
    const b = await body('fouisseur'), s = SPECS.fouisseur;
    const feet = ['hand_l', 'hand_r', 'foot_l', 'foot_r'].filter((n) => b.root.getObjectByName(n));
    expect(feet.length).toBeGreaterThanOrEqual(2);
    for (const [name, angle] of WAYS) {
      const speed = name === 'Walk' ? s.clipWalk : name === 'Back' ? s.clipBack : s.clipSide, vx = Math.sin(angle) * speed, vz = Math.cos(angle) * speed;
      for (let i = 0; i < 90; i++) tick(b, angle, speed);
      expect((b as unknown as { step: string }).step).toBe(name);
      let sum = 0, last = feet.map((n) => at(b, n));
      for (let i = 0; i < 180; i++) {
        tick(b, angle, speed);
        // La patte la mieux posée : celle qui bouge le moins par rapport au sol.
        const now = feet.map((n) => at(b, n)); sum += Math.min(...now.map((c, k) => Math.hypot((c.x - last[k]!.x) / DT + vx, (c.z - last[k]!.z) / DT + vz))); last = now;
      }
      expect(sum / 180 / speed, name).toBeLessThan(0.3);
    }
  });
  it.each(HUMANS)('%s : le bassin accompagne la jambe qui avance', async (kind) => {
    const b = await body(kind); let same = 0;
    for (let i = 0; i < 240; i++) {
      tick(b, 0, SPECS[kind].clipWalk);
      same += (at(b, 'foot_l').z - at(b, 'foot_r').z) * (at(b, 'thigh_l').z - at(b, 'thigh_r').z);
    }
    expect(same).toBeGreaterThan(0);
  });
  it('une diagonale ne fait pas osciller entre deux pas', async () => {
    const b = await body('arbaletrier'), seen: string[] = [];
    for (let i = 0; i < 120; i++) { tick(b, Math.PI / 4 + 0.08 * Math.sin(i), 1); seen.push((b as unknown as { step: string }).step); }
    expect(new Set(seen).size).toBe(1);
  });
  it.each(['Idle', 'Walk', 'Run'] as const)('piocheur, %s : l’avant-bras gauche reste devant le torse', async (clip) => {
    const b = await body('piocheur'); b.loop(clip);
    for (let i = 0; i < 90; i++) {
      b.update(DT, 0, ORIGIN, 0, 0, false, false, true); b.root.updateMatrixWorld(true);
      const q = b.root.getObjectByName('chest')!.getWorldQuaternion(new THREE.Quaternion()).invert();
      const mid = at(b, 'forearm_l').lerp(at(b, 'hand_l'), 0.5).sub(at(b, 'chest')).applyQuaternion(q);
      // Repère de l'os du buste : Y le long de la colonne ; la distance à cet axe doit dépasser l'épaisseur du torse.
      if (i > 20) expect(Math.hypot(mid.x, mid.z)).toBeGreaterThan(0.24);
    }
  });
});
