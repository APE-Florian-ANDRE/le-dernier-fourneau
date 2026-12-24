import * as THREE from 'three';
import type { Ctx, Level } from '../../core/types';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import type { Hearth } from '../fire/lights';
import { mixSky, type SkyState } from '../sky/atmosphere';
import { commonMaterials, Stage } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { buildHall, GreatBellows } from './hall';
import { ANVILS, BARRELS, BRAZIERS, GATES, HALF, heightAt, ROOF, solids, STACK, surfaceAt, VASQUE } from './plan';
import { buildGrounds, buildTerrace, on } from './terrace';

/** Nuit claire de lune, puis aube : toute l'ambiance se règle ici. */
export const NIGHT: SkyState = {
  zenith: 0x0b1428, horizon: 0x33476a, glow: 0x6684b4, stars: 1, clouds: 0.55, sun: [-0.45, 0.62, 0.6], disc: 2.4, sunColor: 0xa9c4f0, sunPower: 2.4,
  hemiSky: 0x7f9bd0, hemiGround: 0x5d6472, hemiPower: 1.6, env: 0.62, fog: 0x33476a, density: 0.0115, rim: 0xa8c8ff, rimPower: 1.5, haze: 0x2f4263,
};
/** Fin de nuit : la lune a baissé, l'est pâlit. La lumière sur la terrasse ne baisse jamais, les coups se lisent à toute heure. */
export const LATE: SkyState = {
  ...NIGHT, zenith: 0x35507f, horizon: 0xa59fb4, glow: 0xa9a4bc, stars: 0.12, clouds: 0.75, sun: [-0.74, 0.42, 0.36], hemiSky: 0x9db0d8, hemiGround: 0x6c6a76, hemiPower: 1.8, fog: 0x7c84a0, density: 0.0105, haze: 0x7a809c,
};
export const DAWN: SkyState = {
  zenith: 0x4f78b0, horizon: 0xf0b890, glow: 0xffa860, stars: 0, clouds: 0.75, sun: [0.85, 0.3, 0.38], disc: 3, sunColor: 0xffc890, sunPower: 3.3,
  hemiSky: 0xa9bfe0, hemiGround: 0x8a7a70, hemiPower: 1.2, env: 0.5, fog: 0xcfae9e, density: 0.008, rim: 0xffd9b0, rimPower: 0.5, haze: 0xd6b0a0,
};

