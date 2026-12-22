/** Habitants : placés, animés, ils se tournent vers le héros quand il approche. */
import * as THREE from 'three';
import type { Ctx, Interactable, ModelInstance, NpcId } from '../../core/types';
import { BOARD, heightAt, HEARTH, NPC_AT, SMITHY } from './plan';

const LABELS: Record<NpcId, string> = { maud: 'Parler à Maud, l’armurière', anselin: 'Ouvrir les coffres du père Anselin', lise: 'Consulter le tableau de guet de Lise', tobin: 'Écouter Tobin' };
/** Regard au repos, en radians (rotation.y ; le modèle regarde +Z). */
const HOME: Record<NpcId, number> = { maud: SMITHY.ry + 0.35, anselin: 1.3, lise: BOARD.ry - 0.3, tobin: Math.atan2(HEARTH.x - NPC_AT.tobin[0], HEARTH.z - NPC_AT.tobin[1]) };
const NOTICE = 6.5, CHAT = 3.1;
interface Npc { id: NpcId; m: ModelInstance; yaw: number; talking: boolean }
const eye = new THREE.Vector3();
export class Villagers {
  readonly group = new THREE.Group(); readonly interactables: Interactable[] = []; private all: Npc[] = [];
  constructor(private ctx: Ctx) {
    this.group.userData.shared = true;
    for (const id of ['maud', 'anselin', 'lise', 'tobin'] as const) {
      const [x, z] = NPC_AT[id], m = ctx.assets.spawn(`n_${id}`), y = heightAt(x, z); m.root.position.set(x, y, z); m.root.rotation.y = HOME[id]; m.play('Idle', { fade: 0 }); m.mixer.update(this.all.length * 0.9);
      this.group.add(m.root); this.all.push({ id, m, yaw: HOME[id], talking: false }); this.interactables.push({ id, label: LABELS[id], position: new THREE.Vector3(x, y, z), radius: id === 'tobin' ? 2.2 : 2.6 });
    }
  }
  update(dt: number): void {
    this.ctx.camera.getWorldPosition(eye);
    for (const n of this.all) {
      const p = n.m.root.position, dx = eye.x - p.x, dz = eye.z - p.z, d = Math.hypot(dx, dz), want = d < NOTICE ? Math.atan2(dx, dz) : HOME[n.id];
      const gap = Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)); n.yaw += gap * (1 - Math.exp(-4.2 * dt)); n.m.root.rotation.y = n.yaw;
      const talk = n.talking ? d < CHAT + 0.6 : d < CHAT; if (talk !== n.talking) { n.talking = talk; n.m.play(talk ? 'Talk' : 'Idle', { fade: 0.35 }); }
      if (d < 40) n.m.mixer.update(dt);
    }
  }
  dispose(): void { for (const n of this.all) n.m.mixer.stopAllAction(); }
}
