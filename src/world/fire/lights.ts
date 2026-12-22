/** Réserve fixe de lumières ponctuelles, prêtées aux foyers les plus utiles à l'image. Le nombre ne change jamais : aucun shader recompilé. */
import * as THREE from 'three';

export interface Hearth { x: number; y: number; z: number; power: number; reach: number; color?: number }
interface Slot { light: THREE.PointLight; at: Hearth | null; want: Hearth | null; k: number; phase: number }
const eye = new THREE.Vector3(), fwd = new THREE.Vector3();
export class LightPool {
  readonly group = new THREE.Group(); private slots: Slot[] = []; private score: Float32Array; private wait = 0;
  /** Puissance d'ensemble, baissée à l'aube. */ level = 1;
  constructor(count: number, private hearths: readonly Hearth[]) {
    this.score = new Float32Array(hearths.length);
    for (let i = 0; i < count; i++) { const l = new THREE.PointLight(0xff8a3c, 0, 14, 2); this.group.add(l); this.slots.push({ light: l, at: null, want: null, k: 0, phase: i * 2.3 }); }
  }
  private choose(cam: THREE.Camera): void {
    cam.getWorldPosition(eye); cam.getWorldDirection(fwd); const { hearths, score, slots } = this;
    for (let i = 0; i < hearths.length; i++) {
      const h = hearths[i], dx = h.x - eye.x, dz = h.z - eye.z, d = Math.sqrt(dx * dx + dz * dz) + 0.01, front = (dx * fwd.x + dz * fwd.z) / d;
      score[i] = Math.max(0, d - h.reach * 0.5) * (front > -0.1 ? 1 : 1.7);
      for (const s of slots) if (s.at === h) score[i] -= 2;
    }
    for (const s of slots) s.want = null;
    for (let n = 0; n < slots.length; n++) {
      let b = -1; for (let i = 0; i < score.length; i++) if (score[i] < 1e8 && (b < 0 || score[i] < score[b])) b = i;
      if (b < 0) break; score[b] = 1e9; const h = hearths[b];
      let s: Slot | null = null; for (const o of slots) if (o.at === h) s = o;
      if (s) s.want = h; else for (const o of slots) if (!o.want && !this.chosenLater(o)) { o.want = h; break; }
    }
  }
  private chosenLater(o: Slot): boolean { return !!o.at && this.score[this.hearths.indexOf(o.at)] >= 1e8 && o.want === o.at; }
  update(dt: number, time: number, cam: THREE.Camera): void {
    if ((this.wait -= dt) <= 0) { this.wait = 0.3; this.choose(cam); }
    for (const s of this.slots) {
      if (s.at !== s.want) { s.k = Math.max(0, s.k - dt * 3.5); if (s.k === 0) { s.at = s.want; if (s.at) { s.light.position.set(s.at.x, s.at.y, s.at.z); s.light.distance = s.at.reach; s.light.color.setHex(s.at.color ?? 0xff8a3c); } } }
      else if (s.at) s.k = Math.min(1, s.k + dt * 2.5);
      const f = 0.88 + 0.08 * Math.sin(time * 9.1 + s.phase) + 0.06 * Math.sin(time * 15.7 + s.phase * 3);
      s.light.intensity = s.at ? s.at.power * s.k * f * this.level : 0;
    }
  }
  dispose(): void { for (const s of this.slots) s.light.dispose(); }
}
