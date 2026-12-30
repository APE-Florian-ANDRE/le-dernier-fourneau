/** Renommée (braises aimantées) et provisions laissées par les Sourds. */
import * as THREE from 'three';
import { modsOf } from '../core/mods';
import type { Assets, Ctx, ModelId } from '../core/types';
import { eat } from './repas';
import { LOAF_MODEL, PICKUP, SLAG_MODEL, XP_BY_KIND } from './balance';

export { LOAF_MODEL, SLAG_MODEL };

interface Item { on: boolean; food: boolean; value: number; age: number; pull: number; ground: number; spin: number; p: THREE.Vector3; v: THREE.Vector3 }
const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const s = new THREE.Vector3(); const d = new THREE.Vector3();
const eye = new THREE.Vector3(); const ax = new THREE.Vector3(); const ay = new THREE.Vector3(); const az = new THREE.Vector3();
const GRAVITY = 14;
/** Un élite vaut deux Sourds. */
const ELITE_XP = 2;
/** Repos calculé au-dessus du sol (m) : la chute et l'aimant s'en servent, l'image pose l'objet par terre. */
const REST = { xp: 0.32, food: 0.1 };
/** Demi-épaisseur de l'éclat, dernier mètre où il rétrécit, taille de sa lueur (m) et étirement en vol. */
const SHARD = { half: 0.008, vanish: 1, glow: 0.2, streak: 0.42 };

/** Forme et matière d'un modèle Blender, prêtes pour un InstancedMesh ; `null` s'il manque. La géométrie reste à la bibliothèque. */
function part(assets: Assets, id: ModelId): { geo: THREE.BufferGeometry; mat: THREE.Material; at: THREE.Matrix4 } | null {
  const model = assets.spawn(id);
  if (model.placeholder) return null;
  model.root.updateMatrixWorld(true);
  let found: THREE.Mesh | null = null;
  model.root.traverse((o) => { if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh; });
  const mesh = found as THREE.Mesh | null;
  if (!mesh) return null;
  return { geo: mesh.geometry, mat: (Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material).clone(), at: mesh.matrixWorld.clone() };
}

const ONE = new THREE.Vector3(1, 1, 1);

export class Pickups {
  private readonly items: Item[] = [];
  private readonly embers: THREE.InstancedMesh;
  private readonly food: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  /** Lueur des éclats : un simple halo face à la vue, étiré en traînée quand l'aimant les prend. */
  private readonly halo: THREE.InstancedMesh;
  private readonly shardAt = new THREE.Matrix4(); private readonly loafAt = new THREE.Matrix4();
  private readonly spare: THREE.BufferGeometry[] = [];
  readonly group = new THREE.Group();
  private calling = false;
  /** Les Sourds qui tombent ne laissent rien. */ mute = false;
  private readonly off: () => void;
  private readonly offBoss: () => void;

