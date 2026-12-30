/** Le Deuxième Poste : une crête nue sous la lune, un fanal, et six murs de neige que le combat use. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { SkyState } from '../../core/sky';
import type { Ctx, Interactable, Level } from '../../core/types';
import { gateGeometry, Portcullis } from '../build/gallery';
import { Kit } from '../build/kit';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import { DAWN, LATE, NIGHT, nightSky } from '../sky/nights';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { FIRE, HALF, heightAt, PLAN, POST, REACH, solids, START, surfaceAt } from './plan';
import { buildPost, FANAL, FIRES } from './post';
import { buildBench, buildRidge, buildSnowfield, RAIL_LAMPS } from './ridge';
import { SnowWalls } from './walls';
import { raiseWorks } from '../build/ouvrages';
import { wallWork } from './ouvrage';

/** Pleine lune, haute et froide, au-dessus du vide : elle dessine les murs et laisse le rouge aux annonces. */
export const MOON: SkyState = {
  ...NIGHT, zenith: 0x0a1530, horizon: 0x3a5078, glow: 0x7c9ccc, stars: 0.9, clouds: 0.4, sun: [-0.62, 0.72, -0.36], disc: 3, sunColor: 0xb4cdf6, sunPower: 1.7,
  hemiSky: 0x7893cc, hemiGround: 0x566074, hemiPower: 0.86, fog: 0x36496e, density: 0.0108, haze: 0x334769,
};
export const MOONSET: SkyState = { ...LATE, sun: [-0.8, 0.5, -0.24], hemiPower: 1.45, density: 0.01 };

export async function createPost(ctx: Ctx, o?: BuildOptions): Promise<Level> {
  const lamps = RAIL_LAMPS.map((x) => ({ x, y: heightAt(x, -18) + 1.05, z: -18.3 })), nz = noiseTexture();
  const st = await Stage.open(ctx, {
    id: 'neige', half: HALF, reach: REACH, origin: ORIGIN.neige, passages: passagesOf('neige'), grids: PLAN.grids, surfaces: ['roche', 'neige', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [MOON, DAWN], mountains: await Mountains.paced(o?.pace, 5, 0.95), solids: solids(), spawn: START, yaw: 0,
    flames: [{ x: FIRE.x, y: 0.3, z: FIRE.z, size: 1.05 }, { x: FANAL.x, y: FANAL.y - 0.6, z: FANAL.z, size: 1.35 }, ...FIRES.map((f) => ({ ...f, y: 1.05, size: 0.8 }))],
    smokes: [{ x: FIRE.x, y: 2.3, z: FIRE.z, size: 0.8, rise: 8, warm: 0.12 }, { x: -2.3, y: 5.2, z: POST.z - 1.5, size: 0.8, rise: 9, warm: 0.05 }],
    hearths: [
      { x: FIRE.x, y: 1.9, z: FIRE.z, power: 44, reach: 20 }, { x: FANAL.x, y: FANAL.y + 0.6, z: FANAL.z + 1.6, power: 40, reach: 22 }, ...FIRES.map((f) => ({ x: f.x, y: 1.95, z: f.z + 0.4, power: 14, reach: 11 })),
      ...lamps.map((l) => ({ ...l, z: l.z + 0.5, power: 6, reach: 7 })),
    ],
    glow: [{ x: FIRE.x, z: FIRE.z, radius: 13, power: 0.3 }, ...FIRES.map((f) => ({ x: f.x, z: f.z, radius: 7, power: 0.14 })), ...lamps.map((l) => ({ x: l.x, z: l.z + 0.3, radius: 4.5, power: 0.14 }))],
    open: 1, snowTint: 0.3, mist: 0.12, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  m.make('dalles', 'dalles', { snow: 0.8 }); m.make('sol', 'terre', { ground: true, mixTile: true, bump: 1.1 }); m.make('sol_loin', 'roche', { ground: true, mixTile: true });
  m.make('neige_bloc', 'neige', { mixTile: true, color: 0xd9e6f6, bump: 1.3 }); m.make('glace', 'neige', { color: 0xbcd8f0, roughness: 0.3 });
  m.make('corde', 'rondins', { color: 0xb59a78, bump: 0.6 }); m.make('laiton', 'fer', { mixTile: true, metalness: 0.6, bump: 0.7, color: 0xf0b45c });
  m.add('ombre', new THREE.MeshBasicMaterial({ color: 0x05070b })); m.add('fenetre', new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.86, 0.24) })); m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) }));
  const ember = m.add('braise', moltenMaterial(nz, [0.05, 0.04])); st.ticks.push((_dt, time) => { ember.uniforms.uTime.value = time; });
  await st.spread(buildSnowfield(st)); await st.spread(buildRidge(k)); await st.spread(buildBench(k)); await st.spread(buildPost(k));
  k.area('garde'); for (const { x, y, z } of lamps) k.box('lampe', 0.12, 0.19, 0.12, x, y - 0.06, z).box('fer', 0.18, 0.04, 0.18, x, y + 0.06, z).box('fer', 0.15, 0.03, 0.15, x, y - 0.17, z).beam('fer', [x, y + 0.06, z], [x, y + 0.14, z - 0.14], 0.025);
  st.props.put('p_brasero', FIRES.map((f, i) => ({ ...f, ry: i * 1.3 }))); await st.pace.rest();
  // Les murs suivent la règle ; elle ne sait rien d'eux.
  const walls = new SnowWalls(); await st.spread(walls.build(st)); st.shown.push((piece, state) => walls.show(piece, state)); st.ticks.push((dt) => walls.update(dt));
  // La grille du seuil tombe quand le feu s'allume, se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 0, 3.6, true); grate.group.position.set(0, grate.group.position.y, 36.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  const fire: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: FIRE.clone(), radius: 3, hidden: true };
  const level = await st.finish(PLAN.gates, [fire, raiseWorks(st, 'neige', wallWork)], { ...st.rule(PLAN), noCast: ['lampe', 'fenetre', 'braise', 'ombre', 'glace', 'galerie_lampe', 'corde'], gateNames: PLAN.gateNames });
  // Une nuit gagnée laisse les murs tels quels et la règle à l'écoute : elle se tait quand le lieu s'en va.
  const post = nightSky(st, level, MOON, MOONSET), free = post.dispose.bind(post); post.dispose = () => { post.rule?.stop(); free(); };
  return post;
}
