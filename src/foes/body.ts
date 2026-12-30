/** Corps visible d'un Sourd : modèle, mixer, pose procédurale. Réutilisé d'un Sourd à l'autre. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Assets, Dir, EliteId, FoeClip, FoeKind, ModelId, ModelInstance } from '../core/types';
import { dropSkeletons } from '../core/assets';
import { clamp, damp } from '../core/math';
import { coalsOf, LOOK, regalia, clapper, sack, trophy } from './elites';
import { wrap } from './shared';
import { SPECS, type FoeSpec } from './specs';

type Step = 'Walk' | 'Back' | 'Side_L' | 'Side_R';
/** Angle de chaque pas par rapport au regard (positif : vers la gauche du Sourd). */
const STEP_ANGLE: Record<Step, number> = { Walk: 0, Side_L: Math.PI / 2, Side_R: -Math.PI / 2, Back: Math.PI };
const STEPS: readonly Step[] = ['Walk', 'Side_L', 'Side_R', 'Back'];
/** Il faut dépasser le pas voisin de cette marge pour en changer : évite les bascules en diagonale. */
const STEP_HOLD = 0.2;
/** Part du corps qui s'oriente vers le déplacement quand il tombe entre deux pas. */
const STEP_TURN = 0.55;

const HOT = new THREE.Color(0xff5a14), PALE = new THREE.Color(0xd8b4a4);
/** Part de la couleur chaude dans l'émission de tout le corps : la braise est portée par le motif, pas par cette teinte. */
const TINT = { hot: 0.045, pale: 0.3 };
/** Ardent tombé : la peau couve à peine, c'est la hotte qui s'emballe, puis se vide. */
const FUSE = { skin: 0.14, coals: 3.4, spent: 0.35 };
interface Skin { mat: THREE.MeshStandardMaterial; color: THREE.Color; intensity: number }

/**
 * Corps en feu : bruit fixe dans le repère du modèle au repos, donc attaché à l'étoffe. Trois zones : roussi, charbon, liseré incandescent.
 * uBraise : ardeur, part brûlée, temps, hauteur du corps ; uFonte : 1 si le métal rougit lui aussi (chef).
 * Un seul programme pour tous les corps : seules ces valeurs changent d'un corps à l'autre.
 */
const VERT_HEAD = 'varying vec3 vBraise;\n#include <common>', VERT_BODY = '#include <begin_vertex>\nvBraise = position;';
const FRAG_HEAD = /* glsl */`
uniform vec4 uBraise; uniform float uFonte; uniform float uLueur; varying vec3 vBraise;
float brH(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float brN(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(brH(i), brH(i + e.yxx), f.x), mix(brH(i + e.xyx), brH(i + e.yyx), f.x), f.y),
    mix(mix(brH(i + e.xxy), brH(i + e.yxy), f.x), mix(brH(i + e.xyy), brH(i + e.yyy), f.x), f.y), f.z);
}
#include <common>`;
const FRAG_BODY = /* glsl */`
// La carte ne porte que le feu derrière les masques ; la teinte des coups, elle, prend tout le corps.
#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance += texture2D(emissiveMap, vEmissiveMapUv).rgb * uLueur;
#endif
if (uBraise.y > 0.001) {
  float brY = clamp(vBraise.y / uBraise.w, 0.0, 1.0);
  float brF = brN(vBraise * 7.0) * 0.56 + brN(vBraise * 17.0 + 4.0) * 0.3 + brN(vBraise * 46.0) * 0.14;
  float brT = uBraise.y * (0.3 + 0.2 * smoothstep(0.3, 0.68, brY) * (1.0 - 0.6 * smoothstep(0.84, 0.94, brY)));
  float brD = brF - brT, brW = max(0.02, fwidth(brF) * 1.2);
  float brB = 1.0 - smoothstep(-0.05, 0.0, brD), brQ = 1.0 - smoothstep(0.02, 0.17, brD);
  float brM = smoothstep(0.25, 0.55, metalnessFactor) * (1.0 - uFonte);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.3, 0.18), brQ * 0.85 * (1.0 - brM * 0.6));
  diffuseColor.rgb *= mix(1.0, 0.16, brB);
  roughnessFactor = mix(roughnessFactor, 0.95, brB * 0.8);
  // Seule une partie du bord rougeoie, par plaques : un liseré continu ferait un dessin, pas une braise.
  float brA = smoothstep(0.36, 0.66, brN(vBraise * 11.0 + 21.0) + 0.1 * sin(uBraise.z * 1.7 + vBraise.x * 14.0));
  float brE = (1.0 - smoothstep(0.0, brW, abs(brD + 0.012))) * mix(0.1, 1.0, brA);
  float brC = smoothstep(0.86, 0.99, 1.0 - abs(brN(vBraise * 34.0 + 9.0) * 2.0 - 1.0)) * brB;
  float brL = 0.62 + 0.38 * sin(uBraise.z * 3.1 + brF * 31.0 + vBraise.y * 9.0);
  totalEmissiveRadiance += uBraise.x * brL * (1.0 - 0.8 * brM) * (brE * mix(vec3(1.5, 0.12, 0.008), vec3(3.4, 0.85, 0.11), brE * brE) + brC * brA * vec3(1.5, 0.17, 0.012));
}`;
function smoulder(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, fire: THREE.IUniform<THREE.Vector4>, metal: number, lamp: THREE.IUniform<number>): void {
  s.uniforms.uBraise = fire; s.uniforms.uFonte = { value: metal }; s.uniforms.uLueur = lamp;
  s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <emissivemap_fragment>', FRAG_BODY);
}
/** Ardeur du feu derrière les masques : au repos, et coup armé. */
const LAMP = { rest: 1.7, wind: 4.2 };
const programKey = (): string => 'sourd_braise';

