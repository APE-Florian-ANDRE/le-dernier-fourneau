/** Galerie couverte en Z entre deux lieux. Construite à l'identique des deux côtés, au même endroit du monde : l'échange n'y change pas un pixel. */
import * as THREE from 'three';
import { GALLERY, type Passage } from '../../core/route';
import { damp } from '../../core/math';
import type { Stage } from '../stage';
import type { Solids } from './collide';
import { boxGeo, cylGeo, Kit, place } from './kit';
import { groundMesh } from './terrain';

const { width: W, offset: O, wall: T, length: LEN, height: H, gate: G } = GALLERY, L = LEN / 2, w = W / 2;
/** Hauteur des murs : personne ne passe par-dessus, nul regard non plus. */
const TALL = 9;
/** Massifs pleins autour du passage, repère de la galerie : [x0, x1, z0, z1]. Jambe a à x = -O vers le sud, jambe b à x = +O vers le nord. */
export const MASSES: readonly (readonly [number, number, number, number])[] = [
  [-O - w - T, -O - w, -w - T, L], [-O + w, O + w + T, w, L], [-O - w - T, O - w, -L, -w], [O + w, O + w + T, -L, L],
];
/** Hauteur visible du rocher au-dessus du plafond. */
const ROCK = 3;
export const gateName = (id: string): string => `herse:${id}`;
/** De quel côté du plan se tient ce lieu : -1 au sud, 1 au nord. Il n'a que la herse de ce côté : personne ne se fait enfermer dans la traverse. */
export const flank = (p: Passage, origin: readonly [number, number]): -1 | 1 => (origin[1] > p.at[1] ? -1 : 1);

export function gallerySolids(s: Solids, p: Passage, origin: readonly [number, number]): void {
  const cx = p.at[0] - origin[0], cz = p.at[1] - origin[1];
  for (const [x0, x1, z0, z1] of MASSES) s.rect(cx + x0, cx + x1, cz + z0, cz + z1, p.floor + TALL);
  // Levée, la herse n'arrête personne ; la navigation, elle, ne la voit jamais.
  s.box(cx + flank(p, origin) * G, cz, 0.3, W, 0, p.floor + 4, -5, { name: gateName(p.id), ghost: true });
  s.toggle(gateName(p.id), false);
}
/** Paroi sud commune aux arènes, ouverte sur la bouche (0 ; 36). `half` : demi-largeur de l'ouverture entre z et 36. */
export function southWall(s: Solids, z: number, half = 3, top = 10): void {
  s.rect(-57, -half, z, 36, top); s.rect(half, 57, z, 36, top); s.rect(-57, -9.3, 36, 57, top); s.rect(2.3, 57, 36, 57, top);
}
/** Lanternes pendues, au-dessus de chaque coude : elles éclairent la traverse et ne changent pas d'un lieu à l'autre. */
export const LAMPS: readonly (readonly [number, number])[] = [[-O, 0.2], [O, -0.2]];
export const LAMP_Y = 2.45, LAMP = { power: 9, reach: 8 } as const;

/** Barreaux d'une herse, pied au sol, dans le plan x = 0. */
export function gateGeometry(kit: Kit, mat: string, width: number, height: number): void {
  const n = Math.max(3, Math.round(width / 0.42));
  for (let i = 0; i <= n; i++) { const z = (i / n - 0.5) * (width - 0.12); kit.box(mat, 0.07, height, 0.07, 0, height / 2 + 0.06, z).add(mat, cylGeo(0.005, 0.05, 0.16, 5), place(0, 0.05, z)); }
  for (let y = 0.55; y < height; y += 0.72) kit.box(mat, 0.09, 0.08, width - 0.06, 0.03, y, 0);
}
/** Une herse qui monte et descend. `seconds` : durée de la chute. */
export class Portcullis {
  readonly group = new THREE.Group(); shut = false; private y: number;
  constructor(kit: Kit, st: Stage, private readonly floor: number, private readonly rise: number, cast: boolean, /** Levée, on la voit encore. */ private readonly hung = false) {
    this.group.name = 'herse'; kit.build(this.group, st.mats, cast ? [] : ['galerie_fer']); this.group.userData.moving = true;
    this.y = rise; this.pose();
  }
  /** Au bout du geste, sans l'attendre : on n'entre jamais dans un lieu dont la herse bouge encore. */
  settle(): void { this.y = this.shut ? 0 : this.rise; this.pose(); }
  update(dt: number): void {
    const goal = this.shut ? 0 : this.rise; if (this.y === goal) return;
    this.y = this.shut ? Math.max(0, this.y - dt * 7) : damp(this.y, goal, 2.6, dt); if (Math.abs(this.y - goal) < 0.01) this.y = goal;
    this.pose();
  }
  private pose(): void { this.group.position.y = this.floor + this.y; this.group.visible = this.hung || this.y < this.rise - 0.02; }
}

