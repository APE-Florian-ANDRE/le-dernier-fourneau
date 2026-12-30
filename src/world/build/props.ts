/** Accessoires p_* : instanciés à partir du modèle, ou construits par code tant que le modèle manque. */
import * as THREE from 'three';
import type { Assets, ModelId, ModelInstance } from '../../core/types';
import { boxGeo, cylGeo, Kit, place } from './kit';
import type { Materials } from './materials';

/** Les prises au sol ont leur propre instanciation (game/pickups.ts). */
export type PropId = Exclude<Extract<ModelId, `p_${string}`>, 'p_scorie' | 'p_miche' | 'p_terrier' | 'p_bloc' | 'p_coulee' | 'p_caillou'>;
export interface PropAt { x: number; y: number; z: number; ry?: number; scale?: number }
/** Taille visée : [axe mesuré, mètres]. Le modèle garde ses proportions. */
const FIT: Record<PropId, ['x' | 'y' | 'z', number]> = { p_enclume: ['y', 0.95], p_coffre: ['x', 1.1], p_brasero: ['y', 1.15], p_soufflet: ['y', 1.25], p_tonneau: ['y', 1.0], p_charrette: ['y', 1.5], p_etal: ['y', 2.58], p_fournee: ['x', 1.31], p_glas: ['y', 2.465], p_traineau: ['y', 0.503], p_chantier: ['x', 1.7], p_seau: ['y', 0.636], p_seau_plein: ['y', 0.583], p_pot_braises: ['y', 0.551], p_feu_guet: ['x', 1.304], p_moule: ['x', 0.581], p_tambour: ['y', 0.988], p_jalon: ['y', 2.156], p_nid: ['y', 1.114], p_ferraille: ['x', 0.43], p_cuir: ['x', 0.44], p_resine: ['x', 0.18], p_masque: ['x', 0.374], p_role: ['x', 0.37], p_fer: ['x', 0.451], p_fleche: ['x', 0.3], p_croc: ['x', 0.373], p_pioche: ['y', 1.056], p_visage: ['y', 0.353], p_tronc: ['x', 0.74], p_pas: ['x', 0.84], p_chiffon: ['x', 0.76], p_conseil: ['x', 1.504], p_lampe_mine: ['y', 1.382], p_lampe_guet: ['y', 1.596], p_besace: ['y', 0.457], p_longe: ['x', 3.003], p_clarine: ['y', 0.52], p_lettre: ['x', 0.342], p_sac: ['y', 0.6], p_boussole: ['x', 0.145], p_cle: ['x', 0.25], p_cheval: ['y', 0.215], p_medaille: ['x', 0.1], p_poincon: ['x', 0.22], p_rouleau: ['x', 0.32], p_aieule: ['y', 0.925], p_poche: ['y', 1.6], p_memorial: ['y', 2.082], p_cairn: ['y', 1.041], p_lanterne: ['y', 2.268], p_ruban: ['y', 1.412], p_wagonnet: ['y', 0.94], p_mannequin: ['y', 1.85], p_trappe: ['x', 1.7], p_cloche: ['y', 2.6], p_bourse: ['x', 0.26], p_gradin: ['y', 2.184], p_banniere: ['y', 3.416], p_gong: ['y', 2.531], p_ratelier: ['y', 1.673] };

