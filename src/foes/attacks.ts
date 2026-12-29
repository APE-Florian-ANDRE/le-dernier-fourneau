/** Les coups : armement annoncé, impact, récupération. Le coup tombe exactement à la fin de l'annonce. */
import * as THREE from 'three';
import type { Dir, HitResult } from '../core/types';
import { clamp } from '../core/math';
import { isChief } from '../core/chief';
import { BOSS, PACK, SMELTER, type AttackSpec } from './specs';
import type { FoeUnit, State } from './unit';
import { distXZ, wrap } from './shared';

const LEAP_TIME = 0.34;
/** Ce que le héros dit de son esquive ; absent d'un héros factice. `fled` : place quittée, tant que l'esquive peut être parfaite. */
interface Evader { readonly evading?: boolean; readonly fled?: THREE.Vector3 | null }
const a0 = new THREE.Vector3(), b0 = new THREE.Vector3();
const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];
/** Relit l'état : receiveHit peut avoir fait chanceler le Sourd entre-temps. */
const stateOf = (u: FoeUnit): State => u.state;

function rollDir(u: FoeUnit, a: AttackSpec): Dir {
  let total = 0;
  for (const w of a.dirs) total += w;
  let r = u.pack.ctx.rng() * total;
  for (let i = 0; i < 4; i++) { r -= a.dirs[i]; if (r < 0) return DIRS[i]; }
  return 'left';
}
const opposite = (d: Dir): Dir => d === 'left' ? 'right' : d === 'right' ? 'left' : d === 'up' ? 'down' : 'up';

/** Choisit le prochain coup selon la distance. null : rien d'utile. */
export function choose(u: FoeUnit, dist: number): AttackSpec {
  const a = u.spec.attacks, rng = u.pack.ctx.rng;
  switch (u.kind) {
    case 'rodeur': return a.lame;
    case 'piocheur': return a.pic;
    case 'arbaletrier': return dist < 2.4 ? a.crosse : a.trait;
    case 'fouisseur': return dist < a.bond.min ? a.morsure : a.bond;
    case 'lanterne': return a.perche;
    case 'bouclier': return rng() < 0.6 ? a.poussee : a.ecrasement;
    case 'enclume': return rng() < 0.65 ? a.bloc : a.chaine;
    case 'sonneur':
      if (u.pendingBell || u.bellIn <= 0) return a.cloche;
      if (u.phase >= 1 && u.chargeIn <= 0 && dist > a.charge.min) return a.charge;
      return u.ringIn <= 0 ? a.cercle : a.battant;
    case 'fondeuse':
      // Qui lui barre la route du feu prend la louche.
      if (u.thirsty) return dist < a.louche.range && u.chargeIn <= 0 && u.parched < SMELTER.patience ? a.louche : a.puisee;
      if (u.phase >= 1 && u.chargeIn <= 0 && dist > a.coulee.min) return a.coulee;
      return u.ringIn <= 0 ? a.versee : a.louche;
  }
}

/** Distance libre devant un tir, pour que le trait au sol s'arrête au mur. */
function clearLength(u: FoeUnit, dir: THREE.Vector3, max: number): number {
  a0.copy(u.position); a0.y += u.height * 0.75;
  let lo = 0, hi = max;
  if (u.pack.ctx.level().lineOfSight(a0, b0.copy(a0).addScaledVector(dir, max))) return max;
  for (let i = 0; i < 5; i++) {
    const m = (lo + hi) / 2;
    if (u.pack.ctx.level().lineOfSight(a0, b0.copy(a0).addScaledVector(dir, m))) lo = m; else hi = m;
  }
  return Math.max(2, lo);
}

