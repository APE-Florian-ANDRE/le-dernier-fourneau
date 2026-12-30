/** Le Puits de relève, nuit 5 : l'ancien poste de Vorgar. Un anneau de pierre autour du puits, son chevalement, trois petites cloches. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES, passagesOf } from '../../core/route';
import type { SkyState } from '../../core/sky';
import type { Ctx, Interactable, Level } from '../../core/types';
import { footprint, within } from '../build/body';
import { gateGeometry, Portcullis } from '../build/gallery';
import { Kit } from '../build/kit';
import { groundMesh, Mountains } from '../build/terrain';
import { DAWN, LATE, NIGHT, nightSky } from '../sky/nights';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { fbm3, smooth } from '../tex/noise';
import { Bells } from './bells';
import { buildGates, DRIFTS, LANTERNS } from './gates';
import { buildHeadframe } from './headframe';
import { buildMasonry } from './masonry';
import { BELLS, FIRE, HALF, heightAt, PLAN, REACH, SHAFT, solids, START, surfaceAt } from './plan';
import { bellName, WELL } from './rule';
import { Well } from './well';
import { raiseWorks } from '../build/ouvrages';
import { bellWork } from './ouvrage';

/** Ciel net, bleu très sombre : la seule nuit sans nuages. La lune garde la force des autres, les coups se lisent pareil. */
export const CLEAR: SkyState = { ...NIGHT, zenith: 0x060e22, horizon: 0x22375f, glow: 0x5c7cb4, stars: 1.5, clouds: 0.12, sun: [-0.52, 0.6, 0.5], sunPower: 2.5, hemiSky: 0x7893cc, fog: 0x253a60, density: 0.0088, haze: 0x243859 };
const LAST: SkyState = { ...LATE, sun: [-0.74, 0.42, 0.34], clouds: 0.4, stars: 0.3 };

const UNDER = footprint(PASSAGES.cloche, ORIGIN.cloche, -0.1);
/** Couloirs des portes, hors du cercle : là seulement le sol déborde. */
const beyond = (x: number, z: number): boolean => { const d = ((Math.atan2(x, z) * 180) / Math.PI + 360) % 360; return (d > 86 && d < 104) || (d > 246 && d < 269) || (Math.abs(x) < 4 && z > 0); };
const hidden = (x: number, z: number): boolean => { const r = Math.hypot(x, z); return r < SHAFT.r - 0.45 || r > 39 || (r > 31.6 && !beyond(x, z)) || within(UNDER, x, z); };
/** Neige : balayée là où l'on se bat, amassée au pied du mur, dans les couloirs et derrière le puits. */
const snowAt = (x: number, z: number): number => {
  const r = Math.hypot(x, z); let s = 0.1 + 0.6 * smooth(21, 29, r) + (fbm3(x * 0.11 + 7, 0, z * 0.11, 3) - 0.5) * 0.9;
  for (const [dx, dz] of DRIFTS) s += 0.4 * smooth(7, 1, Math.hypot(x - dx, z - dz)); return s - 0.75 * smooth(4.5, 1.5, Math.hypot(x - FIRE.x, z - FIRE.z)) - 0.35 * smooth(10.5, 8.5, r);
};

export async function createShaft(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const st = await Stage.open(ctx, {
    id: 'cloche', half: HALF, reach: REACH, origin: ORIGIN.cloche, passages: passagesOf('cloche'), grids: PLAN.grids, surfaces: ['roche', 'neige', 'paves', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [CLEAR, DAWN], mountains: await Mountains.paced(o?.pace, 5, 1.05), solids: solids(), spawn: START, yaw: PLAN.yaw,
    flames: [{ x: FIRE.x, y: 0.55, z: FIRE.z, size: 1.7 }], smokes: [{ x: FIRE.x, y: 2.6, z: FIRE.z, size: 0.9, rise: 9, warm: 0.12 }],
    hearths: [{ x: FIRE.x, y: 2.4, z: FIRE.z, power: 58, reach: 24 }, ...LANTERNS.map(([x, y, z]) => ({ x: x * 0.97, y: y - 0.1, z: z * 0.97, power: 15, reach: 12 }))],
    glow: [{ x: FIRE.x, z: FIRE.z, radius: 15, power: 0.36 }, ...LANTERNS.map(([x, , z]) => ({ x: x * 0.95, z: z * 0.95, radius: 7.5, power: 0.2 })), ...BELLS.map(([x, z]) => ({ x: x * 0.95, z: z * 0.95, radius: 4, power: 0.1 }))],
    open: 1, snowTint: 0.28, mist: 0.08, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  m.make('dalles', 'dalles', { snow: 0.8 }); m.make('dalles_sol', 'dalles', { snow: 0.12 }); m.make('paroi', 'roche', { mixTile: true, snow: 0.7, bump: 1.3 }); m.make('sol', 'paves', { ground: true, bump: 1.15 }); m.make('laiton', 'fer', { mixTile: true, metalness: 0.6, bump: 0.7, color: 0xf0b45c });
  m.make('bois_puits', 'rondins', { snow: 0.7, bump: 1.2 }); m.make('fer_puits', 'fer', { mixTile: true, metalness: 0.7, color: 0xd6d3d0 }); m.make('cuvelage', 'moellons', { bump: 1.2, color: 0x9a918a });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.65, 0.5) }));
  const well = new Well(st); for (const key of ['bois_puits', 'fer_puits', 'cuvelage']) well.warm(key);
  for (let z = -40; z < 40; z += 10) { st.ground.add(groundMesh(-40, 40, z, z + 10, 0.8, heightAt, snowAt, m.get('sol'), hidden)); await st.pace.rest(); }
  await st.spread(buildMasonry(k)); await st.spread(buildHeadframe(k)); buildGates(k); Bells.frames(k, BELLS); await st.pace.rest();
  // La grille du seuil tombe quand le feu s'allume, se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 0, 3.6, true); grate.group.position.set(0, grate.group.position.y, 36.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  const bells = new Bells(st, BELLS); st.ticks.push((dt) => bells.update(dt));
  st.shown.push((piece, state) => { if (piece === WELL) well.set(state > 0); else for (let i = 0; i < BELLS.length; i++) if (piece === bellName(i)) bells.set(i, state); });
  const feu: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: FIRE.clone(), radius: 3, hidden: true };
  const level = await st.finish(PLAN.gates, [feu, raiseWorks(st, 'cloche', bellWork)], { ...st.rule(PLAN), noCast: ['galerie_lampe', 'lampe', 'laiton', 'cuvelage'], gateNames: PLAN.gateNames });
  return nightSky(st, level, CLEAR, LAST);
}
