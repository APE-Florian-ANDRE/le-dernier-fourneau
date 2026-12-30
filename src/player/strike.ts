/** Applique l'arc du tranchant au monde : chaque Sourd touché une fois par coup, murs respectés. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Ctx, Foe, HeroStats, Strikeable } from '../core/types';
import { clamp } from '../core/math';
import { blow } from './combo';
import { ART, EXECUTE, FRAPPE, GUARD, LUNGE, TREMPE, type WeaponTuning, NOEUD } from './tuning';
import { bearing } from './guard';
import { bladeAngle, sweepHits, type Sweep, type SwingMachine, type Target } from './swing';

const mid = new THREE.Vector3(), tip = new THREE.Vector3(), probe = new THREE.Vector3();
const BURN = 3;
/** Pièce du décor : au plus cet écart au regard. */
const AIM = 35 * Math.PI / 180;

/** Trempe à l'eau : un Sourd que rien n'a encore touché chancelle ; ni la fonte ni le chef. À demander avant de porter le coup. */
export function chill(ctx: Ctx, f: Foe, at: THREE.Vector3): number | undefined {
  const s = ctx.stats(); if ((s.trempe !== 'trempe_eau' && s.trempe2 !== 'trempe_eau') || f.hp < f.maxHp || f.kind === 'enclume' || isChief(f.kind)) return undefined;
  ctx.bus.emit('player:art', { id: 'trempe_eau', at: at.clone(), radius: 0.5 });
  return TREMPE.eau;
}

export interface StrikeHooks {
  /** Premier contact du coup, puis contacts suivants. */
  contact(first: boolean, killed: boolean, crit: boolean, foe: Foe, finished: boolean, point: THREE.Vector3): void;
  clang(): void;
  /** Ce que pèse ce coup, selon qui il touche en premier. */ gaze?(foe: Foe): number;
}

export class Striker {
  private readonly touched: number[] = [];
  /** Sourds à achever repérés au départ du geste : le chancellement peut finir avant que l'arme n'arrive. */
  private readonly marked: number[] = [];
  private clanged = false;
  /** Une seule pièce du décor par geste. */ private rang = false;
  private riposte = false;
  /** Le premier touché ne l'a été que par la hampe. */ shafted = false;
  /** Ronde : le coup de côté fait tout le tour du héros. */ private round = false;
  /** Lame passée au feu. */ hot = false;
  /** Enchaînement : poussée du coup, et chancellement qu'il donne. */ private shoves = 1; private jars = 0;
  private yaw = 0;
  private readonly sweep: Sweep = { kind: 'cut', dir: 'left', from: 0, to: 0, yawDelta: 0, pitch: 0, reach: 0, sideArc: 0, verticalArc: 0 };
  private readonly target: Target = { distance: 0, angle: 0, radius: 0, feet: 0, head: 0 };

