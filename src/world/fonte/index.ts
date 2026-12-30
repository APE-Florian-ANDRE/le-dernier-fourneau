/** La Cour des Moules : une fonderie au toit crevé, sa poche encore pleine, et deux planchers qui ne tiendront pas la nuit. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { SkyState } from '../../core/sky';
import type { Ctx, Interactable, Level } from '../../core/types';
import { gateGeometry, Portcullis } from '../build/gallery';
import { Kit } from '../build/kit';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import type { Hearth } from '../fire/lights';
import { DAWN, LATE, NIGHT, nightSky } from '../sky/nights';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { buildDeck, buildGrounds, buildHearth, buildPits, buildRoof, buildStacks, buildWalls, LAMPS, MOUTHS, NICHES, ROOF, STACKS } from './court';
import { Floors } from './floors';
import { FIRE, HALF, heightAt, LADLE, PLAN, REACH, solids, START, surfaceAt } from './plan';
import { BATH, buildFurnace, buildHeaps, buildLadle } from './works';
import { raiseWorks } from '../build/ouvrages';
import { floorWork } from './ouvrage';

/** Lune voilée, venue du sud-est par le toit crevé ; en bas, tout l'éclairage est celui de la fonte. */
const SMOKY: SkyState = {
  ...NIGHT, zenith: 0x1a1620, horizon: 0x5a4640, glow: 0x9c6a4c, stars: 0.4, clouds: 0.9, sun: [0.46, 0.7, 0.5], sunColor: 0xc4c6d8, sunPower: 2.1,
  hemiSky: 0x9a90a0, hemiGround: 0x86694f, hemiPower: 1.8, env: 0.5, fog: 0x4c3d38, density: 0.0115, rim: 0xe0c8c0, haze: 0x463833,
};
const PALING: SkyState = { ...LATE, sun: [0.2, 0.5, 0.62], horizon: 0xb8988c, fog: 0x8a7872, hemiGround: 0x806a58, haze: 0x86746c };

