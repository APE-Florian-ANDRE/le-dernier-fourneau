/** Ressort amorti à trois axes, stable quel que soit le pas de temps. */
import * as THREE from 'three';

export class Spring3 {
  readonly value = new THREE.Vector3();
  readonly speed = new THREE.Vector3();
  constructor(private readonly stiffness: number, private readonly damping: number) {}
  kick(x: number, y: number, z: number): void { this.speed.x += x; this.speed.y += y; this.speed.z += z; }
  update(dt: number): void {
    const steps = Math.min(8, Math.max(1, Math.ceil(dt * 120))), h = Math.min(dt, 0.066) / steps;
    for (let n = 0; n < steps; n++) {
      this.speed.addScaledVector(this.value, -this.stiffness * h).multiplyScalar(Math.exp(-this.damping * h));
      this.value.addScaledVector(this.speed, h);
    }
  }
  reset(): void { this.value.set(0, 0, 0); this.speed.set(0, 0, 0); }
}
