/** Public des gradins : les habitants, bon marché. Deux squelettes par modèle, partagés par toutes les silhouettes qui le portent ; chacune n'est qu'un appel de dessin. */
import * as THREE from 'three';
import type { Ctx, ModelInstance } from '../../core/types';
import { seats, type Seat } from './plan';

const FOLK = ['n_maud', 'n_anselin', 'n_lise', 'n_tobin'] as const;
/** Teintes des silhouettes anonymes ; 0 garde les vraies couleurs. */
const CAST = [0xffffff, 0xa8b4d0, 0xd8a47c, 0x9c948c] as const;
const COUNT = { low: 6, medium: 10, high: 14 } as const;
interface Rig { m: ModelInstance; skins: THREE.SkinnedMesh[]; joy: string | null; /** Fin de la clameur en cours, et départ en attente. */ until: number; from: number; loud: boolean; lag: number }
export class Crowd {
  readonly group = new THREE.Group(); private rigs: Rig[] = []; private tints = new Map<string, THREE.Material>(); private time = 0; private turn = 0; private next = 6; private pick = 0;
  constructor(ctx: Ctx) {
    this.group.userData.shared = true; this.group.name = 'public';
    const list = seats(COUNT[ctx.settings.quality]), made = new Map<string, Rig>();
    list.forEach((s, i) => {
      const key = `${s.who}:${i < 4 ? 0 : i & 1}`; let rig = made.get(key);
      if (!rig) {
        const m = ctx.assets.spawn(FOLK[s.who]), skins: THREE.SkinnedMesh[] = []; m.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
        const has = (n: string) => m.clips.some((c) => c.name === n);
        rig = { m, skins, joy: has('Cheer') ? 'Cheer' : has('Talk') ? 'Talk' : null, until: 0, from: Infinity, loud: false, lag: 0 };
        m.play('Idle', { fade: 0 }); m.mixer.update(this.rigs.length * 0.73); m.root.updateMatrixWorld(true); made.set(key, rig); this.rigs.push(rig);
      }
      this.seat(rig, s);
    });
  }
  private seat(rig: Rig, s: Seat): void {
    const at = new THREE.Group(); at.position.set(s.x, s.y, s.z); at.rotation.y = s.ry; at.scale.setScalar(s.size); this.group.add(at);
    // Volume de remplacement : pas d'os, on pose le modèle tel quel.
    if (!rig.skins.length) { at.add(rig.m.root.clone()); return; }
    for (const src of rig.skins) {
      const o = new THREE.SkinnedMesh(src.geometry, this.tint(src.material as THREE.Material, s.cast));
      // « detached » : le squelette reste à l'origine et chaque silhouette le reporte à sa place.
      o.bindMode = 'detached'; o.bind(src.skeleton, src.bindMatrix); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); o.receiveShadow = true; o.name = 'spectateur'; at.add(o);
    }
  }
  private tint(src: THREE.Material, cast: number): THREE.Material {
    if (!cast) return src; const key = `${src.uuid}:${cast}`; let m = this.tints.get(key);
    if (!m) { m = src.clone(); const s = m as THREE.MeshStandardMaterial; s.color?.multiply(new THREE.Color(CAST[cast])); this.tints.set(key, m); } return m;
  }
  /** Tout le monde se lève, chacun avec un léger retard. */
  cheer(seconds: number): void { this.rigs.forEach((r, i) => { if (!r.loud) r.from = this.time + ((i * 5) % 8) * 0.07; r.until = Math.max(r.until, this.time + seconds + ((i * 3) % 7) * 0.12); }); this.next = this.time + seconds + 9; }
  update(dt: number): void {
    this.time += dt; const { rigs, time } = this;
    // Entre deux clameurs, un coin des gradins s'anime tout seul.
    if (time > this.next && rigs.length) { this.pick = (this.pick + 3) % rigs.length; const r = rigs[this.pick]!; r.from = time; r.until = time + 2.6; this.next = time + 7 + (this.pick % 4) * 1.6; }
    // Une moitié des squelettes par image : à cette distance, trente poses par seconde suffisent.
    this.turn ^= 1;
    for (let i = 0; i < rigs.length; i++) {
      const r = rigs[i]!; r.lag += dt; if ((i & 1) !== this.turn) continue;
      const loud = time >= r.from && time < r.until; if (loud !== r.loud) { r.loud = loud; if (!loud) r.from = Infinity; if (r.joy) r.m.play(loud ? r.joy : 'Idle', { fade: 0.3 }); }
      r.m.mixer.update(r.lag); r.lag = 0; r.m.root.updateMatrixWorld();
    }
  }
  dispose(): void { for (const r of this.rigs) { r.m.mixer.stopAllAction(); for (const s of r.skins) s.skeleton.dispose(); } for (const m of this.tints.values()) m.dispose(); this.group.removeFromParent(); }
}
