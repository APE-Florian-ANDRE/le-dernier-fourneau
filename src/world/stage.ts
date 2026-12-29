/** Socle commun à tous les lieux : matériaux, obstacles, navigation, ciel, météo, feux et contrat Level. */
import * as THREE from 'three';
import { HURRY, type Pacer } from '../core/pace';
import { GALLERY, across, mouthOf, type Passage } from '../core/route';
import type { SkyState } from '../core/sky';
import type { AirState, Ctx, Interactable, Level, LevelDoor, LevelId, PlaceRule, Strikeable, Surface } from '../core/types';
import { WEATHER, type Air } from '../core/weather';
import { rulesOf, type ArenaPlan, type RuleHost } from './build/arena-plan';
import { createBody, footprint, type Body } from './build/body';
import { Solids } from './build/collide';
import { buildGallery, galleryMaterials, LAMP, LAMP_Y, LAMPS, type Portcullis } from './build/gallery';
import { Kit } from './build/kit';
import { bakeGlow, Materials, NOWHERE, type Caves, type GlowSource } from './build/materials';
import { Nav } from './build/nav';
import { Props } from './build/props';
import { Mountains } from './build/terrain';
import { Fires, type Flame, type Smoke } from './fire/flames';
import { LightPool, type Hearth } from './fire/lights';
import { QUALITY, type WorldQuality } from './quality';
import { Atmosphere } from './sky/atmosphere';
import { Weather } from './sky/weather';
import { bakeSurfaces, holdTextures, noiseTexture, releaseTextures, type SurfaceId } from './tex/surfaces';

