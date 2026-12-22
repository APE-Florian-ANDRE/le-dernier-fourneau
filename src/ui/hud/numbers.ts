/** Dégâts chiffrés : bassin fixe, projeté chaque image. Les petits coups répétés sur un même Sourd se cumulent. */
import * as THREE from 'three';
import type { Ctx } from '../../core/types';
import { h, reducedMotion } from '../dom';
import type { Projector } from './project';

const POOL = 32, LIFE = 0.8, MERGE = 0.22;
interface Num { el: HTMLElement; p: THREE.Vector3; age: number; foe: number; sum: number; drift: number; hero: boolean; live: boolean }

export class DamageNumbers {
  readonly el = h('div', { class: 'numbers' });
  private pool: Num[] = [];
  private next = 0;
  constructor(ctx: Ctx, private pj: Projector) {
    for (let i = 0; i < POOL; i++) {
      const el = h('span', null);
      this.el.append(el);
      this.pool.push({ el, p: new THREE.Vector3(), age: 0, foe: -1, sum: 0, drift: 0, hero: true, live: false });
    }
    ctx.bus.on('foe:hit', (e) => {
      if (!ctx.settings.damageNumbers || e.amount <= 0) return;
      const hero = e.source === 'hero';
      let n = this.pool.find((x) => x.live && x.foe === e.foe.id && x.hero === hero && x.age < MERGE);
      if (!n) {
        n = this.pool[this.next]!;
        this.next = (this.next + 1) % POOL;
        n.sum = 0; n.drift = ((this.next * 37) % 11) - 5;
      }
      n.sum += e.amount; n.age = 0; n.foe = e.foe.id; n.hero = hero; n.live = true;
      n.p.copy(e.point);
      const v = Math.max(1, Math.round(n.sum));
      n.el.textContent = e.crit ? `${v} !` : String(v);
      n.el.className = e.crit ? 'crit' : hero ? '' : 'ars';
    });
  }
  clear(): void { for (const n of this.pool) if (n.live) { n.live = false; n.el.style.opacity = '0'; } }
  update(dt: number): void {
    const still = reducedMotion();
    for (const n of this.pool) {
      if (!n.live) continue;
      n.age += dt;
      if (n.age >= LIFE) { n.live = false; n.el.style.opacity = '0'; continue; }
      const k = n.age / LIFE, s = this.pj.at(n.p, 0.15, 1.1);
      if (!s.on) { n.el.style.opacity = '0'; continue; }
      const rise = still ? 0 : (1 - (1 - k) ** 3) * this.pj.h * 0.06, pop = still ? 1 : 1 + Math.max(0, 0.12 - n.age) * 4;
      n.el.style.transform = `translate(${(s.x + n.drift * k * 5).toFixed(1)}px,${(s.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(2)})`;
      n.el.style.opacity = k > 0.6 ? ((1 - k) / 0.4).toFixed(2) : '1';
    }
  }
}
