/** L'adversaire tel que le héros le voit : une cible comme une autre (contrat Foe), menée par les poses reçues.
 * Le héros frappe, le lien porte le coup, et rien ne saigne avant le verdict de celui qui le reçoit. */
import * as THREE from 'three';
import { DUEL, type DuelHit, type DuelPose, type DuelVerdict, type ToServer } from '../core/duel';
import type { AttackKind, Ctx, Foe, FoeSystem, HeroId, HeroStats, OutgoingHit } from '../core/types';
import { wrap } from '../player/guard';
import { Chain } from '../player/chain';
import { BOW, HAUL, SKILL, WEAPONS } from '../player/tuning';
import type { DuelBody } from './body';
import { Quiver } from './quiver';
import { copyPose, facing, newPose, RULES, toBlow } from './rules';

const RING = 32, KEPT = 24;
/** Au-delà, l'horloge d'en face a sauté ou il a changé de place d'un coup : on le suit sans glisser. */
const LOST = 0.5, LEAP = 3;
/** Part du passage de la lame à laquelle elle touche. */
const CONTACT = 0.55;
let nextId = 1_000_000;

export interface RivalHooks { send(m: ToServer): void; /** Un coup d'en face arrive, à l'instant où on le voit. */ blow(h: DuelHit): void; /** Il vient de parer le héros. */ parried(): void }
/** `delay` : retard d'affichage ; `tell` : temps qu'il laisse encore voir avant d'armer pour de bon, nul pour un humain. */
export interface RivalSetup { hero: HeroId; stats: HeroStats; body: DuelBody; delay: number; tell(): number }

const fist = new THREE.Vector3(), hook = new THREE.Vector3();

export class Rival implements Foe {
  readonly id = nextId++; readonly kind = 'rodeur'; readonly radius = RULES.radius; readonly height = RULES.height;
  readonly position = new THREE.Vector3(); readonly maxHp: number; hp: number; alive = true;
  /** Un humain, pas un Sourd : pour qui veut lui donner une autre voix. */ readonly duelist: HeroId;
  /** Ce qu'on voit de lui en ce moment. */ readonly pose = newPose();
  /** Les coups portent : entre « allez » et la fin de la manche. */ open = false;
  private readonly ring: DuelPose[] = Array.from({ length: RING }, newPose);
  private count = 0; private head = 0; /** Temps écoulé depuis la dernière pose reçue. */ private age = 0; private last = newPose();
  private readonly due: { at: number; h: DuelHit }[] = [];
  private readonly sent: { n: number; h: OutgoingHit }[] = [];
  private hits = 0; private dealt = 0; private warned = false; private readonly quiver: Quiver;
  /** Halage : temps depuis le geste (−1 : aucun), armement, chemin du fer, et temps tendu. */ private readonly chain: Chain; private cast = -1; private arm = 0; private run = 0; private taut = 0;

  constructor(private readonly ctx: Ctx, private readonly o: RivalSetup, private readonly hooks: RivalHooks) {
    this.duelist = o.hero; this.maxHp = this.hp = o.stats.maxHp; this.quiver = new Quiver(ctx); this.chain = new Chain(ctx); ctx.scene.add(o.body.root);
  }
  /** Son pas d'esquive ne laisse aucun corps à toucher. En ligne, on le voit en retard : lui seul en juge, chez lui. */
  get evading(): boolean { return this.o.delay <= 0 && this.pose.anim === 'dodge'; }

  /** Nouvelle manche : debout, soigné, à sa place. */
  reset(x: number, z: number, yaw: number): void {
    this.calm(); this.count = 0; this.due.length = this.sent.length = 0; this.hp = this.maxHp; this.alive = true; this.open = false;
    const p = this.pose; p.x = x; p.z = z; p.y = this.ctx.level().heightAt(x, z); p.yaw = yaw; p.pitch = p.vx = p.vz = p.draw = 0; p.anim = 'idle'; p.guard = false; p.hp = p.maxHp = this.maxHp;
    copyPose(this.last, p); this.position.set(p.x, p.y, p.z); this.quiver.clear(); this.unchain(); this.o.body.reset(); this.o.body.update(0, p, 0);
  }
  /** Rend tout, sauf le corps, qui appartient au mode. */
  dispose(): void { this.calm(); this.quiver.dispose(); this.chain.dispose(); this.o.body.root.removeFromParent(); }

