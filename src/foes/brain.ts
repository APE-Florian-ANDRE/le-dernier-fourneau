/** Intention des Sourds : approcher, encercler, menacer, prendre un jeton, reculer, fuir. */
import { FOG_SIGHT } from '../core/weather';
import { isChief } from '../core/chief';
import * as THREE from 'three';
import { BOSS, GUEST, PACK, PREY, RING, SMELTER } from './specs';
import { begin, choose, comboFor } from './attacks';
import { distXZ, wrap, type Pack } from './shared';
import type { FoeUnit } from './unit';

const eye = new THREE.Vector3(), dir = new THREE.Vector3(), sep = new THREE.Vector3(), goal = new THREE.Vector3();
const PERSONAL = 1.7;
/** Mètres : arrivé si près du point qui l'attire, le Sourd revient au héros. */
const LURED = 2.2;

/** Écarte des voisins ; d'autant plus fort qu'ils sont proches. */
function separate(u: FoeUnit): void {
  sep.set(0, 0, 0);
  for (const o of u.pack.units) {
    if (o === u || !o.alive) continue;
    const dx = u.position.x - o.position.x, dz = u.position.z - o.position.z;
    const r = PERSONAL + o.radius + u.radius - 0.75, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    const d = Math.sqrt(d2);
    if (d < 0.01) { sep.x += u.id % 2 ? 1 : -1; sep.z += u.orbit; continue; }
    const k = (1 - d / r) / d;
    sep.x += dx * k; sep.z += dz * k;
  }
}

/** Écrit l'intention finale : direction voulue corrigée par la séparation. */
function go(u: FoeUnit, x: number, z: number, speed: number, spread: number): void {
  const wx = x + sep.x * spread, wz = z + sep.z * spread, l = Math.hypot(wx, wz);
  if (l < 0.12) { u.wish.set(0, 0, 0); u.wishSpeed = 0; return; }
  u.wish.set(wx / l, 0, wz / l);
  u.wishSpeed = speed * Math.min(1, l);
}

/** Une règle du lieu l'attire ailleurs : écrit la direction de ce point. Ses attaques, elles, ne regardent que le héros. */
function lured(u: FoeUnit): boolean {
  const level = u.pack.ctx.level(), at = level.rule?.lure?.(u.kind, u.position); if (!at || distXZ(at, u.position) <= LURED) return false;
  level.steer(u.position, at, dir); return true;
}
/** Direction vers le héros : droite si la voie est libre, sinon par la navigation. */
function toHero(u: FoeUnit, dist: number): void {
  if (lured(u)) return;
  const h = u.pack.ctx.player().position;
  if (u.seesHero && dist < 5) dir.set((h.x - u.position.x) / (dist || 1), 0, (h.z - u.position.z) / (dist || 1));
  else u.pack.ctx.level().steer(u.position, h, dir);
}

/** Vrai si le Sourd se tient dans le champ de vision du héros. */
function inView(u: FoeUnit, dist: number): boolean {
  const p = u.pack.ctx.player();
  return (-Math.sin(p.yaw) * (u.position.x - p.position.x) - Math.cos(p.yaw) * (u.position.z - p.position.z)) > 0.35 * dist;
}

function phases(u: FoeUnit): void {
  if (u.calls < BOSS.calls.length && !u.pendingBell && u.hp / u.maxHp <= BOSS.calls[u.calls]) {
    u.calls++; u.phase = u.calls; u.body.heat = u.phase * 0.28; u.chargeIn = 5; u.pendingBell = true; u.rest = Math.min(u.rest, 0.3);
    u.ringIn = Math.min(u.ringIn, BOSS.ringEvery[u.phase]);
    u.pack.ctx.bus.emit('boss:phase', { foe: u, phase: u.phase });
  }
}

function crossbowHeld(pack: Pack): number {
  let n = 0;
  for (const o of pack.units) if (o.alive && o.kind === 'arbaletrier' && pack.tokens.has(o.id)) n++;
  return n;
}

