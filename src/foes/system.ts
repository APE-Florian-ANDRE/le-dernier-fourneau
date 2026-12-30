/** Population des Sourds : apparition, mise à jour, contacts, cadavres, déroute. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Ctx, EliteId, Foe, FoeKind, FoeSystem, GateId, Interactable, ModelId } from '../core/types';
import { damp, stream } from '../core/math';
import { modsOf } from '../core/mods';
import { HEARD, CLAIM, GUEST, PUPIL_AT, PACK, LANTERN, PREY, SPECS, YIELD } from './specs';
import { BodyPool } from './body';
import { Bolts } from './bolts';
import { Pools } from './pools';
import { ELITE, ELITE_IDS } from './elites';
import { Tokens, distXZ, type Pack } from './shared';
import { FoeUnit } from './unit';
import { advance } from './attacks';
import { think } from './brain';

const GATES: readonly GateId[] = ['col', 'galerie', 'corniche'];
/** Renforts appelés par le chef, au premier puis au second appel. */
const CALLED: readonly (readonly FoeKind[])[] = [['rodeur', 'piocheur', 'rodeur', 'piocheur'], ['piocheur', 'fouisseur', 'arbaletrier', 'fouisseur']];
const HERO_GAP = 0.5, MAX_ALIVE = 28;

export class Foes implements FoeSystem, Pack {
  /** Vivants seulement ; les morts passent dans `corpses` à l'image suivante. */
  readonly units: FoeUnit[] = [];
  readonly tokens = new Tokens();
  readonly bolts: Bolts; readonly pools: Pools;
  /** Ce qu'il reste du feu de veille, dit par `fire:heat`. */ embers = 1;
  private corpses: FoeUnit[] = [];
  private pool: BodyPool;
  private queue: { kind: FoeKind; in: number; hardness: number }[] = [];
  /** Ardents tombés, dont l'éclatement est annoncé au sol. */
  private fuses: { unit: FoeUnit; at: THREE.Vector3; left: number; force: number }[] = [];
  private frame = 0;
  /** Nuit gagnée : un ardent qui tombe ne couve plus. */
  private calm = false;
  private dazed = 0; private breath = 0;

  constructor(readonly ctx: Ctx) {
    this.pool = new BodyPool(ctx.assets, ctx.scene);
    this.bolts = new Bolts(ctx); this.pools = new Pools(ctx, this.units);
    ctx.bus.on('fire:heat', (e) => { this.embers = e.k; }); ctx.bus.on('hero:pour', (e) => { this.pools.spill(e.at.x, e.at.z); });
    ctx.bus.on('night:guest', (e) => { this.guest(e.hardness); }); ctx.bus.on('night:claim', (e) => { this.claim(e.kind, e.rank, e.arm); });
    ctx.bus.on('wave:end', () => { for (const u of this.units) if (u.alive && u.mild && !u.leaving && !u.dismissed) { u.dismissed = true; ctx.bus.emit('foe:spared', { foe: u }); } });
  }

  /** Rang du prochain Sourd, pour les tirages du défi du jour. */ private born = 0;
  /** Dureté du dernier entré : le porteur de l'arme prend celle de la nuit. */ private tier = 1;
  get list(): readonly Foe[] { return this.units; }
  aliveCount(): number {
    let n = 0;
    for (const u of this.units) if (u.alive && (!u.mild || u.quits > 0 || u.circle === 1)) n++;
    return n + this.queue.length;
  }

  /** `elite` : trait imposé, `true` pour un trait au sort ; sinon la chance de la nuit décide. Jamais le chef. */
  spawn(kind: FoeKind, at: THREE.Vector3, hardness = 1, elite?: EliteId | true): Foe {
    const mods = modsOf(this.ctx), rng = mods.seed ? stream(mods.seed, 2, this.born++) : this.ctx.rng;
    let trait: EliteId | null = null;
    if (!isChief(kind)) {
      if (typeof elite === 'string') trait = elite;
      else if (elite || (mods.eliteChance > 0 && rng() < mods.eliteChance)) trait = ELITE_IDS[Math.floor(rng() * ELITE_IDS.length)];
    }
    this.tier = hardness; const body = this.pool.take(kind);
    if (trait) body.dress(trait);
    const u = new FoeUnit(kind, at, hardness, body, this, trait);
    this.tokens.limit = (hardness < PACK.easyBelow ? PACK.attackersEasy : PACK.attackers) + mods.attackers;
    if (isChief(kind)) this.tokens.setBoss(u.id);
    // Les bêtes de sape sortent du sol.
    if (kind === 'fouisseur') { u.body.sink = 1.1; if (this.ctx.heard?.()) u.stagger(HEARD); }
    this.units.push(u);
    u.body.update(0, 0, u.position, u.heading, 0, false, false, true);
    this.ctx.bus.emit('foe:spawn', { foe: u });
    if (trait) this.ctx.bus.emit('elite:spawn', { foe: u, elite: trait });
    return u;
  }