export function begin(u: FoeUnit, a: AttackSpec, forced?: Dir): void {
  const { bus } = u.pack.ctx, hero = u.pack.ctx.player();
  const dir = forced ?? rollDir(u, a);
  const boss = isChief(u.kind);
  const time = a.windup * (boss && a.shape === 'melee' ? BOSS.tempo[u.phase] : 1) * u.windupK;
  u.attack = a; u.attackDir = dir; u.struck = false; u.engaged = 0; u.vel.multiplyScalar(0.3);
  u.enter('windup', time);
  u.body.act(a.clip, time / a.impactAt);

  const dist = distXZ(u.position, hero.position);
  a0.subVectors(hero.position, u.position).setY(0);
  if (dist > 0.05) a0.divideScalar(dist); else a0.set(Math.sin(u.heading), 0, Math.cos(u.heading));
  if (a.shape === 'slam') {
    u.aim.copy(u.position).addScaledVector(a0, clamp(dist, 1.3, boss ? 4 : 3));
    u.aim.y = u.pack.ctx.level().heightAt(u.aim.x, u.aim.z);
    bus.emit('telegraph', { shape: 'circle', at: u.aim.clone(), radius: a.reach, time, ownerId: u.id });
  } else if (a.shape === 'ring' || a.shape === 'bell') {
    bus.emit('telegraph', { shape: 'ring', at: u.position.clone(), radius: a.reach, time, ownerId: u.id });
  } else if (a.shape === 'bolt') {
    // Anticipe un peu la marche ; un changement de direction suffit à éviter le carreau.
    const lead = Math.min(0.45, dist / PACK.boltSpeed);
    u.aim.copy(hero.eye).addScaledVector(hero.velocity, lead);
    u.aim.y = hero.eye.y - 0.35;
    u.aim.x -= u.position.x; u.aim.z -= u.position.z; u.aim.y -= u.position.y + u.height * 0.75;
    u.aim.normalize();
    const flat = new THREE.Vector3(u.aim.x, 0, u.aim.z).normalize();
    bus.emit('telegraph', { shape: 'line', at: u.position.clone(), dir: flat, length: clearLength(u, flat, 20), width: 0.22, time, ownerId: u.id });
  } else if (a.shape === 'leap') {
    u.aim.copy(a0);
    bus.emit('telegraph', { shape: 'charge', at: u.position.clone(), dir: a0.clone(), length: a.reach, width: boss ? BOSS.chargeWidth : 1, time, ownerId: u.id });
  } else if (a.shape === 'pour') {
    u.aim.copy(a0); u.flow = clearLength(u, u.aim, a.reach);
    bus.emit('telegraph', { shape: 'charge', at: u.position.clone(), dir: u.aim.clone(), length: u.flow, width: SMELTER.row.width, time, ownerId: u.id });
  } else if (a.shape === 'draw') u.aim.copy(u.pack.hearth()?.position ?? hero.position);
  if (a.melt) { u.metal--; u.ringIn = SMELTER.every[u.phase]!; if (a.shape === 'pour') u.chargeIn = SMELTER.line[u.phase]!; }
  // En route vers le feu, un seul coup de louche à la fois.
  if (u.thirsty && a.shape === 'melee') u.chargeIn = 4;
  if (a.shape === 'draw') {
    u.bellDamage = 0; bus.emit('boss:bell', { foe: u, k: 0, left: time });
    if (u.pendingBell) { u.pendingBell = false; u.pack.call(u, SMELTER.called); }
  }
  if (a.shape === 'bell') {
    bus.emit('boss:bell', { foe: u, k: 0, left: time });
    u.bellDamage = 0; u.bellIn = BOSS.bellEvery[u.phase];
    if (u.pendingBell) { u.pendingBell = false; u.pack.call(u, BOSS.called); }
    bus.emit('foe:voice', { foe: u, what: 'bell' });
  } else if ((boss && a.shape !== 'draw') || u.pack.ctx.rng() < 0.6) bus.emit('foe:voice', { foe: u, what: 'attack' });
  if (a === u.spec.attacks.charge) u.chargeIn = BOSS.chargeEvery[u.phase];
  if (a.shape === 'ring') u.ringIn = BOSS.ringEvery[u.phase];
  bus.emit('foe:windup', { foe: u, kind: a.kind, dir, time });
}

function strike(u: FoeUnit, a: AttackSpec, amount: number): HitResult {
  const r = u.pack.ctx.player().receiveHit({
    amount: amount * u.damageK, dir: u.attackDir, kind: a.kind, from: u.position.clone(), sourceId: u.id, unblockable: a.unblockable,
  });
  if (r === 'parried' && stateOf(u) !== 'stagger') u.stagger(PACK.parryStagger);
  return r;
}

function shake(u: FoeUnit, power: number, reach: number): void {
  const k = power * (1 - distXZ(u.position, u.pack.ctx.player().position) / reach);
  if (k > 0.03) u.pack.ctx.bus.emit('shake', { power: k });
}

