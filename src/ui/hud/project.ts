/** Projection monde vers écran, sans allocation. Une seule instance partagée par le HUD. */
import * as THREE from 'three';

export class Projector {
  w = window.innerWidth; h = window.innerHeight;
  /** Résultat de la dernière projection, en pixels. `on` : devant la caméra et dans le cadre. */
  x = 0; y = 0; on = false; front = false;
  /** Angle vu du dessus : 0 devant, positif à droite, ±π derrière. */
  angle = 0;
  private v = new THREE.Vector3();
  constructor(private camera: THREE.PerspectiveCamera) {
    window.addEventListener('resize', () => { this.w = window.innerWidth; this.h = window.innerHeight; });
  }
  /** Une fois par image, avant les projections : la caméra a bougé depuis le dernier rendu. */
  begin(): void {
    this.camera.updateMatrixWorld();
  }
  at(p: THREE.Vector3, lift = 0, margin = 0.94): this {
    const v = this.v.copy(p);
    v.y += lift;
    v.applyMatrix4(this.camera.matrixWorldInverse);
    this.angle = Math.atan2(v.x, -v.z);
    this.front = v.z < -0.1;
    if (this.front) {
      v.applyMatrix4(this.camera.projectionMatrix);
      this.x = (v.x * 0.5 + 0.5) * this.w; this.y = (0.5 - v.y * 0.5) * this.h;
      this.on = Math.abs(v.x) < margin && Math.abs(v.y) < margin;
    } else this.on = false;
    return this;
  }
}
