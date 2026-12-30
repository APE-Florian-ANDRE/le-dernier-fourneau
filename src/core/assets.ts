import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Assets, Look, ModelId, ModelInstance } from './types';

const SIZE: Partial<Record<ModelId, [number, number, number]>> = {
  f_rodeur: [0.6, 1.75, 0.4], f_piocheur: [0.7, 1.85, 0.45], f_arbaletrier: [0.65, 1.8, 0.4], f_fouisseur: [0.7, 0.9, 1.6],
  f_bouclier: [0.8, 1.9, 0.6], f_lanterne: [0.6, 1.85, 0.4], f_enclume: [1.2, 2.4, 0.9], f_sonneur: [1.3, 2.9, 1], f_fondeuse: [1.1, 2.5, 0.9], p_coulee: [2, 0.1, 2], n_tobin: [0.4, 1.3, 0.3], a_chien: [0.3, 0.75, 1], a_corbeau: [0.14, 0.32, 0.4], a_corbeau_vol: [0.9, 0.08, 0.5],
  p_trappe: [1.7, 0.12, 1.7], p_cloche: [1.3, 2.6, 0.8], p_bourse: [0.26, 0.2, 0.22], n_hughes: [0.7, 1.8, 0.45], n_aubin: [0.7, 1.8, 0.45], n_mathurin: [0.75, 1.8, 0.5], n_blaise: [0.7, 1.7, 0.5], p_masque: [0.4, 0.14, 0.4], p_role: [0.38, 0.64, 0.19], p_fer: [0.46, 0.31, 0.07], p_fleche: [0.3, 0.56, 0.24], p_croc: [0.38, 0.05, 0.38], p_pioche: [0.48, 1.06, 0.19], p_visage: [0.27, 0.36, 0.16], p_tronc: [0.74, 0.32, 0.52], p_pas: [0.84, 0.11, 2.16], p_chiffon: [0.52, 0.07, 0.47], p_conseil: [1.5, 0.85, 0.65], p_caillou: [0.05, 0.03, 0.04], p_lampe_mine: [0.12, 1.38, 0.28], p_lampe_guet: [0.13, 1.6, 0.3], p_besace: [0.52, 0.46, 0.35], p_longe: [3, 0.45, 0.16], p_clarine: [0.53, 0.52, 0.53], p_lettre: [0.35, 0.1, 0.26], n_odile: [0.8, 1.6, 0.5], n_bremond: [0.65, 1.62, 0.5], p_fournee: [1.3, 0.95, 0.6], p_ferraille: [0.46, 0.1, 0.3], p_cuir: [0.44, 0.19, 0.28], p_resine: [0.18, 0.25, 0.18], p_sac: [0.6, 0.62, 0.35], p_boussole: [0.15, 0.16, 0.24], p_cle: [0.24, 0.03, 0.15], p_cheval: [0.25, 0.22, 0.07], p_medaille: [0.1, 0.02, 0.2], p_poincon: [0.2, 0.05, 0.13], p_rouleau: [0.32, 0.07, 0.07], n_thecle: [0.5, 1.68, 0.35],
  w_epee: [0.06, 1.05, 0.02], w_marteau: [0.2, 1.1, 0.14], w_arc: [0.04, 1.4, 0.1], w_bouclier: [0.6, 0.75, 0.08],
  w_fleche: [0.02, 0.8, 0.02], w_dague: [0.04, 0.4, 0.02], w_javelot: [0.03, 1.6, 0.03], w_lance: [0.04, 1.76, 0.04], w_grappin: [0.1, 0.2, 0.1], w_maillon: [0.03, 0.088, 0.01], fps_arms: [0.01, 0.01, 0.01],
};
/** Un métal pur reste noir sous un ciel de nuit : on garde une part diffuse, et on éclaircit un peu armes et Sourds. */
function tune(id: ModelId, m: THREE.Material): void {
  if (!(m instanceof THREE.MeshStandardMaterial)) return;
  if (m.metalnessMap) m.metalness = id.startsWith('w_') ? 0.6 : 0.65;
  if (id.startsWith('w_')) m.color.setScalar(1.7);
  else if (id.startsWith('f_')) m.color.setScalar(1.6);
}
/** Ce que disent Chrome, Firefox et Safari quand un téléchargement n'aboutit pas. */
const OFFLINE = /failed to fetch|networkerror|load failed/i;
interface Entry { scene: THREE.Object3D; clips: THREE.AnimationClip[]; placeholder: boolean }

function placeholder(id: ModelId): Entry {
  const s = SIZE[id] ?? (id.startsWith('n_') ? [0.55, 1.75, 0.35] : [0.9, 0.9, 0.9]);
  const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), new THREE.MeshStandardMaterial({ color: 0x6b5d52, roughness: 0.8 }));
  m.position.y = s[1] / 2; m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  if (id === 'fps_arms') for (const [n, x] of [['weapon_r', 0.28], ['shield_l', -0.3]] as const) {
    const b = new THREE.Object3D(); b.name = n; b.position.set(x, -0.28, -0.55); g.add(b);
  }
  return { scene: g, clips: [], placeholder: true };
}

/** Chaque clone animé a sa propre texture d'os, que la bibliothèque ne connaît pas. */
export const dropSkeletons = (root: THREE.Object3D): void => root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose(); });

