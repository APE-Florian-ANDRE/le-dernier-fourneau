/** Corps visible d'un duelliste : modèle d_*, armes en main, geste du moment. Tout clip absent se rabat sur un autre, puis sur une pose calculée. */
import * as THREE from 'three';
import { THROW_TIME } from '../player/spear';
import { dropSkeletons } from '../core/assets';
import type { DuelAnim, DuelPose } from '../core/duel';
import { ARMS, armsOf } from '../core/looks';
import { clamp, damp } from '../core/math';
import type { Assets, Dir, DuelistClip, HeroId, HeroStats, Look, ModelInstance } from '../core/types';
import { bowFlex, NOCK, REST } from '../player/bowflex';
import { wrap } from '../player/guard';
import { BOW, MOVE, SHOVE, WEAPONS } from '../player/tuning';
import { RULES } from './rules';

type Step = 'Walk' | 'Side_L' | 'Side_R' | 'Back';
const STEPS: readonly Step[] = ['Walk', 'Side_L', 'Side_R', 'Back'];
const ANGLE: Readonly<Record<Step, number>> = { Walk: 0, Side_L: Math.PI / 2, Side_R: -Math.PI / 2, Back: Math.PI };
/** Vitesse au sol pour laquelle chaque pas a été animé. */
const PACE: Readonly<Record<Step | 'Run', number>> = { Walk: 3.2, Side_L: 3, Side_R: 3, Back: 2.8, Run: 6.4 };
/** Marge avant de changer de pas, et part du corps qui suit le déplacement entre deux pas. */
const HOLD = 0.2, VEER = 0.55;
/** Vers quoi se rabattre, dans l'ordre. */
const SPARE: Readonly<Partial<Record<DuelistClip, readonly DuelistClip[]>>> = {
  Back: ['Walk'], Side_L: ['Walk'], Side_R: ['Walk'], Run: ['Walk'], Swing_Left: ['Swing_Right'], Swing_Right: ['Swing_Left'], Swing_Up: ['Swing_Down', 'Swing_Right'], Swing_Down: ['Swing_Up', 'Swing_Right'],
  Thrust: ['Swing_Down'], Guard_Left: ['Guard_Right', 'Guard_Up'], Guard_Right: ['Guard_Left', 'Guard_Up'], Guard_Down: ['Guard_Left', 'Guard_Up'], Guard_Up: ['Guard_Left', 'Guard_Right'],
  Parry: ['Guard_Up', 'Guard_Left'], Shove: ['Parry', 'Thrust'], Dodge: ['Side_L'], Skill: ['Swing_Down'], Salute: ['Idle'], Victory: ['Salute', 'Idle'], Defeat: ['Stagger', 'Idle'], Death: ['Defeat'], Stagger: ['Idle'], Bow_Draw: ['Guard_Left'], Bow_Release: ['Idle'],
};
/** Compétence de Sifa : la volée part à cet instant du geste. */
const VOLLEY = 0.15;
const TIP = new THREE.Vector3(0, 1, 0), aim = new THREE.Vector3();
const cap = (d: Dir): 'Up' | 'Down' | 'Left' | 'Right' => (d === 'up' ? 'Up' : d === 'down' ? 'Down' : d === 'left' ? 'Left' : 'Right');

export class DuelBody {
  readonly model: ModelInstance; readonly root: THREE.Object3D;
  private readonly names: ReadonlySet<string>;
  private anim: DuelAnim | '' = ''; private dir: Dir = 'left'; private clip = ''; private rate = 1; private bare = false; private age = 0;
  private step: Step = 'Walk'; private veer = 0; private veerTo = 0; private stride = 0; private fall = 0;
  /** Ressorts de recul : avant, côté, torsion. */
  private rx = 0; private rz = 0; private ry = 0; private vx = 0; private vz = 0; private vy = 0;

  /** Sifa : la dague s'efface quand la main droite tire la corde. */
  private blade: THREE.Object3D | null = null; private shaft: THREE.Object3D | null = null; private flex: ((k: number) => void) | null = null; private pull = 0;