  /** Un pillard entre par la porte la plus éloignée du héros, en gagne d'autres au plus long, puis sort par la dernière. Null sans porte. */
  prey(hardness: number): Foe | null {
    const gates = this.ctx.level().gates, all = GATES.flatMap((id) => gates[id] ?? []), from = this.farGate(); if (!from || all.length < 2) return null;
    const way: THREE.Vector3[] = []; let at = from;
    for (let i = 0; i < PREY.legs; i++) {
      let best = at, score = -1; for (const g of all) { const s = distXZ(g, at) * (way.includes(g) ? 0.5 : 1); if (g !== at && s > score) { score = s; best = g; } }
      way.push(best); at = best;
    }
    const u = this.runner(from, way, hardness * PREY.hp, PREY.span); this.ctx.bus.emit('foe:voice', { foe: u, what: 'alert' }); return u;
  }
  /** Jusqu'à `n` Sourds ordinaires repartent par la porte la plus proche, les plus loin du héros d'abord ; rend combien. Ceux qui frappent finissent leur coup. */
  trail(n: number): number {
    const hero = this.ctx.player().position, go = this.units.filter((u) => u.alive && !u.mild && !u.bearer && !u.tag && !u.elite && !isChief(u.kind) && u.state === 'move').sort((a, b) => distXZ(b.position, hero) - distXZ(a.position, hero)).slice(0, n);
    for (const u of go) { u.aim.copy(this.nearGate(u.position) ?? u.position); u.legs.length = 0; u.flee(); } return go.length;
  }
  dismiss(f: Foe): boolean { const u = this.units.find((x) => x === f); if (!u?.alive || u.mild || u.state === 'leap') return false; const gate = this.nearGate(u.position); if (!gate) return false; u.release(gate); return true; }
  /** Un pillard, son sac sur le dos, là ; il suit cette route et disparaît au bout. */
  runner(from: THREE.Vector3, way: readonly THREE.Vector3[], hardness: number, span: number, lope: number = PREY.pace, tag?: FoeUnit['tag']): FoeUnit {
    this.ctx.level().resolve(from, 0.5); const u = new FoeUnit('rodeur', from, hardness, this.pool.take('rodeur'), this);
    u.tag = tag; u.bolt(way, span, lope, !tag); u.heading = Math.atan2(way[0]!.x - from.x, way[0]!.z - from.z); this.units.push(u);
    u.body.update(0, 0, u.position, u.heading, 0, false, false, true); this.ctx.bus.emit('foe:spawn', { foe: u }); return u;
  }

  /** Un homme sans masque entre par la porte la plus éloignée, et marche jusqu'au feu. Null sans porte. */
  guest(hardness: number): Foe | null {
    const from = this.farGate(); if (!from) return null; const level = this.ctx.level(), fire = this.hearth()?.position ?? level.spawn.position;
    const at = this.beside(from, GUEST.near);
    const u = new FoeUnit('piocheur', from, hardness, this.pool.take('piocheur', GUEST.model), this); u.visit(at, fire); this.units.push(u);
    u.body.update(0, 0, u.position, u.heading, 0, false, false, true); this.ctx.bus.emit('foe:spawn', { foe: u }); return u;
  }

