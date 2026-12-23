import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Assets, ModelId, ModelInstance } from './types';

const SIZE: Partial<Record<ModelId, [number, number, number]>> = {
  f_rodeur: [0.6, 1.75, 0.4], f_piocheur: [0.7, 1.85, 0.45], f_arbaletrier: [0.65, 1.8, 0.4], f_fouisseur: [0.7, 0.9, 1.6],
  f_enclume: [1.2, 2.4, 0.9], f_sonneur: [1.3, 2.9, 1], n_tobin: [0.4, 1.3, 0.3],
  w_epee: [0.06, 1.05, 0.02], w_marteau: [0.2, 1.1, 0.14], w_arc: [0.04, 1.4, 0.1], w_bouclier: [0.6, 0.75, 0.08],
  w_fleche: [0.02, 0.8, 0.02], w_dague: [0.04, 0.4, 0.02], w_javelot: [0.03, 1.6, 0.03], fps_arms: [0.01, 0.01, 0.01],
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
        a.setEffectiveTimeScale(o.duration ? c.duration / o.duration : 1).setEffectiveWeight(1).play();
        if (current && current !== a) current.crossFadeTo(a, o.fade ?? 0.12, false);
        current = a;
      },
      bone: (n) => root.getObjectByName(n) ?? null,
    };
  }
}
