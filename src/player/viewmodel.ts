/** Bras et armes à la première personne : clips du GLB s'ils existent, animation procédurale par-dessus. */
import * as THREE from 'three';
import type { ArmsClip, Ctx, Dir, HeroId, ModelInstance } from '../core/types';
import { clamp, damp } from '../core/math';
import { BladeTrail } from './trail';
import { FallbackArms } from './fallbackArms';
import { Spring3 } from './spring';
import type { SwingMachine } from './swing';
import {
  BOW_AIM, BOW_AWAY, BOW_IDLE, CUTS, GUARDS, HAFT_GRIP, IDLE, RAISED, SHIELD_AWAY, SHIELD_GUARDS, SHIELD_IDLE, SLAMMED,
  STRING_FULL, STRING_REST, THRUST, copyPose, mixPose, newPose, type Pose,
} from './poses';

export interface ViewState {
  swing: SwingMachine; guardUp: boolean; guardDir: Dir; running: boolean; pace: number; stride: number;
  /** Mouvement de souris de l'image, en radians. */
  lookX: number; lookY: number;
  drawing: boolean; draw: number; vy: number;
  /** Bras sortis du cadre : village, mort. */
  lowered: boolean; nearWall: boolean; flaming: boolean; boosted: boolean;
}
const CLIP: Record<Dir, ArmsClip> = { left: 'Swing_Left', right: 'Swing_Right', up: 'Swing_Up', down: 'Swing_Down' };
const PUSH: Record<Dir, readonly [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
const tip = new THREE.Vector3(), base = new THREE.Vector3(), hand = new THREE.Vector3(), v = new THREE.Vector3();
const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const goalR = newPose(), goalL = newPose(), box = new THREE.Box3(), euler = new THREE.Euler();

export class ViewModel {
  private readonly rig = new THREE.Group();
  private readonly trail = new BladeTrail();
  private arms: ModelInstance | null = null;
  private weapon: ModelInstance | null = null;
  private off: ModelInstance | null = null;
  private nocked: ModelInstance | null = null;
  private fallback: FallbackArms | null = null;
  private hero: HeroId = 'brenna';
  private boneR: THREE.Object3D | null = null;
  private boneL: THREE.Object3D | null = null;
  private readonly right = newPose();
  private readonly left = newPose();
  private readonly offset = new THREE.Vector3();
  private readonly shift = new Spring3(170, 15);
  private readonly turn = new Spring3(150, 13);
  private readonly sway = new THREE.Vector2();
  private length = 1;
  private lower = 1;
  private retract = 0;
  private run = 0;
  private breath = 0;
  private skill = 0;
  private skillFor = 0;
  private hold = 0;

  constructor(private readonly ctx: Ctx) {
    this.rig.name = 'hero_view';
    ctx.camera.add(this.rig, this.trail.mesh);
  }

  setHero(id: HeroId): void {
    this.unload();
    this.hero = id;
    const { assets } = this.ctx;
    const arms = this.arms = assets.spawn('fps_arms');
    this.rig.add(arms.root);
    this.boneR = arms.bone('weapon_r') ?? this.socket(0.3, arms.root);
    this.boneL = arms.bone('shield_l') ?? this.socket(-0.3, arms.root);
    this.weapon = assets.spawn(id === 'oric' ? 'w_marteau' : id === 'sifa' ? 'w_dague' : 'w_epee');
    this.weapon.root.name = 'hero_weapon';
    box.setFromObject(this.weapon.root);
    this.length = clamp(box.max.y, 0.3, 1.5);
    this.boneR.add(this.weapon.root);
    if (id !== 'oric') {
      this.off = assets.spawn(id === 'sifa' ? 'w_arc' : 'w_bouclier');
      this.off.root.name = 'hero_offhand';
      this.boneL.add(this.off.root);
    }
    if (id === 'sifa') { this.nocked = assets.spawn('w_fleche'); this.nocked.root.visible = false; this.rig.add(this.nocked.root); }
    copyPose(this.right, IDLE[id]);
    copyPose(this.left, id === 'sifa' ? BOW_IDLE : SHIELD_IDLE);
    if (arms.placeholder) { this.fallback = new FallbackArms(); this.rig.add(this.fallback.group); }
    else this.calibrate(arms);
    this.rig.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
    this.shift.reset(); this.turn.reset(); this.trail.clear(); this.skill = this.hold = 0; this.lower = 1;
  }
  private socket(x: number, root: THREE.Object3D): THREE.Object3D {
    const b = new THREE.Object3D(); b.position.set(x, -0.3, -0.6); root.add(b); return b;
  }

  /** Le GLB peut regarder +Z et ses os avoir un repère quelconque : on redresse, puis on garde la main dans le cadre. */
  private calibrate(arms: ModelInstance): void {
    arms.play('Idle', { fade: 0 }); arms.mixer.update(0.001);
    const cam = this.ctx.camera;
    const local = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return rel.multiplyMatrices(inv.copy(cam.matrixWorld).invert(), o.matrixWorld); };
    this.rig.position.set(0, 0, 0); this.rig.quaternion.identity(); this.offset.set(0, 0, 0);
    cam.updateWorldMatrix(true, false);
    const r = this.boneR!, l = this.boneL!;
    v.setFromMatrixPosition(local(r)); const z = v.z;
    v.setFromMatrixPosition(local(l));
    if (z + v.z > 0.1) arms.root.rotation.y += Math.PI;
    const align = (bone: THREE.Object3D, item: THREE.Object3D, pose: Pose, tolerance: number) => {
      local(bone).decompose(v, qa, tip);
      item.scale.setScalar(1 / Math.max(1e-3, tip.x));
      if (qa.angleTo(pose.q) > tolerance) item.quaternion.copy(qa.invert().multiply(pose.q));
    };
    align(r, this.weapon!.root, IDLE[this.hero], 0.9);
    if (this.off) align(l, this.off.root, this.left, 0.9);
    v.setFromMatrixPosition(local(r));
    this.offset.set(clamp(v.x, 0.12, 0.42) - v.x, clamp(v.y, -0.42, -0.18) - v.y, clamp(v.z, -0.9, -0.42) - v.z);
  }

  /* --- impulsions --- */
  swing(m: SwingMachine): void {
    this.arms?.play(m.kind === 'thrust' ? 'Thrust' : CLIP[m.dir], { loop: false, duration: m.duration, restart: true, fade: 0.06 });
    this.hold = m.duration;
  }
  /** Le métal mord : l'arme est retenue à contre-sens. */
  impact(dir: Dir, power: number): void {
    const [x, y] = PUSH[dir];
    this.shift.kick(-x * 1.5 * power, -y * 1.5 * power, 1.1 * power);
    this.turn.kick(-y * 5 * power, x * 5 * power, x * 4 * power);
  }
  clang(dir: Dir): void { this.impact(dir, 1.7); }
  blocked(dir: Dir, power: number): void {
    const [x, y] = PUSH[dir];
    this.shift.kick(-x * 0.7 * power, -y * 0.5 * power - 0.4, 2.1 * power); this.turn.kick(2.5 * power, 0, -x * 3 * power);
  }
  parried(): void {
    this.shift.kick(0.2, 0.7, -2.4); this.turn.kick(3, -2.5, 2);
    this.arms?.play('Parry', { loop: false, duration: 0.35, restart: true, fade: 0.04 }); this.hold = 0.35;
  }
  staggered(time: number): void {
    this.shift.kick(0.6, -1.9, 1.4); this.turn.kick(-4, 2, 5);
    this.arms?.play('Stagger', { loop: false, duration: time, restart: true, fade: 0.06 }); this.hold = time;
  }
  startDraw(time: number): void { this.arms?.play('Bow_Draw', { loop: false, duration: time, restart: true, fade: 0.08 }); }
  loosed(power: number): void {
    this.shift.kick(0, 0.4, 1.7 * power); this.turn.kick(2.2 * power, 0, 1.2);
    this.arms?.play('Bow_Release', { loop: false, duration: 0.26, restart: true, fade: 0.03 }); this.hold = 0.26;
  }
  castSkill(time: number): void {
    this.skill = 0; this.skillFor = time;
    this.arms?.play('Skill', { loop: false, duration: time, restart: true, fade: 0.08 }); this.hold = time;
  }
  refuse(): void { this.shift.kick(0.25, -0.5, 0.2); }

  update(dt: number, s: ViewState): void {
    const arms = this.arms, weapon = this.weapon;
    if (!arms || !weapon || !this.boneR || !this.boneL) return;
    this.lower = damp(this.lower, s.lowered ? 1 : 0, 7, dt);
    this.rig.visible = this.lower < 0.97;
    this.hold = Math.max(0, this.hold - dt);
    this.skillFor = Math.max(0, this.skillFor - dt); this.skill += dt;
    this.shift.update(dt); this.turn.update(dt);
    this.breath = (this.breath + dt) % 1000;
    if (this.hero === 'sifa') weapon.root.visible = s.swing.busy || s.guardUp;

    const rateR = this.targetRight(s), rateL = this.targetLeft(s);
    this.follow(this.right, goalR, rateR, dt); this.follow(this.left, goalL, rateL, dt);
    if (this.fallback) {
      this.boneR.position.copy(this.right.p); this.boneR.quaternion.copy(this.right.q);
      this.boneL.position.copy(this.left.p); this.boneL.quaternion.copy(this.left.q);
      this.placeFallback();
    } else {
      this.loopClip(s);
      arms.mixer.update(dt);
    }
    this.placeRig(dt, s);
    this.placeArrow(s);
    if (this.rig.visible) this.sample(s);
    this.trail.update(dt, s.flaming, s.boosted);
  }
  private follow(a: Pose, b: Pose, rate: number, dt: number): void { mixPose(a, a, b, rate === Infinity ? 1 : 1 - Math.exp(-rate * dt)); }

  /** Choisit la pose visée et la vitesse à laquelle la main la rejoint. */
  private targetRight(s: ViewState): number {
    const w = s.swing;
    if (this.skillFor > 0 && this.hero !== 'sifa') {
      const low = this.hero === 'oric' && this.skill > 0.36;
      copyPose(goalR, low ? SLAMMED : RAISED);
      return low ? 34 : 12;
    }
    if (w.busy) {
      const p = w.kind === 'thrust' ? THRUST : CUTS[w.dir];
      if (w.phase === 'windup') { copyPose(goalR, p.windup); return 4.6 / w.windupTime; }
      if (w.phase === 'active') {
        if (w.to < 0.5) mixPose(goalR, p.windup, p.mid, w.to * 2); else mixPose(goalR, p.mid, p.end, w.to * 2 - 1);
        return Infinity;
      }
      // La lame finit sa course avant de revenir.
      copyPose(goalR, w.k < 0.3 ? p.end : IDLE[this.hero]);
      return 13;
    }
    if (this.hero === 'sifa' && s.drawing) { mixPose(goalR, STRING_REST, STRING_FULL, s.draw); return 26; }
    if (s.guardUp && this.hero !== 'brenna') { copyPose(goalR, GUARDS[s.guardDir]); return 22; }
    copyPose(goalR, IDLE[this.hero]);
    if (s.guardUp) { goalR.p.x += 0.05; goalR.p.z += 0.08; }
    return 11;
  }
  private targetLeft(s: ViewState): number {
    if (this.hero === 'sifa') {
      copyPose(goalL, s.drawing ? BOW_AIM : s.swing.busy || s.guardUp ? BOW_AWAY : BOW_IDLE);
      return s.drawing ? 16 : 10;
    }
    if (s.guardUp) { copyPose(goalL, SHIELD_GUARDS[s.guardDir]); return 24; }
    copyPose(goalL, s.swing.busy ? SHIELD_AWAY : SHIELD_IDLE);
    return 10;
  }
  private loopClip(s: ViewState): void {
    if (this.hold > 0 || s.swing.busy || s.drawing) return;
    this.arms!.play(s.guardUp ? 'Block' : s.running ? 'Run' : 'Idle', { fade: s.guardUp ? 0.07 : 0.18 });
  }
  private placeFallback(): void {
    const f = this.fallback!;
    f.place(0, this.right.p);
    if (this.hero === 'oric') hand.set(0, HAFT_GRIP, 0).applyQuaternion(this.right.q).add(this.right.p); else hand.copy(this.left.p);
    if (this.hero === 'brenna') hand.z += 0.05;
    f.place(1, hand);
  }

  /** Inertie, balancement, respiration, course, recul : tout ce qui bouge l'ensemble. */
  private placeRig(dt: number, s: ViewState): void {
    this.sway.x = damp(this.sway.x, clamp(dt > 0 ? s.lookX / dt : 0, -7, 7), 12, dt);
    this.sway.y = damp(this.sway.y, clamp(dt > 0 ? s.lookY / dt : 0, -7, 7), 12, dt);
    this.retract = damp(this.retract, s.nearWall && !s.swing.busy ? 1 : 0, 9, dt);
    this.run = damp(this.run, s.running && !s.swing.busy ? s.pace : 0, 8, dt);
    const calm = s.swing.busy || s.guardUp || s.drawing ? 0.35 : 1;
    const bob = s.pace * calm, a = s.stride * Math.PI;
    const p = this.rig.position, sh = this.shift.value, t = this.turn.value;
    p.set(
      this.offset.x + sh.x + Math.cos(a) * 0.016 * bob - this.sway.x * 0.006,
      this.offset.y + sh.y - Math.abs(Math.sin(a)) * 0.02 * bob + Math.sin(this.breath * 1.7) * 0.004 * calm
        + this.sway.y * 0.005 - this.lower * 0.75 - this.run * 0.05 - clamp(s.vy * 0.012, -0.05, 0.05) - this.retract * 0.05,
      this.offset.z + sh.z + this.retract * 0.2,
    );
    euler.set(
      t.x * 0.22 - this.sway.y * 0.012 - this.run * 0.1 + this.retract * 0.25 - this.lower * 0.4,
      t.y * 0.22 - this.sway.x * 0.014 + this.run * 0.08,
      t.z * 0.22 + this.sway.x * 0.01 + Math.cos(a) * 0.012 * bob,
    );
    this.rig.quaternion.setFromEuler(euler);
    if (this.fallback) return;
    // Bras animés : la trajectoire procédurale accentue le clip ; sans clip, elle le remplace davantage.
    const clip = this.arms!.clips.length > 0, idle = IDLE[this.hero];
    const guardL = s.guardUp && this.hero === 'brenna';
    v.subVectors(guardL ? this.left.p : this.right.p, guardL ? SHIELD_IDLE.p : idle.p);
    p.addScaledVector(v, clip ? (guardL ? 0.3 : 0.16) : 0.8);
    qb.copy(idle.q).invert().premultiply(this.right.q);
    this.rig.quaternion.multiply(qa.identity().slerp(qb, clip ? 0.05 : 0.3));
  }
  private placeArrow(s: ViewState): void {
    if (!this.nocked || !this.boneL) return;
    const o = this.nocked.root;
    o.visible = s.drawing;
    if (!s.drawing) return;
    if (this.fallback) { o.position.copy(this.right.p); o.quaternion.copy(this.right.q); return; }
    this.rig.updateWorldMatrix(true, false); inv.copy(this.rig.matrixWorld).invert();
    this.boneR!.updateWorldMatrix(true, false); this.boneL.updateWorldMatrix(true, false);
    o.position.setFromMatrixPosition(rel.multiplyMatrices(inv, this.boneR!.matrixWorld));
    v.setFromMatrixPosition(rel.multiplyMatrices(inv, this.boneL.matrixWorld)).sub(o.position).normalize();
    o.quaternion.setFromUnitVectors(tip.set(0, 1, 0), v);
  }
  private sample(s: ViewState): void {
    if (s.swing.phase !== 'active' || s.swing.kind === 'thrust' || !this.weapon) return;
    const cam = this.ctx.camera;
    this.weapon.root.updateWorldMatrix(true, false);
    cam.updateWorldMatrix(true, false);
    rel.multiplyMatrices(inv.copy(cam.matrixWorld).invert(), this.weapon.root.matrixWorld);
    this.trail.add(tip.set(0, this.length * 0.98, 0).applyMatrix4(rel), base.set(0, this.length * 0.45, 0).applyMatrix4(rel));
  }

  private unload(): void {
    // Géométries et matériaux des modèles appartiennent à la bibliothèque : on ne libère que nos clones.
    for (const m of [this.weapon, this.off, this.nocked, this.arms]) {
      if (!m) continue;
      m.mixer.stopAllAction(); m.mixer.uncacheRoot(m.root); m.root.removeFromParent();
    }
    this.weapon = this.off = this.nocked = this.arms = null;
    this.fallback?.dispose(); this.fallback = null;
    this.rig.clear();
  }
  dispose(): void { this.unload(); this.trail.dispose(); this.rig.removeFromParent(); }
}
