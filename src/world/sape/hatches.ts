/** Les cinq trappes : le vantail, sa chaîne, et la lampe de son trou. Lampe allumée, le trou est ouvert ; éteinte, il est fermé. */
import * as THREE from 'three';
import type { ModelInstance } from '../../core/types';
import { polar } from '../build/round';
import type { Stage } from '../stage';
import { FLOOR, HOLE, HOLE_AT, HOLES } from './plan';

/** Potence scellée dans le parapet : rayon de la poulie, hauteur ; lampe pendue à côté. */
export const PULLEY_R = 15.75, LAMP_R = 15.8, LAMP_TOP = 1.55;
/** Temps du clip : la trappe claque à HIT, se tait à END. Relevée par la chaîne, elle met LIFT secondes. */
const HIT = 0.34, END = 0.6, LIFT = 1.5, UP = 104 * Math.PI / 180;
/** Charnière et bord libre du vantail, dans son repère : distance vers le mur, hauteur, longueur. */
const HINGE = 0.745, HINGE_Y = 0.118, LEAF = 1.44;
const LINKS = 30, PITCH = 0.165;
/** Angle du vantail à ce temps du clip, comme dans tools/blender/models/p_trappe.py ; les rebonds ne tirent pas la chaîne. */
const lean = (t: number): number => (t < HIT ? UP * (1 - (t / HIT) ** 2.4) : 0);
const at = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);

export class Hatches {
  private readonly leaves: ModelInstance[]; private readonly actions: THREE.AnimationAction[] = [];
  private readonly t: number[] = HOLE_AT.map(() => 0); private readonly shut: boolean[] = HOLE_AT.map(() => false);
  private readonly links: THREE.InstancedMesh; private readonly lamps: THREE.InstancedMesh;
  constructor(st: Stage) {
    // Le modèle a sa charnière vers -Z : elle regarde le mur.
    this.leaves = st.props.put('p_trappe', HOLES.map(([x, z], i) => ({ x, y: FLOOR + 0.01, z, ry: HOLE_AT[i]! * Math.PI / 180 + Math.PI })));
    for (const l of this.leaves) { const clip = l.clips.find((c) => c.name === 'Rabat'); if (!clip) continue; const a = l.mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); this.actions.push(a); }
    const ring = new THREE.TorusGeometry(0.058, 0.016, 4, 8).scale(0.72, 1.45, 1);
    this.links = new THREE.InstancedMesh(ring, st.mats.get('fer'), LINKS * HOLES.length); this.links.name = 'chaines'; this.links.frustumCulled = false; this.links.castShadow = true;
    this.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.2, 0.13), st.mats.get('lampe'), HOLES.length); this.lamps.name = 'lampes'; this.lamps.frustumCulled = false;
    st.ground.add(this.links, this.lamps);
    for (let i = 0; i < HOLES.length; i++) this.pose(i);
  }
  /** `trappe<i>` : 1 fermée, 0 ouverte. */
  show(piece: string, state: number): void { if (!piece.startsWith('trappe')) return; const i = Number(piece.slice(6)), shut = state > 0; if (this.shut[i] === shut) return; this.shut[i] = shut; if (!shut) this.t[i] = Math.min(this.t[i]!, HIT); }
  update(dt: number): void {
    for (let i = 0; i < this.t.length; i++) {
      const goal = this.shut[i] ? END : 0, now = this.t[i]!; if (now === goal) continue;
      this.t[i] = this.shut[i] ? Math.min(END, now + dt) : Math.max(0, now - dt * HIT / LIFT); this.pose(i);
    }
  }
  private pose(i: number): void {
    const t = this.t[i]!, a = this.actions[i], d = HOLE_AT[i]!, open = lean(t);
    if (a) { a.paused = false; a.enabled = true; a.time = Math.min(t, END - 1e-3); this.leaves[i]!.mixer.update(0); }
    // Chaîne : de la poulie au bord du vantail. Tendue quand il est levé ; tombé, elle court au sol jusqu'à lui.
    const tip = HOLE.r + HINGE - Math.cos(open) * LEAF, tipY = FLOOR + HINGE_Y + 0.05 + Math.sin(open) * LEAF, slack = 1 - open / UP, top = LAMP_TOP - 0.1;
    const midR = PULLEY_R + (tip - PULLEY_R) * 0.5 * (1 - slack), midY = (top + tipY) / 2 + (FLOOR + 0.16 - (top + tipY) / 2) * slack;
    const l1 = Math.hypot(midR - PULLEY_R, midY - top), l2 = Math.hypot(tip - midR, tipY - midY), n = Math.min(LINKS, Math.ceil((l1 + l2) / PITCH)), rad = d * Math.PI / 180, sx = Math.sin(rad), sz = Math.cos(rad);
    for (let j = 0; j < LINKS; j++) {
      if (j >= n) { this.links.setMatrixAt(i * LINKS + j, none); continue; }
      const s = (j + 0.5) / n * (l1 + l2), first = s < l1, k = first ? s / (l1 || 1) : (s - l1) / (l2 || 1);
      const r = first ? PULLEY_R + (midR - PULLEY_R) * k : midR + (tip - midR) * k, y = first ? top + (midY - top) * k : midY + (tipY - midY) * k;
      const dr = first ? midR - PULLEY_R : tip - midR, dy = first ? midY - top : tipY - midY; dir.set(dr * sx, dy, dr * sz).normalize();
      q.setFromUnitVectors(Y, dir).multiply(roll.setFromAxisAngle(Y, rad + (j & 1) * Math.PI / 2)); this.links.setMatrixAt(i * LINKS + j, m4.compose(at.set(sx * r, y, sz * r), q, one));
    }
    this.links.instanceMatrix.needsUpdate = true;
    // La lampe s'éteint au moment où le fer claque.
    const [x, z] = polar(d + 2.6, LAMP_R - 0.35); this.lamps.setMatrixAt(i, t >= HIT ? none : m4.makeTranslation(x, LAMP_TOP - 0.45, z)); this.lamps.instanceMatrix.needsUpdate = true;
  }
}