export class AssetLibrary implements Assets {
  private cache = new Map<ModelId, Entry>();
  private loader = new GLTFLoader();
  /** Matières des parures, par « arme parure ». Relief et forme restent ceux de l'arme. */
  private looks = new Map<string, Promise<THREE.MeshStandardMaterial | null>>();
  private ready = new Map<string, THREE.MeshStandardMaterial>();
  async preload(ids: ModelId[], onProgress?: (k: number) => void): Promise<void> {
    let done = 0;
    await Promise.all([...new Set(ids)].map(async (id) => {
      if (!this.cache.has(id)) {
        try {
          const g = await this.loader.loadAsync(`models/${id}.glb`);
          const seen = new Set<THREE.Material>();
          g.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.castShadow = true; mesh.receiveShadow = true;
            for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (!seen.has(m)) { seen.add(m); tune(id, m); }
          });
          this.cache.set(id, { scene: g.scene, clips: g.animations, placeholder: false });
        } catch (e) {
          // Réseau coupé : on le dit, et l'appelant propose de réessayer. Un fichier absent ou illisible, lui, ne bloque rien.
          if (e instanceof TypeError && OFFLINE.test(e.message)) throw e;
          console.warn(`[assets] ${id}.glb indisponible, volume de remplacement`, e);
          this.cache.set(id, placeholder(id));
        }
      }
      onProgress?.(++done / ids.length);
    }));
  }
  /** Rend géométries, matières et images à la carte graphique, puis oublie le modèle : rien de vivant ne doit encore s'en servir. */
  release(ids: Iterable<ModelId>): void {
    for (const id of ids) {
      this.cache.get(id)?.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          for (const t of Object.values(m)) if (t instanceof THREE.Texture) t.dispose();
          m.dispose();
        }
      });
      this.cache.delete(id);
    }
  }
  private base(id: ModelId): THREE.MeshStandardMaterial | null {
    let m: THREE.Material | null = null; const e = this.cache.get(id);
    if (e && !e.placeholder) e.scene.traverse((o) => { const x = (o as THREE.Mesh).material; if (x && !Array.isArray(x)) m ??= x; });
    return (m as THREE.Material | null) instanceof THREE.MeshStandardMaterial ? m : null;
  }
  async wear(ids: readonly ModelId[], look: Look): Promise<void> {
    await Promise.all(ids.map(async (id) => {
      const key = `${id} ${look}`, base = this.base(id); if (!base) return;
      let job = this.looks.get(key);
      if (!job) {
        this.looks.set(key, job = this.tint(id, look, base).catch((e: unknown) => { console.warn(`[assets] parure ${key} indisponible`, e); return null; }));
        const m = await job;
        // Manquée, elle se redemandera ; rendue entre-temps, elle ne revient pas.
        if (this.looks.get(key) !== job) this.discard(m); else if (m) this.ready.set(key, m); else this.looks.delete(key);
      } else await job;
    }));
  }
  private async tint(id: ModelId, look: Look, base: THREE.MeshStandardMaterial): Promise<THREE.MeshStandardMaterial> {
    // Décodées hors du fil principal, comme celles des modèles : rien ne saccade à la première image.
    const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const get = async (what: 'color' | 'orm' | 'emit'): Promise<THREE.Texture> => {
      const t = new THREE.Texture(await loader.loadAsync(`models/parures/${id}_${look}_${what}.webp`) as unknown as HTMLImageElement);
      t.flipY = false; t.colorSpace = what === 'orm' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = base.map?.anisotropy ?? 1; t.needsUpdate = true;
      return t;
    };
    const [color, orm, emit] = await Promise.all([get('color'), get('orm'), look === 'braise' ? get('emit') : null]);
    const m = base.clone(); m.name = `${id}_${look}`; m.map = color; m.roughnessMap = m.metalnessMap = m.aoMap = orm;
    if (emit) { m.emissiveMap = emit; m.emissive.setScalar(1); m.emissiveIntensity = 2.4; }
    // L'éclaircissement des armes ferait virer le bleu du feu à la peinture.
    if (look === 'bleui') m.color.setScalar(1.3);
    return m;
  }
  coat(root: THREE.Object3D, id: ModelId, look: Look): boolean {
    const m = this.ready.get(`${id} ${look}`), base = this.base(id); if (!m || !base) return false;
    root.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh && mesh.material === base) mesh.material = m; });
    return true;
  }
  /** Rend les parures que personne ne porte plus. */
  strip(ids: readonly ModelId[], look: Look | null): void {
    const keep = new Set(ids.map((id) => `${id} ${look}`));
    for (const key of [...this.looks.keys()]) if (!keep.has(key)) { this.discard(this.ready.get(key)); this.ready.delete(key); this.looks.delete(key); }
  }
  /** Le relief appartient à l'arme : il reste. */
  private discard(m: THREE.MeshStandardMaterial | null | undefined): void { if (m) { m.map?.dispose(); m.roughnessMap?.dispose(); m.emissiveMap?.dispose(); m.dispose(); } }
  spawn(id: ModelId): ModelInstance {
    let e = this.cache.get(id);
    if (!e) { e = placeholder(id); console.warn(`[assets] ${id} non préchargé`); }
    const root = clone(e.scene);
    const mixer = new THREE.AnimationMixer(root);
    const clips = e.clips;
    let current: THREE.AnimationAction | null = null;
    return {
      root, mixer, clips, placeholder: e.placeholder,
      play(name, o = {}) {
        const c = clips.find((k) => k.name === name);
        if (!c) return;
        const a = mixer.clipAction(c);
        if (a === current && !o.restart && a.isRunning()) return;
        a.reset(); a.setLoop(o.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        a.clampWhenFinished = o.loop === false;
        a.setEffectiveTimeScale(o.duration ? c.duration / o.duration : 1).setEffectiveWeight(1).play(); if (o.from) a.time = c.duration * o.from;
        if (current && current !== a) current.crossFadeTo(a, o.fade ?? 0.12, false);
        current = a;
      },
      bone: (n) => root.getObjectByName(n) ?? null,
    };
  }
}