  constructor(private readonly ctx: Ctx, private readonly gain: (xp: number) => void) {
    const shard = part(ctx.assets, SLAG_MODEL), bread = part(ctx.assets, LOAF_MODEL);
    // Modèle absent : une petite forme de repli, jamais le volume de remplacement de la bibliothèque.
    const own = (g: THREE.BufferGeometry): THREE.BufferGeometry => { this.spare.push(g); return g; };
    if (shard) this.shardAt.copy(shard.at);
    if (bread) this.loafAt.copy(bread.at);
    const slag = shard?.mat ?? new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.8, emissive: 0xff5a18 });
    // Même éclaircissement que les Sourds : la nuit avale une croûte cuite.
    if (bread?.mat instanceof THREE.MeshStandardMaterial) bread.mat.color.setScalar(1.55);
    if (slag instanceof THREE.MeshStandardMaterial) slag.emissiveIntensity = 1.5;
    this.embers = new THREE.InstancedMesh(shard?.geo ?? own(new THREE.IcosahedronGeometry(0.014, 0)), slag, PICKUP.xpMax);
    this.food = new THREE.InstancedMesh(bread?.geo ?? own(loaf()), bread?.mat ?? new THREE.MeshStandardMaterial({ color: 0x8a5526, roughness: 0.85 }), PICKUP.foodMax);
    this.food.receiveShadow = true;
    this.halo = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(1, 1)), haloMaterial(), PICKUP.xpMax);
    this.halo.name = 'lueur_eclats'; this.embers.name = SLAG_MODEL; this.food.name = LOAF_MODEL;
    this.food.castShadow = true;
    this.glow = new THREE.InstancedMesh(
      own(new THREE.RingGeometry(0.34, 0.4, 28).rotateX(-Math.PI / 2)),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.5, 0.7), transparent: true, opacity: 0.7, depthWrite: false }), PICKUP.foodMax);
    for (const k of [this.embers, this.food, this.glow, this.halo]) { k.count = 0; k.frustumCulled = false; k.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(k); }
    // Dans la scène dès le chargement : ajouté plus tard, il compilerait sa lueur à la première image de la nuit.
    ctx.scene.add(this.group);
    this.off = ctx.bus.on('foe:death', (ev) => this.drop(XP_BY_KIND[ev.foe.kind] * (ev.foe.elite ? ELITE_XP : 1), ev.foe.position, ev.foe.height));
    const a = ctx.bus.on('boss:phase', (ev) => this.feed(ev.foe.position, ev.foe.height)), b = ctx.bus.on('boss:open', (ev) => { if (ev.why === 'bell') this.feed(ev.foe.position, ev.foe.height); });
    this.offBoss = () => { a(); b(); };
  }

  /** Une provision sûre à chaque phase du chef, et une pour qui brise sa cloche, même sous serment de disette. */
  private feed(at: THREE.Vector3, height: number): void { this.add(true, PICKUP.foodHeal, at, height); }
  private drop(xp: number, at: THREE.Vector3, height: number): void {
    if (this.mute) return;
    // Quelques braises suffisent, même pour un chef.
    const n = Math.min(xp, 6);
    for (let i = 0; i < n; i++) this.add(false, Math.floor(xp / n) + (i < xp % n ? 1 : 0), at, height);
    const hp = this.ctx.player().hp / Math.max(1, this.ctx.stats().maxHp);
    if (this.ctx.rng() < (hp < PICKUP.lowHp ? PICKUP.foodChanceLow : PICKUP.foodChance) * modsOf(this.ctx).food) this.add(true, PICKUP.foodHeal, at, height);
  }

  private add(food: boolean, value: number, at: THREE.Vector3, height: number): void {
    let same = 0; let free: Item | null = null; let merge: Item | null = null; let best = Infinity;
    for (const i of this.items) {
      if (!i.on) { free = i; continue; }
      if (i.food !== food) continue;
      same++;
      const l = i.p.distanceToSquared(at);
      if (l < best) { best = l; merge = i; }
    }
    if (same >= (food ? PICKUP.foodMax : PICKUP.xpMax)) { if (merge && !food) merge.value += value; return; }
    if (!free) { free = { on: false, food, value, age: 0, pull: 0, ground: 0, spin: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }; this.items.push(free); }
    const a = this.ctx.rng() * Math.PI * 2; const r = 0.8 + this.ctx.rng() * 1.6;
    free.on = true; free.food = food; free.value = value; free.age = 0; free.pull = 0; free.spin = 0;
    free.p.set(at.x, at.y + height * 0.5, at.z);
    free.v.set(Math.cos(a) * r, 3 + this.ctx.rng() * 1.6, Math.sin(a) * r);
    free.ground = at.y;
  }

  /** Fin de vague ou aube : tout ce qui reste au sol vient au héros. */
  callAll(): void { this.calling = true; }

  update(dt: number, time: number): void {
    if (this.group.parent !== this.ctx.scene) this.ctx.scene.add(this.group);
    const pl = this.ctx.player(); const level = this.ctx.level(); const hungry = pl.alive && pl.hp < this.ctx.stats().maxHp - 0.5;
    let left = false; let ne = 0; let nf = 0;
    eye.setFromMatrixPosition(this.ctx.camera.matrixWorld);
    for (let k = 0; k < this.items.length; k++) {
      const i = this.items[k] as Item;
      if (!i.on) continue;
      i.age += dt;
      d.set(pl.position.x - i.p.x, pl.position.y + (i.food ? 0.4 : 1) - i.p.y, pl.position.z - i.p.z);
      const flat = Math.hypot(d.x, d.z);
      let near = Infinity;
      // L'appel tient tant qu'il reste une braise, y compris celles qui viennent de tomber.
      if (!i.food) left = true;
      if (i.food) {
        if (hungry && i.age > 0.4 && flat < PICKUP.grab + 0.35) { this.take(i); continue; }
      } else if (pl.alive && i.age > 0.35) {
        if (i.pull > 0 || this.calling || flat < PICKUP.magnet) {
          // L'attraction accélère : la braise décolle, puis file vers la poitrine.
          i.pull += dt;
          const l = d.length(); const step = Math.min(l, (3 + i.pull * 26) * dt);
          if (l < PICKUP.grab) { this.take(i); continue; }
          i.p.addScaledVector(d, step / l); near = l - step;
        }
      }
      if (i.pull === 0) this.fall(i, dt, level.heightAt(i.p.x, i.p.z));
      // Seule l'image change : au repos, l'objet est par terre et ne tourne plus.
      if (i.pull > 0 || i.v.y !== 0) i.spin += dt;
      if (i.food) {
        q.setFromEuler(e.set(0, i.spin * 0.8 + k * 1.7, 0));
        this.food.setMatrixAt(nf, m.compose(s.set(i.p.x, i.p.y - REST.food, i.p.z), q, ONE).multiply(this.loafAt));
        this.glow.setMatrixAt(nf++, m.compose(s.set(i.p.x, i.ground + 0.04, i.p.z), q, ay.setScalar(1 + 0.12 * Math.sin(time * 3 + k))));
      } else this.shard(i, k, ne++, near, time);
    }
    if (!left) this.calling = false;
    this.embers.count = this.halo.count = ne; this.food.count = this.glow.count = nf;
    if (ne) { this.embers.instanceMatrix.needsUpdate = true; this.halo.instanceMatrix.needsUpdate = true; }
    if (nf) { this.food.instanceMatrix.needsUpdate = true; this.glow.instanceMatrix.needsUpdate = true; }
  }

  /** Un éclat et sa lueur. `near` : distance restante jusqu'à la poitrine, une fois l'aimant en prise. */
  private shard(i: Item, k: number, n: number, near: number, time: number): void {
    // Il fond dans le dernier mètre : rien ne vient claquer devant les yeux.
    const fade = near === Infinity ? 1 : THREE.MathUtils.smoothstep(near, PICKUP.grab, PICKUP.grab + SHARD.vanish);
    const lift = Math.min(1, i.pull * 5), size = Math.min(1.7, 0.8 + i.value * 0.12) * fade;
    ax.set(i.p.x, i.p.y - (REST.xp - SHARD.half) * (1 - lift), i.p.z);
    q.setFromEuler(e.set(i.spin * 5 + k, i.spin * 7 + k * 2, 0));
    this.embers.setMatrixAt(n, m.compose(ax, q, s.setScalar(size)).multiply(this.shardAt));
    // Le halo fait face à la vue ; pris par l'aimant, il s'étire derrière l'éclat.
    ax.y += 0.012; az.subVectors(eye, ax); const far = az.length(); az.divideScalar(Math.max(far, 1e-3));
    if (i.pull > 0) ay.copy(d).addScaledVector(az, -d.dot(az)); else ay.set(0, 1, 0).addScaledVector(az, -az.y);
    if (ay.lengthSq() < 1e-6) ay.set(az.z, 0, -az.x + 1e-3);
    ay.normalize(); s.crossVectors(ay, az);
    // Avancé vers l'œil juste assez pour que le sol n'en coupe pas la moitié ; un peu plus large au loin : la braise reste repérable au sol sans grossir de près.
    const w = SHARD.glow * size * (0.7 + Math.min(1.8, Math.max(0, far - 1.2) / 4)) * (0.9 + 0.1 * Math.sin(time * 5 + k * 2.3)), h = w * (1 + lift * 1.6);
    ax.addScaledVector(ay, -(h - w) * SHARD.streak).addScaledVector(az, 0.02 + (1 - lift) * Math.min(1, h * 0.5 * Math.sqrt(1 - az.y * az.y) / Math.max(0.05, az.y)));
    m.makeBasis(s.multiplyScalar(w), ay.multiplyScalar(h), az).setPosition(ax);
    this.halo.setMatrixAt(n, m);
  }

  private fall(i: Item, dt: number, ground: number): void {
    i.ground = ground;
    const rest = ground + (i.food ? REST.food : REST.xp);
    if (i.v.y === 0 && i.p.y <= rest + 0.01) return;
    i.v.y -= GRAVITY * dt;
    i.p.addScaledVector(i.v, dt);
    this.ctx.level().resolve(i.p, 0.2);
    if (i.p.y > rest) return;
    i.p.y = rest;
    if (i.v.y < -2) { i.v.y *= -0.35; i.v.x *= 0.5; i.v.z *= 0.5; } else i.v.set(0, 0, 0);
  }

  private take(i: Item): void {
    i.on = false;
    this.ctx.bus.emit('pickup', { what: i.food ? 'food' : 'xp', at: i.p.clone() });
    // heal() applique lui-même la règle de soin de la nuit.
    if (i.food) this.ctx.player().heal(i.value * eat(this.ctx)); else this.gain(i.value);
  }

  clear(): void {
    for (const i of this.items) i.on = false;
    this.calling = false; this.embers.count = this.halo.count = this.food.count = this.glow.count = 0;
    this.group.removeFromParent();
  }
  dispose(): void {
    this.off(); this.offBoss(); this.clear();
    for (const k of [this.embers, this.food, this.glow, this.halo]) { (k.material as THREE.Material).dispose(); k.dispose(); }
    // Les géométries des modèles appartiennent à la bibliothèque.
    for (const g of this.spare) g.dispose();
  }
}