function wantsToken(u: FoeUnit, dist: number, view: boolean): boolean {
  if (u.rest > 0) return false;
  if (isChief(u.kind)) return u.pendingBell || u.thirsty || dist < 9;
  if (!u.seesHero || Math.abs(u.pack.ctx.player().position.y - u.position.y) > 2) return false;
  if (u.kind === 'arbaletrier') {
    const cornered = u.vel.x * u.vel.x + u.vel.z * u.vel.z < 0.3;
    if (dist > u.spec.attacks.trait.range || (dist < 5 && !cornered && dist > 2.2)) return false;
    // Une place au moins reste à la mêlée.
    if (crossbowHeld(u.pack) >= Math.max(1, u.pack.tokens.limit - 1)) return false;
  } else if (dist > (u.kind === 'lanterne' ? 3 : u.spec.ring + 2.2)) return false;
  if (!view && u.pack.ctx.rng() > PACK.behindChance) { u.rest = u.rand(0.3, 0.7); return false; }
  return true;
}

/** Poche vide : elle marche droit au feu, sans regarder personne. Vrai quand elle commence à puiser. */
function seek(u: FoeUnit): boolean {
  const fire = u.pack.hearth(), at = fire?.position;
  if (!at || distXZ(at, u.position) <= fire.radius * SMELTER.hearth || u.parched > SMELTER.patience) { if (!u.pack.tokens.open()) return false; begin(u, u.spec.attacks.puisee!); return true; }
  u.pack.ctx.level().steer(u.position, at, dir); go(u, dir.x, dir.z, u.spec.run, 0.3); u.faceHero = false;
  return false;
}

/** Avec un jeton : se placer puis armer. Vrai si l'armement a commencé. */
function engage(u: FoeUnit, dist: number): boolean {
  const a = isChief(u.kind) || u.kind === 'fouisseur' || u.kind === 'arbaletrier' ? choose(u, dist) : (u.next ??= choose(u, dist));
  if (a.shape === 'draw') return seek(u);
  const h = u.pack.ctx.player().position;
  const off = Math.abs(wrap(Math.atan2(h.x - u.position.x, h.z - u.position.z) - u.heading));
  const aligned = a.shape !== 'melee' || off < 0.75;
  if (dist <= a.range && aligned && (u.seesHero || a.shape === 'bell') && u.pack.tokens.open()) {
    if (a.shape === 'melee') u.combo = comboFor(u);
    begin(u, a);
    return true;
  }
  if (u.engaged > (isChief(u.kind) ? Infinity : PACK.engageMax)) { u.drop(u.rand(0.6, 1.4)); return false; }
  toHero(u, dist);
  const close = dist < a.range * 0.75;
  go(u, close ? 0 : dir.x, close ? 0 : dir.z, dist > a.range + 0.8 ? u.spec.run : u.spec.walk * 1.3, 0.5);
  u.faceHero = dist < 6;
  return false;
}

/** Sans jeton : tenir le cercle, tourner autour du héros, feinter. */
function circle(u: FoeUnit, dist: number, time: number): void {
  const s = u.spec, beast = u.kind === 'fouisseur';
  if (u.orbitFor <= 0) { u.orbitFor = u.rand(1.8, 4.5); if (u.pack.ctx.rng() < 0.45) u.orbit = -u.orbit; }
  if (lured(u)) { u.faceHero = false; go(u, dir.x, dir.z, s.run, 0.9); return; }
  toHero(u, dist);
  if (!u.seesHero || dist > s.ring + 3) {
    // Les rôdeurs débordent par le côté dès que la voie est libre.
    const flank = u.seesHero && (u.kind === 'rodeur' || beast) && dist < 14 ? 0.55 * u.orbit : 0;
    go(u, dir.x - dir.z * flank, dir.z + dir.x * flank, s.run, 0.9);
    u.faceHero = false;
    return;
  }
  // Le cercle respire : chacun avance puis recule à son rythme, en menace.
  const ring = s.ring + Math.sin(time * 0.9 + u.id * 2.1) * (beast ? 0.4 : 0.55);
  const pull = Math.max(-1, Math.min(1, (dist - ring) * 0.9));
  const around = (beast ? 1 : 0.55) * u.orbit;
  go(u, dir.x * pull - dir.z * around, dir.z * pull + dir.x * around, beast ? s.run * 0.72 : dist > ring + 1.4 ? (s.walk + s.run) / 2 : s.walk, 1.5);
  u.faceHero = !beast;
}

