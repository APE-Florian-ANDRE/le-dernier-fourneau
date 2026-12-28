/** L'antichambre : une scène que personne ne voit, où le lieu voisin envoie ses programmes, ses images et ses formes à la carte graphique,
 * un peu à chaque image. Elle a le même nombre de lampes que le jeu, donc les mêmes programmes. */
import * as THREE from 'three';
import type { Pacer } from '../core/pace';
import type { Ctx, Level } from '../core/types';
import { QUALITY } from '../world/quality';

/** Calque de ce que l'on dessine à cette tranche ; rien d'autre ne s'en sert. */
const LAYER = 30;
/** Octets de formes envoyés par image, à peu près. */
const BYTES = 700_000;
/** Une image au moins aussi large part par bandes de cette hauteur : d'un bloc, elle retient le jeu 25 à 40 ms. */
const BIG = 1024, STRIP = 256;
/** Un pilote muet ne bloque pas la route. */
const LIMIT = 6000;
type Internals = { properties?: { get(o: unknown): { __version?: number; __webglInit?: boolean } } };

const size = (g: THREE.BufferGeometry): number => { let n = g.index?.array.byteLength ?? 0; for (const a of Object.values(g.attributes)) n += (a as THREE.BufferAttribute).array?.byteLength ?? 0; return n; };
function picturesOf(m: THREE.Material, into: Set<THREE.Texture>): void {
  for (const v of Object.values(m)) if (v instanceof THREE.Texture) into.add(v);
  if (m instanceof THREE.ShaderMaterial) for (const u of Object.values(m.uniforms)) if (u.value instanceof THREE.Texture) into.add(u.value);
}

/** Garde les programmes déjà compilés quand le lieu qui s'en servait s'en va : au retour, chacun coûterait de nouveau une image longue.
 * Ils sont quelques dizaines, partagés par tous les lieux. */
const kept = new WeakSet<object>();
export function keepPrograms(renderer: THREE.WebGLRenderer): void {
  for (const p of renderer.info?.programs ?? []) if (!kept.has(p)) { kept.add(p); (p as unknown as { usedTimes: number }).usedTimes++; }
}