const IRON = 'galerie_fer', WOOD = 'galerie_bois', STONE = 'galerie_roche';
/** Matières de la galerie : les mêmes recettes partout, sous des noms qu'aucun lieu ne règle à sa façon. */
export function galleryMaterials(st: Stage): void {
  const m = st.mats;
  m.make(STONE, 'roche', { tri: true, snow: 0.95, bump: 1.2 }); m.make(WOOD, 'rondins', { snow: 0.7, bump: 1.2 }); m.make(IRON, 'fer', { mixTile: true, metalness: 0.75, color: 0xd6d3d0 });
  m.make('galerie_sol', 'terre', { ground: true, mixTile: true }); m.add('galerie_lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) }));
}
/** Pose la galerie dans le lieu : sol, parois, cadres de mine, lanternes, et la herse de ce côté-ci. */
export function buildGallery(st: Stage, p: Passage): void {
  const [ox, oz] = st.origin, cx = p.at[0] - ox, cz = p.at[1] - oz, k = st.kit, zero = (): number => 0, high = H + ROCK;
  k.area(`passage_${p.id}`).from(place(cx, p.floor, cz));
  for (const [x0, x1, z0, z1] of MASSES) k.add(STONE, boxGeo(x1 - x0, high + 1.5, z1 - z0, 0.07), place((x0 + x1) / 2, (high - 1.5) / 2, (z0 + z1) / 2));
  // Plafond d'un seul bloc : pas un jour, le soleil ne passe que par les bouches.
  k.add(STONE, boxGeo(2 * (O + w + T) - 0.3, ROCK, LEN - 0.3, 0.12, 1), place(0, H + 0.1 + ROCK / 2, 0));
  const frame = (x: number, z: number, along: boolean): void => {
    const e = w - 0.12;
    for (const s of [-1, 1]) k.beam(WOOD, [x + (along ? 0 : s * e), -0.1, z + (along ? s * e : 0)], [x + (along ? 0 : s * (e - 0.08)), H - 0.18, z + (along ? s * (e - 0.08) : 0)], 0.22, 0.22, true);
    k.beam(WOOD, [x + (along ? 0 : -w), H - 0.14, z + (along ? -w : 0)], [x + (along ? 0 : w), H - 0.14, z + (along ? w : 0)], 0.24, 0.24, true);
  };
  for (const z of [7.6, 5, 2.4]) { frame(-O, z, false); frame(O, -z, false); }
  frame(-1, 0, true); frame(1, 0, true);
  for (const [x, z] of LAMPS) k.beam(IRON, [x, LAMP_Y + 0.16, z], [x, H + 0.05, z], 0.03).box('galerie_lampe', 0.13, 0.2, 0.13, x, LAMP_Y, z).box(IRON, 0.2, 0.04, 0.2, x, LAMP_Y + 0.13, z).box(IRON, 0.17, 0.03, 0.17, x, LAMP_Y - 0.12, z);
  k.from(null).area('');
  const floor = groundMesh(-O - w - 0.3, O + w + 0.3, -L, L, 1, zero, zero, st.mats.get('galerie_sol'));
  floor.position.set(cx, p.floor, cz); floor.updateMatrix(); floor.name = `sol_${p.id}`; st.ground.add(floor);
  const bars = new Kit(); gateGeometry(bars, IRON, W, H);
  const gate = new Portcullis(bars, st, p.floor, H + 0.2, false); gate.group.position.x = cx + flank(p, st.origin) * G; gate.group.position.z = cz;
  st.gate(p.id, gateName(p.id), gate);
}
