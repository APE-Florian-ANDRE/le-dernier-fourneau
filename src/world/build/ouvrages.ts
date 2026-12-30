/** Ce que le joueur bâtit dans une arène : le tas de bois qui attend au bord, puis l'ouvrage choisi. Tout se construit à la demande : un lieu sans ouvrage ne porte rien de plus. */
import * as THREE from 'three';
import type { Interactable, NightPlace } from '../../core/types';
import type { WorkWay } from '../../core/works';
import type { Stage } from '../stage';
import { Kit, place } from './kit';
import { HEAP, YARDS } from './yard';

/** Pose le tas et l'ouvrage du lieu, et rend ce qui s'y touche. `build` empile les pièces de l'ouvrage, en local. */
export function raiseWorks(st: Stage, id: NightPlace, build: (k: Kit, way: WorkWay) => void): Interactable {
  const y = YARDS[id], at = st.world(y.x, y.z), heap = st.ctx.assets.spawn('p_chantier').root;
  heap.position.set(y.x, at.y, y.z); heap.rotation.y = y.ry; heap.visible = false; heap.name = HEAP; heap.traverse((o) => { o.castShadow = o.receiveShadow = true; }); st.props.group.add(heap);
  let shown: WorkWay | undefined, group: THREE.Group | null = null;
  const look = (): void => {
    const works = st.ctx.works?.(), way = works?.[id], wait = !!works && way === undefined;
    if (heap.visible !== wait) { heap.visible = wait; st.plan.solids.toggle(HEAP, wait); }
    if (way === shown) return; shown = way;
    if (group) { group.removeFromParent(); group.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); }); group = null; }
    if (way === undefined) return;
    const k = new Kit(); build(k, way); group = new THREE.Group(); group.name = 'ouvrage'; k.build(group, st.mats); st.ground.add(group);
  };
  look(); st.ticks.push(look);
  return { id: 'ouvrage', label: 'Regarder le bois de Brémond', position: new THREE.Vector3(y.x, at.y, y.z), radius: 2.2, hidden: true };
}
/** Répète une pièce autour de plusieurs points, chacun dans son repère. */
export function each(k: Kit, spots: readonly (readonly [x: number, y: number, z: number, ry: number])[], make: (i: number) => void): void { spots.forEach(([x, y, z, ry], i) => { k.from(place(x, y, z, ry)); make(i); }); k.from(null); }
