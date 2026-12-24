/** Socle commun aux deux lieux : matériaux, obstacles, navigation, ciel, météo, feux et contrat Level. */
import * as THREE from 'three';
import type { Ctx, Interactable, Level, LevelId, Surface } from '../core/types';
import { WEATHER, type Air } from '../core/weather';
import { Solids } from './build/collide';
import { Kit } from './build/kit';
import { bakeGlow, Materials, type GlowSource } from './build/materials';
import { Nav } from './build/nav';
import { Props } from './build/props';
import { Mountains } from './build/terrain';
import { Fires, type Flame, type Smoke } from './fire/flames';
import { LightPool, type Hearth } from './fire/lights';
import { QUALITY, type WorldQuality } from './quality';
import { Atmosphere, type SkyState } from './sky/atmosphere';
import { Weather } from './sky/weather';
import { bakeSurfaces, noiseTexture, releaseTextures, type SurfaceId } from './tex/surfaces';

export interface StagePlan {
  id: LevelId; half: number; surfaces: SurfaceId[]; roof: THREE.Vector4; roofTop: number;
  states: [SkyState, SkyState]; mountains: Mountains;
  solids: Solids; spawn: THREE.Vector3; yaw: number;
  flames: Flame[]; smokes: Smoke[]; hearths: Hearth[]; glow: GlowSource[];
  snowTint: number; mist: number; /** À ciel ouvert : le temps s'y voit. 1 : brouillard mesuré, on s'y bat ; 2 : plus franc, on s'y promène. */ open?: 1 | 2; keepMistOut?: (x: number, z: number) => boolean;
  heightAt(x: number, z: number): number; surfaceAt(x: number, z: number): Surface;
}
const FAR = 520, AIR = Object.keys(WEATHER.calme) as (keyof Air)[];
export class Stage {
  readonly group = new THREE.Group(); readonly kit = new Kit(); readonly mats: Materials; readonly props: Props; readonly nav: Nav; readonly q: WorldQuality;
  readonly atmosphere: Atmosphere; private weather: Weather; private fires: Fires; private lights: LightPool; private glow: THREE.DataTexture;
  private extra: THREE.Material[] = []; private smoke = new THREE.Color(); private flicker = 1; private warmth = 1; /** Abondance des fumées ; 1 : comme dessinées. */ puff = 1;
  private air: Air = { ...WEATHER.calme }; private seen = -1;
  /** Animations propres au lieu. */ readonly ticks: ((dt: number, time: number) => void)[] = [];
  private constructor(readonly ctx: Ctx, readonly plan: StagePlan, mats: Materials, glow: THREE.DataTexture, q: WorldQuality) {
    this.mats = mats; this.glow = glow; this.q = q; this.group.name = plan.id;
    this.props = new Props(ctx.assets, mats); this.nav = new Nav(plan.half, plan.solids, plan.spawn);
    this.atmosphere = new Atmosphere(ctx, plan.states[0], plan.states[1], q, plan.mountains);
    this.weather = new Weather(q.snow, q.mist, plan.half, plan.roof, noiseTexture(), { snow: plan.snowTint, mist: plan.mist, keepOut: plan.keepMistOut });
    this.fires = new Fires(plan.flames, plan.smokes, noiseTexture()); this.lights = new LightPool(q.lights, plan.hearths);
    this.group.add(this.atmosphere.group, this.weather.group, this.fires.group, this.lights.group, this.props.group);
    if (ctx.camera.far < FAR) { ctx.camera.far = FAR; ctx.camera.updateProjectionMatrix(); }
  }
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
  static async open(ctx: Ctx, plan: StagePlan): Promise<Stage> {
    const q = QUALITY[ctx.settings.quality], tex = await bakeSurfaces(plan.surfaces, ctx.settings.quality === 'low'), eyeA = new THREE.Vector3(), eyeB = new THREE.Vector3();
    plan.solids.seal();
    const glow = bakeGlow(plan.half, plan.glow, (x0, z0, x1, z1) => plan.solids.clear(eyeA.set(x0, 1.9, z0), eyeB.set(x1, 1.9, z1)));
    const mats = new Materials(tex, glow, new THREE.Vector3(-plan.half, -plan.half, 1 / (plan.half * 2)), plan.roof, plan.roofTop);
    return new Stage(ctx, plan, mats, glow, q);
  }
  /** Ciel entre deux états, et force des feux. */
  sky(a: SkyState, b: SkyState, k: number, fires: number, even = false): void { this.atmosphere.between(a, b, k, even); this.warmth = this.lights.level = fires; }
  /** Matériau supplémentaire libéré avec le lieu. */
  own<T extends THREE.Material>(m: T): T { this.extra.push(m); return m; }
  finish(gates: Level['gates'], interactables: Interactable[], noCast: string[] = []): Level {
    const { plan, group, nav, ctx } = this, solids = plan.solids; this.kit.build(group, this.mats, noCast);
    group.updateMatrixWorld(true);
    return {
      id: plan.id, group, spawn: { position: plan.spawn.clone(), yaw: plan.yaw }, gates, interactables,
      heightAt: plan.heightAt, surfaceAt: plan.surfaceAt, covered: (x, z) => x > plan.roof.x && z > plan.roof.y && x < plan.roof.z && z < plan.roof.w,
      resolve: (pos, radius) => {
        const lost = solids.push(pos, radius), c = nav.cell(pos.x, pos.z), near = nav.nearest[c];
        if (near < 0 || near === c) return;
        // Coincé dans un angle ou passé derrière un décor : retour vers la case libre la plus proche.
        const x = nav.at(near % nav.n), z = nav.at((near / nav.n) | 0), d = Math.hypot(pos.x - x, pos.z - z);
        if (d > 1.6) { pos.x = x; pos.z = z; } else if (lost > 0.01) { pos.x += (x - pos.x) * 0.5; pos.z += (z - pos.z) * 0.5; }
      },
      steer: (from, to, out) => nav.steer(from, to, out),
      lineOfSight: (a, b) => solids.clear(a, b),
      setDawn: (k) => { this.atmosphere.set(k); this.warmth = 1 - 0.55 * Math.min(1, Math.max(0, k)); this.lights.level = this.warmth; },
      update: (dt, time) => {
        nav.tick(); this.breathe(time); this.atmosphere.update(time); this.weather.update(time, ctx.scene, this.air); this.lights.update(dt, time, ctx.camera);
        this.flicker = 0.95 + 0.035 * Math.sin(time * 7.3) + 0.03 * Math.sin(time * 12.9 + 1); this.mats.shared.uGlowK.value = this.flicker * this.warmth;
        const fog = ctx.scene.fog; if (fog) this.smoke.copy(fog.color).multiplyScalar(0.75);
        this.fires.update(time, this.smoke, plan.open === 2 ? this.air.wind : 1, this.puff); this.props.update(dt);
        for (let i = 0; i < this.ticks.length; i++) this.ticks[i](dt, time);
      },
      dispose: () => this.dispose(),
    };
  }
  private dispose(): void {
    this.props.dispose(); this.group.removeFromParent();
    // Les modèles GLB sont partagés par la bibliothèque : on ne libère que ce que le lieu a construit.
    const drop = (root: THREE.Object3D) => root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose();
      const mat = m.material as THREE.Material; if (mat instanceof THREE.ShaderMaterial) mat.dispose();
    });
    this.props.group.removeFromParent(); for (const c of [...this.group.children]) if (!c.userData.shared) drop(c);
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