/** `asleep` : construit sans toucher à la scène du jeu ; `wake` la prendra. */
export interface BuildOptions { pace?: Pacer; asleep?: boolean }
export interface FinishOptions { /** Matières sans ombre portée. */ noCast?: readonly string[]; rule?: PlaceRule; vigil?: PlaceRule; targets?: readonly Strikeable[]; gateNames?: Level['gateNames'] }
/** Tout s'écrit en coordonnées locales ; `origin` place le lieu dans le monde. */
export interface StagePlan {
  id: LevelId; half: number; surfaces: SurfaceId[]; roof: THREE.Vector4; roofTop: number;
  states: [SkyState, SkyState]; mountains: Mountains;
  solids: Solids; spawn: THREE.Vector3; yaw: number;
  flames: Flame[]; smokes: Smoke[]; hearths: Hearth[]; glow: GlowSource[];
  snowTint: number; mist: number; /** À ciel ouvert : le temps s'y voit. 1 : brouillard mesuré, on s'y bat ; 2 : plus franc, on s'y promène. */ open?: 1 | 2; keepMistOut?: (x: number, z: number) => boolean;
  origin?: readonly [x: number, z: number]; /** Demi-côté de la lueur et de la brume, quand la grille va plus loin. */ reach?: number; passages?: readonly Passage[];
  /** Obstacles nommés actifs dans chaque grille ; la première sert au départ. */ grids?: readonly (readonly string[])[];
  heightAt(x: number, z: number, grid?: number): number; surfaceAt(x: number, z: number): Surface;
}
const FAR = 520, AIR = Object.keys(WEATHER.calme) as (keyof Air)[];
/** Hauteur, au-dessus du sol d'une galerie, sous laquelle il ne neige ni ne luit. */
const CAVE = GALLERY.height + 0.35;
const mixed = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Une emprise par galerie ; au-delà de deux, celles du nord n'en font qu'une : entre elles, il n'y a que du rocher. */
function cavesOf(ways: readonly Passage[]): Caves {
  const box = (l: readonly Passage[]): THREE.Vector4 => l.map((p) => footprint(p, [0, 0])).reduce((a, b) => new THREE.Vector4(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.z, b.z), Math.max(a.w, b.w)));
  const top = (l: readonly Passage[]): number => Math.max(...l.map((p) => p.floor)) + CAVE, [first, ...rest] = ways;
  return { at: [first ? box([first]) : NOWHERE, rest.length ? box(rest) : NOWHERE], top: new THREE.Vector2(first ? top([first]) : 0, rest.length ? top(rest) : 0) };
}
export class Stage {
  /** Racine du lieu, au repère du monde. */ readonly group = new THREE.Group();
  /** Tout objet propre au lieu va ici, en coordonnées locales. */ readonly ground = new THREE.Group();
  readonly kit = new Kit(); readonly mats: Materials; readonly props: Props; readonly navs: Nav[]; readonly q: WorldQuality; readonly origin: readonly [number, number];
  readonly atmosphere: Atmosphere; private weather: Weather; private fires: Fires; private lights: LightPool; private glow: THREE.DataTexture;
  private extra: THREE.Material[] = []; private smoke = new THREE.Color(); private flicker = 1; private warmth = 1; /** Force des feux du lieu quitté, le temps que la lumière glisse. */ private before = 1; /** Abondance des fumées ; 1 : comme dessinées. */ puff = 1;
  private air: Air = { ...WEATHER.calme }; private seen = -1; private bodies: Body[] = []; private layout = 0; private readonly named: ReadonlySet<string>;
  /** Lampes du lieu, au repère du monde ; et celles que porte le feu de veille. */ private hearths: Hearth[]; private watchFire: { flame: number; lamp: Hearth; power: number } | null = null; private embers = 1;
  private readonly gates = new Map<string, { solid: string; bars: Portcullis }>();
  /** Animations propres au lieu. */ readonly ticks: ((dt: number, time: number) => void)[] = [];
  private constructor(readonly ctx: Ctx, readonly plan: StagePlan, mats: Materials, glow: THREE.DataTexture, q: WorldQuality, readonly pace: Pacer, asleep: boolean, caves: Caves, roof: THREE.Vector4) {
    this.mats = mats; this.glow = glow; this.q = q; this.group.name = plan.id; const [ox, oz] = this.origin = plan.origin ?? [0, 0], ways = plan.passages ?? [];
    this.ground.position.set(ox, 0, oz); this.ground.name = 'local'; this.props = new Props(ctx.assets, mats); this.props.group.position.set(ox, 0, oz);
    this.named = new Set((plan.grids ?? []).flat()); this.navs = [];
    this.atmosphere = new Atmosphere(ctx, plan.states[0], plan.states[1], q, plan.mountains); plan.mountains.mesh.position.set(ox, 0, oz); plan.mountains.mesh.updateMatrix();
    this.weather = new Weather(q.snow, q.mist, plan.reach ?? plan.half, roof, noiseTexture(), { snow: plan.snowTint, mist: plan.mist, keepOut: plan.keepMistOut, origin: this.origin, caves });
    // Les nuanceurs des feux lisent des positions du monde.
    const out = <T extends { x: number; z: number }>(l: readonly T[]): T[] => l.map((o) => ({ ...o, x: o.x + ox, z: o.z + oz }));
    const lamps = ways.flatMap((p) => LAMPS.map(([x, z]): Hearth => ({ x: p.at[0] + x, y: p.floor + LAMP_Y - 0.3, z: p.at[1] + z, ...LAMP })));
    this.fires = new Fires(out(plan.flames), out(plan.smokes), noiseTexture()); this.hearths = out(plan.hearths); this.lights = new LightPool(q.lights, [...this.hearths, ...lamps]);
    this.group.add(this.ground, this.atmosphere.group, this.weather.group, this.fires.group, this.lights.group, this.props.group);
    if (!asleep) this.atmosphere.attach(ctx.scene);
    if (ctx.camera.far < FAR) { ctx.camera.far = FAR; ctx.camera.updateProjectionMatrix(); }
    holdTextures(); if (ways.length) galleryMaterials(this);
  }
  get nav(): Nav { return this.navs[0]!; }
  /** Local vers monde. */
  world(x: number, z: number, y = this.plan.heightAt(x, z, this.layout)): THREE.Vector3 { return new THREE.Vector3(x + this.origin[0], y, z + this.origin[1]); }
  /** Bascule obstacles et navigation, sans calcul. */
  grid(i: number): void { this.layout = i; const on = this.plan.grids?.[i] ?? []; for (const n of this.named) this.plan.solids.toggle(n, on.includes(n)); }
  /** Le décor s'abonne ici aux changements annoncés par la règle : nom de la pièce, état. */ readonly shown: ((piece: string, state: number) => void)[] = [];
  /** La règle de ce plan, branchée sur ce lieu ; à passer telle quelle à `finish`. */
  rule(plan: ArenaPlan): ReturnType<typeof rulesOf> {
    const { solids } = this.plan, host: RuleHost = {
      world: (x, z, y) => this.world(x, z, y), grid: (i) => this.grid(i), toggle: (n, on) => solids.toggle(n, on), lift: (n, top) => solids.lift(n, top),
      on: (piece, state) => { for (const f of this.shown) f(piece, state); }, act: (what, at, k = 1) => this.ctx.bus.emit('place:act', { what, at, k }),
      say: (title, line) => this.ctx.bus.emit('village:note', { title, line, time: 5 }),
    };
    return rulesOf(plan, this.ctx, host);
  }
  /** Range une herse : `solid` nomme son obstacle. */
  gate(id: string, solid: string, bars: Portcullis): void { this.gates.set(id, { solid, bars }); this.ground.add(bars.group); this.ticks.push((dt) => bars.update(dt)); }
  /** Déroule un travail découpé, en rendant la main dès que l'image a eu sa part. */
  async spread(work: Generator<unknown>): Promise<void> { for (const _ of work) await this.pace.rest(); }
  /** L'air glisse vers le temps du moment ; au retour dans un lieu, il y est déjà. */
  private breathe(time: number): void {
    const want = WEATHER[this.plan.open ? this.ctx.weather?.() ?? 'calme' : 'calme'], dt = time - this.seen, away = this.seen < 0 || dt > 1; this.seen = time;
    const { open = 1 } = this.plan; let moved = false;
    for (const k of AIR) {
      const goal = k === 'fog' ? want.fog ** open : want[k], gap = goal - this.air[k]; if (gap === 0) continue;
      moved = true; this.air[k] = away || Math.abs(gap) < 1e-3 ? goal : this.air[k] + gap * (1 - Math.exp(-0.3 * Math.max(0, dt)));
    }
    if (moved) this.atmosphere.tune(this.air);
  }
  static async open(ctx: Ctx, plan: StagePlan, o: BuildOptions = {}): Promise<Stage> {
    const pace = o.pace ?? HURRY, q = QUALITY[ctx.settings.quality], ways = plan.passages ?? [], [ox, oz] = plan.origin ?? [0, 0], reach = plan.reach ?? plan.half;
    const tex = await bakeSurfaces(ways.length && !plan.surfaces.includes('terre') ? [...plan.surfaces, 'terre'] : plan.surfaces, ctx.settings.quality === 'low'), eyeA = new THREE.Vector3(), eyeB = new THREE.Vector3();
    await pace.rest(); plan.solids.seal(); await pace.rest();
    const glow = await bakeGlow(reach, plan.glow, (x0, z0, x1, z1) => plan.solids.clear(eyeA.set(x0, 1.9, z0), eyeB.set(x1, 1.9, z1)), pace);
    const caves = cavesOf(ways), roof = new THREE.Vector4(plan.roof.x + ox, plan.roof.y + oz, plan.roof.z + ox, plan.roof.w + oz);
    const mats = new Materials(tex, glow, new THREE.Vector3(ox - reach, oz - reach, 1 / (reach * 2)), roof, plan.roofTop, caves);
    await pace.rest();
    const st = new Stage(ctx, plan, mats, glow, q, pace, !!o.asleep, caves, roof), grids = plan.grids ?? [[]];
    for (let i = 0; i < grids.length; i++) { await pace.rest(); st.grid(i); const nav = new Nav(plan.half, plan.solids, plan.spawn); st.navs.push(nav); st.bodies.push(createBody({ ...plan, heightAt: (x, z) => plan.heightAt(x, z, i), surfaceAt: plan.surfaceAt }, plan.solids, nav)); }
    st.grid(0); await pace.rest();
    for (const p of ways) { buildGallery(st, p); await pace.rest(); }
    return st;
  }
  /** Ciel entre deux états, et force des feux. */
  sky(a: SkyState, b: SkyState, k: number, fires: number, even = false): void { this.atmosphere.between(a, b, k, even); this.heat(fires); }
  private heat(own: number): void { this.warmth = own; this.lights.level = this.fire; }
  /** Force des feux à l'image, celle du lieu quitté comprise. */
  private get fire(): number { return mixed(this.warmth, this.before, this.atmosphere.drift); }
  /** Matériau supplémentaire libéré avec le lieu. */
  own<T extends THREE.Material>(m: T): T { this.extra.push(m); return m; }
  /** `gates`, `interactables` et le départ du plan sont locaux ; le lieu rendu parle en coordonnées du monde. */
  async finish(gates: Level['gates'], interactables: Interactable[], o: FinishOptions = {}): Promise<Level> {
    const { plan, group, navs, ctx, bodies, origin: [ox, oz] } = this;
    await this.spread(this.kit.steps(this.ground, this.mats, o.noCast));
    const shift = (v: THREE.Vector3): THREE.Vector3 => (ox || oz ? new THREE.Vector3(v.x + ox, v.y, v.z + oz) : v.clone());
    if (ox || oz) for (const i of interactables) { i.position.x += ox; i.position.z += oz; }
    // Ce qui ne bouge pas ne se recalcule pas à chaque image.
    group.updateMatrixWorld(true);
    const air = { fog: this.atmosphere.haze }, { solids } = plan, now = (): Body => bodies[this.layout]!, ways = plan.passages ?? [];
    const doors = ways.map((p): LevelDoor => { const [x, z] = mouthOf(p, plan.id), e = p.a === plan.id ? -1 : 1; return { id: p.id, to: across(p, plan.id), at: new THREE.Vector3(x, p.floor, z), out: new THREE.Vector3(0, 0, e) }; });
    const reach = (): THREE.Scene => { let r: THREE.Object3D = group; while (r.parent) r = r.parent; return r instanceof THREE.Scene ? r : ctx.scene; };
    return {
      id: plan.id, group, spawn: { position: shift(plan.spawn), yaw: plan.yaw }, interactables,
      gates: Object.fromEntries(Object.entries(gates).map(([id, l]) => [id, l.map(shift)])),
      heightAt: (x, z) => now().heightAt(x, z), surfaceAt: (x, z) => now().surfaceAt(x, z), covered: (x, z) => now().covered(x, z),
      resolve: (pos, radius) => now().resolve(pos, radius), steer: (from, to, out) => now().steer(from, to, out), lineOfSight: (a, b) => now().lineOfSight(a, b),
      setDawn: (k) => { this.atmosphere.set(k); this.heat(1 - 0.55 * Math.min(1, Math.max(0, k))); },
      ...(ways.length ? { doors } : {}), ...(o.rule ? { rule: o.rule } : {}), ...(o.vigil ? { vigil: o.vigil } : {}), ...(o.targets ? { targets: o.targets } : {}), ...(o.gateNames ? { gateNames: o.gateNames } : {}),
      hearth: (k) => this.stoke(interactables.find((i) => i.id === 'feu')?.position, k),
      seal: (id, shut) => { const g = this.gates.get(id); if (!g || g.bars.shut === shut) return; g.bars.shut = shut; solids.toggle(g.solid, shut); },
      wake: (from) => {
        this.atmosphere.attach(reach()); this.before = from?.fires ?? this.warmth; this.atmosphere.glide(from?.sky); this.lights.level = this.fire; this.lights.prime(ctx.camera);
        for (const g of this.gates.values()) g.bars.settle();
      },
      sleep: () => this.atmosphere.detach(),
      air: (): AirState => ({ sky: this.atmosphere.now(), fires: this.fire }),
      update: (dt, time) => {
        navs[this.layout]!.tick(); this.breathe(time); this.atmosphere.update(time); this.weather.update(time, air, this.air); this.lights.level = this.fire; this.lights.update(dt, time, ctx.camera);
        this.flicker = 0.95 + 0.035 * Math.sin(time * 7.3) + 0.03 * Math.sin(time * 12.9 + 1); this.mats.shared.uGlowK.value = this.flicker * this.fire * this.embers;
        this.smoke.copy(this.atmosphere.haze.color).multiplyScalar(0.75);
        this.fires.update(time, this.smoke, plan.open === 2 ? this.air.wind : 1, this.puff); this.props.update(dt);
        for (let i = 0; i < this.ticks.length; i++) this.ticks[i]!(dt, time);
      },
      // Une règle encore en marche resterait abonnée au bus, et jouerait dans la nuit suivante.
      dispose: () => { o.rule?.stop(); o.vigil?.stop(); this.dispose(); },
    };
  }
  /** Le foyer `i` du plan, flammes et lampe, de 0 à 1 : leurs rangs se suivent dans les deux listes. */
  flame(i: number, k: number): void { const h = this.hearths[i], p = this.plan.hearths[i]; this.fires.strength(i, k); if (h && p) h.power = p.power * (0.06 + 0.94 * k); }
  /** Le foyer le plus proche du feu de veille : ses flammes, sa lampe, et un peu de la lueur au sol. */
  private stoke(at: THREE.Vector3 | undefined, k: number): void {
    if (!at) return;
    if (!this.watchFire) {
      const near = <T extends { x: number; z: number }>(l: readonly T[], o: readonly [number, number]): number => l.reduce((b, f, i) => (Math.hypot(f.x + o[0] - at.x, f.z + o[1] - at.z) < Math.hypot(l[b]!.x + o[0] - at.x, l[b]!.z + o[1] - at.z) ? i : b), 0);
      const lamp = this.hearths[near(this.hearths, [0, 0])]; if (!lamp || !this.plan.flames.length) return; this.watchFire = { flame: near(this.plan.flames, this.origin), lamp, power: lamp.power };
    }
    const w = this.watchFire; this.fires.strength(w.flame, k); w.lamp.power = w.power * (0.12 + 0.88 * k); this.embers = 0.6 + 0.4 * k;
  }
  private dispose(): void {
    this.props.dispose(); this.group.removeFromParent();
    // Les modèles GLB sont partagés par la bibliothèque : on ne libère que ce que le lieu a construit.
    const drop = (root: THREE.Object3D) => root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose();
      const mat = m.material as THREE.Material; if (mat instanceof THREE.ShaderMaterial) mat.dispose();
    });
    this.props.group.removeFromParent(); this.ground.removeFromParent();
    for (const c of [...this.group.children, ...this.ground.children]) if (!c.userData.shared) drop(c);
    this.atmosphere.dispose(); this.lights.dispose(); this.mats.dispose(); for (const m of this.extra) m.dispose();
    this.glow.dispose(); releaseTextures();
  }
}
/** Palette commune de matériaux. */
export function commonMaterials(m: Materials, has: (s: SurfaceId) => boolean): void {
  m.make('roche', 'roche', { tri: true, snow: 0.95, bump: 1.2 }); m.make('voute', 'roche', { tri: true, bump: 1.25, color: 0xe8ddd4 });
  m.make('neige', 'neige', { mixTile: true, bump: 1 }); m.make('moellons', 'moellons', { snow: 0.9, bump: 1.1 });
  m.make('bois', 'bois', { snow: 0.7, bump: 1.1 }); m.make('rondins', 'rondins', { snow: 0.7, bump: 1.2 }); m.make('cuir', 'rondins', { color: 0xc78f6c, bump: 0.8 });
  m.make('fer', 'fer', { mixTile: true, metalness: 0.75, bump: 1, color: 0xd6d3d0 });
  m.make('toile', 'crepi', { color: 0x9c3a24, side: THREE.DoubleSide, bump: 0.5 }); m.make('noir', 'rondins', { color: 0x3a3230, bump: 1.4 });
  if (has('tavaillons')) m.make('tavaillons', 'tavaillons', { snow: 0.35 });
  if (has('crepi')) m.make('crepi', 'crepi', { mixTile: true, snow: 0.6 });
}