export async function createForge(ctx: Ctx): Promise<Level> {
  const fires = BRAZIERS.map(([x, z]) => ({ x, z, y: heightAt(x, z) + 1.05 }));
  const hearths: Hearth[] = [
    ...fires.map((f) => ({ x: f.x, y: f.y + 0.9, z: f.z, power: 20, reach: 13 })),
    { x: VASQUE.x, y: 3.6, z: VASQUE.z, power: 62, reach: 22 }, { x: 0, y: 2.6, z: -25.8, power: 55, reach: 22, color: 0xff7a2a },
    { x: -16.5, y: 3.2, z: -29, power: 55, reach: 20, color: 0xff7a2a }, { x: 16.5, y: 3.2, z: -29, power: 55, reach: 20, color: 0xff7a2a }, { x: STACK.x + 1.5, y: 1.4, z: STACK.z + 2.6, power: 9, reach: 9, color: 0xff6a20 },
  ];
  const st = await Stage.open(ctx, {
    id: 'forge', half: HALF, surfaces: ['roche', 'neige', 'paves', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'], roof: ROOF, roofTop: 17.2,
    states: [NIGHT, DAWN], mountains: new Mountains(5, 1), solids: solids(), spawn: new THREE.Vector3(0, 0, 11.5), yaw: 0,
    flames: [...fires.map((f) => ({ ...f, size: 0.85 })), { x: VASQUE.x, y: 1.55, z: VASQUE.z, size: 2.5 }, { x: -6.7, y: 9.85, z: 23.75, size: 1.3 }, { x: 6.7, y: 9.85, z: 23.75, size: 1.3 }],
    smokes: [{ x: STACK.x, y: 13, z: STACK.z, size: 1.7, rise: 13, warm: 0.5 }, { x: VASQUE.x, y: 4.6, z: VASQUE.z, size: 1.1, rise: 9, warm: 0.12 }, { x: -9, y: 27, z: -14, size: 3, rise: 18, warm: 0.4 }, { x: 13, y: 29, z: -16, size: 3.4, rise: 20, warm: 0.3 }],
    hearths,
    glow: [
      ...BRAZIERS.map(([x, z]) => ({ x, z, radius: 9, power: 0.2 })), { x: VASQUE.x, z: VASQUE.z, radius: 17, power: 0.38 },
      { x: 0, z: -26.5, radius: 20, power: 0.45 }, { x: -16.5, z: -30, radius: 18, power: 0.5 }, { x: 16.5, z: -30, radius: 18, power: 0.5 }, { x: 0, z: -14, radius: 13, power: 0.1 }, { x: STACK.x, z: STACK.z, radius: 6, power: 0.16 },
    ],
    open: 1, snowTint: 0.28, mist: 0.2, keepMistOut: (_x, z) => z < -2, heightAt, surfaceAt,
  });
  const m = st.mats, k = st.kit, nz = noiseTexture();
  commonMaterials(m, () => false);
  m.make('dalles', 'dalles', { snow: 0.8 }); m.make('sol', 'paves', { ground: true, bump: 1.15 }); m.make('sol_halle', 'dalles', { ground: true });
  m.make('sol_terre', 'terre', { ground: true, mixTile: true }); m.make('sol_roche', 'roche', { ground: true, mixTile: true }); m.make('glace', 'neige', { color: 0xbcd8f0, roughness: 0.3 });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.7, 0.5) }));
  const flows = [m.add('metal_coule', moltenMaterial(nz, [-1.1, 0])), m.add('metal_chute', moltenMaterial(nz, [0, 5.5])), m.add('metal_calme', moltenMaterial(nz, [0.18, 0.12])), m.add('braise', moltenMaterial(nz, [0.05, 0.04]))];
  st.ticks.push((_dt, time) => { for (const f of flows) f.uniforms.uTime.value = time; });
  buildGrounds(st); buildHall(k); buildTerrace(k);
  const bellows = [new GreatBellows(-21.6, -17.4, -1, 0, m.get('cuir'), m.get('bois'), m.get('fer')), new GreatBellows(21.6, -17.4, 1, 0.5, m.get('cuir'), m.get('bois'), m.get('fer'))];
  for (const b of bellows) st.group.add(b.group);
  st.ticks.push((_dt, time) => { for (const b of bellows) b.update(time); });
  st.props.put('p_brasero', BRAZIERS.map(([x, z]) => on(x, z, x)));
  st.props.put('p_tonneau', BARRELS.map(([x, z]) => on(x, z, x * 3 + z)));
  st.props.put('p_enclume', ANVILS.map(([x, z, r]) => on(x, z, r)));
  st.props.put('p_soufflet', [on(-13.4, -26.8, 0.4), on(13.4, -26.8, -0.4)]);
  st.props.put('p_charrette', [on(-14.8, 15.6, 0.7)]);
  const level = st.finish(GATES, [], ['metal_coule', 'metal_chute', 'metal_calme', 'braise', 'lampe', 'glace']), sky: SkyState = { ...NIGHT, sun: [...NIGHT.sun] };
  let night = 0, dawn = 0; const show = (): void => { st.sky(mixSky(NIGHT, LATE, night, sky), DAWN, dawn, 1 - 0.55 * dawn); };
  level.setWatch = (k) => { k = Math.min(1, Math.max(0, k)); if (Math.abs(k - night) < 5e-4 && k !== 0) return; night = k; show(); };
  level.setDawn = (k) => { dawn = Math.min(1, Math.max(0, k)); show(); };
  return level;
}
