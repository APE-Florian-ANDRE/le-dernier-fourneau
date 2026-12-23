/** Les trois duellistes vus de l’extérieur : gestes au complet, os d’attache, bras hors du torse, pieds au sol. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import type { Ctx, DuelistClip, ModelId } from '../src/core/types';
import { modelSize, realModels } from './modeles';

const MODELS = ['d_brenna', 'd_oric', 'd_sifa'] as const satisfies readonly ModelId[];
type Duelist = (typeof MODELS)[number];
/** Durée attendue de chaque geste, en secondes : [au moins, au plus]. */
const CLIPS: Record<DuelistClip, [number, number]> = {
  Idle: [2, 4], Walk: [.4, .8], Back: [.4, .8], Side_L: [.3, .6], Side_R: [.3, .6], Run: [.4, .7],
  Swing_Left: [.45, .9], Swing_Right: [.45, .9], Swing_Up: [.45, .9], Swing_Down: [.45, .9], Thrust: [.4, .75],
  Guard_Left: [1, 3], Guard_Right: [1, 3], Guard_Up: [1, 3], Guard_Down: [1, 3], Parry: [.25, .5], Shove: [.28, .5], Stagger: [.8, 1.4], Dodge: [.28, .45],
  Bow_Draw: [.7, .75], Bow_Release: [.2, .4], Skill: [.7, 1], Salute: [1.2, 2.2], Victory: [2, 3.5], Defeat: [2, 3.5], Death: [1.3, 2.4],
};
const NAMES = Object.keys(CLIPS) as DuelistClip[];
const STANDING = NAMES.filter((n) => n !== 'Death' && n !== 'Defeat');
/** Vitesse des pas, en m/s (PACE, dans src/duel/body.ts) : direction du déplacement du corps (x, z), face vers +Z. */
const GAITS: [DuelistClip, number, number][] = [['Walk', 0, 3.2], ['Back', 0, -2.8], ['Side_L', 3, 0], ['Side_R', -3, 0], ['Run', 0, 6.4]];

class Actor {
  mixer: THREE.AnimationMixer;
  constructor(readonly root: THREE.Object3D, readonly clips: THREE.AnimationClip[]) { this.mixer = new THREE.AnimationMixer(root); }
  clip(n: string): THREE.AnimationClip { const c = this.clips.find((q) => q.name === n); if (!c) throw new Error(`clip absent : ${n}`); return c; }
  play(n: string): number { this.mixer.stopAllAction(); const a = this.mixer.clipAction(this.clip(n)); a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); return a.getClip().duration; }
  pose(t: number): void { this.mixer.setTime(t); this.root.updateMatrixWorld(true); }
  bone(n: string): THREE.Object3D { const b = this.root.getObjectByName(n); if (!b) throw new Error(`os absent : ${n}`); return b; }
  at(n: string): THREE.Vector3 { return this.bone(n).getWorldPosition(new THREE.Vector3()); }
}
const actors = new Map<Duelist, Actor>();
beforeAll(async () => {
  const assets = new AssetLibrary(); await realModels({ assets } as unknown as Ctx, [...MODELS]);
  for (const id of MODELS) { const m = assets.spawn(id); actors.set(id, new Actor(m.root, m.clips)); }
});

describe.each(MODELS)('%s', (id) => {
  const actor = (): Actor => actors.get(id)!;
  it('pèse moins de 3 Mo', () => { expect(modelSize(id)).toBeLessThan(3e6); });
  it('porte les os d’attache et le squelette commun', () => {
    for (const b of ['weapon_r', 'shield_l', 'hips', 'chest', 'head', 'jaw', 'hand_l', 'hand_r', 'toe_l', 'toe_r']) expect(actor().root.getObjectByName(b), b).toBeDefined();
  });
  it('a tous les gestes, à la bonne durée', () => {
    for (const n of NAMES) { const d = actor().clip(n).duration, [lo, hi] = CLIPS[n]; expect(d, n).toBeGreaterThanOrEqual(lo - .02); expect(d, n).toBeLessThanOrEqual(hi + .02); }
  });
  it('garde les mains hors du torse', () => {
    const a = actor(), v = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3();
    for (const n of NAMES) {
      const d = a.play(n);
      for (let i = 0; i <= 20; i++) {
        a.pose(d * i / 20); c.copy(a.at('spine')); up.copy(a.at('neck')).sub(c); const len = up.length(); up.divideScalar(len);
        for (const h of ['hand_l', 'hand_r']) {
          const y = v.copy(a.at(h)).sub(c).dot(up); if (y < 0 || y > len) continue;
          expect(v.addScaledVector(up, -y).length(), `${n} ${h} ${i}/20`).toBeGreaterThan(.14);
        }
      }
    }
  });
  it('ne s’enfonce pas dans le sol et ne flotte pas', () => {
    const a = actor(); a.play('Idle'); a.pose(0); const rest = Math.min(a.at('toe_l').y, a.at('toe_r').y);
    for (const n of STANDING) {
      const d = a.play(n);
      for (let i = 0; i <= 20; i++) {
        a.pose(d * i / 20); const y = Math.min(a.at('toe_l').y, a.at('toe_r').y) - rest;
        expect(y, `${n} ${i}/20`).toBeGreaterThan(-.03); expect(y, `${n} ${i}/20`).toBeLessThan(n === 'Run' ? .14 : .09);
      }
    }
  });
  it('avance sans patiner', () => {
    const a = actor();
    for (const [n, vx, vz] of GAITS) {
      const d = a.play(n), N = 120, dt = d / N; a.pose(0);
      let sum = 0, k = 0, low = Infinity; const track: THREE.Vector3[][] = [];
      for (let i = 0; i <= N; i++) { a.pose(Math.min(i * dt, d - 1e-4)); const p = [a.at('toe_l'), a.at('toe_r')]; low = Math.min(low, p[0]!.y, p[1]!.y); track.push(p); }
      for (let i = 1; i < N; i++) {
        const f = track[i]![0]!.y < track[i]![1]!.y ? 0 : 1, p = track[i - 1]![f]!, q = track[i]![f]!;
        if (q.y > low + .02) continue;
        sum += Math.hypot((q.x - p.x) / dt + vx, (q.z - p.z) / dt + vz); k++;
      }
      expect(k, `${n} : appuis`).toBeGreaterThan(N * .3); expect(sum / k / Math.hypot(vx, vz), n).toBeLessThan(.25);
    }
  });
});
