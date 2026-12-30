/** Armes de proximité : Cor de brume et Chaînes ardentes. */
import * as THREE from 'three';
import type { GameEvents } from '../../core/events';
import type { Foe } from '../../core/types';
import { at, distSq, type ArsenalKit, type ArsenalWeapon, type Steps } from './common';

const HORN: Record<'interval' | 'radius' | 'damage' | 'fear' | 'push', Steps> = {
  interval: [9.5, 9.5, 9, 7.2, 6.4], radius: [5, 6, 6, 6.5, 8], damage: [6, 8, 11, 13, 18], fear: [1.6, 1.8, 2.7, 2.8, 3.3], push: [6, 6.5, 7, 7.5, 10],
};
/** Distance à laquelle on considère que l'ennemi « serre » le héros. */
const PRESSED = 3.4;
/** Cor des profondeurs : l'onde rentre d'abord, `pulses` fois, puis repart sur tous ceux qu'elle a réunis. */
const DEEP = { reach: 1.45, pulses: 3, every: 0.14, pull: 9, stop: 1.7, damage: 2.2, rest: 0.8, fear: 1.15 } as const;

export class MistHorn implements ArsenalWeapon {
  private wait = 2; private pulses = 0; private next = 0;
  constructor(private readonly kit: ArsenalKit) {}
  update(dt: number, _time: number, level: number, unique: boolean): number {
    const interval = at(HORN.interval, level) * (unique ? DEEP.rest : 1) * this.kit.rest;
    this.wait = Math.max(-3, this.wait - dt);
    if (this.wait <= 0 && this.kit.free) {
      const p = this.kit.ctx.player();
      // Deux ennemis au contact, ou un seul s'il en reçoit l'ordre, si le cor attend depuis longtemps ou que le héros faiblit.
      const need = this.kit.called || this.wait < -2.5 || p.hp < this.kit.ctx.stats().maxHp * 0.4 ? 1 : 2;
      if (this.kit.count(p.position, PRESSED) >= need) {
        this.wait = interval;
        if (unique) { this.pulses = DEEP.pulses; this.next = 0; } else this.sound(level, p.position, 1, 1);
      }
    }
    if (this.pulses > 0 && (this.next -= dt) <= 0) {
      const p = this.kit.ctx.player().position;
      this.next = DEEP.every; this.draw(level, p, this.pulses === DEEP.pulses);
      if (--this.pulses === 0) this.sound(level, p, DEEP.damage, DEEP.fear);
    }
    return Math.min(1, Math.max(0, this.wait / interval));
  }
  /** Les Sourds lâchent leur coup et sont tirés vers le héros, sans jamais lui être jetés dessus. */
  private draw(level: number, p: THREE.Vector3, first: boolean): void {
    const r = at(HORN.radius, level) * this.kit.area * DEEP.reach, list = this.kit.ctx.foes().list;
    if (first) this.kit.fire('cor_de_brume', p, r, DEEP.every * DEEP.pulses, 'aspire');
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (!f?.alive) continue;
      const d2 = distSq(f.position, p);
      if (d2 > r * r) continue;
      this.kit.hit(f, 1, p.x - f.position.x, p.z - f.position.z, d2 > DEEP.stop * DEEP.stop ? DEEP.pull : 0, { fear: 0.3 });
    }
  }
  private sound(level: number, p: THREE.Vector3, damage: number, fear: number): void {
    const r = at(HORN.radius, level) * this.kit.area; const list = this.kit.ctx.foes().list;
    this.kit.fire('cor_de_brume', p, r, 0.7);
    this.kit.ctx.bus.emit('shake', { power: 0.25 });
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (!f?.alive) continue;
      const d2 = distSq(f.position, p);
      if (d2 > r * r) continue;
      const k = 1 - 0.55 * (Math.sqrt(d2) / r);
      this.kit.hit(f, at(HORN.damage, level) * damage, f.position.x - p.x, f.position.z - p.z, at(HORN.push, level) * k, { fear: at(HORN.fear, level) * fear });
    }
  }
  clear(): void { this.wait = 2; this.pulses = 0; }
  dispose(): void { /* aucun objet propre : la brume est dessinée par les effets */ }
}

const CHAIN: Record<'count' | 'radius' | 'damage' | 'active' | 'rest', Steps> = {
  count: [2, 2, 3, 3, 4], radius: [2.4, 2.4, 2.5, 2.6, 3.1], damage: [8, 11, 12, 14, 18], active: [5, 5, 5.5, 7, 8], rest: [6, 6, 5.5, 5, 4.5],
};
const SPIN = 3.5; // rad/s
/** Ronde de fer : les chaînes se resserrent, tournent plus vite, reviennent plus tôt et abattent les traits qui passent. */
const ROUND = { radius: 0.86, spin: 1.45, rest: 0.6 } as const;
const BOLTS = 16;
const LINKS = 15; const MAX_CHAINS = 4; const INNER = 0.8; const REHIT = 0.42;
const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const v = new THREE.Vector3(); const s = new THREE.Vector3();

export class BurningChains implements ArsenalWeapon {
  private left = 0; private wait = 1; private angle = 0; private grow = 0;
  private readonly last = new Map<number, number>();
  private mesh: THREE.InstancedMesh | null = null;
  /** Posée dans la scène dès la construction et pour de bon, éteinte par l'intensité : si le nombre de lumières changeait, toutes les matières éclairées seraient recompilées en plein combat. */
  private readonly light = new THREE.PointLight(0xff6a22, 0, 6, 2);
  /** Traits ennemis en vol. Ceux des tireurs alliés vivent dans le groupe de l'arsenal. */
  private readonly bolts: GameEvents['projectile'][] = [];
  private readonly off: () => void;
  constructor(private readonly kit: ArsenalKit) {
    this.off = kit.ctx.bus.on('projectile', (e) => { if (e.kind === 'bolt' && e.object.parent !== kit.group && this.bolts.length < BOLTS) this.bolts.push(e); });
    this.light.name = 'chaines_lueur';
    // Certains essais n'ont pas de scène.
    const scene = kit.ctx.scene as THREE.Scene | undefined;
    if (scene?.isScene) scene.add(this.light);
  }

