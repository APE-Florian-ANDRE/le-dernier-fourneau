/** Bras et armes à la première personne : clips du GLB s'ils existent, animation procédurale par-dessus. */
import * as THREE from 'three';
import { dropSkeletons } from '../core/assets';
import { ARMS, SHAPES } from '../core/looks';
import type { ArmId, ArmsClip, Ctx, Dir, HeroEmote, HeroGesture, HeroId, Look, ModelInstance } from '../core/types';
import { clamp, damp } from '../core/math';
import { EMOTES, EmoteState, FINISHES, sampleTrack } from './emotes';
import { BladeTrail } from './trail';
import { bowFlex, NOCK, REST } from './bowflex';
import { FallbackArms } from './fallbackArms';
import { ArmHold } from './hold';
import { Marques } from './marques';
import { Spring3 } from './spring';
import { SPEAR_CUTS, SPEAR_GUARDS, SPEAR_PLANTED, SPEAR_THRUST, THROW, THROW_BACK, frontArm, frontGrip } from './spear';
import { BOW } from './tuning';
import type { SwingMachine } from './swing';
import {
  BOW_AIM, BOW_AWAY, BOW_ELBOW, BOW_IDLE, CUTS, FIST, FIST_ELBOW, GUARDS, HAFT_GRIP, IDLE, RAISED, SHIELD_AWAY, SHIELD_FOREARM, SHIELD_GUARDS, SHIELD_IDLE, SHIELD_UPPER, SHIELD_VIA,
  HURL, SLAMMED, STRING_ELBOW, THRUST, copyPose, mixPose, newPose, type Pose,
} from './poses';

