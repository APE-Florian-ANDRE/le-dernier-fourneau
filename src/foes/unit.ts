/** Un Sourd : état, dégâts, réactions, mort. L'intention vient de brain.ts, les coups d'attacks.ts. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { BellRule, AttackKind, Dir, EliteId, Foe, FoeClip, FoeKind, HeroStats, ModelId, OutgoingHit } from '../core/types';
import { damp } from '../core/math';
import { modsOf } from '../core/mods';
import { wary } from '../core/wary';
import { EXECUTE } from '../player/tuning';
import { PACK, SPECS, BOSS, KNEEL, SMELTER, DOOR, DETOUR, GUEST, LANTERN, SALUTE, YIELD, type AttackSpec, type FoeSpec } from './specs';
import type { FoeBody } from './body';
import { ELITE, LOOK } from './elites';
import { wrap, type Pack } from './shared';

export type State = 'move' | 'windup' | 'leap' | 'recover' | 'flinch' | 'stagger' | 'fear' | 'rout' | 'dead';
const ZERO = new THREE.Vector3();
let nextId = 1;

export class FoeUnit implements Foe {
  readonly id = nextId++;
  readonly position = new THREE.Vector3();
  readonly spec: FoeSpec;
  readonly radius: number; readonly height: number; maxHp: number;
  hp: number; alive = true;

  state: State = 'move'; get arming(): boolean { return this.state === 'windup'; }
  /** Temps passé dans l'état et durée prévue. */
  t = 0; span = 0;
  /** Cap : avant = (sin, 0, cos). */
  heading = 0;
  readonly vel = new THREE.Vector3();
  readonly knock = new THREE.Vector3();
  /** Traîné par une chaîne : où, et temps qu'il reste pour y être. */ private readonly tug = { x: 0, z: 0, left: 0 };
  /** Intention de déplacement (XZ normalisé) et allure, écrites par le cerveau. */
  readonly wish = new THREE.Vector3();
  wishSpeed = 0; faceHero = true;

  /* cerveau */
  thinkIn = 0; rest = 0; engaged = 0; orbit = 1; orbitFor = 0; seesHero = false; alerted = false; next: AttackSpec | null = null;
  /** Longueur libre d'un couloir de fonte. */ flow = 0;
  /* attaque en cours */
  attack: AttackSpec | null = null; attackDir: Dir = 'left'; combo = 0; struck = false;
  /** Ce bond a déjà frôlé un héros en pleine esquive. Distinct de `struck` : il peut encore toucher. */
  grazed = false;
  readonly aim = new THREE.Vector3(); readonly leapFrom = new THREE.Vector3();
  /* afflictions */
  burn = 0; private burnTick = 0; private poiseLeft: number; private steady = 0;
  /* chef */
  phase = 0; ringIn = 6; bellIn = Infinity; calls = 0; pendingBell = false; bellDamage = 0; chargeIn = 3;
  /** Fondeuse : versées qui lui restent, et secondes depuis que sa poche est vide. */ metal: number = SMELTER.metal[0]; parched = 0;
  /** Ouverture en cours : les coups portent davantage. */
  open = false; private staggerIn = 0; private fallen = false;
  /* blocage */
  stuck = 0; readonly anchor = new THREE.Vector3();
  gone = false; private groundY = 0;
  /** Chef et élites se redressent en courant : simple habillage de la course, ni l'état ni les délais n'en savent rien. */
  private arriving: boolean;
  /** Règles de la nuit et trait d'élite, figés à l'apparition : allure, durée des annonces, force. */
  readonly pace: number; readonly windupK: number; private readonly might: number;
  /** Pillard : il ne se bat pas, il traverse les lieux de porte en porte, puis s'en va. */ bearer = false; /** Allure du pillard, en part de sa course. */ lope = 1; /** Portes qu'il lui reste à gagner après celle-ci. */ readonly legs: THREE.Vector3[] = [];
  /** Il porte l'arme du héros : il attend debout, et ne se bat que défié. */ claims = false;
  /** Il casse ce qu'il a devant lui, sans regarder personne. */ toil = false; /** Secondes à piétiner près du but. */ balk = 0;
  /** Ce qu'un seul coup peut lui prendre, au plus. */ most = Infinity;
  /** Désigné par un imprévu. */ tag?: 'jumeau' | 'presse' | 'temoin' | 'duel' | 'geolier' | 'eleve' | 'cloche';
  /** Rangé autour d'un combat seul à seul, puis congédié. */ circle: 0 | 1 | 2 = 0; /** Il attend que le héros frappe le premier. */ polite = false;
  /** Il a reconnu le héros : il ne se bat plus. */ yielded = false; /** Il s'est assis, et ne se relève pas. */ seated = false; /** Secondes qu'il lui reste à attendre un geste. */ quits = 0;
  /** Il peut plier le genou au lieu de tomber. */ pledge = false; /** Il l'a plié, et ne se bat plus. */ kneels = false; /** Il sonne pour les siens, puis se couche. */ tolls = false;
  /** L'homme sans masque : il va au feu, s'y chauffe, et s'en va. */ mild = false; /** Secondes passées devant le feu ; -1 tant qu'il n'y est pas. */ warmed = -1; /** La vague est finie : il peut partir. */ dismissed = false; private readonly fire = new THREE.Vector3();
  /** La plaque du cuirassé tient encore. */
  plated: boolean;

  constructor(readonly kind: FoeKind, at: THREE.Vector3, readonly hardness: number, readonly body: FoeBody, readonly pack: Pack, readonly elite: EliteId | null = null) {
    this.spec = SPECS[kind];
    const m = modsOf(pack.ctx), mad = elite === 'enrage';
    this.radius = this.spec.radius; this.height = this.spec.height * (elite ? LOOK[elite].size : 1);
    this.maxHp = this.hp = Math.round(this.spec.hp * hardness * m.foeHp * (elite ? ELITE.hp : 1));
    this.pace = m.foeSpeed * (mad ? ELITE.pace : 1); this.might = m.foeDamage;
    this.windupK = mad ? Math.max(Math.min(ELITE.floor, m.windup), m.windup * ELITE.windup) : m.windup;
    this.plated = elite === 'cuirasse'; this.arriving = elite !== null || isChief(kind);
    this.poiseLeft = this.spec.poise * hardness;
    const rng = pack.ctx.rng;
    this.rest = 0.4 + rng() * 1.4;
    this.orbit = rng() < 0.5 ? -1 : 1;
    this.thinkIn = rng() * 0.2;
    this.place(at);
    const h = pack.ctx.player().position;
    this.heading = Math.atan2(h.x - at.x, h.z - at.z);
  }

  get damageK(): number { return (1 + (this.hardness - 1) * 0.6) * this.might * (this.pack.led(this) ? ELITE.might : 1) * (this.scar?.hurts ?? 1); }
  /** La cicatrice du héros, quand elle vient de cette sorte de Sourds. */
  private get scar(): HeroStats['scar'] { const s = this.pack.ctx.stats().scar; return s?.kind === this.kind ? s : undefined; }
  get finishable(): boolean { return this.state === 'stagger' && this.hp < this.maxHp * 0.35 && this.alive && !isChief(this.kind); }
  /** Porte-lanterne : temps avant que sa lampe se rallume. */ private dark = 0;
  /** Sa lampe éclaire les siens. */
  get burning(): boolean { return this.kind === 'lanterne' && this.alive && this.dark <= 0 && this.state !== 'rout'; }
  /** Sa porte était noire : il a fait le tour, et il se hâte. */ hurried = false;
  /** Pressé par une lampe ; relevé une fois par image. */ private pressed = false;
  get haste(): number { return this.pace * (this.hurried ? DETOUR : this.pressed ? LANTERN.pace : 1); }
  get busy(): boolean { return this.state !== 'move'; }

  place(at: THREE.Vector3): void {
    this.position.copy(at);
    this.position.y = this.groundY = this.pack.ctx.level().heightAt(at.x, at.z);
    this.anchor.copy(this.position); this.stuck = 0;
    this.vel.set(0, 0, 0); this.knock.set(0, 0, 0);
  }

  enter(s: State, span: number): void { this.state = s; this.t = 0; this.span = span; }
  rand(a: number, b: number): number { return a + (b - a) * this.pack.ctx.rng(); }

  /** Interrompt l'attaque et rend le jeton. */
  drop(rest = 0): void {
    if (this.attack && (this.state === 'windup' || this.state === 'leap')) this.pack.ctx.bus.emit('telegraph:cancel', { ownerId: this.id });
    this.attack = null; this.next = null; this.combo = 0; this.engaged = 0;
    this.body.spin = 0;
    this.pack.tokens.release(this.id);
    this.rest = Math.max(this.rest, rest);
  }

  /** Le chef est à découvert jusqu'à la fin de l'état en cours. */
  expose(time: number, why: 'parry' | 'bell' | 'ladle' | 'miss' | 'slam'): void {
    if (!isChief(this.kind)) return;
    this.open = true;
    this.pack.ctx.bus.emit('boss:open', { foe: this, time, why });
  }
  /** Parade ou bourrade (et, dans takeHit, riposte, trait au visage ou coup lourd) : brise la cuirasse, et ébranle plus longtemps un enragé. */
  stagger(seconds: number): void {
    if (!this.alive || this.state === 'rout') return;
    this.crack(this.position);
    this.reel(this.elite === 'enrage' ? seconds * ELITE.frail : seconds, 'parry');
  }
  /** La chaîne l'emporte : les lourds ne font que la moitié du chemin, le chef ne bouge pas. */
  haul(x: number, z: number, seconds: number): boolean {
    if (!this.alive || this.state === 'rout' || this.state === 'leap' || isChief(this.kind)) return false;
    const k = this.kind === 'enclume' ? 0.5 : 1, p = this.position;
    this.tug.x = p.x + (x - p.x) * k; this.tug.z = p.z + (z - p.z) * k; this.tug.left = seconds;
    this.knock.set(0, 0, 0);
    return true;
  }
  private reel(seconds: number, why: 'parry' | 'bell' | 'ladle' | 'slam'): void {
    if (!this.alive || this.state === 'rout') return;
    if (seconds <= 0) return;
    if (this.kind === 'lanterne') this.dark = LANTERN.out;
    const s = Math.max(seconds * this.spec.staggerK, this.kind === 'bouclier' ? DOOR.open : 0);
    if (s <= 0) return;
    if (this.state === 'stagger') { this.span = Math.max(this.span, this.t + s); return; }
    this.drop(0.5);
    this.enter('stagger', s);
    this.poiseLeft = this.spec.poise * this.hardness;
    this.body.act('Stagger', Math.max(0.6, s));
    this.expose(s, why);
  }

  /** Fondeuse : sa poche contient `n` versées. Vide, son métal s'éteint à vue d'œil. */
  fill(n: number): void { this.metal = n; this.parched = 0; }
  /** Elle doit retourner au feu : poche vide, ou appel à lancer. */
  get thirsty(): boolean { return this.kind === 'fondeuse' && (this.metal <= 0 || this.pendingBell); }

  /** La plaque saute : bruit de métal, et le Sourd redevient vulnérable de face. */
  private crack(point: THREE.Vector3): void {
    if (!this.plated) return;
    this.plated = false; this.body.bare();
    const p = point.clone();
    if (point === this.position) p.y += this.height * 0.7;
    this.pack.ctx.bus.emit('world:clang', { point: p, surface: 'metal' });
  }
  /** Coup reçu de face : la poussée s'oppose au regard. */
  private faced(push: THREE.Vector3): boolean { return push.x * Math.sin(this.heading) + push.z * Math.cos(this.heading) < -0.3 * Math.hypot(push.x, push.z); }

  /** La porte de fonte est entre lui et le coup. Elle s'écarte quand il chancelle ou fuit, et quand il la lève pour l'abattre. */
  get closed(): boolean {
    return this.kind === 'bouclier' && this.alive && (this.state === 'move' || ((this.state === 'windup' || this.state === 'recover') && this.attack?.shape !== 'slam'));
  }
  /** Rien ne passe de face, sauf un trait au visage, une riposte, le feu et les explosions. Seul un grand geste (marteau de compétence, chaîne) l'ouvre aussi. */
  private wards(h: OutgoingHit): boolean { return h.amount > 0 && !h.crit && h.kind !== 'area' && h.kind !== 'slam' && this.closed && this.faced(h.push); }

  private flinch(heavy: boolean): void {
    if (this.state === 'stagger' || this.state === 'rout' || this.state === 'leap') return;
    this.drop(0.35);
    this.enter('flinch', heavy ? 0.52 : 0.36);
    this.body.act('Hit', heavy ? 0.62 : 0.44, 0.03);
  }

  takeHit(h: OutgoingHit): number {
    if (!this.alive || ((this.mild || this.tag || this.hark > 0) && h.source !== 'hero') || (this.kneels ? this.tolls || this.quits > KNEEL.wait - KNEEL.grace : this.quits > YIELD.wait - YIELD.grace)) return 0;
    if (this.circle && this.tag !== 'duel') { if (this.circle === 1 && h.source === 'hero' && h.amount > 0) this.pack.ctx.bus.emit('circle:touch', { foe: this, kind: h.kind }); return 0; }
    if (this.polite) { if (h.source !== 'hero') return 0; if (h.amount > 0) { this.polite = false; this.rest = SALUTE.rest; } }
    if (this.mild && (this.claims || (this.circle && h.amount > 0))) this.answer();
    if (this.wards(h)) {
      const k = DOOR.firm / this.spec.mass; this.knock.x += h.push.x * k; this.knock.z += h.push.z * k;
      this.jolt(h.push, 1.6, 0);
      this.pack.ctx.bus.emit('world:clang', { point: h.point, surface: 'metal' });
      return 0;
    }
    if (this.plated && h.source === 'hero' && (h.crit || h.stagger || h.kind === 'heavy' || h.kind === 'slam')) this.crack(h.point);
    const shut = this.plated && this.state !== 'stagger' && this.faced(h.push), led = this.pack.led(this);
    const dealt = Math.min(this.hp, this.most, Math.max(0, h.amount) * (h.source === 'hero' ? (this.scar?.deals ?? 1) * (h.kind === 'heavy' ? wary(this.pack.ctx.stats().wary, 'lourd') : 1) : 1) * (this.open ? BOSS.openDamage : 1) * (shut ? ELITE.plate : 1));
    this.hp -= dealt;
    const bows = this.bows(), killed = this.hp <= 0.001;
    const m = this.spec.mass;
    // Le coup fatal emporte le corps.
    const carry = (killed && h.source === 'hero' ? 1.7 : 1) / m * (led && !killed ? ELITE.firm : 1);
    this.knock.x += h.push.x * carry; this.knock.z += h.push.z * carry;
    const kl = Math.hypot(this.knock.x, this.knock.z);
    if (kl > 10) { this.knock.x *= 10 / kl; this.knock.z *= 10 / kl; }
    const turned = h.source !== 'hero' || h.kind === 'thrust' || h.kind === 'arrow' ? 0 : h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : 0;
    this.jolt(h.push, Math.min(6.5, 2.6 + dealt * 0.11) / Math.sqrt(m), turned);

    const bus = this.pack.ctx.bus;
    bus.emit('foe:hit', { foe: this, amount: dealt, point: h.point, push: h.push, dir: h.dir, kind: h.kind, crit: (h.crit ?? false) || (this.open && h.source === 'hero'), killed, source: h.source });
    if (killed) { this.die(h.point, h); return dealt; }
    if (bows) { this.kneel(); return dealt; }
    if (h.burn && !this.mild && !this.tag) this.burn = Math.max(this.burn, h.burn);
    const vat = this.attack?.shape === 'draw';
    if ((vat || this.attack?.shape === 'bell') && this.state === 'windup') {
      const need = (vat ? SMELTER.spill : BOSS.bellBreak) * this.hardness;
      this.bellDamage += dealt * (h.source === 'hero' ? 1 : BOSS.bellArsenal);
      bus.emit('boss:bell', { foe: this, k: Math.min(1, this.bellDamage / need), left: this.span - this.t });
      if (this.bellDamage >= need) { if (vat) this.fill(SMELTER.dregs); this.reel((vat ? SMELTER.stagger : BOSS.bellBreakStagger) / this.spec.staggerK, vat ? 'ladle' : 'bell'); return dealt; }
    }
    if (isChief(this.kind)) {
      // Sinon chaque coup lourd et chaque trait l'arrêteraient : il ne jouerait jamais.
      if (h.stagger && h.kind === 'slam' && h.source === 'hero' && this.staggerIn <= 0) { this.staggerIn = BOSS.staggerEvery; this.reel(Math.max(1.2, h.stagger), 'slam'); }
    } else if (h.stagger) this.reel(h.stagger, 'parry');
    if (h.fear && this.spec.fearK > 0) this.scare(h.fear * this.spec.fearK);
    if (!h.stagger && !h.fear) this.absorb(led ? dealt * ELITE.firm : dealt, h.kind, h.source === 'hero');
    if (this.pack.ctx.rng() < 0.45) bus.emit('foe:voice', { foe: this, what: 'pain' });
    return dealt;
  }

  /** Équilibre : les lourds encaissent plusieurs coups avant de plier. */
  private absorb(dealt: number, kind: AttackKind, hero: boolean): void {
    // L'arsenal automatique ne doit pas figer un Sourd en boucle.
    if (!hero && this.steady > 0) return;
    this.poiseLeft -= dealt * (kind === 'heavy' || kind === 'slam' ? 1.5 : 1);
    if (this.poiseLeft > 0) return;
    this.poiseLeft = this.spec.poise * this.hardness;
    this.steady = 1.8;
    this.flinch(kind === 'heavy' || kind === 'slam');
  }

  private scare(s: number): void {
    if (this.state === 'stagger' || this.state === 'rout') return;
    this.drop(0.8);
    this.enter('fear', s);
    this.wishSpeed = this.spec.run; this.thinkIn = 0;
  }

  private jolt(push: THREE.Vector3, power: number, twist: number): void {
    const l = Math.hypot(push.x, push.z);
    if (l < 1e-4) return;
    const c = Math.cos(this.heading), s = Math.sin(this.heading), x = push.x / l, z = push.z / l;
    this.body.recoil(x * c - z * s, x * s + z * c, power, twist);
  }

  /** Chute selon le côté et le poids du coup fatal ; sans aléa. */
  private fall(h?: OutgoingHit): void {
    const f = this.spec.falls, b = this.body;
    if (this.kneels) { b.die('Death', 0.35, 0, KNEEL.fall); return; }
    if (!h) { b.die(this.id % 2 ? f.front : f.left); return; }
    if (h.source === 'hero' && h.amount >= this.maxHp * EXECUTE.overkill && b.clipLength('Executed')) { b.die('Executed', 0.1); return; }
    const ahead = h.push.x * Math.sin(this.heading) + h.push.z * Math.cos(this.heading), heavy = h.kind === 'heavy' || h.kind === 'slam';
    // « right » : la lame file vers la droite du héros, donc vers la gauche du Sourd qui lui fait face.
    const side = h.source === 'hero' && h.kind !== 'thrust' && h.kind !== 'arrow' && (h.dir === 'left' || h.dir === 'right');
    let name: FoeClip = heavy ? f.heavy : f.front, turn = 0;
    if (ahead > 0.3 * Math.hypot(h.push.x, h.push.z)) name = f.back;
    else if (side && h.dir === 'right') name = f.left;
    else if (side) { name = f.right; turn = f.spin; }
    b.die(name, 0.06, turn);
  }

  private die(point: THREE.Vector3, h?: OutgoingHit): void {
    const fled = this.state === 'rout';
    if (this.kneels && !this.tolls) this.tell('abattu');
    this.hp = 0; this.alive = false;
    this.drop();
    this.open = false;
    this.enter('dead', isChief(this.kind) ? BOSS.corpse : PACK.corpseTime);
    this.burn = Math.min(this.burn, 1.2);
    this.fall(h);
    this.body.pose(0, 0, 'up');
    this.pack.ctx.bus.emit('foe:death', { foe: this, point });
    if (this.elite === 'ardent' && !fled) this.pack.ignite(this);
  }

  /** Déroute : court vers `aim` puis disparaît. */
  flee(): void {
    if (!this.alive || this.state === 'rout') return;
    this.drop(); this.enter('rout', 9); this.thinkIn = 0;
  }

  /** Le charge d'un sac et le lance vers la première de ces portes. */
  bolt(way: readonly THREE.Vector3[], span: number, lope: number, sack = true): void {
    this.drop(); this.bearer = true; this.lope = lope; if (sack) this.body.carry(true); this.legs.push(...way.slice(1)); this.aim.copy(way[0]!);
    this.enter('rout', span); this.thinkIn = 0; this.arriving = false;
  }

  /** Entre les mains vides : `at`, sa place devant le feu. */
  visit(at: THREE.Vector3, fire: THREE.Vector3): void { this.mild = true; this.aim.copy(at); this.fire.copy(fire); this.enter('rout', GUEST.span); this.thinkIn = 0; this.arriving = false; }
  /** Il est à sa place, et il regarde. */ get standing(): boolean { return this.alive && this.warmed >= 0 && !this.leaving; }
  /** Secondes à écouter la montagne, sans se battre. */ hark = 0; private harkAt = 0; /** Venu regarder, sans se battre. */ pupil = false; /** Il repart en courant. */ scared = false;
  /** Temps qu'il lui reste à refaire un geste. */ private mirror = 0;
  /** Libre de s'arrêter : arrivé, et sans geste en cours. */ get idle(): boolean { return this.alive && this.state === 'move' && !this.arriving && !this.mild && !this.tag && !this.circle && !isChief(this.kind); }
  /** Il s'arrête et se tourne vers ce qu'il entend. */
  harken(time: number, at: THREE.Vector3): void { if (this.hark <= 0) { if (!this.idle) return; this.faceHero = false; this.pack.tokens.release(this.id); this.harkAt = Math.atan2(at.x - this.position.x, at.z - this.position.z); } this.hark = time; }
  /** Il reprend. */ rouse(): void { if (this.hark > 0) { this.hark = 0; this.thinkIn = 0; } }
  /** Refait un geste du héros ; `slide` : élan de côté. Faux s'il n'est pas à sa place. */
  mimic(clip: FoeClip, time: number, slide: number): boolean {
    if (!this.standing) return false; this.body.act(clip, time, 0.12); this.mirror = time; this.knock.x += Math.cos(this.heading) * slide; this.knock.z -= Math.sin(this.heading) * slide; return true;
  }
  /** Entre avec l'arme du héros dans le dos, et va l'attendre là. */
  stake(at: THREE.Vector3, arm: ModelId, hp: number): void { this.claims = true; this.maxHp = this.hp = Math.round(this.maxHp * hp); this.body.bear(arm); this.visit(at, at); }
  /** Le héros l'a frappé : il se bat comme les autres, et la vague l'attend. */
  private answer(): void { this.mild = this.leaving = this.dismissed = false; this.warmed = -1; this.enter('move', 0); this.thinkIn = 0; }
  /** Il a fini de se chauffer, et reprend le chemin de cette porte. */
  part(gate: THREE.Vector3): void { this.warmed = -1; this.dismissed = false; this.aim.copy(gate); this.legs.length = 0; this.t = 0; this.thinkIn = 0; this.leaving = true; }
  leaving = false;
  /** On l'a laissé : il baisse son arme et s'en va par là. */
  release(gate: THREE.Vector3): void { this.drop(); this.burn = 0; this.mild = true; this.enter('rout', YIELD.span); this.arriving = false; this.part(gate); }
  /** Il va se ranger là, et ne se bat plus. */
  encircle(at: THREE.Vector3, center: THREE.Vector3): void { this.drop(); this.circle = 1; this.burn = 0; this.polite = false; this.rest = SALUTE.rest; this.visit(at, center); this.warmed = -1; this.leaving = this.dismissed = false; }
  /** Le cercle est rompu : il se bat de nouveau, une fois remis de sa surprise. */
  loose(stun: number): void { this.circle = 0; this.tag = undefined; if (this.mild) this.answer(); this.reel(stun, 'parry'); }
  /** Il a vu ce qu'il voulait voir, et s'en va par cette porte. */
  disband(gate: THREE.Vector3): void { this.circle = 2; this.part(gate); }
  /** Le premier d'une vague attend le coup du héros. */
  salute(): void { this.polite = true; this.rest = Infinity; this.maxHp = this.hp = Math.round(this.maxHp * SALUTE.hp); }
  /** Le coup qui l'abattait le met à genoux, une seule fois. */
  private bows(): boolean { if (!this.pledge || this.hp > 0.001) return false; this.pledge = false; this.hp = 1; return true; }
  private kneel(): void { this.drop(); this.open = false; this.burn = 0; this.mild = this.kneels = true; this.quits = KNEEL.wait; this.enter('rout', KNEEL.span); this.thinkIn = 0; this.arriving = false; this.tell('offre'); }
  private tell(state: 'offre' | 'appel' | BellRule): void { this.pack.ctx.bus.emit('night:kneel', { state, foe: this }); }
  /** Le héros l'appelle : il sonne pour les siens. Faux s'il n'attend rien. */
  toll(): boolean { if (!this.alive || !this.kneels || this.tolls || this.quits <= 0) return false; this.tolls = true; this.quits = KNEEL.toll; this.tell('appel'); return true; }
  /** Personne n'a frappé : il se couche s'il a sonné, sinon il se relève et s'en va par cette porte. */
  settle(gate: THREE.Vector3): void { if (this.tolls) { this.tell('sonne'); this.die(this.position.clone()); } else { this.tell('parti'); this.part(gate); } }
  /** Il s'arrête, et attend de voir ce que l'on fait de lui. */
  yieldTo(): void { this.drop(); this.mild = this.yielded = true; this.quits = YIELD.wait; this.enter('rout', YIELD.span); this.thinkIn = 0; this.arriving = false; }

  private burnStep(dt: number): void {
    if (this.burn <= 0) return;
    this.burn -= dt; this.burnTick += dt;
    if (!this.alive || this.burnTick < 0.5) return;
    this.burnTick -= 0.5;
    const amount = Math.min(this.hp, PACK.burnDps * 0.5);
    this.hp -= amount;
    const bows = this.bows(), killed = this.hp <= 0.001, point = this.position.clone();
    point.y += this.height * 0.6;
    this.pack.ctx.bus.emit('foe:hit', { foe: this, amount, point, push: ZERO, dir: 'up', kind: 'area', crit: false, killed, source: 'arsenal' });
    if (killed) this.die(point); else if (bows) this.kneel();
  }

  /** Avance l'état, le corps et la physique. Le cerveau et l'attaque ont déjà parlé. */
  step(dt: number, time: number, heroDist: number, mix: boolean): void {
    this.t += dt; this.hark -= dt; this.dark -= dt; this.pressed = this.alive && (this.hurried || this.pack.lit(this));
    this.body.kindle = this.yielded || this.kneels ? YIELD.ember : this.kind === 'lanterne' ? (this.burning ? 2 : 0.08) : this.kind === 'fondeuse' ? (this.metal > 0 ? 1.4 : 0.15) : this.pressed ? 1.8 : 1;
    this.rest -= dt * this.haste; this.steady -= dt; this.staggerIn -= dt;
    // Ici et non dans le cerveau, qui se tait pendant les coups.
    if (this.thirsty) this.parched += dt;
    this.ringIn -= dt; this.bellIn -= dt; this.chargeIn -= dt;
    if (this.open && this.state !== 'stagger' && this.state !== 'recover') this.open = false;
    if (isChief(this.kind) && !this.alive && !this.fallen && this.t >= BOSS.fallAt - (this.kneels ? KNEEL.fall * this.body.clipLength('Death') : 0)) { this.fallen = true; this.pack.ctx.bus.emit('boss:fall', { foe: this }); }
    this.burnStep(dt);
    const level = this.pack.ctx.level(), p = this.position;

    if (this.state !== 'leap') {
      const go = this.state === 'move' || this.state === 'fear' || this.state === 'rout';
      const w = go ? this.wishSpeed * this.haste : 0, rate = go ? 7 : 11;
      this.vel.x = damp(this.vel.x, this.wish.x * w, rate, dt);
      this.vel.z = damp(this.vel.z, this.wish.z * w, rate, dt);
      p.x += (this.vel.x + this.knock.x) * dt; p.z += (this.vel.z + this.knock.z) * dt;
      const f = Math.exp(-6 * dt); this.knock.x *= f; this.knock.z *= f;
      if (this.tug.left > 0 && this.alive) {
        const k = Math.min(1, dt / this.tug.left); this.tug.left -= dt;
        p.x += (this.tug.x - p.x) * k; p.z += (this.tug.z - p.z) * k;
      }
      if (go) this.turn(dt);
    }
    level.resolve(p, this.radius);
    this.groundY = damp(this.groundY, level.heightAt(p.x, p.z), 16, dt);
    p.y = this.groundY;

    if (this.state === 'flinch' || this.state === 'stagger') { if (this.t >= this.span) this.enter('move', 0); }
    else if (this.state === 'fear' && this.t >= this.span) { this.enter('move', 0); this.thinkIn = 0; }
    this.animate(dt, time, heroDist, mix);
  }

  turnTo(angle: number, rate: number, dt: number): void {
    const d = wrap(angle - this.heading), m = rate * dt;
    this.heading = wrap(this.heading + Math.max(-m, Math.min(m, d)));
  }
  private turn(dt: number): void {
    if (this.seated) return; const hero = this.pack.ctx.player().position; if (this.hark > 0 && this.state === 'move') { this.turnTo(this.harkAt, 2, dt); return; }
    if (this.quits > 0 || ((this.claims || this.circle || this.pupil) && this.warmed >= 0)) this.turnTo(Math.atan2(hero.x - this.position.x, hero.z - this.position.z), 2.4, dt);
    else if (this.warmed >= 0) this.turnTo(Math.atan2(this.fire.x - this.position.x, this.fire.z - this.position.z), 2.4, dt);
    else if (this.faceHero && this.state === 'move') this.turnTo(Math.atan2(hero.x - this.position.x, hero.z - this.position.z), this.spec.turn, dt);
    else if (this.vel.x * this.vel.x + this.vel.z * this.vel.z > 0.09) this.turnTo(Math.atan2(this.vel.x, this.vel.z), this.spec.turn, dt);
  }

  private animate(dt: number, time: number, heroDist: number, mix: boolean): void {
    const b = this.body, s = this.spec, sp = Math.hypot(this.vel.x, this.vel.z);
    if (this.state === 'move' || this.state === 'fear' || this.state === 'rout') {
      const run = (s.walk + s.run) / 2;
      // Au départ, l'élan se prend en moins d'une seconde ; ensuite, ralentir rend la main aux pas ordinaires.
      if (this.arriving) this.arriving = this.state === 'move' && (sp >= run || this.t < 0.8) && b.enter(sp, dt);
      if (this.arriving) { /* l'entrée mène le corps */ }
      else if (this.quits > 0) b.loop(this.seated ? 'Sit' : 'Yield', 1, this.seated ? 1.3 : this.kneels ? 0.9 : 0.45);
      else if (this.hark > 0 && sp < 0.3) b.loop(this.kind === 'rodeur' || this.kind === 'piocheur' ? 'Yield' : 'Idle', 0.7, 0.6);
      else if (this.toil && sp < 0.3) b.loop('Attack_A', 0.8, 0.25);
      else if (this.mirror > 0 && sp < 0.3) this.mirror -= dt;
      else if (sp < 0.3) b.loop(this.warmed >= 0 && !this.claims && !this.circle && !this.pupil ? 'Warm' : 'Idle', 1, this.warmed >= 0 ? 0.6 : 0.18);
      else if (sp < run) b.walk(wrap(Math.atan2(this.vel.x, this.vel.z) - this.heading), sp, { Walk: this.mild && !this.yielded && !this.kneels && !this.claims && !this.circle && !this.pupil ? GUEST.clip : s.clipWalk, Back: s.clipBack, Side_L: s.clipSide, Side_R: s.clipSide });
      else b.loop('Run', Math.min(1.6, sp / b.size / s.clipRun));
      b.pose(0, 0, 'up');
    } else this.arriving = false;
    if (this.state !== 'leap' && b.lift > 0) b.lift = b.lift < 0.01 ? 0 : damp(b.lift, 0, 16, dt);
    b.setSway(this.state === 'stagger' ? Math.min(1, (this.span - this.t) * 3) : 0);
    if (this.state === 'dead') {
      const late = this.t - this.span;
      if (late > 0) b.sink += dt * (0.25 + late * 0.5);
      if (b.sink > (b.model.placeholder ? 1.6 : 1)) this.gone = true;
    }
    b.setShadow(heroDist < 30 && b.sink < 0.3);
    b.update(dt, time, this.position, this.heading, sp, this.burn > 0, this.state === 'dead', mix);
  }
}
