/** Le chemin de la montagne, entre Val-Tison et les arènes. Encore nu : rochers, sapins et lanternes. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { Ctx, Level } from '../../core/types';
import { boxGeo, place, type Kit } from '../build/kit';
import { boulder, cliff, groundMesh, Mountains } from '../build/terrain';
import type { SkyState } from '../sky/atmosphere';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { treeGeometry } from '../village/houses';
import { placeWayfarers } from '../voyageurs';
import { BANKS, BAYS, BOULDERS, EDGE, HALF, heightAt, LANTERNS, SHORTCUT, SIDE, snowAt, solids, START, surfaceAt, TREES, WICKETS } from './plan';

/** Le jour s'en va : assez clair pour marcher, déjà bleu comme la nuit qui attend. */
export const EVENING: SkyState = {
  zenith: 0x223a68, horizon: 0x8a7a92, glow: 0xc08a78, stars: 0.35, clouds: 0.7, sun: [-0.62, 0.5, 0.42], disc: 2.4, sunColor: 0xc9cdee, sunPower: 2,
  hemiSky: 0x8ea2d2, hemiGround: 0x6c6a76, hemiPower: 1.45, env: 0.55, fog: 0x5b6684, density: 0.0085, rim: 0xb4c8ff, rimPower: 0.8, haze: 0x5b6684,
};

export async function createRoad(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const lamps = LANTERNS.map(([x, z]) => ({ x: x + 0.42, y: heightAt(x, z) + 1.95, z }));
  const st = await Stage.open(ctx, {
    id: 'chemin', half: HALF, origin: ORIGIN.chemin, passages: passagesOf('chemin'), grids: [[SHORTCUT], []], surfaces: ['roche', 'neige', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [EVENING, EVENING], mountains: new Mountains(23, 1.05), solids: solids(), spawn: START, yaw: 0,
    flames: [], smokes: [], hearths: lamps.map((l) => ({ ...l, power: 9, reach: 8 })), glow: lamps.map((l) => ({ x: l.x, z: l.z, radius: 4.5, power: 0.2 })),
    open: 1, snowTint: 0.3, mist: 0.12, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  m.make('sol', 'terre', { ground: true, mixTile: true }); m.make('aiguilles', 'rondins', { color: 0x5f7a5e, snow: 0.95, side: THREE.DoubleSide, bump: 1.6 });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) }));
  for (let z = -EDGE; z < EDGE; z += 16) { st.ground.add(groundMesh(-SIDE - 1, SIDE + 1, z, z + 16, 1, heightAt, snowAt, m.get('sol'))); await st.pace.rest(); }
  await st.spread(rocks(k)); await st.spread(posts(k));
  await st.pace.rest(); trees(st);
  // Le raccourci s'ouvre avec la première nuit tenue, même si le chemin était déjà là.
  const wickets = new THREE.Group(); wickets.name = 'portillons'; st.ground.add(wickets);
  for (const [x0, x1, z0, z1] of WICKETS) for (let i = 0; i < 8; i++) {
    const x = x0 + 0.2 + i * ((x1 - x0 - 0.4) / 7), z = (z0 + z1) / 2, bar = new THREE.Mesh(BAR, m.get('rondins')); bar.position.set(x, heightAt(x, z) + 1.05, z); bar.castShadow = bar.receiveShadow = true; wickets.add(bar);
  }
  let open = false; const look = (): void => { const now = (ctx.won?.() ?? 5) >= 1; if (now === open) return; open = now; wickets.visible = !open; st.grid(open ? 1 : 0); };
  look(); st.ticks.push(look);
  const folk = placeWayfarers(st, ctx); st.ticks.push((dt) => folk.update(dt));
  const level = await st.finish({}, folk.interactables, { noCast: ['lampe', 'galerie_lampe'] }); level.road = { show: folk.show };
  return level;
}
const BAR = boxGeo(0.3, 2.3, 0.16);

/** Parois, talus et blocs. */
function* rocks(k: Kit): Generator<void> {
  k.area('ouest'); cliff(k, 'roche', [[-SIDE, EDGE], [-SIDE, -EDGE]], { height: 11, back: 4, amp: 1.6, seed: 8, step: 1.3 }); yield;
  k.area('est'); cliff(k, 'roche', [[SIDE, -EDGE], [SIDE, EDGE]], { height: 12, back: 4, amp: 1.6, seed: 19, step: 1.3 }); yield;
  k.area('sud'); cliff(k, 'roche', [[SIDE, EDGE], [9.4, EDGE]], { height: 10, back: 4, amp: 1.5, seed: 27, step: 1.3 }); yield;
  cliff(k, 'roche', [[-2.4, EDGE], [-SIDE, EDGE]], { height: 11, back: 4, amp: 1.5, seed: 33, step: 1.3 }); yield;
  k.area('nord'); const cuts = [-SIDE, ...BAYS.flatMap((x) => [x - 5.7, x + 5.7]), SIDE];
  for (let i = 0; i < cuts.length; i += 2) { cliff(k, 'roche', [[cuts[i]!, -EDGE], [cuts[i + 1]!, -EDGE]], { height: 11, back: 3, amp: 1.2, seed: 40 + i, step: 1.1 }); yield; }
  for (const [i, [x0, x1, z0, z1]] of BANKS.entries()) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; k.area(`talus${i}`);
    k.add('roche', boxGeo(w - 0.2, 5.4, d - 0.2, 0.32, 1.1), place(x, 1.5, z));
    const n = Math.round(Math.max(w, d) / 3.4); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; boulder(k, 'roche', w > d ? x0 + t * w : x, 4.1, w > d ? z : z0 + t * d, 1.5 + (j % 3) * 0.3, i * 7 + j * 1.9); }
    yield;
  }
  k.area('blocs'); for (const [x, z, r] of BOULDERS) boulder(k, 'roche', x, heightAt(x, z) + r * 0.25, z, r * 1.2, x + z); yield;
}
function* posts(k: Kit): Generator<void> {
  k.area('lanternes');
  for (const [x, z] of LANTERNS) {
    const y = heightAt(x, z); k.beam('rondins', [x, y - 0.3, z], [x, y + 2.5, z], 0.14, 0.14, true).beam('rondins', [x - 0.1, y + 2.3, z], [x + 0.6, y + 2.36, z], 0.08);
    k.box('lampe', 0.13, 0.2, 0.13, x + 0.42, y + 2, z).box('fer', 0.19, 0.04, 0.19, x + 0.42, y + 2.13, z);
  }
  yield;
}
function trees(st: Stage): void {
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), mt = new THREE.Matrix4();
  const tops = new THREE.InstancedMesh(treeGeometry(52), st.mats.get('aiguilles'), TREES.length), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6), st.mats.get('rondins'), TREES.length);
  TREES.forEach(([x, z, k], i) => { const y = heightAt(x, z) - 0.1; q.setFromAxisAngle(up, x * 3 + z); tops.setMatrixAt(i, mt.compose(p.set(x, y, z), q, s.setScalar(k))); trunks.setMatrixAt(i, mt.compose(p.set(x, y + 1.1 * k, z), q, s)); });
  for (const o of [tops, trunks]) { o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); st.ground.add(o); }
}
