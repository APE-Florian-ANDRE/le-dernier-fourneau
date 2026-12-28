/** Le fond du puits : noir toute la nuit, il rougeoie quand Vorgar monte. La lueur se peint dans les matières du chevalement, sans lampe de plus. */
import * as THREE from 'three';
import { Fires, moltenMaterial } from '../fire/flames';
import type { Stage } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { SHAFT } from './plan';

/** Hauteur du métal au repos et monté, temps de la montée et du retrait (s). */
const EMBER = new THREE.Color(0.62, 0.2, 0.06), LOW = -13, UP = -6.2, RISE = 3.2, FALL = 5;
export class Well {
  private readonly heat = { value: 0 }; private goal = 0; private k = 0;
  private readonly pool: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>; private readonly fires: Fires; private readonly smoke = new THREE.Color();
  constructor(private readonly st: Stage) {
    const nz = noiseTexture(), [ox, oz] = st.origin, disc = new THREE.CircleGeometry(SHAFT.r - 0.9, 40), uv = disc.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 12);
    this.pool = new THREE.Mesh(disc, moltenMaterial(nz, [0.25, 0.2])); this.pool.rotation.x = -Math.PI / 2; this.pool.name = 'metal_puits';
    // Les feux lisent des positions du monde.
    this.fires = new Fires([{ x: ox - 2, y: -4.5, z: oz + 1.5, size: 3 }, { x: ox + 2.4, y: -4.5, z: oz - 1.2, size: 2.6 }], [{ x: ox - 1.6, y: -1.5, z: oz + 1, size: 2.4, rise: 11, warm: 0.9 }, { x: ox + 1.8, y: -1.5, z: oz - 1.3, size: 2.2, rise: 9, warm: 0.9 }], nz, 26);
    st.ground.add(this.pool); st.group.add(this.fires.group); this.pose();
    st.ticks.push((dt, time) => this.update(dt, time));
  }
  /** Éclaire une matière par en dessous, depuis le puits. À appeler avant le premier rendu. */
  warm(key: string): void {
    const m = this.st.mats.get(key), before = m.onBeforeCompile, name = m.customProgramCacheKey(), at = { value: new THREE.Vector3(this.st.origin[0], -3, this.st.origin[1]) };
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r); s.uniforms.uWell = this.heat; s.uniforms.uWellAt = at;
      s.fragmentShader = `uniform float uWell; uniform vec3 uWellAt;\n${s.fragmentShader.replace('#include <lights_fragment_begin>', `
  { vec3 wl = uWellAt - vWp; float wd = dot(wl, wl); totalEmissiveRadiance += diffuseColor.rgb * vec3(4.6, 1.15, 0.2) * uWell * (max(dot(gNor, wl / sqrt(wd)), 0.0) * 0.9 + 0.1) / (1.0 + wd * 0.022); }
  #include <lights_fragment_begin>`)}`;
    };
    m.customProgramCacheKey = () => `${name}puits`;
  }
  set(on: boolean): void { this.goal = on ? 1 : 0; }
  private pose(): void { const on = this.k > 0; this.pool.visible = this.fires.group.visible = on; this.pool.position.y = LOW + (UP - LOW) * this.k; }
  private update(dt: number, time: number): void {
    if (this.k !== this.goal) { this.k = this.goal > this.k ? Math.min(1, this.k + dt / RISE) : Math.max(0, this.k - dt / FALL); this.pose(); }
    const flick = 0.92 + 0.05 * Math.sin(time * 5.1) + 0.05 * Math.sin(time * 8.7 + 1); this.heat.value = this.k * this.k * flick; if (this.k === 0) return;
    this.pool.material.uniforms.uTime!.value = time; this.fires.update(time, this.smoke.copy(this.st.atmosphere.haze.color).lerp(EMBER, 0.75), 0.4, this.k);
  }
}