  /** Celui qui vient regarder : il entre par la porte la plus éloignée et se poste au bord de la place. Null sans porte. */
  pupil(hardness: number): FoeUnit | null {
    const from = this.farGate(); if (!from) return null; const at = this.lookout(from), u = new FoeUnit('rodeur', from, hardness, this.pool.take('rodeur'), this);
    u.tag = 'eleve'; u.pupil = true; u.visit(at, at); u.dismissed = true; this.units.push(u); u.body.update(0, 0, u.position, u.heading, 0, false, false, true); this.ctx.bus.emit('foe:spawn', { foe: u }); return u;
  }
  /** Une place à découvert pour qui se tient devant le feu, au plus près de cette porte. Le feu lui-même peut être dans un fourneau : on regarde depuis trois mètres. */
  private lookout(from: THREE.Vector3): THREE.Vector3 {
    const level = this.ctx.level(), fire = this.hearth()?.position ?? level.spawn.position, base = Math.atan2(from.x - fire.x, from.z - fire.z), eye = new THREE.Vector3(), head = new THREE.Vector3();
    for (let i = 0; i < 24; i++) {
      const a = base + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 12, x = fire.x + Math.sin(a) * PUPIL_AT, z = fire.z + Math.cos(a) * PUPIL_AT, at = new THREE.Vector3(x, fire.y, z); level.resolve(at, 0.9); eye.set(fire.x + Math.sin(a) * 3, 0, fire.z + Math.cos(a) * 3); eye.y = level.heightAt(eye.x, eye.z) + 1.7;
      if (Math.hypot(at.x - x, at.z - z) < 0.05 && level.lineOfSight(eye, head.set(x, level.heightAt(x, z) + 1.6, z))) return at;
    }
    return this.beside(from, PUPIL_AT);
  }
  /** Combien sont prêts à s'arrêter, à cette distance du héros. */ ready(near: number): number { const p = this.ctx.player().position; let n = 0; for (const u of this.units) if (u.idle && distXZ(u.position, p) < near) n++; return n; }
  /** Le fond de la montagne, par la porte la plus éloignée du héros. */ mouth(): THREE.Vector3 | null { return this.farGate(); }
  /** Tous ceux qui le peuvent s'arrêtent et écoutent. */ harken(time: number): void { const at = this.farGate(); if (at) for (const u of this.units) u.harken(time, at); }
  /** Ils reprennent. */ rouse(): void { for (const u of this.units) u.rouse(); }
  /** Il repart ; `hurry` : en courant. */
  excuse(u: FoeUnit, hurry: boolean): void { u.tag = undefined; u.scared = hurry; u.part(this.nearGate(u.position) ?? u.position); }

  /** Le dernier debout s'arrête, s'il est de ceux qui peuvent et que le héros le voit venir. */
  yieldLast(): Foe | null {
    const hero = this.ctx.player(); if (this.queue.length || !hero.alive) return null;
    for (const u of this.units) {
      if (!u.alive || u.mild) continue;
      const d = distXZ(u.position, hero.position); if (u.elite || u.bearer || u.claims || u.polite || u.tag === 'presse' || u.state !== 'move' || !u.seesHero || !YIELD.kinds.includes(u.kind) || d < YIELD.near || d > YIELD.far) return null;
      u.yieldTo(); this.ctx.bus.emit('foe:yield', { foe: u, state: 'pose' }); return u;
    }
    return null;
  }

  /** Celui qui a fait tomber le héros entre par la porte la plus éloignée, et l'attend à découvert, à quelques pas du feu. Null sans porte. */
  claim(kind: FoeKind, rank: 1 | 2 | 3, arm: ModelId): Foe | null {
    const from = this.farGate(); if (!from) return null; const u = new FoeUnit(kind, from, this.tier, this.pool.take(kind), this);
    u.stake(this.beside(from, CLAIM.near), arm, CLAIM.hp[rank] * Math.max(1, CLAIM.least / SPECS[kind].hp)); this.units.push(u);
    u.body.update(0, 0, u.position, u.heading, 0, false, false, true); this.ctx.bus.emit('foe:spawn', { foe: u }); return u;
  }
  /** Point à tant de mètres du feu, du côté de cette porte : personne n'a à faire le tour des flammes. */
  private beside(from: THREE.Vector3, near: number): THREE.Vector3 {
    const level = this.ctx.level(), fire = this.hearth()?.position ?? level.spawn.position, d = Math.hypot(from.x - fire.x, from.z - fire.z) || 1;
    const at = new THREE.Vector3(fire.x + (from.x - fire.x) / d * near, fire.y, fire.z + (from.z - fire.z) / d * near); level.resolve(at, 0.4); return at;
  }