export class FoeBody {
  readonly model: ModelInstance;
  readonly root: THREE.Object3D;
  private spec: FoeSpec;
  private skins: Skin[] = [];
  private meshes: THREE.Mesh[] = [];
  private clip = '';
  private rate = 1;
  private pending = 0;
  private glow = -1;
  /** Ardeur, part brûlée, temps, hauteur : lu par toutes les matières du corps. */
  private readonly fire: THREE.IUniform<THREE.Vector4> = { value: new THREE.Vector4(0, 0, 0, 1) };
  /** Feu derrière le masque : couve, s’avive quand un coup s’arme, s’éteint avec le Sourd. */
  /** Vigueur de la braise : avivée par une lanterne, soufflée si c'est la sienne. */ kindle = 1;
  private readonly lamp: THREE.IUniform<number> = { value: LAMP.rest };
  /** Braises de la hotte, propres à ce corps, et leur vigueur. */
  private coals: THREE.MeshStandardMaterial[] = [];
  private stoke = 1; private primed = false;
  private stride = 0;
  private lean = 0;
  /** Ressort de recul : inclinaison avant et latérale. */
  private rx = 0; private rz = 0; private vx = 0; private vz = 0;
  /** Torsion du buste sous un coup latéral. */
  private ry = 0; private vy = 0;
  private wind = 0; private hit = 0; private side = 0; private rise = 0;
  private sway = 0; private fall = 0; private flash = 0;
  private entered = 0; private turn = 0; private turned = 0;
  private step: Step = 'Walk'; private veer = 0; private veerTo = 0;
  sink = 0; lift = 0; spin = 0;
  /** Chaleur qui couve (0-1) : phases du chef, ardent sur le point d'éclater. */
  heat = 0;
  /** Taille du modèle : les élites sont un peu plus grands. */
  size = 1;
  private aura: THREE.Color | null = null;
  private worn: THREE.Object3D | null = null;
  private wardrobe = new Map<EliteId, THREE.Object3D>();