  /* ---------- ce qui arrive du lien ---------- */
  push(p: DuelPose): void {
    const n = this.count ? this.at(0) : null;
    if (n && p.t <= n.t) { if (n.t - p.t < 2) return; this.count = 0; }
    if (!this.count) this.head = p.t - this.o.delay;
    copyPose(this.ring[this.count++ % RING]!, p); this.age = 0;
    this.announce(p);
  }
  /** La pose reçue il y a `back` envois. */
  private at(back: number): DuelPose { return this.ring[(this.count - 1 - back + RING * 2) % RING]!; }
  /** Le coup se juge quand on le voit partir, pas quand le message arrive. En ligne, il est parti entre deux poses : autant de préavis rendu. */
  queue(h: DuelHit): void { this.due.push({ at: this.count ? this.at(0).t + (this.o.delay > 0 ? Math.min(this.age, 1 / DUEL.rate) : 0) : 0, h }); }
  verdict(r: DuelVerdict): void {
    const i = this.sent.findIndex((s) => s.n === r.n); if (i < 0) return;
    const { h } = this.sent[i]!; this.sent.splice(i, 1);
    if (!this.alive) return;
    const { bus } = this.ctx, heading = this.pose.yaw + Math.PI; this.hp = Math.min(this.hp, r.hp);
    if (r.result === 'parried' || r.result === 'blocked') { bus.emit('world:clang', { point: h.point.clone(), surface: 'metal' }); this.o.body.recoil(h.push, heading, r.result === 'parried' ? 0.8 : 1.8, 0); }
    if (r.result === 'parried') { if (h.kind !== 'arrow' && h.kind !== 'area') this.hooks.parried(); return; }
    if (r.result === 'dodged' || r.result === 'ignored' || (r.result === 'blocked' && r.damage <= 0)) return;
    const killed = r.hp <= 0.001; this.dealt = r.damage;
    this.o.body.recoil(h.push, heading, Math.min(6.5, 2.6 + r.damage * 0.11), h.kind === 'thrust' || h.kind === 'arrow' ? 0 : h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : 0);
    bus.emit('foe:hit', { foe: this, amount: r.damage, point: h.point, push: h.push, dir: h.dir, kind: h.kind, crit: h.crit ?? false, killed, source: h.source });
    if (killed) this.die(h.point);
  }

  /* ---------- ce que lui fait le héros ---------- */
  takeHit(h: OutgoingHit): number {
    if (!this.alive || !this.open) return 0;
    const p = this.ctx.player().position, n = ++this.hits; this.dealt = 0;
    this.sent.push({ n, h }); if (this.sent.length > KEPT) this.sent.shift();
    // Contre l'ordinateur, le verdict revient avant la fin de cet appel ; en ligne, il suit.
    this.hooks.send({ k: 'coup', h: toBlow(n, h, p.x, p.y, p.z) });
    return this.dealt;
  }
  /** Son déséquilibre se décide chez lui et se lit dans ses poses. */
  stagger(): void { /* rien */ }
  die(point: THREE.Vector3 = this.position): void {
    if (!this.alive) return;
    this.hp = 0; this.alive = false; this.calm(); this.due.length = 0;
    this.ctx.bus.emit('foe:death', { foe: this, point: point.clone() });
  }

