/** Bourrade : élan bref derrière la garde, puis contact sur tout ce qui est de face et à portée. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Ctx } from '../core/types';
import { wary } from '../core/wary';
import { bearing } from './guard';
import { ART, SHOVE } from './tuning';

const mid = new THREE.Vector3();

export class Shove {
  /** Délai avant la prochaine. */
  wait = 0;
  private age = Infinity;
  private landed = true;
  /** Percée : le bouclier heurte tout le long du geste, chacun une fois. */ private charge = false; private hits = 0; private readonly met: number[] = [];
  /** Bélier : même les plus lourds chancellent. */ private ram = false; /** Moulinet : tout autour, moins loin. */ private round = false;
  /** Sourds que la dernière a fait chanceler, et temps écoulé depuis. */
  private readonly reeled: number[] = [];
  private since = Infinity;
  constructor(private readonly ctx: Ctx, private readonly done: (hits: number) => void) {}

  get busy(): boolean { return this.age < SHOVE.time; }
  begin(charge = false, ram = false, round = false): void {
    this.age = 0; this.landed = false; this.charge = charge; this.ram = ram; this.round = round; this.hits = 0; this.met.length = 0;
    this.wait = SHOVE.cooldown * (ram ? ART.belier.wait : 1);
  }
  cancel(): void { this.age = Infinity; this.landed = true; }
  reset(): void { this.cancel(); this.wait = 0; this.since = Infinity; this.reeled.length = 0; }
  /** Une bourrade vient de faire chanceler quelqu'un : le coup qui suit peut le rattraper. */
  get chasing(): boolean { return this.since < SHOVE.chase && this.reeled.length > 0; }
  chases(id: number): boolean { return this.since < SHOVE.chase && this.reeled.includes(id); }

  update(dt: number, eye: THREE.Vector3, yaw: number): void {
    this.wait = Math.max(0, this.wait - dt); this.age += dt; this.since += dt;
    if (this.landed || this.age < SHOVE.contact) return;
    if (this.met.length === 0) { this.since = 0; this.reeled.length = 0; }
    this.hits += this.strike(eye, yaw);
    if (this.charge && this.busy) return;
    this.landed = true; this.since = 0;
    this.done(this.hits);
  }
  private strike(eye: THREE.Vector3, yaw: number): number {
    const list = this.ctx.foes().list, level = this.ctx.level();
    const push = SHOVE.push * (this.round ? ART.moulinet : 1);
    let hits = 0;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || this.met.includes(f.id)) continue;
      const dx = f.position.x - eye.x, dz = f.position.z - eye.z, d = Math.hypot(dx, dz);
      if (d - f.radius > SHOVE.reach || f.position.y > eye.y || f.position.y + f.height < eye.y - 1.9) continue;
      if (Math.abs(bearing(eye.x, eye.z, yaw, f.position.x, f.position.z)) > (this.round ? Math.PI : SHOVE.halfAngle)) continue;
      mid.set(f.position.x, f.position.y + f.height * 0.65, f.position.z);
      if (!level.lineOfSight(eye, mid)) continue;
      hits++; this.met.push(f.id);
      const nx = d > 0.05 ? dx / d : -Math.sin(yaw), nz = d > 0.05 ? dz / d : -Math.cos(yaw);
      const massive = f.kind === 'enclume' || isChief(f.kind);
      // Sans dégâts et sans « héros » : ni sang, ni marque de coup, ni mise à mort. Le poids du Sourd borne déjà le recul.
      f.takeHit({
        amount: 0, dir: 'up', kind: 'area', source: 'arsenal',
        point: new THREE.Vector3(f.position.x - nx * f.radius, mid.y, f.position.z - nz * f.radius),
        push: new THREE.Vector3(nx * push, 0, nz * push),
      });
      // Le chef n'est jamais ébranlé à l'épaule.
      if (!massive) { f.stagger(SHOVE.stagger * wary(this.ctx.stats().wary, 'bourrade')); this.reeled.push(f.id); }
      else if (this.ram && f.kind === 'enclume') { f.stagger(ART.belier.stagger); this.reeled.push(f.id); }
    }
    return hits;
  }
}