  /** `who` : le champion, qui porte alors son accessoire ; sans lui (en ligne, à l'entraînement), le corps reste nu. `look` : parure de ses armes. */
  constructor(readonly hero: HeroId, assets: Assets, private readonly st: HeroStats, who?: string | null, look?: Look | null) {
    this.model = assets.spawn(`d_${hero}`); this.root = this.model.root; this.root.rotation.order = 'YXZ'; this.root.name = 'duelliste';
    this.names = new Set(this.model.clips.map((c) => c.name));
    // Les accessoires de tous les champions sont dans le modèle : seul celui de `who` se voit.
    this.root.traverse((o) => { if (o.name.startsWith('acc_')) o.visible = o.name === `acc_${who}`; });
    if (this.model.placeholder) this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.scale.set(0.62, 1.98, 0.42); o.position.y = 0.89; } });
    const [right, left] = ARMS[hero];
    const main = assets.spawn(right).root, off = left ? assets.spawn(left).root : null;
    (this.model.bone('weapon_r') ?? this.socket(-0.38)).add(main);
    if (off) (this.model.bone('shield_l') ?? this.socket(0.38)).add(off);
    if (look) {
      // Déjà là, ou posée dès qu'elle arrive : la présentation laisse le temps.
      const dress = (): void => { if (this.gone) return; assets.coat(main, right, look); if (off && left) assets.coat(off, left, look); };
      dress(); void assets.wear(armsOf(hero), look).then(dress);
    }
    if (off && left === 'w_arc') {
      // La déformation se prépare avant d'encocher : la flèche, elle, ne plie pas.
      this.blade = main; this.flex = bowFlex(off); this.shaft = assets.spawn('w_fleche').root; this.shaft.visible = false; off.add(this.shaft);
    }
    // Un seul corps à l'écran : le tri par volume, faux dès que les os bougent, n'épargnerait rien.
    this.root.traverse((o) => { o.frustumCulled = false; });
  }
  private socket(x: number): THREE.Object3D { const o = new THREE.Object3D(); o.position.set(x, 1.05, 0.3); this.root.add(o); return o; }
  private gone = false;
  dispose(): void { this.gone = true; this.model.mixer.stopAllAction(); dropSkeletons(this.root); this.root.removeFromParent(); }

  /** Poing gauche, d'où part la chaîne d'Ilse. */
  fist(out: THREE.Vector3): boolean { const b = this.model.bone('shield_l'); if (b) b.getWorldPosition(out); return !!b; }

  reset(): void {
    this.model.mixer.stopAllAction(); this.anim = this.clip = ''; this.rate = 1; this.age = this.fall = this.veer = this.veerTo = this.stride = 0;
    this.rx = this.rz = this.ry = this.vx = this.vz = this.vy = 0; this.root.visible = true; this.pull = 0; this.flex?.(0);
  }
  /** Le meilleur clip disponible ; '' s'il n'y en a aucun. */
  find(want: DuelistClip): string { return this.names.has(want) ? want : SPARE[want]?.find((c) => this.names.has(c)) ?? (this.names.has('Idle') ? 'Idle' : ''); }

  private play(want: DuelistClip, loop: boolean, duration = 0, fade = 0.09): void {
    const name = this.find(want); this.bare = name !== want; this.rate = 1;
    if (loop && this.clip === name) return;
    this.clip = name;
    if (name) this.model.play(name, { fade, loop, restart: !loop, ...(duration > 0 ? { duration } : null) });
  }
  /** Le buste recule sous le coup. `push` dans le repère du monde. */
  recoil(push: THREE.Vector3, heading: number, power: number, twist: number): void {
    const l = Math.hypot(push.x, push.z); if (l < 1e-4) return;
    const c = Math.cos(heading), s = Math.sin(heading), x = push.x / l, z = push.z / l;
    this.vx = clamp(this.vx + (x * s + z * c) * power, -9, 9); this.vz = clamp(this.vz - (x * c - z * s) * power, -9, 9); this.vy = clamp(this.vy + twist * power * 1.5, -12, 12);
  }

  /** `tell` : temps que l'adversaire laisse voir avant d'armer pour de bon ; l'armement s'étire d'autant. */
  private act(p: DuelPose, tell: number): void {
    const w = WEAPONS[this.hero], swing = this.st.swingTime, up = swing * w.windup, was = this.anim;
    this.age = 0;
    switch (p.anim) {
      case 'idle': case 'move': case 'run': return;
      case 'windup': this.play(`Swing_${cap(p.dir)}`, false, swing); this.rate = up / (up + tell); return;
      // La lame part : même geste, à sa vraie vitesse.
      case 'swing': if (was === 'windup') this.rate = 1; else this.play(`Swing_${cap(p.dir)}`, false, swing, 0.05); return;
      case 'recover': if (was !== 'swing' && was !== 'thrust') this.play('Idle', true); return;
      case 'thrust': this.play('Thrust', false, w.thrustTime * swing / w.time + tell); return;
      case 'guard': this.play(`Guard_${cap(p.dir)}`, true, 0, 0.07); return;
      case 'parry': this.play('Parry', false, 0.35, 0.04); return;
      case 'shove': this.play('Shove', false, SHOVE.time + 0.06, 0.05); return;
      case 'stagger': this.play('Stagger', false, 0, 0.06); return;
      case 'dodge': this.play('Dodge', false, MOVE.dodgeTime + 0.06, 0.05); return;
      case 'draw': this.play('Bow_Draw', false, BOW.drawTime); return;
      case 'loose': this.play('Bow_Release', false, 0.3, 0.03); return;
      case 'skill': this.play('Skill', false, this.hero === 'ilse' ? THROW_TIME + tell : 0, 0.06); return;
      case 'salute': this.play('Salute', false); return;
      case 'victory': this.play('Victory', false); return;
      case 'defeat': this.play('Defeat', false); return;
      case 'dead': this.play('Death', false, 0, 0.06);
    }
  }
  /** Corde, flèche encochée et dague suivent le geste. */
  private string(dt: number, p: DuelPose): void {
    if (!this.flex || !this.shaft || !this.blade) return;
    const drawing = p.anim === 'draw', volley = p.anim === 'skill' && this.age < VOLLEY;
    this.blade.visible = !drawing && p.anim !== 'loose' && p.anim !== 'skill';
    this.shaft.visible = drawing || volley;
    // La corde suit la main ; lâchée, elle revient d'un coup.
    this.pull = drawing ? damp(this.pull, clamp(p.draw, 0, 1), 18, dt) : volley ? this.age / VOLLEY : damp(this.pull, 0, 45, dt);
    this.flex(this.pull);
    if (this.shaft.visible) { this.shaft.position.set(0, NOCK.y, NOCK.rest + NOCK.draw * this.pull); this.shaft.quaternion.setFromUnitVectors(TIP, aim.subVectors(REST, this.shaft.position).normalize()); }
  }
  private walk(p: DuelPose, heading: number): void {
    const v = Math.hypot(p.vx, p.vz);
    if (v < 0.35) { this.veerTo = 0; this.play('Idle', true, 0, 0.18); return; }
    const angle = wrap(Math.atan2(p.vx, p.vz) - heading), off = (s: Step): number => Math.abs(wrap(angle - ANGLE[s]));
    let best = this.step;
    for (const s of STEPS) if (off(s) < off(best) - (best === this.step ? HOLD : 0)) best = s;
    const run = best === 'Walk' && v > 4.8;
    this.step = best; this.veerTo = wrap(angle - ANGLE[best]) * VEER;
    this.play(run ? 'Run' : best, true, 0, 0.18); this.rate = clamp(v / PACE[run ? 'Run' : best], 0.45, 1.7);
  }

  update(dt: number, p: DuelPose, tell: number): void {
    const heading = p.yaw + Math.PI, walking = p.anim === 'idle' || p.anim === 'move' || p.anim === 'run', aimed = p.anim === 'windup' || p.anim === 'guard';
    if (p.anim !== this.anim || (aimed && p.dir !== this.dir)) { this.act(p, tell); this.anim = p.anim; this.dir = p.dir; }
    if (walking) this.walk(p, heading); else this.veerTo = 0;
    this.age += dt; this.model.mixer.update(dt * this.rate);
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) {
      const h = Math.min(left, 0.02);
      this.vx += (-150 * this.rx - 15 * this.vx) * h; this.rx += this.vx * h; this.vz += (-150 * this.rz - 15 * this.vz) * h; this.rz += this.vz * h; this.vy += (-110 * this.ry - 13 * this.vy) * h; this.ry += this.vy * h;
    }
    this.veer = damp(this.veer, this.veerTo, 7, dt);
    this.string(dt, p);
    let pitch = this.rx, roll = this.rz, twist = this.ry, y = 0;
    if (this.bare || !this.clip) [pitch, roll, twist, y] = this.mime(dt, p, pitch, roll, twist);
    const r = this.root;
    r.rotation.set(pitch, heading + this.veer + twist, roll); r.position.set(p.x, p.y + y, p.z);
  }
  /** Sans le clip voulu, le corps dit quand même d'où vient le coup, et s'il garde, chancelle ou tombe. */
  private mime(dt: number, p: DuelPose, pitch: number, roll: number, twist: number): [number, number, number, number] {
    const side = p.dir === 'left' ? 1 : p.dir === 'right' ? -1 : 0, box = !this.clip, k = box ? 1 : 0.5; let y = 0;
    if (box) { const v = Math.min(1, Math.hypot(p.vx, p.vz) / 3); this.stride += dt * v * 9; y = Math.abs(Math.sin(this.stride)) * 0.07 * v; }
    if (p.anim === 'windup') { twist -= side * 0.7 * k; pitch += (p.dir === 'down' ? -0.32 : p.dir === 'up' ? 0.3 : -0.08) * k; }
    else if (p.anim === 'swing' || p.anim === 'thrust') { twist += side * 0.7 * k; pitch += (p.dir === 'up' ? -0.15 : 0.38) * k; }
    else if (p.anim === 'guard') { twist += side * 0.3 * k; pitch += (p.dir === 'up' ? -0.12 : 0.06) * k; }
    else if (p.anim === 'dodge') y -= 0.12 * k;
    else if (p.anim === 'stagger') { pitch -= 0.22 * k; roll += Math.sin(this.age * 7) * 0.14 * k; }
    if (p.anim === 'dead') { this.fall = Math.min(1, this.fall + dt * 2.2); pitch -= this.fall * this.fall * 1.5; y += this.fall * RULES.radius * 0.5; }
    return [pitch, roll, twist, y];
  }
}
