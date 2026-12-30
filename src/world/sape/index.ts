/** Le Poste muet : une cuvette de terre brune, le poste de guet descendu d'un étage avec ses murs, cinq trous sous leurs trappes. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { Ctx, Interactable, Level } from '../../core/types';
import { gateGeometry, Portcullis } from '../build/gallery';
import { Kit } from '../build/kit';
import { HEARTH, polar } from '../build/round';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import type { Hearth } from '../fire/lights';
import { DAWN, LATE, NIGHT, nightSky } from '../sky/nights';
import type { SkyState } from '../sky/atmosphere';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { buildCrown, buildRock, buildTunnel, GATE_LAMPS, RAMP_LAMPS } from './crown';
import { buildFloor, buildGrounds, buildRuin } from './pit';
import { FIRE, FLOOR, HALF, heightAt, HOLE_AT, PLAN, REACH, RUIN, SIDE, solids, START, surfaceAt, TUNNEL } from './plan';
import { Hatches, LAMP_R, LAMP_TOP } from './hatches';
import { raiseWorks } from '../build/ouvrages';
import { trapWork } from './ouvrage';

/** Le tunnel de roulage : ni flocons ni neige. */
const ROOF = new THREE.Vector4(-37.5, -TUNNEL - SIDE, -15.9, TUNNEL + SIDE);
/** Lune haute : elle tombe droit dans la cuvette. Le sol renvoie du brun, pas du bleu. */
const MOON: SkyState = { ...NIGHT, sun: [-0.32, 0.86, 0.4], sunColor: 0xb9cdf0, sunPower: 2.5, horizon: 0x344560, hemiSky: 0x7a90c0, hemiGround: 0x6e6258, hemiPower: 1.5, fog: 0x34425c, density: 0.0125, haze: 0x303f5a };
const FADING: SkyState = { ...LATE, sun: [-0.55, 0.7, 0.36], hemiGround: 0x74685f };

export async function createSap(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const lamps = HOLE_AT.map((d): Hearth => { const [x, z] = polar(d, LAMP_R - 0.35); return { x, y: LAMP_TOP - 0.45, z, power: 11, reach: 9 }; });
  const st = await Stage.open(ctx, {
    id: 'sape', half: HALF, reach: REACH, origin: ORIGIN.sape, passages: passagesOf('sape'), grids: PLAN.grids, surfaces: ['roche', 'neige', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: ROOF, roofTop: 1.8, states: [MOON, DAWN], mountains: await Mountains.paced(o?.pace, 9, 1), solids: solids(), spawn: START, yaw: 0,
    flames: [{ x: FIRE.x, y: FLOOR + 0.62, z: FIRE.z, size: 1.35 }], smokes: [{ x: FIRE.x, y: FLOOR + 2.4, z: FIRE.z, size: 0.9, rise: 9, warm: 0.12 }],
    hearths: [
      { x: FIRE.x, y: FLOOR + 2.2, z: FIRE.z, power: 52, reach: 22 }, ...lamps, { x: RUIN.x + 0.6, y: 5.6, z: RUIN.z + 1.8, power: 210, reach: 16, color: 0xa8c4ff },
      ...RAMP_LAMPS.map(([x, z]): Hearth => ({ x, y: 2, z, power: 12, reach: 10 })), ...GATE_LAMPS.map(([x, z]): Hearth => ({ x, y: 2.8, z, power: 12, reach: 11 })), { x: -23, y: FLOOR + 2.6, z: 0, power: 10, reach: 10 },
    ],
    glow: [
      { x: FIRE.x, z: FIRE.z, radius: 14, power: 0.34 }, ...lamps.map((l) => ({ x: l.x, z: l.z, radius: 6, power: 0.16 })), { x: RUIN.x, z: RUIN.z + 1.6, radius: 8, power: 0.24, color: new THREE.Color(0.45, 0.62, 1) },
      ...[...RAMP_LAMPS, ...GATE_LAMPS].map(([x, z]) => ({ x, z, radius: 6.5, power: 0.15 })), { x: -23, z: 0, radius: 6, power: 0.16 },
    ],
    open: 1, snowTint: 0.28, mist: 0.16, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  m.make('sol', 'terre', { ground: true, bump: 1.25, color: 0xbda38c }); m.make('remblai', 'terre', { mixTile: true, bump: 1.4, color: 0xbfa890, snow: 0.35 }); m.make('trou', 'terre', { mixTile: true, bump: 1.4, color: 0x4a3c32 });
  m.make('ais', 'bois', { snow: 0.12, bump: 1.2, color: 0xcdb49a }); m.make('eboulis', 'roche', { tri: true, snow: 0.2, bump: 1.2, color: 0xd6c8ba });
  m.make('mur', 'moellons', { snow: 0.25, bump: 1.25, color: 0xd9ccbf }); m.make('etai', 'rondins', { snow: 0.25, bump: 1.2, color: 0xd8c0a4 });
  m.add('nuit', new THREE.MeshBasicMaterial({ color: 0x030405, fog: false }));
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.5) }));
  const ember = m.add('braise', moltenMaterial(noiseTexture(), [0.05, 0.04])); st.ticks.push((_dt, time) => { ember.uniforms.uTime.value = time; });
  await st.spread(buildGrounds(st)); await st.spread(buildFloor(k)); await st.spread(buildRuin(k)); await st.spread(buildRock(k)); await st.spread(buildTunnel(k)); await st.spread(buildCrown(k));
  // Le feu de veille : un rond de pierres, des bûches croisées sur leur braise.
  k.area('feu'); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.box('mur', 0.42, 0.34 + (i % 3) * 0.06, 0.26, FIRE.x + Math.sin(a) * 0.6, FLOOR + 0.16, FIRE.z + Math.cos(a) * 0.6, a, 0.03); }
  k.add('braise', new THREE.CircleGeometry(0.5, 18).rotateX(-Math.PI / 2).translate(FIRE.x, FLOOR + 0.2, FIRE.z));
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; k.beam('noir', [FIRE.x + Math.cos(a) * 0.46, FLOOR + 0.16, FIRE.z + Math.sin(a) * 0.46], [FIRE.x - Math.cos(a) * 0.1, FLOOR + HEARTH.top + 0.16, FIRE.z - Math.sin(a) * 0.1], 0.13, 0.13, true); }
  const hatches = new Hatches(st); st.shown.push((piece, state) => hatches.show(piece, state)); st.ticks.push((dt) => hatches.update(dt));
  await st.pace.rest();
  // La grille du seuil tombe quand le feu s'allume, se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 0, 3.6, true); grate.group.position.set(0, grate.group.position.y, 36.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  const feu: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: FIRE.clone(), radius: 3, hidden: true };
  const level = await st.finish(PLAN.gates, [feu, raiseWorks(st, 'sape', trapWork)], { ...st.rule(PLAN), noCast: ['galerie_lampe', 'lampe', 'braise', 'nuit', 'trou'], gateNames: PLAN.gateNames });
  return nightSky(st, level, MOON, FADING);
}