export class Antechamber {
  private readonly scene = new THREE.Scene();
  private readonly extra = new THREE.Group();
  private readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 520);
  private target = this.plate(0);
  constructor(private readonly ctx: Ctx, private readonly renderer: THREE.WebGLRenderer, private readonly pace: Pacer) {
    this.scene.name = 'antichambre'; this.scene.add(this.extra); this.camera.layers.set(LAYER);
  }
  /** Une image d'un point, de même nature que celle du jeu : une autre finesse ou une autre profondeur demanderait d'autres programmes à la carte. */
  private plate(samples: number): THREE.WebGLRenderTarget { return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }); }
  /** Le lieu que l'on vient de quitter attend ici, entier. */
  keep(level: Level): void { this.scene.add(level.group); }

  async ready(level: Level, extras: THREE.Object3D | null, gone: () => boolean): Promise<void> {
    const { scene, camera } = this, at = level.spawn.position;
    scene.add(level.group); if (extras) { extras.position.copy(at); scene.add(extras); }
    const { samples } = QUALITY[this.ctx.settings.quality]; if (samples !== this.target.samples) { this.target.depthTexture?.dispose(); this.target.dispose(); this.target = this.plate(samples); }
    this.lamps(level); level.wake?.();
    camera.position.set(at.x, level.heightAt(at.x, at.z) + 1.6, at.z); camera.rotation.set(0, level.spawn.yaw, 0); camera.updateMatrixWorld();
    // Sans vraie carte graphique (essais), il n'y a rien à préparer.
    if (typeof this.renderer.render === 'function') try { await this.warm(gone); } catch (e) { console.warn('[jeu] préparation du lieu voisin impossible', e); }
    extras?.removeFromParent(); level.sleep?.();
  }

  /** Autant de lampes ponctuelles que la scène du jeu en a hors du lieu. */
  private lamps(level: Level): void {
    let n = 0; for (const o of this.ctx.scene.children) if (o !== level.group && o instanceof THREE.PointLight && o.visible) n++;
    while (this.extra.children.length < n) this.extra.add(new THREE.PointLight(0xffffff, 0, 1, 2));
    this.extra.children.forEach((l, i) => { l.visible = i < n; l.layers.enable(LAYER); });
  }

  private async warm(gone: () => boolean): Promise<void> {
    const { scene, camera, renderer, target } = this, props = (renderer as unknown as Internals).properties;
    const meshes: THREE.Mesh[] = [], lamps: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = [], empty: THREE.InstancedMesh[] = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const light = (o as THREE.Light).isLight;
      if (!o.visible && !light) { o.visible = true; hidden.push(o); }
      if (light) { if (!o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); lamps.push(o); } return; }
      const m = o as THREE.Mesh; if (!m.geometry || !m.material) return;
      meshes.push(m); if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); }
      const lot = o as THREE.InstancedMesh; if (lot.isInstancedMesh && lot.count === 0) { lot.count = 1; empty.push(lot); }
    });
    const linear = <T>(what: () => T): T => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); try { return what(); } finally { renderer.setRenderTarget(old); } };
    try {
      // Programmes : lancés matière par matière, puis attendus sans bloquer.
      const seen = new Set<string>(), pictures = new Set<THREE.Texture>(), waits: Promise<unknown>[] = []; let programs = renderer.info?.programs?.length ?? 0;
      for (const o of meshes) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]; let fresh = false;
        for (const m of mats) {
          const key = `${m.uuid} ${(o as unknown as THREE.SkinnedMesh).isSkinnedMesh ? 's' : ''}${(o as unknown as THREE.InstancedMesh).isInstancedMesh ? 'i' : ''}${o.receiveShadow ? 'o' : ''}`;
          if (!seen.has(key)) { seen.add(key); fresh = true; picturesOf(m, pictures); }
        }
        if (!fresh) continue;
        // Une copie sans enfants : seule sa matière compte.
        const kids = o.children; o.children = [];
        try { waits.push(linear(() => renderer.compileAsync(o, camera, scene))); } finally { o.children = kids; }
        // Un programme nouveau occupe la carte graphique : un seul à la fois, et une image de répit.
        const count = renderer.info?.programs?.length ?? 0; if (count > programs) { programs = count; await this.next(); await this.next(); }
        await this.pace.rest(); if (gone()) return;
      }
      await Promise.race([Promise.all(waits), new Promise((r) => { setTimeout(r, LIMIT); })]);
      for (const t of pictures) {
        const known = props?.get(t); if (!t.image || t.version === 0 || (known?.__webglInit && known.__version === t.version)) continue;
        if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap && t.image.width >= BIG) await this.strips(t, t.image); else { renderer.initTexture(t); await this.next(); }
        if (gone()) return;
      }
      // Formes et ombres : quelques objets à la fois.
      let sent = 0; const lot: THREE.Mesh[] = [], shapes = new Set<THREE.BufferGeometry>(), drawn = new Set<THREE.Material>();
      const draw = (): void => { for (const o of lot) o.layers.enable(LAYER); linear(() => renderer.render(scene, camera)); for (const o of lot) o.layers.disable(LAYER); lot.length = 0; sent = 0; };
      for (const o of meshes) {
        lot.push(o); if (!shapes.has(o.geometry)) { shapes.add(o.geometry); sent += size(o.geometry); }
        // Une matière jamais dessinée occupe la carte : pas deux dans la même image.
        const mats = Array.isArray(o.material) ? o.material : [o.material]; let fresh = false; for (const m of mats) if (!drawn.has(m)) { drawn.add(m); fresh = true; }
        if (fresh || sent > BYTES || lot.length >= 24) { draw(); await this.next(); if (gone()) return; }
      }
      if (lot.length) draw();
    } finally {
      keepPrograms(renderer);
      for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; for (const o of empty) o.count = 0; for (const l of lamps) l.layers.disable(LAYER);
      renderer.renderLists.dispose();
    }
  }
  /** Réserve la place, puis envoie l'image bande par bande ; les tailles réduites se calculent à la dernière. */
  private async strips(t: THREE.Texture, image: ImageBitmap): Promise<void> {
    const { renderer } = this, small = t.generateMipmaps, at = new THREE.Vector2();
    t.source.dataReady = false; try { renderer.initTexture(t); } finally { t.source.dataReady = true; }
    for (let y = 0; y < image.height; y += STRIP) {
      const h = Math.min(STRIP, image.height - y), part = await createImageBitmap(image, 0, y, image.width, h), band = t.clone();
      band.source = new THREE.Source(part); band.generateMipmaps = false;
      t.generateMipmaps = small && y + h >= image.height;
      try { renderer.copyTextureToTexture(band, t, null, at.set(0, y)); } finally { t.generateMipmaps = small; band.dispose(); part.close(); }
      await this.next();
    }
  }
  /** Laisse passer une image entière, quoi qu'il reste de la tranche. */
  private async next(): Promise<void> { this.pace.spend?.(); await this.pace.rest(); }
}