function fallback(id: PropId, kit: Kit): void {
  const ring = (r: number, y: number, t = 0.03) => { const g = new THREE.TorusGeometry(r, t, 6, 20); kit.add('fer', g, place(0, y, 0, 0, Math.PI / 2)); };
  switch (id) {
    case 'p_tonneau': {
      const g = new THREE.LatheGeometry([[0, 0], [0.31, 0], [0.38, 0.28], [0.4, 0.5], [0.38, 0.72], [0.31, 1], [0.29, 0.95], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x, y)), 18), uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i));
      kit.add('bois', g); ring(0.375, 0.24, 0.018); ring(0.4, 0.42, 0.018); ring(0.4, 0.6, 0.018); ring(0.36, 0.8, 0.018); break;
    }
    case 'p_brasero': {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; kit.beam('fer', [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [Math.cos(a) * 0.2, 0.8, Math.sin(a) * 0.2], 0.055); }
      ring(0.3, 0.35, 0.02);
      const bowl = new THREE.LatheGeometry([[0.05, 0.7], [0.3, 0.76], [0.45, 0.98], [0.5, 1.12], [0.45, 1.12], [0.38, 0.98], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x, y)), 18); kit.add('fer', bowl); ring(0.48, 1.12, 0.028);
      for (let i = 0; i < 7; i++) kit.add('rondins', cylGeo(0.05, 0.045, 0.5, 6), place(Math.cos(i) * 0.12, 1.08, Math.sin(i) * 0.12, i * 0.9, 1.2)); break;
    }
    case 'p_enclume':
      kit.cyl('rondins', 0.33, 0.31, 0.55, 0, 0.275, 0, 14, 0.02); ring(0.33, 0.42, 0.02);
      kit.box('fer', 0.32, 0.1, 0.24, 0, 0.6, 0).box('fer', 0.2, 0.14, 0.15, 0, 0.72, 0).box('fer', 0.52, 0.16, 0.2, 0, 0.87, 0).add('fer', cylGeo(0.09, 0.015, 0.34, 10), place(0.42, 0.88, 0, 0, 0, -Math.PI / 2)); break;
    case 'p_mannequin':
      kit.box('bois', 0.62, 0.07, 0.08, 0, 0.055, 0).box('bois', 0.08, 0.07, 0.56, 0, 0.056, 0).add('rondins', cylGeo(0.035, 0.03, 0.8, 10), place(0, 0.48, 0)).add('bois', new THREE.SphereGeometry(0.085, 14, 10), place(0, 1.64, 0)).add('bois', cylGeo(0.06, 0.05, 0.16, 12), place(0, 1.52, 0));
      { const g = new THREE.LatheGeometry([[0, 0.85], [0.2, 0.86], [0.17, 1.02], [0.2, 1.22], [0.21, 1.36], [0.15, 1.45], [0.06, 1.49]].map(([x, y]) => new THREE.Vector2(x, y)), 20); g.scale(1, 1, 0.7); kit.add('fer', g); }
      kit.add('cuir', new THREE.TorusGeometry(0.175, 0.022, 6, 22).scale(1, 0.72, 1), place(0, 1.02, 0, 0, Math.PI / 2)).add('toile', new THREE.CylinderGeometry(0.13, 0.27, 0.68, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8).scale(1, 1, 0.8), place(0, 1.15, -0.02));
      kit.add('fer', new THREE.CylinderGeometry(0.12, 0.125, 0.18, 18, 1, true), place(0, 1.61, 0)).add('fer', new THREE.SphereGeometry(0.121, 18, 8, 0, 6.283, 0, Math.PI / 2), place(0, 1.73, 0)).box('noir', 0.17, 0.016, 0.03, 0, 1.69, 0.112); break;
    case 'p_soufflet':
      kit.box('bois', 0.7, 0.05, 1.1, 0, 0.75, 0, 0, 0, 0.1).box('bois', 0.7, 0.05, 1.1, 0, 1.15, 0, 0, 0, -0.14).box('cuir', 0.62, 0.34, 0.95, 0, 0.95, 0.04).beam('fer', [0, 0.92, -0.5], [0, 0.85, -1], 0.08, 0.08, true);
      for (const x of [-0.36, 0.36]) kit.box('bois', 0.08, 1.2, 0.1, x, 0.6, 0.2); break;
    case 'p_coffre':
      kit.box('bois', 1.1, 0.5, 0.65, 0, 0.27, 0).box('bois', 1.12, 0.2, 0.67, 0, 0.62, 0);
      for (const x of [-0.42, 0, 0.42]) kit.box('fer', 0.07, 0.75, 0.69, x, 0.375, 0); kit.box('fer', 0.16, 0.2, 0.05, 0, 0.5, 0.35); break;
    case 'p_etal':
      kit.box('bois', 2.5, 0.05, 1.1, 0, 0.87, 0).box('bois', 2.4, 0.5, 0.04, 0, 0.47, 0.55).box('toile', 2.6, 0.03, 1.4, 0, 2.3, 0, 0, 0, 0.4); for (const x of [-1.16, 1.16]) for (const z of [-0.5, 0.5]) kit.box('rondins', 0.08, 2.1, 0.08, x, 1.05, z); break;
    case 'p_poche': kit.box('fer', 0.42, 0.36, 0.42, 0, 0.52, 0).box('fer', 0.05, 0.7, 0.05, 0.4, 1.05, 0); break;
    case 'p_aieule': kit.box('moellons', 0.6, 0.45, 0.45, 0, 0.23, 0).box('fer', 0.95, 0.4, 0.2, 0, 0.7, 0); break;
    case 'p_memorial': for (const x of [-0.66, 0.66]) kit.box('rondins', 0.11, 2.08, 0.11, x, 1.04, 0); kit.box('bois', 1.6, 0.12, 0.07, 0, 1.98, 0).box('bois', 1.4, 0.12, 0.07, 0, 1.52, 0); for (const x of [-0.4, 0, 0.4]) kit.box('fer', 0.2, 0.32, 0.1, x, 1.56, 0.08); break;
    case 'p_cairn': kit.cyl('moellons', 0.58, 0.12, 1, 0, 0.5, 0, 9); break;
    case 'p_lanterne': kit.box('rondins', 0.1, 2.26, 0.1, 0, 1.13, 0).box('lampe', 0.13, 0.24, 0.13, 0, 1.8, 0.45); break;
    case 'p_ruban': kit.box('bois', 0.2, 1.4, 0.03, 0, 0.7, 0.1); break;
    case 'p_fournee': kit.box('bois', 1.24, 0.24, 0.45, 0, 0.74, 0).box('bois', 0.9, 0.6, 0.06, 0, 0.32, 0); break;
    case 'p_ferraille': kit.box('fer', 0.42, 0.05, 0.1, 0, 0.04, 0); break;
    case 'p_cuir': kit.box('cuir', 0.42, 0.14, 0.2, 0, 0.08, 0); break;
    case 'p_resine': kit.cyl('cuir', 0.08, 0.06, 0.16, 0, 0.08, 0, 12); break;
    case 'p_boussole': case 'p_medaille': kit.cyl('bronze', 0.06, 0.06, 0.02, 0, 0.01, 0, 16); break;
    case 'p_cle': case 'p_poincon': kit.box('fer', 0.2, 0.03, 0.05, 0, 0.015, 0); break;
    case 'p_cheval': kit.box('bois', 0.2, 0.2, 0.05, 0, 0.1, 0); break;
    case 'p_masque': kit.box('neige', 0.2, 0.1, 0.36, 0, 0.05, 0); break;
    case 'p_role': kit.box('bois', 0.37, 0.6, 0.06, 0, 0.3, 0); break;
    case 'p_fer': kit.box('fonte', 0.45, 0.06, 0.06, 0, 0.2, 0); break;
    case 'p_fleche': kit.box('bois', 0.02, 0.55, 0.02, 0, 0.27, 0); break;
    case 'p_croc': kit.box('fonte', 0.37, 0.05, 0.3, 0, 0.025, 0); break;
    case 'p_visage': kit.box('neige', 0.2, 0.34, 0.1, 0, 0.17, 0); break;
    case 'p_pioche': kit.box('bois', 0.04, 1, 0.04, 0, 0.5, 0); break;
    case 'p_lampe_mine': case 'p_lampe_guet': kit.box('bois', 0.04, 1.2, 0.04, 0, 0.6, 0).box('fer', 0.12, 0.26, 0.12, 0, 0.8, 0.17); break;
    case 'p_tronc': kit.box('bois', 0.46, 0.25, 0.3, 0, 0.125, 0); break;
    case 'p_pas': kit.box('neige', 0.84, 0.05, 2.1, 0, 0.02, 0); break;
    case 'p_conseil': kit.box('bois', 1.5, 0.05, 0.54, 0, 0.72, 0).box('bois', 0.08, 0.7, 0.4, -0.52, 0.35, 0).box('bois', 0.08, 0.7, 0.4, 0.52, 0.35, 0); break;
    case 'p_chiffon': kit.box('toile', 0.76, 0.04, 0.68, 0, 0.015, 0); break;
    case 'p_clarine': kit.cyl('laiton', 0.17, 0.26, 0.46, 0, 0.24, 0, 16, 0.02); break;
    case 'p_longe': kit.box('bois', 0.05, 0.44, 0.05, -1.35, 0.22, 0).box('bois', 0.05, 0.44, 0.05, 1.35, 0.22, 0).box('rondins', 2.7, 0.03, 0.03, 0, 0.15, 0); break;
    case 'p_besace': kit.box('rondins', 0.42, 0.4, 0.22, 0, 0.2, 0); break;
    case 'p_lettre': kit.box('fonte', 0.34, 0.07, 0.25, 0, 0.035, 0); break;
    case 'p_rouleau': kit.box('bois', 0.32, 0.06, 0.06, 0, 0.03, 0); break;
    case 'p_sac': kit.box('toile', 0.36, 0.42, 0.28, 0, 0.21, 0); break;
    case 'p_glas': kit.box('bois', 2.7, 0.2, 0.2, 0, 2.28, 0).box('bois', 0.14, 2.2, 1.2, -1.02, 1.1, 0).box('bois', 0.14, 2.2, 1.2, 1.02, 1.1, 0).cyl('fer', 0.35, 0.68, 1.25, 0, 1.35, 0, 16, 0.02); break;
    case 'p_chantier': for (let i = 0; i < 4; i++) kit.box('bois', 1.7, 0.16, 0.18, 0, 0.1 + Math.floor(i / 2) * 0.18, (i % 2 - 0.5) * 0.3); break;
    case 'p_seau_plein': kit.cyl('bois', 0.18, 0.15, 0.36, 0, 0.18, 0, 14); break;
    case 'p_pot_braises': kit.cyl('fonte', 0.17, 0.12, 0.28, 0, 0.15, 0, 14); break;
    case 'p_feu_guet': kit.cyl('fonte', 0.6, 0.65, 0.14, 0, 0.05, 0, 11).cyl('bois', 0.05, 0.3, 0.75, 0, 0.4, 0, 6); break;
    case 'p_seau': kit.cyl('bois', 0.18, 0.15, 0.36, 0, 0.19, 0, 14).cyl('neige', 0.3, 0.33, 0.03, 0, 0.015, 0, 14).cyl('bois', 0.01, 0.01, 0.28, 0.08, 0.49, 0, 6); break;
    case 'p_moule': kit.box('fer', 0.42, 0.15, 0.56, 0, 0.075, 0).cyl('fer', 0.1, 0.12, 0.05, 0, 0.17, 0, 12); break;
    case 'p_tambour': kit.cyl('bois', 0.25, 0.25, 0.4, 0, 0.7, 0, 18); for (const a of [0, 2.1, 4.2]) kit.box('bois', 0.04, 0.72, 0.04, Math.sin(a) * 0.32, 0.36, Math.cos(a) * 0.32); break;
    case 'p_nid': kit.cyl('rondins', 0.15, 0.17, 0.94, 0, 0.45, 0, 14).cyl('bois', 0.24, 0.15, 0.12, 0, 0.98, 0, 14); break;
    case 'p_jalon': kit.box('rondins', 0.05, 2.1, 0.05, 0, 1.05, 0).box('rondins', 0.72, 0.03, 0.03, 0, 1.66, 0); break;
    case 'p_traineau': kit.box('bois', 1.2, 0.08, 1.8, 0, 0.35, 0).box('bois', 0.08, 0.3, 2, -0.46, 0.17, 0).box('bois', 0.08, 0.3, 2, 0.46, 0.17, 0); break;
    case 'p_wagonnet': kit.box('bois', 0.75, 0.55, 1.2, 0, 0.65, 0); break;
    case 'p_trappe': kit.box('fer', 1.7, 0.08, 1.7, 0, 0.05, 0); for (const x of [-0.5, 0, 0.5]) kit.box('fer', 0.1, 0.05, 1.6, x, 0.11, 0); break;
    case 'p_cloche': {
      kit.box('rondins', 0.16, 2.6, 0.16, -0.55, 1.3, 0).box('rondins', 1.3, 0.14, 0.14, 0, 2.5, 0);
      const g = new THREE.LatheGeometry([[0, 0.72], [0.16, 0.7], [0.24, 0.5], [0.28, 0.2], [0.38, 0], [0.33, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 18); g.computeVertexNormals(); kit.add('fer', g, place(0.15, 1.65, 0)); break;
    }
    case 'p_bourse': kit.add('cuir', new THREE.SphereGeometry(0.12, 12, 8), place(0, 0.09, 0)).add('cuir', cylGeo(0.05, 0.03, 0.07, 8), place(0, 0.2, 0)); break;
    case 'p_charrette':
      kit.box('bois', 1.3, 0.09, 2.3, 0, 0.78, 0); for (const x of [-0.64, 0.64]) kit.box('bois', 0.06, 0.45, 2.3, x, 1.03, 0);
      kit.box('bois', 1.3, 0.45, 0.06, 0, 1.03, -1.12);
      for (const x of [-0.8, 0.8]) { const g = new THREE.TorusGeometry(0.55, 0.06, 6, 24); kit.add('bois', g, place(x, 0.58, 0.1, Math.PI / 2)); for (let i = 0; i < 4; i++) kit.add('bois', boxGeo(0.05, 1.06, 0.06), place(x, 0.58, 0.1, 0, (i / 4) * Math.PI)); }
      kit.beam('fer', [-0.85, 0.58, 0.1], [0.85, 0.58, 0.1], 0.08); for (const x of [-0.4, 0.4]) kit.beam('rondins', [x, 0.75, 1.1], [x, 0.5, 2.6], 0.08, 0.08, true); break;
  }
}