  /* ---------- annonces ---------- */
  /** Dès la pose reçue, donc avant de la voir : l'annonce dure jusqu'au contact, comme celle d'un Sourd. */
  private announce(p: DuelPose): void {
    const was = this.last, w = WEAPONS[this.o.hero], { swingTime } = this.o.stats, tell = this.o.tell(), fresh = p.anim !== was.anim;
    if (this.alive && this.open) {
      if (p.anim === 'windup' && (fresh || p.dir !== was.dir)) this.warn(w.heavy ? 'heavy' : 'light', p, tell + swingTime * (w.windup + w.active * CONTACT));
      else if (p.anim === 'thrust' && fresh) this.warn('thrust', p, tell + w.thrustTime * swingTime / w.time * (w.windup + w.active * CONTACT));
      else if (p.anim === 'draw' && fresh) this.warn('arrow', p, BOW.drawTime);
      else if (p.anim === 'skill' && fresh && this.o.hero === 'oric') {
        this.ctx.bus.emit('telegraph', { shape: 'ring', at: new THREE.Vector3(p.x, p.y, p.z), radius: SKILL.anvilRadius, time: SKILL.anvilWindup + this.o.delay, ownerId: this.id });
        this.warn('slam', p, SKILL.anvilWindup);
      } else if (p.anim === 'skill' && fresh && this.o.hero === 'ilse') {
        const time = HAUL.windup + tell;
        this.ctx.bus.emit('telegraph', { shape: 'line', at: new THREE.Vector3(p.x, p.y, p.z), dir: new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), length: HAUL.range, width: HAUL.lane * 2, time: time + this.o.delay, ownerId: this.id });
        this.warn('slam', p, time);
      } else if (this.warned && fresh && p.anim !== 'swing' && p.anim !== 'loose' && p.anim !== 'recover') this.calm();
    }
    copyPose(was, p);
  }
  private warn(kind: AttackKind, p: DuelPose, time: number): void { this.warned = true; this.ctx.bus.emit('foe:windup', { foe: this, kind, dir: facing(p.dir), time: time + this.o.delay }); }
  private calm(): void { if (this.warned) { this.warned = false; this.ctx.bus.emit('telegraph:cancel', { ownerId: this.id }); } }

  /* ---------- à chaque pas ---------- */
  update(dt: number): void {
    this.age += dt; if (this.count) this.follow(dt);
    while (this.due.length && this.due[0]!.at <= this.head + 1e-4) this.hooks.blow(this.due.shift()!.h);
    this.o.body.update(dt, this.pose, this.o.tell()); this.quiver.update(dt); this.tow(dt);
  }
  private unchain(): void { this.cast = -1; this.chain.hide(); }
  /** La chaîne, à l'image seulement : le coup, lui, arrive par le lien. */
  private tow(dt: number): void {
    if (this.cast < 0) return;
    const p = this.pose; this.cast += dt;
    if (this.cast < this.arm) { if (p.anim !== 'skill') this.unchain(); return; }
    const me = this.ctx.player().position, dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), x = me.x - p.x, z = me.z - p.z, along = x * dx + z * dz, d = Math.hypot(x, z);
    const met = along > 0 && Math.abs(x * dz - z * dx) < HAUL.lane + RULES.radius && this.run >= d - RULES.radius && this.taut < HAUL.pull;
    if (met) { this.taut += dt; this.run = d; } else if (this.taut > 0 || this.run >= HAUL.range) { this.taut = 9; this.run -= HAUL.speed * dt; } else this.run = Math.min(HAUL.range, this.run + HAUL.speed * dt);
    if (this.run < 0.4 && this.taut > 0) { this.unchain(); return; }
    if (!this.o.body.fist(fist)) return;
    if (met) hook.set(me.x - x / d * RULES.radius, me.y + 1, me.z - z / d * RULES.radius); else hook.set(p.x + dx * this.run, p.y + 1.1, p.z + dz * this.run);
    this.chain.show(fist, hook, met ? 0.03 : 0.03 * this.run);
  }
  private follow(dt: number): void {
    const newest = this.at(0), goal = newest.t - this.o.delay, p = this.pose;
    this.head += dt;
    const gap = goal - this.head; this.head = Math.abs(gap) > LOST || !this.o.delay ? goal : this.head + gap * (1 - Math.exp(-4 * dt));
    // Un silence bref se prolonge à l'allure du moment, pas davantage.
    this.head = Math.min(this.head, newest.t + 0.1);
    let back = 0; const old = Math.min(this.count, RING) - 1;
    while (back < old && this.at(back).t > this.head) back++;
    const a = this.at(back), b = back > 0 ? this.at(back - 1) : null, was = p.anim, power = p.draw;
    copyPose(p, a);
    if (b && b.t > a.t && Math.hypot(b.x - a.x, b.z - a.z) < LEAP) {
      const k = Math.min(1, Math.max(0, (this.head - a.t) / (b.t - a.t)));
      p.x += (b.x - a.x) * k; p.y += (b.y - a.y) * k; p.z += (b.z - a.z) * k; p.yaw += wrap(b.yaw - a.yaw) * k; p.pitch += (b.pitch - a.pitch) * k; p.vx += (b.vx - a.vx) * k; p.vz += (b.vz - a.vz) * k;
    } else if (!b) { const t = Math.max(0, this.head - a.t); p.x += a.vx * t; p.z += a.vz * t; }
    this.position.set(p.x, p.y, p.z);
    if (this.alive) this.hp = Math.min(this.hp, Math.max(p.hp, 0.01)); else p.anim = 'dead';
    if (was !== p.anim && p.anim === 'skill' && this.o.hero === 'ilse') { this.cast = this.run = this.taut = 0; this.arm = HAUL.windup + this.o.tell(); }
    if (was !== p.anim && this.o.hero === 'sifa') {
      if (p.anim === 'loose') this.quiver.loose(p, p.draw || power);
      else if (p.anim === 'skill') { const half = (BOW.volleyCount - 1) / 2; for (let n = 0; n < BOW.volleyCount; n++) this.quiver.loose(p, BOW.volleyDraw, (n - half) * BOW.volleyStep); }
    }
  }
}

/** Le camp d'en face, réduit à un seul duelliste. */
export class Face implements FoeSystem {
  rival: Rival | null = null;
  private readonly one: Foe[] = []; private readonly none: readonly Foe[] = [];
  get list(): readonly Foe[] { const r = this.rival; if (!r || r.evading) return this.none; this.one[0] = r; return this.one; }
  aliveCount(): number { return this.rival?.alive ? 1 : 0; }
  near(p: THREE.Vector3, r: number): Foe[] { const f = this.rival; return f?.alive && Math.hypot(f.position.x - p.x, f.position.z - p.z) <= r ? [f] : []; }
  spawn(): Foe { throw new Error('Un duel se joue à deux'); }
  rout(): void { /* sans objet */ }
  clear(): void { /* le mode s'en charge */ }
  update(): void { /* le mode s'en charge */ }
}