  near(p: THREE.Vector3, r: number): Foe[] {
    const out: Foe[] = [];
    for (const u of this.units) if (u.alive && distXZ(u.position, p) <= r + u.radius) out.push(u);
    return out;
  }

  call(boss: FoeUnit, count: number): void {
    const kinds = CALLED[Math.min(CALLED.length, Math.max(1, boss.calls)) - 1];
    const room = Math.min(count, MAX_ALIVE - this.aliveCount());
    for (let i = 0; i < room; i++) this.queue.push({ kind: kinds[i % kinds.length], in: 0.8 + i * 0.5, hardness: boss.hardness });
  }

  hearth(): Interactable | null { const l = this.ctx.level().interactables; for (let i = 0; i < l.length; i++) if (l[i]!.id === 'feu') return l[i]!; return null; }

  lit(u: FoeUnit): boolean {
    if (u.kind === 'lanterne' || isChief(u.kind)) return false;
    for (const o of this.units) if (o.burning && distXZ(o.position, u.position) <= LANTERN.reach) return true;
    return false;
  }
  led(u: FoeUnit): boolean {
    for (const o of this.units) if (o.elite === 'meneur' && o !== u && o.alive && distXZ(o.position, u.position) <= ELITE.lead) return true;
    return false;
  }

  ignite(u: FoeUnit): void {
    if (this.calm) return;
    const at = u.position.clone();
    u.body.heat = 1;
    this.fuses.push({ unit: u, at, left: ELITE.fuse, force: u.damageK });
    this.ctx.bus.emit('telegraph', { shape: 'circle', at: at.clone(), radius: ELITE.burst, time: ELITE.fuse, ownerId: u.id });
  }
  private fuseStep(dt: number): void {
    // À rebours : un ardent pris dans l'éclat s'ajoute en fin de liste, avec son propre délai.
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i];
      // L'éclat précédent a pu achever Vorgar : tout vient de s'éteindre.
      if (!f) return;
      if ((f.left -= dt) > 0) continue;
      this.fuses.splice(i, 1);
      this.burst(f.unit, f.at, f.force);
    }
  }
  private burst(u: FoeUnit, at: THREE.Vector3, force: number): void {
    u.body.heat = 0;
    this.ctx.bus.emit('elite:burst', { at: at.clone(), radius: ELITE.burst });
    const hero = this.ctx.player();
    if (hero.alive && distXZ(hero.position, at) <= ELITE.burst && Math.abs(hero.position.y - at.y) < 2)
      hero.receiveHit({ amount: ELITE.burstHero * force, dir: 'up', kind: 'area', from: at.clone(), sourceId: u.id, unblockable: true });
    for (const o of this.near(at, ELITE.burst)) {
      const push = o.position.clone().sub(at).setY(0), point = o.position.clone();
      if (push.lengthSq() > 1e-6) push.setLength(4);
      point.y += o.height * 0.6;
      o.takeHit({ amount: ELITE.burstFoes, dir: 'up', kind: 'area', point, push, source: 'arsenal', stagger: 0.6 });
    }
  }
  /** Fin de combat : ce qui couvait s'éteint sans blesser personne. */
  private douse(): void {
    for (const f of this.fuses) { f.unit.body.heat = 0; this.ctx.bus.emit('telegraph:cancel', { ownerId: f.unit.id }); }
    this.fuses.length = 0;
  }

  /** Souffle coupé : ni coup ni garde, pas lourds. La caméra reste libre. */
  daze(seconds: number): void {
    const hero = this.ctx.player();
    if (!hero.alive) return;
    if (this.dazed <= 0) this.breath = hero.stamina;
    this.dazed = Math.max(this.dazed, seconds);
  }
  private dazeStep(dt: number): void {
    if (this.dazed <= 0) return;
    const hero = this.ctx.player();
    // Tombé, il ne garde rien : relevé, il respire.
    this.dazed = hero.alive ? this.dazed - dt : 0;
    const over = this.dazed <= 0;
    // Le héros lâche garde et gestes en attente quand `exhausted` passe à vrai, et l'annonce lui-même.
    Reflect.set(hero, 'stamina', over ? Math.max(30, this.breath * 0.6) : 0);
    Reflect.set(hero, 'exhausted', !over);
    const k = Math.exp(-5 * dt);
    hero.velocity.x *= k; hero.velocity.z *= k;
  }

  /** Porte la plus éloignée du héros, avec un peu d'aléa ; null si le niveau n'en a pas. */
  private farGate(): THREE.Vector3 | null {
    const gates = this.ctx.level().gates, h = this.ctx.player().position;
    let best: THREE.Vector3 | null = null, score = -1;
    for (const id of GATES) for (const p of gates[id] ?? []) {
      const s = distXZ(p, h) + this.ctx.rng() * 9;
      if (s > score) { score = s; best = p; }
    }
    return best;
  }
  private nearGate(from: THREE.Vector3): THREE.Vector3 | null {
    const gates = this.ctx.level().gates;
    let best: THREE.Vector3 | null = null, score = Infinity;
    for (const id of GATES) for (const p of gates[id] ?? []) { const d = distXZ(p, from); if (d < score) { score = d; best = p; } }
    return best;
  }

  /** Combat gagné : renforts annulés, carreaux ôtés du vol, ardents éteints. */
  hush(): void {
    this.calm = true;
    this.queue.length = 0;
    this.douse(); this.bolts.clear(); this.pools.quench();
  }

  /** `but` : celui-là reste. */
  rout(but?: Foe): void {
    this.hush();
    for (const u of this.units) {
      if (!u.alive || u === but) continue;
      u.aim.copy(this.nearGate(u.position) ?? u.position); u.legs.length = 0; if (u.mild) { u.warmed = -1; u.leaving = true; u.t = 0; }
      // flee() n'écrit pas aim : la destination tient jusqu'à la sortie.
      u.flee();
    }
  }

  clear(): void {
    this.born = 0; this.tier = 1;
    this.calm = false; this.queue.length = 0;
    this.douse();
    for (const u of this.units) { if (u.alive && u.attack) this.ctx.bus.emit('telegraph:cancel', { ownerId: u.id }); u.alive = false; this.pool.give(u.body); }
    for (const u of this.corpses) this.pool.give(u.body);
    this.units.length = this.corpses.length = 0;
    this.tokens.clear(); this.bolts.clear(); this.pools.clear(); this.embers = 1;
    if (this.dazed > 0) { this.dazed = 1e-6; this.dazeStep(1); }
  }

  /** Rend aussi les corps en réserve, avant que leurs modèles soient libérés. */
  release(): void { this.clear(); this.drain(); }
  /** Seulement ceux en réserve : personne ne disparaît du terrain. */
  drain(): void { this.pool.drain(); this.pools.dispose(); }

  update(dt: number, time: number): void {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1);
    this.frame++;
    this.tokens.update(dt);
    this.callStep(dt);
    this.sweep();
    const hero = this.ctx.player();
    // Longueur figée : un Sourd apparu pendant la boucle attend l'image suivante.
    for (let i = 0, n = this.units.length; i < n; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      const dist = distXZ(u.position, hero.position);
      if (u.state === 'move' || u.state === 'fear' || u.state === 'rout') think(u, dt, dist, time);
      else if (u.state === 'windup' || u.state === 'leap' || u.state === 'recover') advance(u, dt);
      if (u.body.sink > 0 && u.alive) u.body.sink = u.body.sink < 0.01 ? 0 : damp(u.body.sink, 0, 4, dt);
      u.step(dt, time, dist, this.mixNow(u, dist));
      if (u.state === 'rout') this.routStep(u, dist, dt); else this.unstick(u, dt, dist);
    }
    this.contacts();
    for (const u of this.corpses) { const d = distXZ(u.position, hero.position); u.step(dt, time, d, u.t < 2 && this.mixNow(u, d)); }
    this.bolts.update(dt); this.pools.update(dt);
    if (this.fuses.length) this.fuseStep(dt);
    this.dazeStep(dt);
  }

  /** Mixer à chaque image de près ou pendant un coup, une image sur deux ou trois au loin. */
  private mixNow(u: FoeUnit, dist: number): boolean {
    if (dist < 13 || u.state === 'windup' || u.state === 'leap') return true;
    return (this.frame + u.id) % (dist < 24 ? 2 : 3) === 0;
  }

  private callStep(dt: number): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      if ((q.in -= dt) > 0) continue;
      this.queue.splice(i, 1);
      const at = this.farGate();
      if (at) this.spawn(q.kind, at, q.hardness);
    }
  }

  /** Range les morts et rend les corps au stock. */
  private sweep(): void {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.alive) continue;
      this.units.splice(i, 1);
      this.tokens.release(u.id);
      // Les renforts encore en route n'ont plus de cloche à suivre.
      if (isChief(u.kind)) { this.tokens.setBoss(-1); this.queue.length = 0; }
      if (u.gone) this.pool.give(u.body); else this.corpses.push(u);
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      if (!this.corpses[i].gone) continue;
      this.pool.give(this.corpses[i].body);
      this.corpses.splice(i, 1);
    }
    for (let i = 0, extra = this.corpses.length - PACK.corpseMax; i < extra; i++) this.corpses[i].span = Math.min(this.corpses[i].span, this.corpses[i].t);
  }

  private routStep(u: FoeUnit, dist: number, dt: number): void {
    if (u.quits > 0) { if ((u.quits -= dt) <= 0) { if (u.kneels) { u.settle(this.nearGate(u.position) ?? u.position); return; } u.part(this.nearGate(u.position) ?? u.position); this.ctx.bus.emit('foe:yield', { foe: u, state: 'parti' }); } return; }
    if (u.mild && !u.leaving) {
      if (u.warmed < 0) { if (distXZ(u.position, u.aim) < 0.7 || u.t >= u.span) { u.warmed = 0; u.thinkIn = 0; } return; }
      if ((u.warmed += dt) >= GUEST.warm && u.dismissed && !u.pupil) u.part(this.nearGate(u.position) ?? u.position); return;
    }
    const out = distXZ(u.position, u.aim) < 1.6;
    if (out && u.legs.length) { u.aim.copy(u.legs.shift()!); u.thinkIn = 0; return; }
    if (!out && u.t < u.span && !(!u.bearer && !u.mild && u.t > 3 && dist > 30)) return;
    u.alive = false; u.gone = true;
    if (u.bearer) this.ctx.bus.emit('foe:escape', { foe: u });
  }

  /** Immobile ou injoignable loin du héros : ressort par une porte. Jamais sous ses yeux. */
  private unstick(u: FoeUnit, dt: number, dist: number): void {
    const moved = distXZ(u.position, u.anchor);
    const close = dist < u.spec.ring + 3.5 || (u.kind === 'arbaletrier' && u.seesHero && dist < 18);
    if (moved > 1.6 || close || u.busy || !this.ctx.player().alive) { u.anchor.copy(u.position); u.stuck = 0; return; }
    u.stuck += dt;
    if (u.stuck < PACK.stuckAfter) return;
    if (u.seesHero && dist < 12) { u.orbit = -u.orbit; u.stuck = PACK.stuckAfter - 2; return; }
    const at = this.farGate();
    if (at) { u.drop(); u.place(at); u.thinkIn = 0; } else u.stuck = 0;
  }

  /** Corps solides : ni superposés entre eux, ni dans le héros. */
  private contacts(): void {
    const L = this.units, h = this.ctx.player().position;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (!a.alive || a.state === 'leap') continue;
      const hx = a.position.x - h.x, hz = a.position.z - h.z, hr = a.radius + HERO_GAP, hd = Math.hypot(hx, hz);
      if (hd < hr && hd > 1e-3 && Math.abs(a.position.y - h.y) < 2) { a.position.x += hx / hd * (hr - hd) * 0.5; a.position.z += hz / hd * (hr - hd) * 0.5; }
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (!b.alive || b.state === 'leap') continue;
        const r = a.radius + b.radius, dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2), nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
        const over = (r - d) * 0.4, ma = a.spec.mass, mb = b.spec.mass, k = over / (ma + mb);
        a.position.x -= nx * k * mb; a.position.z -= nz * k * mb;
        b.position.x += nx * k * ma; b.position.z += nz * k * ma;
      }
    }
  }
}