export async function createFoundry(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const lamps = LAMPS.map(([x, y, z, dx, dz]) => ({ x: x + dx * 0.7, y: y + 0.1, z: z + dz * 0.7 })), nz = noiseTexture(), hot = 0xff7a2a;
  const st = await Stage.open(ctx, {
    id: 'fonte', half: HALF, reach: REACH, origin: ORIGIN.fonte, passages: passagesOf('fonte'), grids: PLAN.grids, surfaces: ['roche', 'neige', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: ROOF, roofTop: 7.3, states: [SMOKY, DAWN], mountains: await Mountains.paced(o?.pace, 27, 1), solids: solids(), spawn: START, yaw: 0,
    flames: [{ x: FIRE.x, y: 0.62, z: FIRE.z, size: 1.5 }, { x: STACKS[0].x, y: STACKS[0].top + 0.4, z: STACKS[0].z, size: 2.2 }],
    smokes: [{ x: FIRE.x, y: 2.6, z: FIRE.z, size: 0.8, rise: 8, warm: 0.12 }, { x: LADLE.x, y: 5, z: LADLE.z, size: 1.3, rise: 10, warm: 0.1 }, ...STACKS.map((k) => ({ x: k.x, y: k.top + 1.2, z: k.z, size: 2.6, rise: 16, warm: 0.12 })), { x: -24.5, y: 13, z: 1, size: 1.5, rise: 12, warm: 0.1 }],
    hearths: [
      { x: FIRE.x, y: 2.3, z: FIRE.z + 0.3, power: 48, reach: 21 }, { x: LADLE.x, y: BATH + 1.5, z: LADLE.z, power: 60, reach: 24, color: hot }, { x: -22.4, y: 1.7, z: 1, power: 30, reach: 15, color: hot },
      ...MOUTHS.map((x): Hearth => ({ x, y: 2.5, z: -18.9, power: 34, reach: 16, color: hot })), ...lamps.map((l): Hearth => ({ ...l, power: 17, reach: 12 })),
    ],
    glow: [
      { x: FIRE.x, z: FIRE.z, radius: 13, power: 0.3 }, { x: LADLE.x, z: LADLE.z + 2.6, radius: 17, power: 0.3 }, { x: -22.8, z: 1, radius: 12, power: 0.36 }, ...MOUTHS.map((x) => ({ x, z: -19.4, radius: 11.5, power: 0.36 })),
      ...lamps.map((l) => ({ x: l.x, z: l.z, radius: 7.5, power: 0.19 })), ...NICHES.map((v) => ({ x: v.x, z: v.z, radius: 3.4, power: 0.9 })),
    ],
    open: 1, snowTint: 0.3, mist: 0.1, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  // Pavé sombre et mat : le rouge des annonces s'y lit, l'orange du métal ne s'y reflète pas.
  m.make('sol', 'dalles', { ground: true, bump: 1.15, color: 0xa89a88, roughness: 1.35 }); m.make('sol_terre', 'terre', { ground: true, mixTile: true, bump: 1.1 }); m.make('sable', 'terre', { ground: true, mixTile: true, bump: 0.9, color: 0xd9bd98 });
  m.make('sable_mur', 'terre', { mixTile: true, bump: 0.9, color: 0xc9ac88 }); m.make('creux', 'terre', { mixTile: true, color: 0x3a2f2a }); m.make('dalles', 'dalles', { snow: 0.6 });
  m.make('mur', 'moellons', { snow: 0.6, bump: 1.25, color: 0xbfb2a8 }); m.make('brique', 'moellons', { bump: 1.2, color: 0xb87a60 }); m.make('tole', 'fer', { ground: true, mixTile: true, metalness: 0.45, color: 0xaaa6a4 }); m.make('fer_bleu', 'fer', { mixTile: true, metalness: 0.7, color: 0x9aa6bc });
  m.make('cadre', 'rondins', { bump: 1.2, color: 0xa08c78 }); m.make('ais', 'bois', { bump: 1.3, color: 0xdcc6a8 }); m.make('toiture', 'bois', { snow: 0.75, bump: 1.2, color: 0xa8998c, side: THREE.DoubleSide }); m.make('echarde', 'bois', { bump: 0.6 }).color.setRGB(2.1, 1.75, 1.25);
  m.add('nuit', new THREE.MeshBasicMaterial({ color: 0x050404 })); m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.65, 0.5) }));
  const flows = [m.add('metal_coule', moltenMaterial(nz, [0, -1.1])), m.add('metal_chute', moltenMaterial(nz, [0, 4.5])), m.add('metal_calme', moltenMaterial(nz, [0.16, 0.11])), m.add('braise', moltenMaterial(nz, [0.05, 0.04]))];
  st.ticks.push((_dt, time) => { for (const f of flows) f.uniforms.uTime.value = time; });
  await st.spread(buildGrounds(st)); buildPits(k); await st.pace.rest(); await st.spread(buildWalls(k)); await st.spread(buildRoof(k)); buildDeck(k); buildStacks(k); await st.pace.rest();
  buildLadle(k); buildFurnace(k); buildHeaps(k); buildHearth(k); await st.pace.rest();
  // Les planchers suivent la règle ; elle ne sait rien d'eux.
  const floors = new Floors(st); st.shown.push((piece, state) => floors.show(piece, state)); st.ticks.push((dt) => floors.update(dt));
  // La grille du seuil tombe quand le feu s'allume, se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 0, 3.6, true); grate.group.position.set(0, grate.group.position.y, 36.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  const feu: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: FIRE.clone(), radius: 3, hidden: true };
  const level = await st.finish(PLAN.gates, [feu, raiseWorks(st, 'fonte', floorWork)], { ...st.rule(PLAN), noCast: ['metal_coule', 'metal_chute', 'metal_calme', 'braise', 'nuit', 'lampe', 'creux', 'galerie_lampe'], gateNames: PLAN.gateNames });
  // Une nuit tenue laisse la règle à l'écoute jusqu'à la galerie : elle se tait quand le lieu s'en va.
  const court = nightSky(st, level, SMOKY, PALING), free = court.dispose.bind(court); court.dispose = () => { court.rule?.stop(); free(); };
  return court;
}
