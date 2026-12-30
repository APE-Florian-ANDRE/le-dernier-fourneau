/** Les trois cloches de relève à l'image : entières, en volée, fendues. Une lanterne pend à chaque potence ; elle meurt avec la cloche. */
import * as THREE from 'three';
import type { ModelInstance } from '../../core/types';
import { Kit } from '../build/kit';
import type { Spot } from '../build/round';
import type { Stage } from '../stage';
import { CRACKED, RINGING } from './rule';

interface Bell { model: ModelInstance | null; whole: THREE.Object3D | null; split: THREE.Object3D | null; hang: THREE.Object3D | null; rest: THREE.Quaternion; lamp: THREE.Object3D; state: number; left: number }
/** Durée du clip « Frappe », et du tremblement de la cloche qui se fend. */
const PEAL = 4, SHIVER = 1.6;
/** Une échelle nulle rendrait la matrice de l'os impossible à inverser. */
const NONE = 1e-4;
const tilt = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);

export class Bells {
  private readonly bells: Bell[];
  constructor(st: Stage, spots: readonly Spot[]) {
    // La face de la cloche regarde le puits.
    const at = spots.map(([x, z]) => ({ x, y: 0, z, ry: Math.atan2(-x, -z) })), models = st.props.put('p_cloche', at);
    this.bells = at.map((p, i) => {
      const lamp = new THREE.Group(), kit = new Kit(), model = models[i] ?? null, find = (n: string): THREE.Object3D | null => model?.root.getObjectByName(n) ?? null;
      kit.box('lampe', 0.15, 0.24, 0.15, 0, 0, 0); kit.build(lamp, st.mats, ['lampe']); lamp.position.set(p.x + Math.cos(p.ry) * 0.7, 1.98, p.z - Math.sin(p.ry) * 0.7); lamp.rotation.y = p.ry; st.ground.add(lamp);
      const hang = find('cloche'), b: Bell = { model, whole: find('saine'), split: find('fendue'), hang, rest: hang?.quaternion.clone() ?? new THREE.Quaternion(), lamp, state: -1, left: 0 };
      // Le modèle range la cloche fendue à l'écart : on la ramène sous le joug.
      if (b.whole && b.split) b.split.position.copy(b.whole.position);
      return b;
    });
    for (let i = 0; i < spots.length; i++) this.set(i, 0);
  }
  /** Ferrures des lanternes, fondues dans le décor. */
  static frames(k: Kit, spots: readonly Spot[]): void {
    k.area('centre');
    for (const [x, z] of spots) {
      const ry = Math.atan2(-x, -z), lx = x + Math.cos(ry) * 0.7, lz = z - Math.sin(ry) * 0.7;
      k.beam('fer', [lx, 2.12, lz], [lx, 2.4, lz], 0.025).box('fer', 0.22, 0.04, 0.22, lx, 2.12, lz, ry).box('fer', 0.2, 0.04, 0.2, lx, 1.84, lz, ry).box('noir', 0.12, 0.22, 0.12, lx, 1.98, lz, ry);
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('fer', 0.02, 0.27, 0.02, lx + (Math.cos(ry) * a + Math.sin(ry) * b) * 0.085, 1.98, lz + (Math.cos(ry) * b - Math.sin(ry) * a) * 0.085, ry);
    }
  }
  set(i: number, state: number): void {
    const b = this.bells[i]; if (!b || b.state === state) return;
    const rang = b.state === RINGING; b.state = state; b.lamp.visible = state !== CRACKED; b.left = 0;
    if (state === RINGING) { b.model?.play('Frappe', { loop: false, restart: true, fade: 0 }); b.left = PEAL; }
    else {
      b.model?.mixer.stopAllAction(); b.hang?.quaternion.copy(b.rest);
      if (b.whole && b.split) b.split.position.copy(b.whole.position);
      if (state === CRACKED || rang) b.left = SHIVER;
    }
    this.pose(b);
  }
  /** Le clip écrit aussi les échelles : on repasse derrière lui. */
  private pose(b: Bell): void { b.whole?.scale.setScalar(b.state === CRACKED ? NONE : 1); b.split?.scale.setScalar(b.state === CRACKED ? 1 : NONE); }
  update(dt: number): void {
    for (let i = 0; i < this.bells.length; i++) {
      const b = this.bells[i]!; if (b.left <= 0) continue;
      b.left -= dt;
      if (b.state === RINGING) {
        // Une volée plus longue que son geste : la cloche repart.
        if (b.left <= 0) { b.model?.play('Frappe', { loop: false, restart: true, fade: 0 }); b.left = PEAL; }
        b.model?.mixer.update(dt); this.pose(b);
      }
      else if (b.hang) { const u = SHIVER - b.left; b.hang.quaternion.copy(b.rest).multiply(tilt.setFromAxisAngle(X, b.left > 0 ? 0.22 * Math.exp(-2.6 * u) * Math.sin(11 * u) : 0)); }
    }
  }
}
