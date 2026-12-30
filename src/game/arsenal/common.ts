import * as THREE from 'three';
import type { AttackKind, Ctx, Foe, WeaponId } from '../../core/types';

/** Une valeur par niveau d'arme, de 1 à 5. */
export type Steps = readonly [number, number, number, number, number];
export const at = (s: Steps, level: number): number => s[Math.min(4, Math.max(0, level - 1))] as number;

export interface HitExtra { fear?: number; burn?: number; stagger?: number; kind?: AttackKind }

/** Accès commun des six armes au monde, avec les multiplicateurs de la progression. */
export class ArsenalKit {
  damage = 1;
  /** Ce que l'arme en cours tient de l'ordre reçu : dégâts, attente, et le droit de partir. `called` : le héros vient de donner le signal. Posés par `Arsenal.update` avant chaque arme. */
  boost = 1; rest = 1; free = true; called = false;
  area = 1;
  readonly group = new THREE.Group();
  constructor(readonly ctx: Ctx) { this.group.name = 'arsenal'; }

  /** Pousse et blesse ; (px, pz) est la direction du recul, `force` sa vitesse. Renvoie true si le coup tue. */
  hit(foe: Foe, amount: number, px: number, pz: number, force: number, extra: HitExtra = {}): boolean {
    if (!foe.alive) return false;
    const len = Math.hypot(px, pz) || 1;
    // Ces vecteurs partent dans les événements : on en crée de neufs, un coup n'est pas une boucle chaude.
    foe.takeHit({
      amount: amount * this.damage * this.boost, dir: 'up', kind: extra.kind ?? 'area', source: 'arsenal',
      point: new THREE.Vector3(foe.position.x, foe.position.y + foe.height * 0.6, foe.position.z),
      push: new THREE.Vector3((px / len) * force, 0, (pz / len) * force),
      ...(extra.fear !== undefined ? { fear: extra.fear } : null),
      ...(extra.burn !== undefined ? { burn: extra.burn } : null),
      ...(extra.stagger !== undefined ? { stagger: extra.stagger } : null),
    });
    return !foe.alive;
  }

  /** `mode` : variante d'une pièce unique, pour les effets et le son (`aspire` : l'onde rentre ; `forge` : version reforgée). */
  fire(id: WeaponId, p: THREE.Vector3, radius: number, duration: number, mode?: 'aspire' | 'forge'): void {
    this.ctx.bus.emit('arsenal:fire', { id, at: p.clone(), radius, duration, mode });
  }

  nearest(from: THREE.Vector3, range: number, skip: readonly Foe[], sight: boolean): Foe | null {
    let best: Foe | null = null; let bd = range * range;
    const list = this.ctx.foes().list;
    for (let i = 0; i < list.length; i++) {
      const f = list[i] as Foe;
      if (!f.alive || f.mild || f.polite || skip.includes(f)) continue;
      const d = distSq(f.position, from);
      if (d >= bd) continue;
      if (sight && !this.ctx.level().lineOfSight(from, f.position)) continue;
      bd = d; best = f;
    }
    return best;
  }

  /** Ennemi entouré du plus grand nombre d'autres dans `radius`. */
  densest(from: THREE.Vector3, range: number, radius: number, skip: readonly Foe[]): Foe | null {
    let best: Foe | null = null; let score = -1;
    const list = this.ctx.foes().list; const r2 = radius * radius; const range2 = range * range;
    for (let i = 0; i < list.length; i++) {
      const f = list[i] as Foe;
      if (!f.alive || f.mild || f.polite || skip.includes(f)) continue;
      const d = distSq(f.position, from);
      if (d > range2) continue;
      let n = 1 - d / (range2 * 2);
      for (let j = 0; j < list.length; j++) { const o = list[j] as Foe; if (o !== f && o.alive && distSq(o.position, f.position) < r2) n++; }
      if (n > score) { score = n; best = f; }
    }
    return best;
  }

  count(p: THREE.Vector3, r: number): number {
    let n = 0; const list = this.ctx.foes().list; const r2 = r * r;
    for (let i = 0; i < list.length; i++) { const f = list[i] as Foe; if (f.alive && distSq(f.position, p) < r2) n++; }
    return n;
  }
}

/** Distance au carré dans le plan du sol. */
export const distSq = (a: THREE.Vector3, b: THREE.Vector3): number => { const x = a.x - b.x; const z = a.z - b.z; return x * x + z * z; };

export interface ArsenalWeapon {
  /** Renvoie la part de recharge restante : 1 = vient de servir, 0 = prête. */
  update(dt: number, time: number, level: number, unique: boolean): number;
  clear(): void;
  dispose(): void;
}
