/** La herse de la grande porte et son taquet : ce que la règle fait bouger. */
import * as THREE from 'three';
import { damp } from '../../core/math';
import { cylGeo, Kit, place } from '../build/kit';
import { Portcullis } from '../build/gallery';
import type { Stage } from '../stage';
import { PORTE } from './plan';
import { GATE, PEG, RAISED, SHUT } from './rule';

/** Course de la herse : levée, ses pointes restent dans l'arche, au-dessus des plus grands Sourds. */
const RISE = 4.4, IRON = 'galerie_fer', HALF = 4.8;
/** L'intrados de l'arche, à `x` de son milieu. */
const arch = (x: number): number => 1.6 + Math.sqrt(Math.max(0, 24.5 - x * x));

export function buildGate(st: Stage): void {
  const bars = new Kit();
  for (let i = 0; i <= 16; i++) {
    const x = (i / 16 - 0.5) * 2 * HALF, top = arch(x) + 0.35;
    bars.box(IRON, 0.1, top, 0.1, x, top / 2 + 0.1, 0).add(IRON, cylGeo(0.005, 0.075, 0.24, 5), place(x, 0.1, 0));
  }
  for (let y = 0.7; y < 6.4; y += 0.95) { const w = y < 1.6 ? HALF : Math.min(HALF, Math.sqrt(Math.max(0, 24.5 - (y - 1.6) ** 2)) + 0.1); bars.box(IRON, 2 * w, 0.12, 0.13, 0, y, 0.03); }
  const gate = new Portcullis(bars, st, 0, RISE, true, true), [x, z] = PORTE.at; gate.group.position.x = x; gate.group.position.z = z + 0.15; st.ground.add(gate.group);
  // Le taquet : un coin de bois ferré sous la chaîne qui retient tout.
  const [px, py, pz] = PORTE.peg, k = st.kit.area('porte'), wall = 21.6;
  k.box('fer', 0.5, 0.9, 0.08, px, py, wall - 0.04).box('rondins', 0.36, 0.2, 0.3, px, py - 0.34, wall - 0.18).chain('fer', px, 8.2, py + 0.3, wall - 0.2, 0.16);
  k.box('lampe', 0.13, 0.2, 0.13, px + 0.42, py + 0.75, wall - 0.22).box('fer', 0.18, 0.04, 0.18, px + 0.42, py + 0.87, wall - 0.22).beam('fer', [px + 0.42, py + 0.9, wall - 0.22], [px + 0.42, py + 1, wall], 0.03);
  const pin = new Kit(), peg = new THREE.Group(); pin.beam('bois', [0, 0, 0], [0, 0.52, -0.16], 0.13, 0.13).box('fer', 0.17, 0.1, 0.17, 0, 0.44, -0.14).box('fer', 0.2, 0.08, 0.2, 0, 0.04, 0);
  peg.name = 'taquet'; pin.build(peg, st.mats); peg.userData.moving = true; peg.position.set(px, py - 0.22, pz + 0.07); st.ground.add(peg);
  let down = false;
  st.shown.push((piece, state) => {
    if (piece === GATE) { gate.shut = state === SHUT; if (state === RAISED) gate.settle(); }
    else if (piece === PEG) { down = state !== 0; if (!down) peg.rotation.x = 0; }
  });
  st.ticks.push((dt) => { gate.update(dt); if (down && peg.rotation.x > -1.9) peg.rotation.x = damp(peg.rotation.x, -2, 9, dt); });
}