function impact(u: FoeUnit, a: AttackSpec): void {
  const { ctx } = u.pack, hero = ctx.player(), h = hero.position;
  const dist = distXZ(u.position, h), level = Math.abs(h.y - u.position.y) < 2;
  let result: HitResult | null = null;
  switch (a.shape) {
    case 'melee': {
      const off = Math.cos(wrap(Math.atan2(h.x - u.position.x, h.z - u.position.z) - u.heading));
      if (level && dist <= a.reach && (off >= a.arc || dist < u.radius + 0.3)) result = strike(u, a, a.damage);
      break;
    }
    case 'slam': {
      const d = distXZ(u.aim, h);
      ctx.bus.emit('world:clang', { point: u.aim.clone(), surface: ctx.level().surfaceAt(u.aim.x, u.aim.z) });
      shake(u, 0.8, 15);
      if (level && d <= a.reach) result = strike(u, a, a.damage * (d < 1.6 ? 1 : 0.65));
      if (a.melt) u.pack.pools.pour(u.aim.x, u.aim.z, u);
      break;
    }
    case 'ring':
      shake(u, 0.6, 12);
      if (level && dist <= a.reach) result = strike(u, a, a.damage);
      break;
    case 'bell':
      ctx.bus.emit('foe:voice', { foe: u, what: 'bell' });
      shake(u, 1, 22);
      if (dist <= a.reach) {
        result = strike(u, a, a.damage);
        if (result === 'hit' || result === 'blocked') u.pack.daze(BOSS.daze);
      }
      break;
    case 'pour': {
      const { row } = SMELTER, x = h.x - u.position.x, z = h.z - u.position.z, along = x * u.aim.x + z * u.aim.z, aside = Math.abs(x * u.aim.z - z * u.aim.x);
      shake(u, 0.5, 14);
      for (let i = 0; i < (a.melt ?? 0); i++) { const d = row.from + i * row.step; if (i && d > u.flow) break; u.pack.pools.pour(u.position.x + u.aim.x * d, u.position.z + u.aim.z * d, u, i * row.lag); }
      if (level && along > 0 && along <= u.flow && aside <= row.width / 2) result = strike(u, a, a.damage);
      break;
    }
    case 'draw': {
      const lit = u.pack.embers > 0.02; u.fill(lit ? SMELTER.metal[u.phase]! : SMELTER.scrape); u.ringIn = 0.8;
      if (lit) ctx.bus.emit('fire:drawn', { at: u.aim.clone(), k: SMELTER.takes });
      result = 'ignored';
      break;
    }
    case 'bolt':
      a0.copy(u.position); a0.y += u.height * 0.75;
      a0.x += u.aim.x * 0.5; a0.z += u.aim.z * 0.5;
      u.pack.bolts.fire(a0, u.aim, u, a.damage * u.damageK);
      result = 'ignored';
      break;
    case 'leap':
      u.leapFrom.copy(u.position); u.struck = u.grazed = false;
      u.enter('leap', u.kind === 'sonneur' ? BOSS.chargeTime : LEAP_TIME);
      if (u.kind === 'sonneur') { u.body.loop('Run', 1.6, 0.08); shake(u, 0.3, 14); }
      return;
  }
  if (stateOf(u) !== 'windup' || !u.alive) return;
  if (result === 'blocked') { u.knock.x -= Math.sin(u.heading) * 2.4; u.knock.z -= Math.cos(u.heading) * 2.4; }
  recover(u, a, result === null || result === 'dodged');
}

/** Un coup dans le vide coûte plus cher : c'est l'ouverture du héros. */
function recover(u: FoeUnit, a: AttackSpec, missed: boolean): void {
  u.enter('recover', a.recover * (missed ? 1.3 : 1));
  // Un grand coup évité laisse le chef à découvert, sauf s'il enchaîne sur la masse.
  if (missed && a.unblockable && a.shape !== 'bell' && !(a.shape === 'ring' && u.phase >= 2)) u.expose(u.span, 'miss');
}

/** Coup enchaîné, si le héros est resté à portée. */
function follow(u: FoeUnit, a: AttackSpec, dist: number): boolean {
  if (u.kind === 'sonneur' && u.phase >= 2 && a.shape === 'ring' && u.pack.ctx.player().alive && dist < 8) { begin(u, u.spec.attacks.masse); return true; }
  if (u.combo <= 0 || a.shape !== 'melee' || !u.pack.ctx.player().alive) return false;
  const n = u.kind === 'piocheur' ? u.spec.attacks.reprise : u.spec.attacks.battant;
  if (!n || dist > n.range) return false;
  u.combo--;
  const d = u.attackDir;
  begin(u, n, u.pack.ctx.rng() < 0.7 ? (d === 'up' || d === 'down' ? (u.pack.ctx.rng() < 0.5 ? 'left' : 'right') : opposite(d)) : undefined);
  return true;
}