  constructor(readonly kind: FoeKind, private readonly assets: Assets, /** Un autre corps que celui de son espèce. */ readonly guise: ModelId = SPECS[kind].model) {
    this.spec = SPECS[kind]; this.fire.value.w = this.spec.height;
    this.model = assets.spawn(guise);
    this.root = this.model.root;
    this.root.rotation.order = 'YXZ';
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      this.meshes.push(m);
      m.material = Array.isArray(m.material) ? m.material.map((k) => this.own(k)) : this.own(m.material);
      // Évite le calcul sommet par sommet de three et laisse de la marge aux poses amples.
      const s = o as THREE.SkinnedMesh;
      if (s.isSkinnedMesh) {
        if (!s.geometry.boundingSphere) s.geometry.computeBoundingSphere();
        s.boundingSphere = (s.geometry.boundingSphere ?? new THREE.Sphere()).clone();
        s.boundingSphere.radius *= 1.6;
      }
    });
  }

  private own(m: THREE.Material): THREE.Material {
    const c = m.clone(), std = c as THREE.MeshStandardMaterial;
    if (std.isMeshStandardMaterial) {
      if (std.emissiveMap) std.emissive.setRGB(0, 0, 0);
      this.skins.push({ mat: std, color: std.emissive.clone(), intensity: std.emissiveIntensity });
      std.onBeforeCompile = (s) => smoulder(s, this.fire, isChief(this.kind) ? 1 : 0, this.lamp);
      std.customProgramCacheKey = programKey;
    }
    return c;
  }

  reset(): void {
    this.lamp.value = LAMP.rest; this.kindle = 1;
    this.ry = this.vy = this.rx = this.rz = this.vx = this.vz = this.wind = this.hit = this.side = this.rise = 0;
    this.sway = this.fall = this.flash = this.sink = this.lift = this.spin = this.lean = this.pending = this.heat = 0;
    this.veer = this.veerTo = this.entered = this.turn = this.turned = 0; this.step = 'Walk';
    this.stride = 0; this.rate = 1; this.clip = '';
    this.fire.value.set(0, 0, 0, this.spec.height); this.setCoals(1); this.primed = false;
    this.model.mixer.stopAllAction();
    this.dress(null); this.carry(false); this.ringer(false); this.bear(null);
    this.root.visible = true;
  }

  /** Habille le corps en élite, ou lui rend son aspect ordinaire. Après `reset`, sur la pose de repos. */
  dress(id: EliteId | null): void {
    this.bare();
    this.size = id ? LOOK[id].size : 1;
    this.root.scale.setScalar(this.size);
    if (id) {
      this.aura = LOOK[id].glow;
      let g = this.wardrobe.get(id);
      if (!g) this.wardrobe.set(id, (g = regalia(id, this.kind, this.root, this.model.bone('chest'), this.spec.height, this.assets)));
      if (id === 'ardent' && !this.coals.length) this.coals = coalsOf(g);
      g.visible = true; this.worn = g; this.shade(this.meshes[0]?.castShadow ?? true);
    }
    this.glow = -1; this.setGlow(0, PALE);
  }
  /** Le charge d'un sac, ou le lui ôte. */
  carry(on: boolean): void {
    if (on) this.sack ??= sack(this.kind, this.root, this.model.bone('chest'), this.spec.height, this.assets);
    if (this.sack) this.sack.visible = on;
  }
  private sack: THREE.Object3D | null = null;
  /** Lui met une cloche sur le dos, ou la lui ôte. */
  ringer(on: boolean): THREE.Object3D | null { if (on) this.bronze ??= clapper(this.kind, this.root, this.model.bone('chest'), this.spec.height, this.assets); if (this.bronze) this.bronze.visible = on; return this.bronze; }
  private bronze: THREE.Object3D | null = null;
  /** Lui passe une arme du héros en travers du dos, ou la lui ôte. */
  bear(arm: ModelId | null): void {
    if (this.arm) this.arm.visible = false;
    this.arm = null; if (!arm) return;
    this.arm = this.arms.get(arm) ?? trophy(arm, this.kind, this.root, this.model.bone('chest'), this.spec.height, this.assets);
    this.arms.set(arm, this.arm); this.arm.visible = true;
  }
  private arm: THREE.Object3D | null = null; private readonly arms = new Map<ModelId, THREE.Object3D>();
  /** L'accessoire tombe et la lueur s'éteint ; la taille reste. */
  bare(): void {
    if (this.worn) this.worn.visible = false;
    this.worn = null; this.aura = null; this.glow = -1;
  }

  dispose(): void {
    this.model.mixer.stopAllAction();
    for (const s of this.skins) s.mat.dispose();
    for (const m of this.coals) m.dispose();
    dropSkeletons(this.root); this.root.removeFromParent();
  }

  clipLength(name: FoeClip): number { return this.model.clips.find((c) => c.name === name)?.duration ?? 0; }

  /** Mouvement continu ; ne relance pas un clip déjà en cours. */
  loop(name: FoeClip, rate = 1, fade = 0.18): void {
    this.rate = rate;
    if (this.clip === name) return;
    this.clip = name;
    this.model.play(name, { fade, loop: true });
  }

  /** Marche dans la direction réelle du déplacement. `angle` : écart entre le regard et la vitesse, positif vers sa gauche. */
  walk(angle: number, speed: number, clipSpeed: Record<Step, number>): void {
    const off = (s: Step): number => Math.abs(wrap(angle - STEP_ANGLE[s]));
    let best: Step = this.step;
    for (const s of STEPS) if (off(s) < off(best) - (best === this.step ? STEP_HOLD : 0)) best = s;
    // Modèle sans pas de côté : la marche ordinaire sert à tout.
    if (best !== 'Walk' && !this.clipLength(best)) best = 'Walk';
    this.step = best;
    this.veerTo = best === 'Walk' && off(best) > 1 ? 0 : wrap(angle - STEP_ANGLE[best]) * STEP_TURN;
    this.loop(best, clamp(speed / this.size / clipSpeed[best], 0.55, 1.9), 0.22);
  }

  /** Geste unique étiré à `duration`. */
  /** `from` : part du geste déjà faite. */
  act(name: FoeClip, duration: number, fade = 0.09, from = 0): void {
    this.rate = 1; this.clip = `!${name}`;
    this.model.play(name, { fade, loop: false, duration: duration > 0 ? duration : undefined, restart: true, from });
  }

  /** Entrée en scène, courue à l'allure réelle : faux dès qu'elle est finie, ou si le modèle n'en a pas. */
  enter(speed: number, dt: number): boolean {
    const long = this.clipLength('Entrance');
    if (this.clip !== '!Entrance') { if (!long || this.entered > 0) return false; this.act('Entrance', 0, 0.12); }
    this.rate = clamp(speed / this.size / this.spec.clipRun, 0.5, 1.6);
    return (this.entered += dt * this.rate) < long - 0.15;
  }

  /** Chute. `turn` : le corps pivote d'autant en tombant. */
  die(name: FoeClip, fade = 0.06, turn = 0, from = 0): void {
    this.act(this.clipLength(name) ? name : 'Death', 0, fade, from); this.turn = this.clipLength(name) ? turn : 0;
  }

  /** Recul du buste. dx, dz : direction de poussée dans le repère du Sourd. */
  recoil(dx: number, dz: number, power: number, twist = 0): void {
    this.vx = clamp(this.vx + dz * power, -9, 9);
    this.vz = clamp(this.vz - dx * power, -9, 9);
    this.vy = clamp(this.vy + twist * power * 1.5, -12, 12);
    this.flash = 1;
  }

  /** wind 0-1 : armement ; hit 0-1 : passage du coup. */
  pose(wind: number, hit: number, dir: Dir): void {
    this.wind = wind; this.hit = hit;
    // « left » = gauche du héros, donc droite (-X local) du Sourd qui lui fait face.
    this.side = dir === 'left' ? 1 : dir === 'right' ? -1 : 0;
    this.rise = dir === 'up' ? 1 : dir === 'down' ? -1 : 0;
  }
  setSway(k: number): void { this.sway = k; }
  setShadow(on: boolean): void { if (this.meshes[0] && this.meshes[0].castShadow !== on) { for (const m of this.meshes) m.castShadow = on; this.shade(on); } }
  /** L'attribut suit l'ombre du corps : un fanion ne projette pas la sienne tout seul. */
  private shade(on: boolean): void { this.worn?.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = on; }); }

  private setGlow(k: number, c: THREE.Color): void {
    const q = Math.round(k * 24) / 24, tint = q * (c === HOT ? TINT.hot : TINT.pale), key = c === HOT && q > 0 ? q + 2 : q;
    if (key === this.glow) return;
    this.glow = key;
    for (const s of this.skins) {
      if (this.aura) { s.mat.emissive.copy(s.color).multiplyScalar(s.intensity).add(this.aura).lerp(c, tint); s.mat.emissiveIntensity = 1; }
      else if (q <= 0) { s.mat.emissive.copy(s.color); s.mat.emissiveIntensity = s.intensity; }
      else { s.mat.emissive.copy(s.color).multiplyScalar(s.intensity).lerp(c, tint); s.mat.emissiveIntensity = 1; }
    }
  }
  private setCoals(k: number): void {
    if (k === this.stoke) return;
    this.stoke = k;
    for (const m of this.coals) m.emissiveIntensity = (m.userData.embers as number) * k;
  }
  /** Le feu prend en une demi-seconde et meurt plus lentement ; ce qui a brûlé reste noirci jusqu'au prochain usage du corps. */
  private smoulder(dt: number, time: number, burning: boolean): void {
    const f = this.fire.value, ardent = this.coals.length > 0 && this.worn === this.wardrobe.get('ardent');
    const goal = burning ? 1 : this.heat * (ardent ? FUSE.skin : 1);
    if (goal > 0 || f.x > 0) {
      f.x = damp(f.x, goal, goal > f.x ? 7 : 2.5, dt);
      if (goal === 0 && f.x < 0.004) f.x = 0;
      f.y = Math.max(f.y, f.x); f.z = time % 600;
    }
    if (!ardent) return;
    if (this.heat > 0) this.primed = true;
    if (this.primed) this.setCoals(damp(this.stoke, this.heat > 0 ? FUSE.coals * (0.85 + 0.15 * Math.sin(time * 19)) : FUSE.spent, this.heat > 0 ? 3 : 5, dt));
  }

  /** `mix` : false saute le mixer cette image (le temps est gardé pour la suivante). */
  update(dt: number, time: number, pos: THREE.Vector3, heading: number, speed: number, burning: boolean, dead: boolean, mix: boolean): void {
    this.pending += dt * this.rate;
    if (mix) { this.model.mixer.update(this.pending); this.pending = 0; }

    // Ressort amorti du recul, par pas courts pour rester stable quand l'image rame.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) {
      const h = Math.min(left, 0.02);
      this.vx += (-150 * this.rx - 15 * this.vx) * h; this.rx += this.vx * h;
      this.vz += (-150 * this.rz - 15 * this.vz) * h; this.rz += this.vz * h;
      this.vy += (-110 * this.ry - 13 * this.vy) * h; this.ry += this.vy * h;
    }
    this.flash = Math.max(0, this.flash - dt * 9);
    this.smoulder(dt, time, burning);
    const lit = dead ? 0 : (LAMP.rest + (LAMP.wind - LAMP.rest) * this.wind) * this.kindle * (1 + 0.12 * Math.sin(time * 5.3 + pos.x * 3) * Math.sin(time * 2.1 + pos.z));
    this.lamp.value = damp(this.lamp.value, lit, dead ? 1.6 : 9, dt);
    // Le coup reçu prime : son éclair pâle se lit aussi sur un corps en feu.
    if (this.flash > 0) this.setGlow(this.flash * 0.22, PALE);
    else if (burning) this.setGlow(0.65 + 0.35 * Math.sin(time * 21 + pos.x), HOT);
    else this.setGlow(this.heat * (0.8 + 0.2 * Math.sin(time * 2.4)), HOT);

    const box = this.model.placeholder, k = box ? 1 : 0.42;
    const w = this.wind, s = this.hit;
    this.lean = damp(this.lean, dead ? 0 : clamp(speed / 5, 0, 1) * (box ? 0.2 : 0.05), 8, dt);
    let pitch = this.lean + this.rx, roll = this.rz, y = 0, ahead = 0;
    const twist = this.side * (-0.7 * w + 0.75 * s) * k;
    roll += this.side * (0.16 * w - 0.14 * s) * k;
    if (this.rise > 0) pitch += (-0.34 * w + 0.5 * s) * k;
    else if (this.rise < 0) { pitch += (0.3 * w - 0.16 * s) * k; y -= 0.14 * w * k; }
    else pitch += (-0.08 * w + 0.2 * s) * k;
    if (box) {
      this.stride += dt * speed * 3.2;
      const g = clamp(speed / 2, 0, 1);
      y += Math.abs(Math.sin(this.stride)) * 0.09 * g; roll += Math.sin(this.stride) * 0.07 * g;
      ahead = -0.18 * w + 0.45 * s;
      y += w * 0.02 * Math.sin(time * 40);
    }
    if (this.sway > 0) {
      const a = this.sway * (box ? 1 : 0.35);
      pitch -= (0.2 + 0.08 * Math.sin(time * 5)) * a; roll += Math.sin(time * 3.7) * 0.14 * a;
    }
    if (dead && box) { this.fall = Math.min(1, this.fall + dt * 2.2); pitch -= this.fall * this.fall * 1.5; y += this.fall * 0.2; }
    if (!this.clip.startsWith(this.step)) this.veerTo = 0;
    this.veer = damp(this.veer, this.veerTo, 7, dt);
    this.turned = damp(this.turned, this.turn, 6, dt);
    const r = this.root;
    r.rotation.set(pitch, heading + twist + this.veer + this.spin + this.ry + this.turned, roll);
    r.position.set(pos.x + Math.sin(heading) * ahead, pos.y + y + this.lift - this.sink, pos.z + Math.cos(heading) * ahead);
  }
}

export class BodyPool {
  private free = new Map<ModelId, FoeBody[]>();
  constructor(private assets: Assets, private scene: THREE.Scene) {}
  take(kind: FoeKind, guise: ModelId = SPECS[kind].model): FoeBody {
    let b = this.free.get(guise)?.pop();
    // Un corps créé avant l'arrivée du vrai modèle n'est pas réutilisé : le GLB a pu être chargé depuis.
    if (b?.model.placeholder) { b.dispose(); b = undefined; }
    b ??= new FoeBody(kind, this.assets, guise);
    b.reset();
    this.scene.add(b.root);
    return b;
  }
  drain(): void { for (const l of this.free.values()) for (const b of l) b.dispose(); this.free.clear(); }
  give(b: FoeBody): void {
    b.root.removeFromParent();
    const l = this.free.get(b.guise);
    if (l) l.push(b); else this.free.set(b.guise, [b]);
  }
}