  constructor(private readonly ctx: Ctx, private readonly hooks: StrikeHooks) {}
  /** Le geste s'engage. `reach` : allonge du coup, à laquelle s'ajoute `beyond`, l'appel du pied. */
  begin(riposte: boolean, eye: THREE.Vector3, yaw: number, reach: number, beyond: number = LUNGE.beyond, round = false, shoves = 1, jars = 0): void {
    this.touched.length = this.marked.length = 0; this.clanged = this.rang = false; this.riposte = riposte; this.round = round; this.shoves = shoves; this.jars = jars; this.yaw = yaw; this.knot = null;
    const list = this.ctx.foes().list;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.finishable || Math.hypot(f.position.x - eye.x, f.position.z - eye.z) > reach * 1.15 + beyond + f.radius) continue;
      if (Math.abs(bearing(eye.x, eye.z, yaw, f.position.x, f.position.z)) < Math.PI / 2) this.marked.push(f.id);
    }
  }

  /** Nœud défait par ce coup : le Crochet sonne plus longtemps, le Talon blesse. */ knot: 'crochet' | 'talon' | null = null;
  /** Combien ce coup en a touché. */ get reached(): number { return this.touched.length; }
  /** Ce coup a déjà touché ce Sourd. */
  struck(id: number): boolean { return this.touched.includes(id); }

  update(m: SwingMachine, w: WeaponTuning, st: HeroStats, power: number, eye: THREE.Vector3, yaw: number, pitch: number): void {
    const before = this.yaw;
    this.yaw = yaw;
    if (!m.sweeping) return;
    const s = this.sweep, t = this.target, reach = st.reach > 0 ? st.reach : w.reach;
    s.kind = m.kind; s.dir = m.dir; s.from = m.from; s.to = m.to; s.yawDelta = before - yaw;
    s.pitch = pitch; s.reach = reach; s.sideArc = this.round ? Math.PI : w.sideArc; s.verticalArc = w.verticalArc;
    const list = this.ctx.foes().list;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || this.touched.includes(f.id)) continue;
      const dx = f.position.x - eye.x, dz = f.position.z - eye.z, d = Math.hypot(dx, dz);
      if (d > reach * 1.15 + f.radius) continue;
      t.distance = d; t.radius = f.radius; t.angle = bearing(eye.x, eye.z, yaw, f.position.x, f.position.z);
      t.feet = f.position.y - eye.y; t.head = t.feet + f.height;
      if (!sweepHits(s, t)) continue;
      mid.set(f.position.x, f.position.y + f.height * 0.65, f.position.z);
      if (!this.ctx.level().lineOfSight(eye, mid)) continue;
      this.hit(f, m, w, st, power, eye, yaw, pitch, d, reach);
    }
    // Au bout du geste seulement : un Sourd touché en chemin prend le coup pour lui.
    if (!this.rang && m.to >= 1 && this.touched.length === 0) this.ring(reach, eye, yaw);
    if (!this.clanged && this.touched.length === 0) this.wall(m, w, reach, eye, yaw, pitch);
  }
  private hit(f: Foe, m: SwingMachine, w: WeaponTuning, st: HeroStats, power: number, eye: THREE.Vector3, yaw: number, pitch: number, d: number, reach: number): void {
    const first = this.touched.length === 0, thrust = m.kind === 'thrust', vertical = m.dir === 'up' || m.dir === 'down';
    this.touched.push(f.id);
    const nx = d > 0.01 ? (f.position.x - eye.x) / d : -Math.sin(yaw), nz = d > 0.01 ? (f.position.z - eye.z) / d : -Math.cos(yaw);
    // La poussée suit la lame : vers l'avant, et du côté où elle passe.
    const side = thrust || vertical ? 0 : m.dir === 'left' ? -0.55 : 0.55;
    // Trop près pour le fer : la hampe repousse sans vraiment blesser.
    const near = w.shaft && !(f.finishable === true) && d - f.radius < w.shaft.within ? w.shaft : null, daze = near !== null && st.arts?.includes('talon') === true;
    const force = w.push * (thrust ? 1.2 : 1) * (near ? near.push : 1) * this.shoves;
    const hook = thrust && st.arts?.includes('crochet');
    const push = hook ? new THREE.Vector3(-nx * ART.crochet.pull, 0, -nz * ART.crochet.pull) : new THREE.Vector3((nx + Math.cos(yaw) * side) * force, vertical ? (m.dir === 'up' ? 1.2 : -0.8) : 0, (nz - Math.sin(yaw) * side) * force);
    const low = f.position.y + Math.min(0.3, f.height * 0.4), high = f.position.y + f.height - 0.08;
    const point = new THREE.Vector3(f.position.x - nx * f.radius * 0.75, clamp(eye.y - 0.2 + Math.tan(pitch) * d, low, high), f.position.z - nz * f.radius * 0.75);
    const finish = f.finishable === true || (f.hp < f.maxHp * EXECUTE.below && this.marked.includes(f.id));
    const cold = chill(this.ctx, f, point);
    const jar = this.jars > 0 && f.kind !== 'enclume' && !isChief(f.kind) ? this.jars : 0;
    const look = first ? this.hooks.gaze?.(f) ?? 1 : 1, learnt = near || finish ? 1 : this.learnt(st, thrust, vertical, f, (d - f.radius) / reach, point);
    f.takeHit({
      amount: daze && !finish && this.knot !== 'talon' ? 0 : blow(f, (near && this.knot !== 'talon' ? near.damage : 1) * learnt * look * st.damage * power * (thrust ? w.thrustFactor : vertical ? w.verticalFactor : 1) * (this.riposte ? GUARD.riposteBonus : 1), finish),
      dir: m.dir, kind: near ? 'light' : thrust ? 'thrust' : w.heavy ? 'heavy' : 'light', point, push, source: 'hero',
      stagger: hook ? ART.crochet.stagger * (this.knot === 'crochet' ? NOEUD.crochet : 1) : daze ? ART.talon : w.stagger > 0 && !thrust ? Math.max(w.stagger, cold ?? 0, jar) : jar ? Math.max(jar, cold ?? 0) : cold, burn: st.flaming || this.hot ? BURN : undefined, crit: this.riposte,
    });
    if (first) this.shafted = near !== null; if (daze && first) this.ctx.bus.emit('player:art', { id: 'talon', at: point.clone(), radius: 0.5 });
    this.hooks.contact(first, !f.alive, this.riposte, f, finish && !f.alive, point);
  }
  /** Frappe apprise : ce que ce coup y gagne, ou y perd. */
  private learnt(st: HeroStats, thrust: boolean, vertical: boolean, f: Foe, far: number, at: THREE.Vector3): number {
    const way = thrust ? 'estoc' : vertical ? 'haut' : null; if (!way || st.frappe !== way) return 1;
    if (!(way === 'estoc' ? far >= FRAPPE.estoc.far : f.hp >= f.maxHp)) return FRAPPE[way].less;
    this.ctx.bus.emit('player:art', { id: `frappe_${way}`, at: at.clone(), radius: 0.5 }); return FRAPPE[way].more;
  }
  /** Pièce du décor à portée, dans l'axe du regard et en vue : la plus proche. */
  private ring(reach: number, eye: THREE.Vector3, yaw: number): void {
    const level = this.ctx.level(), { targets } = level; if (!targets) return;
    let best: Strikeable | null = null, near = Infinity;
    for (let n = 0; n < targets.length; n++) {
      const t = targets[n]!, d = Math.hypot(t.at.x - eye.x, t.at.z - eye.z); if (!t.enabled || d >= near || d - t.radius > reach) continue;
      if (d > t.radius && Math.abs(bearing(eye.x, eye.z, yaw, t.at.x, t.at.z)) > AIM) continue;
      // Son propre poteau ne la cache pas : on regarde jusqu'à son bord.
      if (!level.lineOfSight(eye, probe.lerpVectors(eye, t.at, d > t.radius ? 1 - t.radius / d : 0))) continue;
      best = t; near = d;
    }
    if (best) { this.rang = true; best.struck(); }
  }
  /** La pointe rencontre la pierre. */
  private wall(m: SwingMachine, w: WeaponTuning, reach: number, eye: THREE.Vector3, yaw: number, pitch: number): void {
    const side = m.dir === 'left' || m.dir === 'right', level = this.ctx.level();
    const a = m.kind === 'thrust' ? 0 : bladeAngle(m.dir, m.to, w.sideArc, w.verticalArc);
    if (Math.abs(a) > 0.75) return;
    const y = yaw + (side ? a : 0), p = clamp(pitch + (side ? 0 : a), -1.4, 1.4);
    const length = reach * (m.kind === 'thrust' ? 0.4 + 0.5 * m.to : 0.72);
    tip.set(eye.x - Math.sin(y) * Math.cos(p) * length, eye.y - 0.2 + Math.sin(p) * length, eye.z - Math.cos(y) * Math.cos(p) * length);
    if (tip.y < level.heightAt(tip.x, tip.z) + 0.05 || level.lineOfSight(eye, tip)) return;
    this.clanged = true;
    let lo = 0, hi = 1;
    for (let n = 0; n < 6; n++) { const k = (lo + hi) / 2; if (level.lineOfSight(eye, probe.lerpVectors(eye, tip, k))) lo = k; else hi = k; }
    const point = new THREE.Vector3().lerpVectors(eye, tip, lo);
    this.ctx.bus.emit('world:clang', { point, surface: level.surfaceAt(point.x, point.z) });
    this.hooks.clang();
  }
}
