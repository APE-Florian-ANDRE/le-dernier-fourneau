import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { Ctx, Interactable, Level } from '../../core/types';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import type { Hearth } from '../fire/lights';
import { DAWN, LATE, NIGHT, nightSky } from '../sky/nights';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { buildHall, GreatBellows } from './hall';
import { ANVILS, BARRELS, BRAZIERS, GATES, HALF, heightAt, PLAN, REACH, ROOF, SEUIL, solids, STACK, START, surfaceAt, VASQUE } from './plan';
import { gateGeometry, Portcullis } from '../build/gallery';
import { Kit } from '../build/kit';
import { buildGate } from './gate';
import { LAMP } from './lampes';
import { buildGrounds, buildTerrace, on } from './terrace';
import { raiseWorks } from '../build/ouvrages';
import { gateWork } from './ouvrage';

export { DAWN, LATE, NIGHT };

export async function createForge(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const fires = BRAZIERS.map(([x, z]) => ({ x, z, y: heightAt(x, z) + 1.05 }));
  const hearths: Hearth[] = [
    ...fires.map((f) => ({ x: f.x, y: f.y + 0.9, z: f.z, power: 20, reach: 13 })),
    { x: VASQUE.x, y: 3.6, z: VASQUE.z, power: 62, reach: 22 }, { x: 0, y: 2.6, z: -25.8, power: 55, reach: 22, color: 0xff7a2a },
    { x: -16.5, y: 3.2, z: -29, power: 55, reach: 20, color: 0xff7a2a }, { x: 16.5, y: 3.2, z: -29, power: 55, reach: 20, color: 0xff7a2a }, { x: STACK.x + 1.5, y: 1.4, z: STACK.z + 2.6, power: 9, reach: 9, color: 0xff6a20 },
  ];
  const st = await Stage.open(ctx, {
    id: 'forge', half: HALF, reach: REACH, origin: ORIGIN.forge, passages: passagesOf('forge'), grids: PLAN.grids, surfaces: ['roche', 'neige', 'paves', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'], roof: ROOF, roofTop: 17.2,
    states: [NIGHT, DAWN], mountains: await Mountains.paced(o?.pace, 5, 1), solids: solids(), spawn: START, yaw: 0,
    flames: [...fires.map((f) => ({ ...f, size: 0.85 })), { x: VASQUE.x, y: 1.55, z: VASQUE.z, size: 2.5 }, { x: -6.7, y: 9.85, z: 23.75, size: 1.3 }, { x: 6.7, y: 9.85, z: 23.75, size: 1.3 }],
    smokes: [{ x: STACK.x, y: 13, z: STACK.z, size: 1.7, rise: 13, warm: 0.5 }, { x: VASQUE.x, y: 4.6, z: VASQUE.z, size: 1.1, rise: 9, warm: 0.12 }, { x: -9, y: 27, z: -14, size: 3, rise: 18, warm: 0.4 }, { x: 13, y: 29, z: -16, size: 3.4, rise: 20, warm: 0.3 }],
    hearths,
    glow: [
      ...BRAZIERS.map(([x, z]) => ({ x, z, radius: 9, power: 0.2 })), { x: VASQUE.x, z: VASQUE.z, radius: 17, power: 0.38 },
      { x: 0, z: -26.5, radius: 20, power: 0.45 }, { x: -16.5, z: -30, radius: 18, power: 0.5 }, { x: 16.5, z: -30, radius: 18, power: 0.5 }, { x: 0, z: -14, radius: 13, power: 0.1 }, { x: STACK.x, z: STACK.z, radius: 6, power: 0.16 },
    ],
    open: 1, snowTint: 0.28, mist: 0.2, keepMistOut: (_x, z) => z < -2, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit, nz = noiseTexture();
  commonMaterials(m, () => false);
  m.make('dalles', 'dalles', { snow: 0.8 }); m.make('sol', 'paves', { ground: true, bump: 1.15 }); m.make('sol_halle', 'dalles', { ground: true });
  m.make('sol_terre', 'terre', { ground: true, mixTile: true }); m.make('sol_roche', 'roche', { ground: true, mixTile: true }); m.make('glace', 'neige', { color: 0xbcd8f0, roughness: 0.3 });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.7, 0.5) }));
  const flows = [m.add('metal_coule', moltenMaterial(nz, [-1.1, 0])), m.add('metal_chute', moltenMaterial(nz, [0, 5.5])), m.add('metal_calme', moltenMaterial(nz, [0.18, 0.12])), m.add('braise', moltenMaterial(nz, [0.05, 0.04]))];
  st.ticks.push((_dt, time) => { for (const f of flows) f.uniforms.uTime.value = time; });
  await st.spread(buildGrounds(st)); await st.spread(buildHall(k)); await st.spread(buildTerrace(k));
  // La grille du seuil : elle tombe quand le feu s'allume, elle se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 2.3, 3.6, true); grate.group.position.set(0, grate.group.position.y, SEUIL + 0.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  buildGate(st);
  const bellows = [new GreatBellows(-21.6, -17.4, -1, 0, m.get('cuir'), m.get('bois'), m.get('fer')), new GreatBellows(21.6, -17.4, 1, 0.5, m.get('cuir'), m.get('bois'), m.get('fer'))];
  for (const b of bellows) st.ground.add(b.group);
  st.ticks.push((_dt, time) => { for (const b of bellows) b.update(time); });
  st.props.put('p_brasero', BRAZIERS.map(([x, z]) => on(x, z, x)));
  st.shown.push((piece, k) => { if (piece.startsWith(LAMP)) st.flame(Number(piece.slice(LAMP.length)), k); });
  await st.pace.rest();
  st.props.put('p_tonneau', BARRELS.map(([x, z]) => on(x, z, x * 3 + z)));
  st.props.put('p_enclume', ANVILS.map(([x, z, r]) => on(x, z, r)));
  st.props.put('p_soufflet', [on(-13.4, -26.8, 0.4), on(13.4, -26.8, -0.4)]);
  st.props.put('p_charrette', [on(-14.8, 15.6, 0.7)]);
  const fire: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: new THREE.Vector3(VASQUE.x, 0, VASQUE.z), radius: 4.2, hidden: true };
  const level = await st.finish(GATES, [fire, raiseWorks(st, 'forge', gateWork)], { ...st.rule(PLAN), noCast: ['metal_coule', 'metal_chute', 'metal_calme', 'braise', 'lampe', 'glace', 'galerie_lampe'], gateNames: PLAN.gateNames });
  return nightSky(st, level);
}
