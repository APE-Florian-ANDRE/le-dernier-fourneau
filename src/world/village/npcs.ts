/** Habitants : au travail quand on est loin, ils saluent, se tournent vers le héros, parlent et remettent leur dû. */
import * as THREE from 'three';
import type { Ctx, Interactable, ModelInstance, NpcClip, NpcId } from '../../core/types';
import { BOARD, CHEST, heightAt, HEARTH, NPC_AT, SMITHY } from './plan';

const LABELS: Record<NpcId, string> = { maud: 'Parler à Maud, l’armurière', anselin: 'Ouvrir les coffres du père Anselin', lise: 'Consulter le tableau de guet de Lise', tobin: 'Écouter Tobin' };
/** Regard au travail, en radians (rotation.y ; le modèle regarde +Z). Anselin fait face à son coffre. */
const HOME: Record<NpcId, number> = { maud: SMITHY.ry + 0.35, anselin: Math.atan2(CHEST.x - NPC_AT.anselin[0], CHEST.z - NPC_AT.anselin[1]), lise: BOARD.ry - 0.3, tobin: Math.atan2(HEARTH.x - NPC_AT.tobin[0], HEARTH.z - NPC_AT.tobin[1]) };
/** Distances : il remarque le héros, lui parle, retourne à l'ouvrage, l'aura oublié et le saluera de nouveau. */
const NOTICE = 6.5, CHAT = 3.1, LEAVE = 8, FORGET = 24;
/** `left` : temps restant d'un geste unique, qui prime sur tout le reste. */
interface Npc { id: NpcId; m: ModelInstance; yaw: number; clip: NpcClip; near: boolean; met: boolean; left: number }
const eye = new THREE.Vector3();
export class Villagers {
  readonly group = new THREE.Group(); readonly interactables: Interactable[] = []; private all: Npc[] = []; private off: () => void;
  constructor(private ctx: Ctx) {
    this.group.userData.shared = true;
    for (const id of ['maud', 'anselin', 'lise', 'tobin'] as const) {
      const [x, z] = NPC_AT[id], m = ctx.assets.spawn(`n_${id}`), y = heightAt(x, z); m.root.position.set(x, y, z); m.root.rotation.y = HOME[id];
      const n: Npc = { id, m, yaw: HOME[id], clip: 'Talk', near: false, met: false, left: 0 }; this.loop(n, 'Work', 0); m.mixer.update(this.all.length * 0.9);
      this.group.add(m.root); this.all.push(n); this.interactables.push({ id, label: LABELS[id], position: new THREE.Vector3(x, y, z), radius: id === 'tobin' ? 2.2 : 2.6 });
    }
    // « maud_2 » : la quête porte le nom de qui la donne.
    this.off = ctx.bus.on('quest:claimed', (e) => { const n = this.all.find((k) => e.id.startsWith(`${k.id}_`)); if (n) this.once(n, 'Give'); });
  }
  private has(n: Npc, clip: NpcClip): number { return n.m.clips.find((c) => c.name === clip)?.duration ?? 0; }
  /** Un clip absent se rabat sur le repos. */
  private loop(n: Npc, clip: NpcClip, fade = 0.35): void {
    const c = this.has(n, clip) ? clip : 'Idle';
    if (c !== n.clip) { n.clip = c; n.m.play(c, { fade }); }
  }
  private once(n: Npc, clip: NpcClip): void {
    const d = this.has(n, clip); if (!d) return;
    n.left = d - 0.25; n.clip = clip; n.m.play(clip, { fade: 0.25, loop: false, restart: true });
  }
  update(dt: number): void {
    this.ctx.camera.getWorldPosition(eye);
    for (const n of this.all) {
      const p = n.m.root.position, dx = eye.x - p.x, dz = eye.z - p.z, d = Math.hypot(dx, dz);
      n.near = d < (n.near ? LEAVE : NOTICE); if (d > FORGET) n.met = false;
      const want = n.near ? Math.atan2(dx, dz) : HOME[n.id], gap = Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)); n.yaw += gap * (1 - Math.exp(-4.2 * dt)); n.m.root.rotation.y = n.yaw;
      if (n.left > 0) n.left -= dt;
      else if (n.near && !n.met) { n.met = true; this.once(n, 'Greet'); }
      if (n.left <= 0) this.loop(n, d < (n.clip === 'Talk' ? CHAT + 0.6 : CHAT) ? 'Talk' : n.near ? 'Idle' : 'Work');
      if (d < 40) n.m.mixer.update(dt);
    }
  }
  dispose(): void { this.off(); for (const n of this.all) n.m.mixer.stopAllAction(); }
}