export function comboFor(u: FoeUnit): number {
  if (u.kind === 'piocheur') return u.pack.ctx.rng() < 0.75 ? 1 : 0;
  return u.kind === 'sonneur' ? BOSS.combo[u.phase] - 1 : 0;
}

/** Fait avancer l'attaque en cours. Appelé à chaque image. */
export function advance(u: FoeUnit, dt: number): void {
  const a = u.attack;
  if (!a) { if (u.state === 'windup' || u.state === 'recover' || u.state === 'leap') u.enter('move', 0); return; }
  const h = u.pack.ctx.player().position;
  if (u.state === 'windup') {
    const k = u.span > 0 ? u.t / u.span : 1, left = u.span - u.t;
    if (a.shape === 'melee') {
      // Le cap se verrouille aux deux tiers : au-delà, une esquive latérale passe.
      if (k < 0.66) {
        u.turnTo(Math.atan2(h.x - u.position.x, h.z - u.position.z), u.spec.turn * 0.8, dt);
        // Avance en armant : reculer tout droit d'un pas ne suffit pas à annuler le coup.
        if (distXZ(u.position, h) > a.range * 0.7) {
          const v = u.spec.walk * 1.2 * u.haste * dt;
          u.position.x += Math.sin(u.heading) * v; u.position.z += Math.cos(u.heading) * v;
        }
      }
      if (!u.struck && left < 0.14) {
        u.struck = true;
        const d = distXZ(u.position, h);
        if (d > u.radius + 0.9) { u.knock.x += Math.sin(u.heading) * a.lunge; u.knock.z += Math.cos(u.heading) * a.lunge; }
      }
    } else if (a.shape === 'slam' || a.shape === 'draw') u.turnTo(Math.atan2(u.aim.x - u.position.x, u.aim.z - u.position.z), 6, dt);
    else if (a.shape === 'bolt' || a.shape === 'leap' || a.shape === 'pour') u.turnTo(Math.atan2(u.aim.x, u.aim.z), 9, dt);
    if (a.shape === 'ring' && u.body.model.placeholder) u.body.spin = Math.max(0, (k - 0.75) * 4) * Math.PI * 2;
    const rise = clamp(k / 0.55, 0, 1), swing = clamp(1 - left / 0.11, 0, 1);
    u.body.pose(rise * (2 - rise) * (1 - swing), swing, u.attackDir);
    if (u.t >= u.span) { u.body.spin = 0; impact(u, a); }
  } else if (u.state === 'leap') {
    const k = Math.min(1, u.t / u.span), chief = u.kind === 'sonneur', v = a.reach / u.span;
    u.position.x += u.aim.x * v * dt; u.position.z += u.aim.z * v * dt;
    u.body.lift = chief ? 0 : Math.sin(k * Math.PI) * 0.75;
    u.body.pose(0, 1 - k * 0.5, u.attackDir);
    if (!u.struck && Math.abs(h.y - u.position.y) < 1.6) {
      const d = distXZ(u.position, h), hit = chief ? BOSS.chargeHit : PACK.leapHit, { evading, fled } = u.pack.ctx.player() as Evader;
      if (d < hit) {
        u.struck = true;
        // Esquive déjà annoncée par ce bond : rien à redire.
        if (!(u.grazed && evading)) {
          const r = strike(u, a, a.damage);
          if (stateOf(u) !== 'leap') return;
          if (r === 'blocked') { u.knock.set(-u.aim.x * 5, 0, -u.aim.z * 5); recover(u, a, false); return; }
        }
      } else if (!u.grazed && evading && fled && (d < (chief ? PACK.chargeGraze : PACK.leapGraze) || distXZ(u.position, fled) < hit)) {
        // Une bonne esquive l'a tiré du contact : le bond passe tout près, ou là où il était. Invulnérable, il ne risque rien.
        u.grazed = true;
        strike(u, a, a.damage);
      }
    }
    if (k >= 1) recover(u, a, !u.struck);
  } else if (u.state === 'recover') {
    u.body.pose(0, Math.max(0, 1 - u.t / 0.35), u.attackDir);
    if (u.t > 0.2 && follow(u, a, distXZ(u.position, h))) return;
    if (u.t >= u.span) {
      const [lo, hi] = u.spec.rest;
      u.rest = 0;
      u.drop(u.rand(lo, hi));
      u.enter('move', 0); u.thinkIn = 0;
    }
  }
}