export interface ViewState {
  swing: SwingMachine; guardUp: boolean; guardDir: Dir; running: boolean; pace: number; stride: number;
  /** Mouvement de souris de l'image, en radians. */
  lookX: number; lookY: number;
  drawing: boolean; draw: number; vy: number;
  /** Bras sortis du cadre : mort. */
  lowered: boolean;
  /** Mains nues : au village, les armes restent au râtelier. */
  bare: boolean; nearWall: boolean; flaming: boolean; boosted: boolean;
}
const CLIP: Record<Dir, ArmsClip> = { left: 'Swing_Left', right: 'Swing_Right', up: 'Swing_Up', down: 'Swing_Down' };
const PUSH: Record<Dir, readonly [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
/** Prise de l'anse au-dessus du fond du seau, et anse en travers du regard. */
const PAIL = { grip: 0.573, turn: 0.35 }, plumb = new THREE.Quaternion(), turned = new THREE.Quaternion();
const tip = new THREE.Vector3(), base = new THREE.Vector3(), hand = new THREE.Vector3(), v = new THREE.Vector3();
const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const goalR = newPose(), goalL = newPose(), home = newPose(), box = new THREE.Box3(), euler = new THREE.Euler();

const foreDir = new THREE.Vector3(), elbow = new THREE.Vector3(), camQ = new THREE.Quaternion();
const UPPER = { l: new THREE.Vector3(0.12, -0.3, -0.9), r: new THREE.Vector3(-0.12, -0.3, -0.9), haft: new THREE.Vector3(0.25, 0.35, -0.9) }, HAFT_FORE = new THREE.Vector3(0.5, 0.55, -0.68);
/** Durée des gestes du village ; 0 : tenu jusqu'au suivant. */
const GESTURE: Record<HeroGesture, number> = { reach: 0.6, warm: 3, drink: 1.7, forge: 0, strike: 0.4, rest: 0 };
/** Montée d'un geste tenu, et fondu d'un geste au suivant. */
const RAISE = 0.45, BLEND = 0.15;
/** Temps laissé aux mains pour se libérer avant un geste demandé par le jeu, ou une mise à mort. */
const PATIENCE = 1.2;

export class ViewModel {
  private readonly rig = new THREE.Group();
  /** Ce que tiennent les mains guidées : mêmes secousses que les bras, sans la trajectoire de l'arme. */
  private readonly held = new THREE.Group();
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
  private length = 1; /** Longueur de l'arme de la forge, avant la silhouette de la nuit. */ private forged = 1;
  /** Ce que l'on frappe avec, moins ce qui s'y accroche : seul lui change de silhouette. */ private readonly gauge = new THREE.Group(); private arm: ArmId | undefined;
  private lower = 1;
  private retract = 0;
  private run = 0;
  private breath = 0;
  private skill = 0;
  private skillFor = 0; /** De qui vient la compétence en cours. */ private cast: HeroId = 'brenna';
  private hold = 0;
  /** Ce que ses choix ont laissé sur lui. */
  private readonly marks: Marques;
  private armL: ArmHold | null = null;
  private armR: ArmHold | null = null;
  /** Part de la main droite tenue par la corde ou le poing nu, face au clip. */
  private takeR = 0;
  private flex: ((k: number) => void) | null = null;
  private tension = 0;
  private twang = 9;
  /** Âge de la bourrade en cours. */
  private bash = 9;
  /** Haut du bras au bouclier : il change de garde sans claquer d'une image à l'autre. */
  private readonly upperL = SHIELD_UPPER.idle.clone();
  private readonly fists = [new THREE.Object3D(), new THREE.Object3D()] as const;
  private readonly nock = new THREE.Object3D();
  private tool: ModelInstance | null = null;
  private gesture: HeroGesture = 'rest';
  private gestureAge = 9;
  /** Poings [gauche, droit] avant miroir : dernière pose affichée, et pose d'où part le geste en cours. */
  private readonly shown = [newPose(), newPose()] as const;
  private readonly start = [newPose(), newPose()] as const;
  private blendAge = BLEND;
  private readonly emotes = new EmoteState();
  /** Prise de la main droite pendant un geste arme en main. */
  private readonly prop = new THREE.Object3D();
  private readonly grip = newPose();
  /** Mains nues à l'écran ; au village, inspecter son arme la sort un instant. */
  private bare = false;
  private armed = false;
  /** Le seau porté au village, et la part de la main qui le tient. */ private pail: ModelInstance | null = null; private handle: number = PAIL.grip; private load = 0; private loaded = false;
  /** Lance : main avant le long de la hampe, et ce que tient cette main. */ private slide = 0.44; private readonly palm = new THREE.Object3D();
  /** Oric et Ilse : part de la main gauche hors du manche. */
  private freed = 0;
  private ring = 9;
  private fallen = false;
  /** Le geste vient de commencer : il part de la main telle que le clip la montre. */
  private fresh = false;

  constructor(private readonly ctx: Ctx) {
    this.rig.name = 'hero_view'; this.marks = new Marques(ctx.assets);
    ctx.camera.add(this.rig, this.held, this.trail.mesh);
  }

  setHero(id: HeroId, look: Look | null = null): void {
    this.unload();
    this.hero = id;
    const { assets } = this.ctx;
    const arms = this.arms = assets.spawn('fps_arms');
    arms.root.name = 'hero_arms';
    this.rig.add(arms.root);
    this.boneR = arms.bone('weapon_r') ?? this.socket(0.3, arms.root);
    this.boneL = arms.bone('shield_l') ?? this.socket(-0.3, arms.root);
    const [main, second] = ARMS[id];
    this.weapon = assets.spawn(main); if (look) assets.coat(this.weapon.root, main, look);
    this.weapon.root.name = 'hero_weapon';
    box.setFromObject(this.weapon.root);
    this.length = this.forged = clamp(box.max.y, 0.3, 1.5);
    this.boneR.add(this.weapon.root);
    if (second) {
      this.off = assets.spawn(second); if (look) assets.coat(this.off.root, second, look);
      this.off.root.name = 'hero_offhand';
      this.held.add(this.off.root);
    }
    // L'arme qui compte : l'arc pour Sifa, la main droite pour les autres. La flèche et les mains n'en sont pas.
    const body = id === 'sifa' ? this.off!.root : this.weapon.root; this.gauge.clear(); this.gauge.scale.set(1, 1, 1); this.arm = undefined; this.gauge.add(...body.children); body.add(this.gauge); this.marks.attach(id, arms, this.gauge);
    if (id === 'sifa') { this.nocked = assets.spawn('w_fleche'); this.nocked.root.visible = false;
      // L'arc seul, avant d'y poser la flèche : sa géométrie est partagée avec celles qui volent.
      this.flex = bowFlex(this.off!.root); this.off!.root.add(this.nocked.root, this.nock); }
    this.tool = assets.spawn('w_marteau'); this.tool.root.scale.setScalar(0.62); this.tool.root.visible = false;
    this.held.add(...this.fists, this.prop, this.palm, this.tool.root); this.slide = 0.44;
    copyPose(this.right, IDLE[id]);
    copyPose(this.left, id === 'sifa' ? BOW_IDLE : SHIELD_IDLE);
    this.upperL.copy(SHIELD_UPPER.idle);
    for (const p of [...this.shown, ...this.start]) copyPose(p, FIST.rest);
    this.blendAge = BLEND;
    if (arms.placeholder) { this.fallback = new FallbackArms(); this.rig.add(this.fallback.group); }
    else { this.calibrate(arms); this.armL = ArmHold.find(arms, 'l'); this.armR = ArmHold.find(arms, 'r'); }
    for (const g of [this.rig, this.held]) g.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
    this.shift.reset(); this.turn.reset(); this.trail.clear(); this.skill = this.hold = this.takeR = this.tension = 0; this.lower = 1; this.twang = this.bash = this.gestureAge = 9; this.gesture = 'rest';
    this.emotes.reset(); this.armed = false; this.freed = 0; this.ring = 9;
    // Rien à l'écran avant la première mise à jour : elle seule sait si l'arme est rangée.
    this.rig.visible = this.held.visible = false;
  }
  /** L'arme trouvée en route garde sa silhouette toute la nuit, puis celle de la forge revient. */
  private shape(arm: ArmId | undefined): void {
    if (arm === this.arm) return; this.arm = arm; const [x, y, z] = arm ? SHAPES[arm] : [1, 1, 1];
    // L'arc ne s'épaissit que de côté : en profondeur, la corde quitterait la flèche et les doigts.
    if (this.hero === 'sifa') this.gauge.scale.set(z, y, 1); else { this.gauge.scale.set(x, y, z); this.length = this.forged * y; }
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
    // La lance suit ses propres poses : la main se ferme sur elle, rien à redresser.
    align(r, this.weapon!.root, IDLE[this.hero], this.hero === 'ilse' ? Infinity : 0.9);
    v.setFromMatrixPosition(local(r));
    this.offset.set(clamp(v.x, 0.12, 0.42) - v.x, clamp(v.y, -0.42, -0.18) - v.y, clamp(v.z, -0.9, -0.42) - v.z);
  }

  /* --- impulsions --- */
  swing(m: SwingMachine): void {
    this.hush();
    this.arms?.play(m.kind === 'thrust' ? 'Thrust' : CLIP[m.dir], { loop: false, duration: m.duration, restart: true, fade: 0.06 });
    this.hold = m.duration;
  }
  /** Coup abandonné avant son terme : le clip rend aussitôt la main à la garde ou au repos. */
  interrupt(): void { this.hold = 0; this.hush(); }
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
  /** Bourrade : ce qui garde part droit devant et revient. Seule la profondeur change, le point de visée reste libre. */
  shove(): void { this.hush(); this.bash = 0; this.shift.kick(0, 0, this.hero === 'oric' ? -3.6 : -2); }
  private get thrustOut(): number { return this.bash < 0.12 ? 1 : Math.max(0, 1 - (this.bash - 0.12) / 0.16); }
  parried(): void {
    this.hush();
    this.shift.kick(0.2, 0.7, -2.4); this.turn.kick(3, -2.5, 2);
    this.arms?.play('Parry', { loop: false, duration: 0.35, restart: true, fade: 0.04 }); this.hold = 0.35;
  }
  staggered(time: number): void {
    this.hush();
    this.shift.kick(0.6, -1.9, 1.4); this.turn.kick(-4, 2, 5);
    this.arms?.play('Stagger', { loop: false, duration: time, restart: true, fade: 0.06 }); this.hold = time;
  }
  loosed(power: number): void {
    this.hush();
    this.shift.kick(0, 0.4, 1.7 * power); this.turn.kick(2.2 * power, 0, 1.2);
    this.hold = 0.26; this.twang = this.ring = 0;
  }
  /** `as` : le héros dont c'est la compétence. */
  castSkill(time: number, as: HeroId = this.hero): void {
    this.hush(); this.cast = as;
    this.skill = 0; this.skillFor = time;
    // La chaîne d'Ilse ne s'abat pas : Oric pousse la hampe devant lui, Brenna garde l'épée basse et ouvre le bouclier.
    const clip = as !== 'ilse' ? 'Skill' : this.hero === 'oric' ? 'Thrust' : this.hero === 'brenna' ? 'Idle' : 'Skill';
    this.arms?.play(clip, { loop: clip === 'Idle', duration: clip === 'Idle' ? undefined : time, restart: clip !== 'Idle', fade: 0.08 }); this.hold = time;
    // La Volée part sans corde bandée au préalable : la main se pose sur la corde tirée, pas à l'origine de l'arc.
    if (this.hero === 'sifa' && as === 'sifa') this.nock.position.set(0, NOCK.y, NOCK.rest + NOCK.draw * BOW.volleyDraw);
  }
  /** Prend un seau plein ou un pot de braises, ou s'en défait. `heat` : l'éclat des braises. */
  carry(on: boolean, what?: 'braises', heat = 1): void {
    this.loaded = on; if (!on || !this.arms) return; const id = what ? 'p_pot_braises' : 'p_seau_plein';
    if (this.pail?.root.name !== id) { this.pail?.root.removeFromParent(); this.pail = this.ctx.assets.spawn(id); this.pail.root.name = id; this.pail.root.traverse((o) => { o.castShadow = false; o.frustumCulled = false; }); this.held.add(this.pail.root); }
    this.handle = what ? 0.533 : PAIL.grip; if (what) this.pail.root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshStandardMaterial) { const full = (m.userData['full'] ??= m.emissiveIntensity) as number; m.emissiveIntensity = full * heat; } });
  }
  /** Il pend toujours d'aplomb sous la main, où que l'on regarde. */
  private hang(right: Pose): void {
    if (!this.pail) return; const { root } = this.pail; root.visible = this.bare && this.load > 0.02; if (!root.visible) return;
    this.ctx.camera.getWorldQuaternion(plumb); const yaw = Math.atan2(2 * (plumb.w * plumb.y + plumb.x * plumb.z), 1 - 2 * (plumb.y * plumb.y + plumb.x * plumb.x));
    root.quaternion.copy(plumb.invert()).multiply(turned.setFromAxisAngle(tip.set(0, 1, 0), yaw + PAIL.turn));
    root.position.copy(right.p).addScaledVector(tip.set(0, 1, 0).applyQuaternion(root.quaternion), -this.handle);
  }
  act(what: HeroGesture): void {
    this.hush();
    const t = this.gestureAge, long = GESTURE[what];
    // Relancé en cours de route, un geste tenu reprend à la même hauteur : les mains ne replongent pas.
    if ((what === 'warm' || what === 'drink') && what === this.gesture && t < long) { this.gestureAge = Math.max(0, Math.min(t, long - t, RAISE)); return; }
    this.gesture = what; this.gestureAge = 0;
    // La frappe reste nette : elle seule part sans fondu.
    if (what === 'strike') { this.blendAge = BLEND; this.shift.kick(0, -0.5, 0.2); return; }
    this.blendAge = 0;
    for (const side of [0, 1] as const) copyPose(this.start[side], this.shown[side]);
  }
  /* --- gestes arme en main --- */
  emote(what: HeroEmote): void { this.emotes.ask(what, EMOTES[this.hero][what], what === 'inspect' ? 0.5 : PATIENCE); }
  /** Achevé : l'arme se dégage à sa façon, dans le retour du coup. `shot` : d'un trait. */
  finish(shot: boolean): void {
    const what = this.hero === 'brenna' ? 'epee' : this.hero === 'oric' ? 'marteau' : this.hero === 'ilse' ? 'lance' : shot ? 'arc' : 'dague';
    this.emotes.ask(what, FINISHES[what], shot ? 0 : PATIENCE);
  }
  /** Geste en cours, mise à mort comprise. */
  get showing(): EmoteState['what'] { return this.emotes.what; }
  /** Un ordre est donné : le geste s'arrête dans l'image. */
  hush(): void {
    this.emotes.cut();
    // Au village, l'arme disparaît et les mains remontent d'en bas.
    if (this.armed) { this.armed = false; this.lower = 1; }
  }
  /** Fait vivre le geste demandé ; rend vrai si les bras doivent quitter le cadre pour changer de mains. */
  private gesturing(dt: number, s: ViewState): boolean {
    const e = this.emotes, w = s.swing, kill = (e.what ?? e.pending ?? '') in FINISHES;
    const hands = !s.guardUp && !s.drawing && !s.running && this.skillFor <= 0;
    if (kill) { if (s.guardUp || s.drawing || w.phase === 'windup') this.hush(); }
    else if (e.what && (!hands || w.busy)) this.hush();
    if (!s.bare) this.armed = false;
    else if (!this.armed && e.pending) {
      if (e.pending !== 'inspect') e.cut(); else if (this.lower > 0.9) { this.armed = true; this.lower = 1; }
    }
    const start = kill ? w.phase !== 'active' : hands && !w.busy && (!s.bare || this.armed), was = e.pull;
    if (e.update(dt, start)) {
      // Bras hors du cadre : le geste part de sa première pose, sinon de là où ils sont.
      const m = e.now!, hidden = this.lower > 0.5;
      if (hidden && m.r && e.what === 'unsheathe') { copyPose(this.grip, m.r[0]![1]); if (this.hero === 'ilse') copyPose(this.right, m.r[0]![1]); e.k = 1; } else this.fresh = true;
      if (hidden && m.l && e.what === 'unsheathe') copyPose(this.left, m.l[0]![1]);
      if (e.what === 'unsheathe') this.lower = 0;
    }
    if (was > 0 && e.pull === 0) this.ring = 0;
    const thrown = this.throwing; this.freed = damp(this.freed, e.now?.free || thrown ? 1 : 0, thrown ? 26 : e.now || this.hero === 'ilse' ? 9 : 30, dt);
    const leaving = this.armed ? !e.now : s.bare && e.pending === 'inspect';
    if (this.armed && leaving && this.lower > 0.9) { this.armed = false; this.lower = 1; return false; }
    return leaving;
  }
  /** Halage : la main gauche a quitté la hampe. */
  private get throwing(): boolean { return this.hero === 'ilse' && this.cast === 'ilse' && this.skillFor > 0 && this.skill < THROW_BACK; }
  /** Poing d'où part la chaîne, repère du monde. */
  fist(out: THREE.Vector3): boolean { if (!this.held.visible) return false; const from = this.hero === 'ilse' ? this.palm : this.hero === 'sifa' ? this.boneR : this.boneL; if (!from) return false; from.getWorldPosition(out); return true; }
  /** Amène la main droite où le geste la veut. */
  private guide(dt: number, cam: THREE.Camera): void {
    const e = this.emotes, track = e.now?.r;
    if (this.hero === 'ilse') { this.prop.position.copy(this.right.p); this.prop.quaternion.copy(this.right.q); return; }
    if (e.k <= 0) return;
    this.held.updateWorldMatrix(true, false); this.boneR!.updateWorldMatrix(true, false);
    rel.multiplyMatrices(inv.copy(this.held.matrixWorld).invert(), this.boneR!.matrixWorld).decompose(home.p, home.q, tip);
    if (this.fresh) { this.fresh = false; copyPose(this.grip, home); }
    if (track) { sampleTrack(track, e.age, e.goal); this.follow(this.grip, e.goal, 18, dt); }
    this.prop.position.copy(this.grip.p); this.prop.quaternion.copy(this.grip.q);
    if (!this.armR) { this.boneR!.position.lerp(this.grip.p, e.k); this.boneR!.quaternion.slerp(this.grip.q, e.k); }
  }
  refuse(): void { this.shift.kick(0.25, -0.5, 0.2); }

  update(dt: number, s: ViewState): void {
    const arms = this.arms, weapon = this.weapon;
    if (!arms || !weapon || !this.boneR || !this.boneL) return;
    const st = this.ctx.stats(); this.shape(st.arm); this.marks.show(st);
    const leaving = this.gesturing(dt, s), beaten = this.emotes.what === 'defeat';
    this.bare = s.bare && !this.armed;
    this.lower = damp(this.lower, s.lowered || leaving ? 1 : 0, leaving ? 16 : beaten ? 2.4 : 7, dt);
    // Relevé : la défaite est oubliée.
    if (s.lowered) this.fallen = true; else if (this.fallen) { this.fallen = false; if (beaten) this.hush(); }
    this.rig.visible = this.held.visible = this.lower < 0.97;
    this.hold = Math.max(0, this.hold - dt);
    this.skillFor = Math.max(0, this.skillFor - dt); this.skill += dt;
    this.load = damp(this.load, this.loaded ? 1 : 0, this.loaded ? 9 : 14, dt);
    this.gestureAge += dt; this.blendAge += dt; this.twang += dt; this.ring += dt; this.bash += dt;
    this.shift.update(dt); this.turn.update(dt);
    this.breath = (this.breath + dt) % 1000;
    weapon.root.visible = !this.bare && (this.hero !== 'sifa' || s.swing.busy || s.guardUp || this.emotes.what === 'dague');
    if (this.off) this.off.root.visible = !this.bare;

    const rateR = this.targetRight(s);
    if (this.hero === 'ilse') this.slide = damp(this.slide, frontGrip(s.swing, s.guardUp ? s.guardDir : null, s.running), s.swing.phase === 'active' ? 60 : 14, dt);
    const rateL = this.targetLeft(s);
    this.follow(this.right, goalR, rateR, dt); this.follow(this.left, goalL, rateL, dt);
    if (this.off) { this.off.root.position.copy(this.left.p); this.off.root.quaternion.copy(this.left.q); }
    this.bend(dt, s);
    this.placeFists(s);
    if (this.fallback) {
      this.boneR.position.copy(this.right.p); this.boneR.quaternion.copy(this.right.q);
      this.placeFallback(s);
    } else {
      this.loopClip(s);
      this.armL?.before(); this.armR?.before();
      arms.mixer.update(dt * (s.swing.busy ? s.swing.rate : 1));
      this.armL?.after(); this.armR?.after();
    }
    this.placeRig(dt, s);
    this.grab(dt, s);
    if (this.rig.visible) this.sample(s);
    this.trail.update(dt, s.flaming, s.boosted);
  }
  /** Ferme les mains sur ce qu'elles tiennent, une fois tout en place. */
  private grab(dt: number, s: ViewState): void {
    const cam = this.ctx.camera, e = this.emotes, strung = this.hero === 'sifa' && (s.drawing || this.twang < 0.12 || e.pull >= 0);
    this.guide(dt, cam);
    this.takeR = this.bare ? 1 : damp(this.takeR, strung ? 1 : 0, strung ? 24 : 9, dt);
    if (this.armR) {
      if (this.bare) this.armR.take(this.fists[1], 0, this.from(this.fists[1], FIST_ELBOW[0], FIST_ELBOW[1], FIST_ELBOW[2]), UPPER.r, cam);
      else if (this.hero === 'sifa') this.armR.take(this.nock, 0, this.from(this.nock, STRING_ELBOW[0], STRING_ELBOW[1], STRING_ELBOW[2]), UPPER.r, cam, this.takeR);
      else if (this.hero === 'ilse') this.armR.take(this.prop, 0, this.from(this.prop, FIST_ELBOW[0], FIST_ELBOW[1], FIST_ELBOW[2]), UPPER.r, cam, 1, true);
      if (this.hero !== 'ilse' && !this.bare && e.right && e.k > 0) this.armR.take(this.prop, 0, this.from(this.prop, FIST_ELBOW[0], FIST_ELBOW[1], FIST_ELBOW[2]), UPPER.r, cam, e.k, true);
    }
    if (!this.armL) return;
    if (this.bare) { this.armL.take(this.fists[0], 0, this.from(this.fists[0], -FIST_ELBOW[0], FIST_ELBOW[1], FIST_ELBOW[2]), UPPER.l, cam); return; }
    if (this.hero === 'oric') { this.armL.take(this.weapon!.root, HAFT_GRIP, HAFT_FORE, UPPER.haft, cam, 1 - this.freed); return; }
    if (this.hero === 'ilse') {
      this.palm.position.copy(this.frontHand(v)).lerp(this.left.p, this.freed); this.palm.quaternion.copy(this.right.q).slerp(this.left.q, this.freed);
      frontArm(this.palm.position, v, this.upperL); this.armL.take(this.palm, 0, this.from(this.palm, v.x, v.y, v.z), this.upperL, cam);
      return;
    }
    if (this.hero === 'brenna') {
      // Le bras suit le bouclier : c'est la sangle qui décide de l'avant-bras, jamais l'inverse.
      this.upperL.lerp(SHIELD_UPPER[s.guardUp ? s.guardDir : 'idle'], 1 - Math.exp(-20 * dt));
      this.held.updateWorldMatrix(true, false); this.off!.root.updateWorldMatrix(false, false);
      foreDir.copy(SHIELD_FOREARM).negate().transformDirection(this.off!.root.matrixWorld).applyQuaternion(cam.getWorldQuaternion(camQ).invert());
      this.armL.take(this.off!.root, 0, foreDir, this.upperL, cam);
      return;
    }
    this.armL.take(this.off!.root, 0, this.from(this.off!.root, BOW_ELBOW[0], BOW_ELBOW[1], BOW_ELBOW[2]), UPPER.l, cam);
  }
  /** Prise avant sur la hampe, même repère que les poses. */
  private frontHand(out: THREE.Vector3): THREE.Vector3 { return out.set(0, this.slide, 0).applyQuaternion(this.right.q).add(this.right.p); }
  /** Direction coude → main, repère caméra. */
  private from(item: THREE.Object3D, x: number, y: number, z: number): THREE.Vector3 {
    item.getWorldPosition(foreDir); this.ctx.camera.worldToLocal(foreDir);
    return foreDir.sub(elbow.set(x, y - this.lower * 0.75, z));
  }
  /** Tension de l'arc : la corde suit la main, puis claque et vibre. */
  private bend(dt: number, s: ViewState): void {
    if (!this.flex || !this.nocked) return;
    const pull = this.emotes.pull;
    this.tension = s.drawing ? s.draw : pull >= 0 ? pull : damp(this.tension, 0, 60, dt);
    const ring = this.ring < 0.5 ? Math.cos(this.ring * 95) * Math.exp(-this.ring * 11) * 0.09 : 0;
    this.flex(s.drawing ? this.tension : this.tension - ring);
    const n = this.nock, o = this.nocked.root;
    // Au lâcher, la main reste en arrière : seule la corde repart.
    if (s.drawing || pull >= 0) n.position.set(0, NOCK.y, NOCK.rest + NOCK.draw * this.tension);
    o.visible = s.drawing;
    o.position.copy(n.position); o.quaternion.setFromUnitVectors(tip.set(0, 1, 0), v.subVectors(REST, n.position).normalize());
  }
  /** Mains nues : elles se balancent avec le pas, ou accomplissent un geste. */
  private placeFists(s: ViewState): void {
    const tool = this.tool?.root, g = this.gesture, long = GESTURE[g], t = this.gestureAge;
    const hammer = this.bare && (g === 'forge' || g === 'strike');
    if (tool) tool.visible = hammer;
    if (!this.bare) return;
    const k = long > 0 ? Math.max(0, Math.sin(Math.PI * Math.min(1, t / long))) : 1, a = s.stride * Math.PI, b = Math.min(1, this.blendAge / BLEND), blend = b * b * (3 - 2 * b), wide = 0.05 * s.pace * (s.running ? 1.7 : 1);
    for (const side of [0, 1] as const) {
      const right = side === 1, sign = right ? 1 : -1, f = this.fists[side], step = Math.cos(a) * sign;
      copyPose(goalR, FIST.rest);
      goalR.p.z -= step * wide; goalR.p.y += Math.abs(step) * wide * 0.35 + (s.running ? 0.05 * s.pace : 0) + Math.sin(this.breath * 1.7) * 0.003;
      if (right && this.load > 0) mixPose(goalR, goalR, FIST.pail, this.load);
      if (g === 'warm' || g === 'drink') {
        // Le geste monte, se tient, puis redescend.
        const hold = Math.min(1, Math.min(t, long - t) / RAISE), e = hold <= 0 ? 0 : hold * hold * (3 - 2 * hold);
        mixPose(goalR, goalR, FIST[g], e);
        if (g === 'warm') { goalR.p.x += Math.sin(t * 5) * 0.012 * e * sign; goalR.p.y += Math.cos(t * 5) * 0.008 * e; }
      } else if (g === 'reach' && right) mixPose(goalR, goalR, FIST.reach, k);
      else if (hammer && right) {
        // Marteau : attente basse, levée vive, chute, rebond.
        const u = g === 'strike' ? t / GESTURE.strike : 9;
        if (u < 0.35) mixPose(goalR, FIST.forge, FIST.raised, u / 0.35);
        else if (u < 0.55) mixPose(goalR, FIST.raised, FIST.struck, ((u - 0.35) / 0.2) ** 2);
        else if (u < 1.6) mixPose(goalR, FIST.struck, FIST.forge, (u - 0.55) / 1.05); else copyPose(goalR, FIST.forge);
      }
      if (blend < 1) mixPose(goalR, this.start[side], goalR, blend);
      copyPose(this.shown[side], goalR);
      f.position.copy(goalR.p); f.quaternion.copy(goalR.q); if (right) this.hang(goalR);
      if (!right) { f.position.x *= -1; f.quaternion.set(f.quaternion.x, -f.quaternion.y, -f.quaternion.z, f.quaternion.w); }
      else if (tool) { tool.quaternion.copy(f.quaternion); tool.position.copy(f.position).addScaledVector(tip.set(0, 1, 0).applyQuaternion(f.quaternion), -0.08); }
    }
  }
  private follow(a: Pose, b: Pose, rate: number, dt: number): void { mixPose(a, a, b, rate === Infinity ? 1 : 1 - Math.exp(-rate * dt)); }

  /** Choisit la pose visée et la vitesse à laquelle la main la rejoint. */
  private targetRight(s: ViewState): number {
    const w = s.swing;
    if (this.hero === 'ilse') return this.targetSpear(s);
    if (this.skillFor > 0 && (this.hero !== 'sifa' || this.cast !== 'sifa')) {
      // Onde : l'arme monte, puis s'abat. Chaîne : la main qui tient l'arme s'efface. Cri : elle reste levée.
      if (this.cast === 'ilse') { copyPose(goalR, this.hero === 'sifa' ? HURL : IDLE[this.hero]); return 20; }
      const low = this.cast === 'oric' && this.skill > 0.36;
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
    if (s.guardUp && this.hero !== 'brenna') { copyPose(goalR, GUARDS[s.guardDir]); goalR.p.z -= 0.2 * this.thrustOut; return 22; }
    copyPose(goalR, IDLE[this.hero]);
    if (s.guardUp) { goalR.p.x += 0.05; goalR.p.z += 0.08; }
    return 11;
  }
  private targetSpear(s: ViewState): number {
    const w = s.swing, e = this.emotes;
    if (this.skillFor > 0 && this.cast === 'oric') { const low = this.skill > 0.36; copyPose(goalR, low ? SPEAR_CUTS.down.end : SPEAR_CUTS.down.windup); return low ? 34 : 12; }
    if (this.skillFor > 0) { copyPose(goalR, this.skill < THROW_BACK ? SPEAR_PLANTED : IDLE.ilse); return 13; }
    if (e.now?.r) { sampleTrack(e.now.r, e.age, goalR); return 18; }
    if (w.busy) {
      const p = w.kind === 'thrust' ? SPEAR_THRUST : SPEAR_CUTS[w.dir];
      if (w.phase === 'windup') { copyPose(goalR, p.windup); return 4.6 / w.windupTime; }
      if (w.phase === 'active') { if (w.to < 0.5) mixPose(goalR, p.windup, p.mid, w.to * 2); else mixPose(goalR, p.mid, p.end, w.to * 2 - 1); return Infinity; }
      copyPose(goalR, w.k < 0.3 ? p.end : IDLE.ilse); return 12;
    }
    if (s.guardUp) { copyPose(goalR, SPEAR_GUARDS[s.guardDir]); goalR.p.z -= 0.2 * this.thrustOut; return 20; }
    copyPose(goalR, IDLE.ilse); return 10;
  }
  private targetLeft(s: ViewState): number {
    const e = this.emotes;
    if (this.hero === 'ilse') {
      if (this.throwing) { sampleTrack(THROW, this.skill, goalL); return 30; }
      if (e.now?.l) { sampleTrack(e.now.l, e.age, goalL); return 16; }
      this.frontHand(goalL.p); goalL.q.copy(this.right.q); return this.freed > 0.02 ? 12 : Infinity;
    }
    if (e.now?.l) { sampleTrack(e.now.l, e.age, goalL); return 16; }
    // Une compétence apprise : l'arc s'écarte, le bouclier aussi.
    if (this.skillFor > 0 && this.cast !== this.hero) { copyPose(goalL, this.hero === 'sifa' ? BOW_AWAY : SHIELD_AWAY); return 16; }
    if (this.hero === 'sifa') {
      // Entre deux tirs rapprochés, l'arc reste en visée au lieu de balayer le centre.
      copyPose(goalL, s.drawing ? BOW_AIM : s.swing.busy || s.guardUp ? BOW_AWAY : this.twang < 0.6 ? BOW_AIM : BOW_IDLE);
      if (s.guardUp) goalL.p.z -= 0.22 * this.thrustOut;
      return s.drawing ? 16 : 10;
    }
    copyPose(goalL, s.guardUp ? SHIELD_GUARDS[s.guardDir] : s.swing.busy ? SHIELD_AWAY : SHIELD_IDLE);
    if (s.guardUp) goalL.p.z -= 0.22 * this.thrustOut;
    return this.hero === 'brenna' && this.detour(s.guardUp && s.guardDir === 'up') ? 36 : s.guardUp ? 24 : 10;
  }
  /**
   * Le chemin direct d'une garde à l'autre ferait passer la planche devant le point de visée : on vise d'abord un point de passage.
   * Ne dépend que de la pose courante, donc un changement d'avis en plein trajet reste sûr. L'orientation, elle, ne dévie pas.
   */
  private detour(high: boolean): boolean {
    const p = this.left.p, g = goalL.p;
    if (high) {
      if (p.y < -0.1 && p.x > -0.4) g.copy(SHIELD_VIA.below);
      else if (p.y < 0.2) g.copy(SHIELD_VIA.above);
      else return false;
    } else if (p.y > 0 && p.x > -0.35) g.copy(SHIELD_VIA.side);
    else if (p.y > -0.1 && p.x <= -0.2 && g.x > -0.3) g.copy(SHIELD_VIA.below);
    else if (Math.abs(p.x - g.x) > 0.16 && (p.x > -0.3 || g.x > -0.3)) g.y = SHIELD_VIA.below.y;
    else return false;
    return true;
  }
  private loopClip(s: ViewState): void {
    if (this.hold > 0 || s.swing.busy) return;
    this.arms!.play(s.guardUp ? 'Block' : s.running && !this.bare ? 'Run' : 'Idle', { fade: s.guardUp ? 0.07 : 0.18 });
  }
  private placeFallback(s: ViewState): void {
    const f = this.fallback!;
    f.place(0, this.bare ? this.fists[1].position : this.right.p);
    if (this.bare) hand.copy(this.fists[0].position);
    else if (this.hero === 'oric') hand.set(0, HAFT_GRIP, 0).applyQuaternion(this.right.q).add(this.right.p); else if (this.hero === 'ilse') this.frontHand(hand).lerp(this.left.p, this.freed); else hand.copy(this.left.p);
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
    // Au repos, la tête du marteau est juste au-dessus du réticule : baisser l'arme en course l'y amènerait.
    const dip = this.hero === 'oric' ? 0 : this.run;
    const p = this.rig.position, sh = this.shift.value, t = this.turn.value;
    p.set(
      this.offset.x + sh.x + Math.cos(a) * 0.016 * bob - this.sway.x * 0.006,
      this.offset.y + sh.y - Math.abs(Math.sin(a)) * 0.02 * bob + Math.sin(this.breath * 1.7) * 0.004 * calm
        + this.sway.y * 0.005 - this.lower * 0.75 - dip * 0.05 - clamp(s.vy * 0.012, -0.05, 0.05) - this.retract * 0.05,
      this.offset.z + sh.z + this.retract * 0.2,
    );
    euler.set(
      t.x * 0.22 - this.sway.y * 0.012 - dip * 0.1 + this.retract * 0.25 - this.lower * 0.4,
      t.y * 0.22 - this.sway.x * 0.014 + this.run * 0.08,
      t.z * 0.22 + this.sway.x * 0.01 + Math.cos(a) * 0.012 * bob,
    );
    this.rig.quaternion.setFromEuler(euler);
    this.held.position.copy(p).sub(this.offset); this.held.quaternion.copy(this.rig.quaternion);
    if (this.fallback) return;
    // Bras animés : la trajectoire procédurale accentue le clip ; sans clip, elle le remplace davantage.
    const clip = this.arms!.clips.length > 0, idle = IDLE[this.hero];
    v.subVectors(this.right.p, idle.p);
    p.addScaledVector(v, clip ? 0.16 : 0.8);
    qb.copy(idle.q).invert().premultiply(this.right.q);
    this.rig.quaternion.multiply(qa.identity().slerp(qb, clip ? 0.05 : 0.3));
  }
  private sample(s: ViewState): void {
    if (s.swing.phase !== 'active' || s.swing.kind === 'thrust' || !this.weapon) return;
    const cam = this.ctx.camera;
    this.weapon.root.updateWorldMatrix(true, false);
    cam.updateWorldMatrix(true, false);
    rel.multiplyMatrices(inv.copy(cam.matrixWorld).invert(), this.weapon.root.matrixWorld);
    this.trail.add(tip.set(0, this.length * 0.98, 0).applyMatrix4(rel), base.set(0, this.length * (this.hero === 'ilse' ? 0.78 : 0.45), 0).applyMatrix4(rel));
  }

  private unload(): void {
    this.marks.clear();
    // Géométries et matériaux des modèles appartiennent à la bibliothèque : on ne libère que nos clones.
    for (const m of [this.nocked, this.weapon, this.off, this.tool, this.pail, this.arms]) {
      if (!m) continue;
      m.mixer.stopAllAction(); m.mixer.uncacheRoot(m.root); m.root.removeFromParent(); dropSkeletons(m.root);
    }
    this.weapon = this.off = this.nocked = this.tool = this.pail = this.arms = null; this.loaded = false; this.load = 0; this.armL = this.armR = null; this.flex = null; this.nock.removeFromParent();
    this.fallback?.dispose(); this.fallback = null;
    this.rig.clear(); this.held.clear();
  }
  dispose(): void { this.unload(); this.trail.dispose(); this.rig.removeFromParent(); this.held.removeFromParent(); }
}
