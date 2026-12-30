/** Ce que le héros a choisi se voit sur lui : bande, ruban, bracelet, braise aux bras, virole sur l'arme. Une marque suit les valeurs du moment, et disparaît avec elles. */
import * as THREE from 'three';
import type { Assets, HeroId, HeroStats, ModelId, ModelInstance, VoieId } from '../core/types';

type MarkId = Extract<ModelId, `m_${string}`>;
/** Laine de chaque voie. */
export const WOOL: Readonly<Record<VoieId, number>> = {
  rempart: 0x3f6f9c, fer_de_lance: 0xb5382c, seisme: 0xc98a2e, enclume: 0x6d6a72, tireuse: 0x4d8a4f, volante: 0xd8cfa8, faucheuse: 0x8a3f74, haleuse: 0x2f8583,
};
/** Avant-bras où chaque marque se noue ; la virole, elle, est sur l'arme. */
const ARM: Readonly<Partial<Record<MarkId, 'l' | 'r'>>> = { m_bande: 'l', m_bracelet: 'l', m_ruban: 'r', m_braise: 'r' };
/** Le nœud se tourne vers les yeux : dessus, un peu vers l'intérieur. */
const TILT = 0.45;
/** Place de la virole le long de l'arme, et son tour : là où finit le cuir, hors de la main. */
const RING: Readonly<Record<HeroId, readonly [number, number]>> = { brenna: [-0.078, 1], oric: [0.135, 1.2], sifa: [-0.072, 1.28], ilse: [0.135, 1.1] };
const IDS: readonly MarkId[] = ['m_bande', 'm_ruban', 'm_bracelet', 'm_braise', 'm_virole'];
const worn = (id: MarkId, s: Readonly<HeroStats>): boolean => (id === 'm_bande' ? !!s.scar : id === 'm_ruban' ? !!s.voie : id === 'm_bracelet' ? !!s.kept : id === 'm_braise' ? !!s.noire : !!s.grave);

export class Marques {
  private readonly on = new Map<MarkId, THREE.Object3D>();
  private arms: ModelInstance | null = null;
  private weapon: THREE.Object3D | null = null;
  private hero: HeroId = 'brenna';
  /** Laine teinte : la seule matière à nous, le reste appartient à la bibliothèque. */
  private wool: THREE.MeshStandardMaterial | null = null;
  constructor(private readonly assets: Assets) {}

  attach(hero: HeroId, arms: ModelInstance, weapon: THREE.Object3D): void { this.clear(); this.hero = hero; this.arms = arms; this.weapon = weapon; }
  /** À chaque image : rien ne bouge tant que rien n'a changé. */
  show(s: Readonly<HeroStats>): void {
    if (!this.arms) return;
    for (const id of IDS) {
      const want = worn(id, s), has = this.on.get(id);
      if (want && !has) this.add(id); else if (!want && has) { has.removeFromParent(); this.on.delete(id); }
    }
    if (this.wool && s.voie) this.wool.color.setHex(WOOL[s.voie]);
  }
  private add(id: MarkId): void {
    const side = ARM[id], host = side ? this.arms!.bone(`forearm_${side}`) : this.weapon; if (!host) return;
    const m = this.assets.spawn(id); if (m.placeholder) return;
    const o = m.root; o.name = id;
    if (side) o.rotation.y = -Math.PI / 2 + (side === 'l' ? TILT : -TILT);
    else { const [y, k] = RING[this.hero]; o.position.y = y; o.scale.set(k, 1, k); }
    o.traverse((c) => {
      c.castShadow = false; c.frustumCulled = false; const mesh = c as THREE.Mesh; if (id !== 'm_ruban' || !mesh.isMesh) return;
      this.wool ??= (mesh.material as THREE.MeshStandardMaterial).clone(); mesh.material = this.wool;
    });
    host.add(o); this.on.set(id, o);
  }
  clear(): void { for (const o of this.on.values()) o.removeFromParent(); this.on.clear(); this.wool?.dispose(); this.wool = null; this.arms = this.weapon = null; }
}
