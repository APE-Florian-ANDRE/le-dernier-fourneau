/** Pose une main sur un manche donné : l'avant-bras et le bras suivent, l'épaule flotte hors du cadre. */
import * as THREE from 'three';
import type { ModelInstance } from '../core/types';

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), grip = new THREE.Quaternion();
const axis = new THREE.Vector3(), palm = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), v = new THREE.Vector3();
const fore = new THREE.Vector3(), upper = new THREE.Vector3(), m = new THREE.Matrix4();

export class ArmHold {
  private readonly shoulder = new THREE.Object3D();
  private readonly bones: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D];
  /** Ce que le clip a écrit, rendu au mélangeur avant l'image suivante : il ne réécrit pas une valeur inchangée. */
  private readonly clip = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly rest = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly upperLength: number;
  private readonly foreLength: number;
  private readonly offset: THREE.Vector3;
  private readonly turn: THREE.Quaternion;

  static find(arms: ModelInstance, hand: 'l' | 'r'): ArmHold | null {
    const a = arms.bone(`upperarm_${hand}`), b = arms.bone(`forearm_${hand}`), c = arms.bone(`hand_${hand}`), g = arms.bone(hand === 'r' ? 'weapon_r' : 'shield_l');
    return a?.parent && b && c && g ? new ArmHold(hand, a, b, c, g) : null;
  }
  private constructor(private readonly hand: 'l' | 'r', a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, g: THREE.Object3D) {
    a.parent!.add(this.shoulder); this.shoulder.add(a);
    this.bones = [a, b, c];
    this.bones.forEach((o, i) => this.clip[i]!.copy(o.quaternion));
    this.rest[0]!.copy(a.quaternion); this.rest[1]!.copy(b.quaternion);
    this.upperLength = b.position.length(); this.foreLength = c.position.length();
    this.offset = g.position.clone(); this.turn = g.quaternion.clone().invert();
  }
  /** À appeler avant puis après la mise à jour du mélangeur. */
  before(): void { for (let i = 0; i < 3; i++) this.bones[i]!.quaternion.copy(this.clip[i]!); this.shoulder.position.set(0, 0, 0); }
  after(): void { for (let i = 0; i < 3; i++) this.clip[i]!.copy(this.bones[i]!.quaternion); }

  /**
   * `item` : objet dont +Y suit le manche ; la main se ferme à la hauteur `y`.
   * `foreDir`, `upperDir` : directions coude → poignet et épaule → coude, repère caméra. `k` : part de la prise face au clip.
   * `rolled` : la main suit aussi le tranchant (+X) de l'objet, au lieu de prolonger l'avant-bras.
   */
  take(item: THREE.Object3D, y: number, foreDir: THREE.Vector3, upperDir: THREE.Vector3, cam: THREE.Camera, k = 1, rolled = false): void {
    if (k <= 0.001) return;
    const [a, b, c] = this.bones;
    cam.updateWorldMatrix(true, false); item.updateWorldMatrix(true, false); this.shoulder.parent!.updateWorldMatrix(true, false);
    cam.getWorldQuaternion(qa);
    fore.copy(foreDir).normalize().applyQuaternion(qa); upper.copy(upperDir).normalize().applyQuaternion(qa);
    axis.set(0, 1, 0).transformDirection(item.matrixWorld);
    // Les phalanges prolongent l'avant-bras autant que le manche le permet.
    palm.copy(fore).addScaledVector(axis, -fore.dot(axis));
    if (palm.lengthSq() < 0.02) palm.copy(upper).addScaledVector(axis, -upper.dot(axis));
    if (rolled) palm.set(1, 0, 0).transformDirection(item.matrixWorld); else palm.normalize();
    // Os d'attache : à gauche Z suit les phalanges, à droite c'est X.
    if (this.hand === 'l') m.makeBasis(side.crossVectors(axis, palm), axis, palm); else m.makeBasis(palm, axis, side.crossVectors(palm, axis));
    grip.setFromRotationMatrix(m).multiply(this.turn);
    at.set(0, y, 0).applyMatrix4(item.matrixWorld).sub(v.copy(this.offset).applyQuaternion(grip));
    // Du poignet vers l'épaule.
    at.addScaledVector(fore, -this.foreLength).addScaledVector(upper, -this.upperLength);
    this.shoulder.position.copy(this.shoulder.parent!.worldToLocal(at)).sub(a.position).multiplyScalar(k);
    a.quaternion.copy(this.rest[0]!); b.quaternion.copy(this.rest[1]!);
    this.aim(a, upper); this.aim(b, fore);
    b.getWorldQuaternion(qa); c.quaternion.copy(qa.invert().multiply(grip));
    if (k < 0.999) for (let i = 0; i < 3; i++) { qa.copy(this.bones[i]!.quaternion); this.bones[i]!.quaternion.slerpQuaternions(this.clip[i]!, qa, k); }
  }
  /** Tourne un os (axe +Y) vers `dir`, sans torsion parasite. */
  private aim(o: THREE.Object3D, dir: THREE.Vector3): void {
    o.getWorldQuaternion(qa); v.set(0, 1, 0).applyQuaternion(qa);
    qb.setFromUnitVectors(v, dir).multiply(qa);
    o.parent!.getWorldQuaternion(qa); o.quaternion.copy(qa.invert().multiply(qb));
  }
}
