/** Braseros et Coulée vive : zones de feu au sol. */
import * as THREE from 'three';
import type { Foe } from '../../core/types';
import { at, distSq, type ArsenalKit, type ArsenalWeapon, type HitExtra, type Steps } from './common';

const FIRE: Record<'interval' | 'count' | 'radius' | 'duration' | 'dps', Steps> = {
  interval: [7, 7, 6.5, 6.2, 5.4], count: [1, 1, 1, 2, 2], radius: [1.8, 2.2, 2.2, 2.3, 2.7], duration: [4, 4, 5.5, 5.5, 6], dps: [10, 12, 16, 18, 22],
};
const TICK = 0.4;
const RANGE = 15;
const LAVA = { count: 3, radius: 1.7, duration: 5, dps: 26 } as const;
const BURN: HitExtra = { burn: 1.2 };

interface Zone { on: boolean; lava: boolean; at: THREE.Vector3; radius: number; left: number; total: number; dps: number; tick: number; prop: THREE.Object3D | null; pool: THREE.Mesh | null }

const LAVA_VERT = /* glsl */ `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const LAVA_FRAG = /* glsl */ `
uniform float uTime; uniform float uLife; uniform float uSeed; varying vec2 vP;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vP * 2.4 + uSeed; float t = uTime * 0.25;
  float a = n(p + t) * 0.6 + n(p * 2.3 - t * 1.7) * 0.4;
  float edge = 1.0 - smoothstep(0.62, 0.98, length(vP) + (n(p * 1.4) - 0.5) * 0.45);
  float crust = smoothstep(0.42, 0.62, a);
  vec3 c = mix(vec3(5.0, 1.5, 0.22), vec3(0.09, 0.03, 0.02), crust * mix(0.75, 1.0, 1.0 - uLife));
  gl_FragColor = vec4(c * (0.35 + 0.65 * uLife), edge * smoothstep(0.0, 0.18, uLife));
}`;

export class Braziers implements ArsenalWeapon {
  private wait = 1.5;
  private readonly zones: Zone[] = [];
  private readonly skip: Foe[] = [];
  private disc: THREE.BufferGeometry | null = null;
  constructor(private readonly kit: ArsenalKit) {}

  update(dt: number, time: number, level: number, unique: boolean): number {
    const interval = at(FIRE.interval, level) * this.kit.rest;
    this.wait -= dt;
    if (this.wait <= 0) this.wait = !this.kit.free ? 0 : this.drop(level, unique) ? interval : 0.3;
    for (let i = 0; i < this.zones.length; i++) this.burn(this.zones[i] as Zone, dt, time);
    return Math.min(1, Math.max(0, this.wait / interval));
  }

  private drop(level: number, unique: boolean): boolean {
    const p = this.kit.ctx.player().position; const radius = at(FIRE.radius, level) * this.kit.area;
    this.skip.length = 0;
    for (let n = at(FIRE.count, level); n > 0; n--) {
      const f = this.kit.densest(p, RANGE, radius * 1.3, this.skip);
      if (!f) break;
      this.skip.push(f);
      this.open(f.position, p, radius, at(FIRE.duration, level), at(FIRE.dps, level), false);
    }
    if (!this.skip.length) return false;
    if (unique) for (let n = 0; n < LAVA.count; n++) {
      const f = this.kit.nearest(p, RANGE, this.skip, false) ?? this.skip[0];
      if (!f) break;
      this.skip.push(f);
      this.open(f.position, p, LAVA.radius * this.kit.area, LAVA.duration, LAVA.dps, true);
    }
    return true;
  }

  private open(target: THREE.Vector3, hero: THREE.Vector3, radius: number, duration: number, dps: number, lava: boolean): void {
    let z = this.zones.find((k) => !k.on && k.lava === lava);
    if (!z) { z = this.build(lava); this.zones.push(z); }
    // Les Sourds marchent vers le héros : le feu les devance d'un pas.
    z.at.copy(target).lerp(hero, 0.18);
    this.kit.ctx.level().resolve(z.at, 0.5);
    z.at.y = this.kit.ctx.level().heightAt(z.at.x, z.at.z);
    z.on = true; z.radius = radius; z.left = z.total = duration; z.dps = dps; z.tick = 0.1;
    if (z.prop) { z.prop.position.copy(z.at); z.prop.rotation.y = this.kit.ctx.rng() * 6.28; z.prop.scale.setScalar(0.01); z.prop.visible = true; }
    if (z.pool) { z.pool.position.copy(z.at); z.pool.position.y += 0.035; z.pool.scale.set(radius, 1, radius); z.pool.visible = true; }
    this.kit.fire('braseros', z.at, radius, duration);
  }

  private build(lava: boolean): Zone {
    let prop: THREE.Object3D | null = null; let pool: THREE.Mesh | null = null;
    if (lava) {
      this.disc ??= new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({
        vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: { uTime: { value: 0 }, uLife: { value: 1 }, uSeed: { value: this.kit.ctx.rng() * 50 } },
      });
      pool = new THREE.Mesh(this.disc, m); pool.renderOrder = 2; this.kit.group.add(pool);
    } else { prop = this.kit.ctx.assets.spawn('p_brasero').root; this.kit.group.add(prop); }
    return { on: false, lava, at: new THREE.Vector3(), radius: 1, left: 0, total: 1, dps: 0, tick: 0, prop, pool };
  }

  private burn(z: Zone, dt: number, time: number): void {
    if (!z.on) return;
    z.left -= dt;
    if (z.left <= 0) { this.close(z); return; }
    const age = z.total - z.left;
    if (z.prop) z.prop.scale.setScalar(0.62 * Math.min(1, age / 0.18) * Math.min(1, z.left / 0.35));
    if (z.pool) {
      const u = (z.pool.material as THREE.ShaderMaterial).uniforms;
      if (u.uTime) u.uTime.value = time;
      if (u.uLife) u.uLife.value = Math.min(1, age / 0.25, z.left / 1.5);
    }
    if ((z.tick -= dt) > 0) return;
    z.tick += TICK;
    const list = this.kit.ctx.foes().list; const r2 = z.radius * z.radius;
    // Parcours à rebours : un mort peut quitter la liste pendant la boucle.
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (!f?.alive || distSq(f.position, z.at) > r2) continue;
      if (this.kit.hit(f, z.dps * TICK, 0, 0, 0, BURN) && z.lava) this.kit.ctx.player().heal(1);
    }
  }

  private close(z: Zone): void { z.on = false; if (z.prop) z.prop.visible = false; if (z.pool) z.pool.visible = false; }
  clear(): void { this.wait = 1.5; for (const z of this.zones) this.close(z); }
  dispose(): void {
    for (const z of this.zones) { z.prop?.removeFromParent(); if (z.pool) { z.pool.removeFromParent(); (z.pool.material as THREE.Material).dispose(); } }
    this.zones.length = 0; this.disc?.dispose(); this.disc = null;
  }
}