const FLAG = { value: 0 };
/** Toile des bannières : elle seule flotte, jamais jusqu'au mât. La toile est devant (z > 0,06) et pend sous la vergue (y < 2,95). */
function waving(src: THREE.Material): THREE.Material {
  const m = src.clone();
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlag = FLAG;
    s.vertexShader = 'uniform float uFlag;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    float fw = smoothstep(.055, .066, position.z) * step(.8, position.y) * clamp((2.95 - position.y) * .5, 0., 1.), fp = instanceMatrix[3].x + instanceMatrix[3].z * 1.7;
    transformed.z += fw * (.09 + sin(uFlag * 1.5 + fp + position.y * 1.8) * .085 + sin(uFlag * 3.1 + fp * 2. + position.x * 5.) * .025);
    transformed.x += fw * sin(uFlag * 1.1 + fp) * .035;
  #endif`);
  };
  m.customProgramCacheKey = () => 'banniere'; return m;
}
const SOOT = new THREE.Color(0.06, 0.052, 0.048);
const box = new THREE.Box3(), dim = new THREE.Vector3();
export class Props {
  readonly group = new THREE.Group(); private live: ModelInstance[] = []; private instanced: THREE.InstancedMesh[] = []; private owned: { dispose(): void }[] = [];
  constructor(private assets: Assets, private mats: Materials) {}
  /** Rend les modèles animés, que le lieu fait jouer ; les autres sont instanciés. */
  put(id: PropId, list: readonly PropAt[]): ModelInstance[] {
    const out: ModelInstance[] = []; if (!list.length) return out;
    const inst = this.assets.spawn(id);
    let root: THREE.Object3D = inst.root, scale = 1, dy = 0;
    if (inst.placeholder) { const kit = new Kit(), g = new THREE.Group(); fallback(id, kit); kit.build(g, this.mats); for (const m of kit.meshes) this.owned.push(m.geometry); root = g; }
    else { box.setFromObject(root).getSize(dim); const [axis, want] = FIT[id]; scale = dim[axis] > 0.01 ? want / dim[axis] : 1; dy = -box.min.y * scale; }
    let skinned = false; root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = true; });
    // Un modèle animé (soufflet) garde ses os : il est cloné, pas instancié.
    if (!inst.placeholder && (skinned || inst.clips.length > 0) && list.length <= 6) {
      list.forEach((p, i) => {
        const m = i ? this.assets.spawn(id) : inst; m.root.position.set(p.x, p.y + dy, p.z); m.root.rotation.y = p.ry ?? 0; m.root.scale.multiplyScalar(scale * (p.scale ?? 1));
        if (id === 'p_soufflet' && m.clips.length) { m.play(m.clips[0].name, { fade: 0 }); this.live.push(m); }
        this.group.add(m.root); out.push(m);
      });
      return out;
    }
    root.updateMatrixWorld(true);
    const wave = id === 'p_banniere' && !inst.placeholder, one = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    root.traverse((o) => {
      const src = o as THREE.Mesh; if (!src.isMesh) return;
      let mat = src.material; if (wave && !Array.isArray(mat)) { mat = waving(mat); this.owned.push(mat); }
      const im = new THREE.InstancedMesh(src.geometry, mat, list.length); im.castShadow = im.receiveShadow = true; im.name = id;
      list.forEach((p, i) => { const k = scale * (p.scale ?? 1); one.compose(v.set(p.x, p.y + dy * (p.scale ?? 1), p.z), q.setFromAxisAngle(up, p.ry ?? 0), s.setScalar(k)).multiply(src.matrixWorld); im.setMatrixAt(i, one); });
      im.computeBoundingSphere(); this.instanced.push(im); this.group.add(im);
    });
    return out;
  }
  /** Noircit des exemplaires d'un modèle : le feu y est passé. */
  char(id: PropId, which: readonly number[]): void { for (const m of this.instanced) if (m.name === id) { for (const i of which) m.setColorAt(i, SOOT); m.instanceColor!.needsUpdate = true; } }
  /** Renverse un exemplaire sur l'arête de sa base ; `half` : de son milieu à cette arête. `way` : de quel côté il tombe, compté depuis son avant. Un modèle animé s'arrête. */
  tip(id: PropId, at: PropAt, half: number, way = 0, live?: ModelInstance): void {
    const ry = (at.ry ?? 0) + way, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)), Math.PI / 2 - 0.04), edge = new THREE.Vector3(at.x + Math.sin(ry) * half, at.y, at.z + Math.cos(ry) * half);
    const turn = new THREE.Matrix4().makeTranslation(edge.x, edge.y, edge.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-edge.x, -edge.y, -edge.z)), one = new THREE.Matrix4();
    if (live) { live.root.applyMatrix4(turn); this.live = this.live.filter((m) => m !== live); return; }
    for (const m of this.instanced) if (m.name === id) { m.getMatrixAt(0, one); m.setMatrixAt(0, one.premultiply(turn)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  }
  update(dt: number): void { FLAG.value = (FLAG.value + dt) % 3600; for (const m of this.live) m.mixer.update(dt); }
  /** Les géométries des GLB appartiennent à la bibliothèque : seules les nôtres sont libérées. */
  dispose(): void { for (const m of this.instanced) m.dispose(); for (const g of this.owned) g.dispose(); for (const m of this.live) m.mixer.stopAllAction(); }
}