  update(dt: number, time: number, level: number, unique: boolean): number {
    const rest = at(CHAIN.rest, level) * (unique ? ROUND.rest : 1) * this.kit.rest; const spin = SPIN * (unique ? ROUND.spin : 1);
    const p = this.kit.ctx.player().position; const R = at(CHAIN.radius, level) * this.kit.area * (unique ? ROUND.radius : 1); const n = at(CHAIN.count, level);
    if (this.left <= 0) {
      this.wait -= dt;
      // Inutile de tourner dans le vide : on attend qu'un ennemi approche.
      if (this.wait <= 0 && this.kit.free && this.kit.count(p, R + 2.5) > 0) {
        this.left = at(CHAIN.active, level); this.last.clear(); this.build();
        this.kit.fire('chaines', p, R, this.left, unique ? 'forge' : undefined);
      }
    } else {
      this.left -= dt; this.angle = (this.angle + spin * dt) % (Math.PI * 2);
      if (this.left <= 0) this.wait = rest;
      else { this.strike(p, R, n, at(CHAIN.damage, level), time, unique ? REHIT / ROUND.spin : REHIT); if (unique) this.parry(p, R); }
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) if (!this.bolts[i]!.alive()) { this.bolts[i] = this.bolts[this.bolts.length - 1]!; this.bolts.pop(); }
    this.grow += ((this.left > 0 ? 1 : 0) - this.grow) * Math.min(1, dt * 9);
    this.draw(p, R, n, time);
    return this.left > 0 ? 0 : Math.min(1, Math.max(0, this.wait / rest));
  }

  private strike(p: THREE.Vector3, R: number, n: number, damage: number, time: number, rehit: number): void {
    const list = this.kit.ctx.foes().list; const step = (Math.PI * 2) / n;
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i] as Foe | undefined;
      if (!f?.alive) continue;
      const dx = f.position.x - p.x; const dz = f.position.z - p.z; const d = Math.hypot(dx, dz);
      if (d > R + f.radius || time - (this.last.get(f.id) ?? -9) < rehit) continue;
      // Écart angulaire à la chaîne la plus proche, comparé à la largeur apparente du corps.
      let a = (Math.atan2(dz, dx) - this.angle) % step;
      if (a < 0) a += step;
      if (Math.min(a, step - a) > Math.atan2(f.radius + 0.12, Math.max(0.5, d))) continue;
      this.last.set(f.id, time);
      this.kit.hit(f, damage, dx - dz * 0.6, dz + dx * 0.6, 2.6, { burn: 0.8, stagger: 0.12 });
    }
  }

  /** Tout trait qui entre dans la ronde y laisse sa course : il finit sous terre, où son arbalète le range d'elle-même. */
  private parry(p: THREE.Vector3, R: number): void {
    for (const b of this.bolts) {
      const o = b.object.position;
      if (!b.alive() || distSq(o, p) > R * R || o.y < p.y) continue;
      this.kit.ctx.bus.emit('world:clang', { point: o.clone(), surface: 'metal' });
      o.y = this.kit.ctx.level().heightAt(o.x, o.z) - 0.5;
    }
  }

  private build(): void {
    if (this.mesh) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a1c16, roughness: 0.55, metalness: 0.9, emissive: 0xff5a14, emissiveIntensity: 1.9 });
    this.mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.075, 0.021, 7, 14).scale(1.5, 1, 1), mat, LINKS * MAX_CHAINS);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.kit.group.add(this.mesh);
  }

  private draw(p: THREE.Vector3, R: number, n: number, time: number): void {
    if (!this.mesh) return;
    this.mesh.visible = this.grow > 0.02;
    this.light.intensity = 7 * this.grow * (0.9 + 0.1 * Math.sin(time * 23));
    this.light.position.set(p.x, p.y + 0.9, p.z);
    if (!this.mesh.visible) return;
    this.mesh.count = n * LINKS;
    let k = 0;
    for (let c = 0; c < n; c++) for (let i = 0; i < LINKS; i++) {
      const t = i / (LINKS - 1); const r = INNER + (R * this.grow - INNER) * t;
      // Le bout traîne derrière et ondule, comme une vraie chaîne lancée.
      const a = this.angle + (c / n) * Math.PI * 2 - t * t * 0.35;
      const y = p.y + 0.8 + Math.sin(time * 6 + c * 1.7 + t * 5) * 0.09 * t - 0.1 * t;
      v.set(p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r);
      q.setFromEuler(e.set(i % 2 ? Math.PI / 2 : 0, -a + t * 0.5, 0, 'YXZ'));
      this.mesh.setMatrixAt(k++, m.compose(v, q, s.setScalar(Math.max(0.01, this.grow) * (i === LINKS - 1 ? 1.9 : 1))));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void { this.left = 0; this.wait = 1; this.grow = 0; this.last.clear(); this.bolts.length = 0; if (this.mesh) this.mesh.visible = false; this.light.intensity = 0; }
  dispose(): void {
    this.off();
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); this.mesh = null; }
    this.light.removeFromParent(); this.light.dispose();
  }
}