function shoot(u: FoeUnit, dist: number): void {
  const s = u.spec;
  if (u.orbitFor <= 0) { u.orbitFor = u.rand(1.5, 3.5); u.orbit = u.pack.ctx.rng() < 0.5 ? -1 : 1; }
  if (lured(u)) { u.faceHero = false; go(u, dir.x, dir.z, s.run, 0.8); return; }
  toHero(u, dist);
  u.faceHero = u.seesHero;
  if (!u.seesHero || dist > 16) { u.faceHero = false; go(u, dir.x, dir.z, s.run, 0.8); }
  else if (dist < 10) { const side = 0.45 * u.orbit; u.faceHero = dist > 6; go(u, -dir.x - dir.z * side, -dir.z + dir.x * side, dist < 6 ? s.run : s.walk, 0.8); }
  else go(u, -dir.z * u.orbit * 0.45, dir.x * u.orbit * 0.45, s.walk, 1);
}

export function think(u: FoeUnit, dt: number, dist: number, time: number): void {
  if (isChief(u.kind)) phases(u);
  if (u.hark > 0) { u.wish.set(0, 0, 0); u.wishSpeed = 0; return; }
  u.orbitFor -= dt;
  const token = u.pack.tokens.has(u.id);
  if (token) u.engaged += dt;
  u.thinkIn -= dt;
  if (u.thinkIn > 0) return;
  // Pas d'IA espacé avec la distance.
  u.thinkIn = token ? 0.05 : dist < 9 ? 0.1 : dist < 20 ? 0.2 : 0.35;

  const { ctx } = u.pack, hero = ctx.player(), p = u.position;
  separate(u);
  if (u.state === 'rout') {
    if (u.warmed >= 0 || u.quits > 0) { u.wish.set(0, 0, 0); u.wishSpeed = 0; return; }
    ctx.level().steer(p, u.aim, dir);
    // Le pillard s'écarte de qui le serre, sans perdre sa porte de vue.
    if (u.bearer && dist < PREY.shy && dist > 0.01) { const k = PREY.veer * (1 - dist / PREY.shy) / dist; dir.x += (p.x - hero.position.x) * k; dir.z += (p.z - hero.position.z) * k; }
    go(u, dir.x, dir.z, u.circle === 1 ? u.spec.run * RING.run : u.mild ? (u.claims || u.circle || u.kneels ? u.spec.walk : u.scared ? u.spec.run : GUEST.walk) : u.spec.run * (u.bearer ? u.lope : 1.1), 0.4);
    return;
  }
  if (u.state === 'fear') {
    // Fuit à l'opposé, par la navigation pour ne pas se coller au mur.
    const k = 7 / (dist || 1);
    goal.set(p.x + (p.x - hero.position.x) * k, p.y, p.z + (p.z - hero.position.z) * k);
    ctx.level().resolve(goal, u.radius);
    if (distXZ(goal, p) > 1) ctx.level().steer(p, goal, dir); else dir.set(-dirSide(u, hero.position, 1), 0, dirSide(u, hero.position, 0));
    go(u, dir.x, dir.z, u.spec.run, 0.6);
    return;
  }
  if (!hero.alive) { u.drop(1); u.faceHero = true; go(u, 0, 0, u.spec.walk, 0.8); return; }

  eye.copy(p); eye.y += u.height * 0.8;
  const saw = u.seesHero;
  u.seesHero = dist < (u.kind === 'arbaletrier' && ctx.weather?.() === 'brume' ? FOG_SIGHT : 32) && ctx.level().lineOfSight(eye, hero.eye);
  if (!saw && u.seesHero && !u.alerted) { u.alerted = true; if (ctx.rng() < 0.5) ctx.bus.emit('foe:voice', { foe: u, what: 'alert' }); }

  if (token || (wantsToken(u, dist, inView(u, dist)) && u.pack.tokens.request(u.id))) { if (engage(u, dist) || u.pack.tokens.has(u.id)) return; }
  if (u.kind === 'arbaletrier') shoot(u, dist); else circle(u, dist, time);
}

/** Composante de la direction Sourd → héros, pour longer un mur quand la fuite est bloquée. */
function dirSide(u: FoeUnit, h: THREE.Vector3, axis: 0 | 1): number {
  const dx = h.x - u.position.x, dz = h.z - u.position.z, l = Math.hypot(dx, dz) || 1;
  return (axis === 0 ? dx : dz) / l * u.orbit;
}