/** Lueur douce, calculée dans le fragment : ni texture, ni lumière réelle. */
function haloMaterial(): THREE.Material {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.42, 0.07), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  mat.onBeforeCompile = (c) => {
    c.vertexShader = `varying vec2 vHalo;\n${c.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHalo = position.xy * 2.0;');
    c.fragmentShader = `varying vec2 vHalo;\n${c.fragmentShader}`.replace('#include <color_fragment>',
      '#include <color_fragment>\nfloat hR = max(0.0, 1.0 - length(vHalo)); diffuseColor.rgb *= 0.32 * hR * hR + 0.9 * pow(hR, 8.0);');
  };
  mat.customProgramCacheKey = () => 'lueur_eclat';
  return mat;
}
/** Échantillon de la lueur, pour préparer son programme pendant le chargement. */
export const haloSample = (): THREE.Object3D => new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), haloMaterial(), 1);
/** Repli de la miche : une sphère aplatie, creusée de trois entailles, posée sur le sol. */
function loaf(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.09, 20, 12);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i);
    const cut = y > 0.03 ? Math.max(0, Math.cos(x * 110)) ** 6 * 0.012 : 0;
    p.setXYZ(i, x * 1.35, Math.max(-0.04, y * 0.6) - cut + 0.04, p.getZ(i) * 0.8);
  }
  g.computeVertexNormals();
  return g;
}
