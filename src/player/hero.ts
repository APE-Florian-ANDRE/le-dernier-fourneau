/** Le héros : relie intentions, déplacement, coups, garde, compétences et vue. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { DuelAnim } from '../core/duel';
import { faceKill } from '../core/visage';
import type { GameEvents } from '../core/events';
import type { EndWay, BrinkWay, ArtId, AttrId, CounterWay, Ctx, Dir, Foe, FoeKind, HeroEmote, HeroId, HeroStats, HitResult, IncomingHit, Look, OutgoingHit, PlayerSystem, PliId, SkillUse, StepWay, StrikeWay, TourWhat, TourWhen, TrempeId, VoieId, VowId } from '../core/types';
import { HUSH } from '../core/hush';
import { clamp } from '../core/math';
import { modsOf } from '../core/mods';
import { wary } from '../core/wary';
import { accented, AnvilStrike, APPEL, FAILLE, FRACAS, FRACAS_WIDE, SLAM } from './anvil';
import { Arrows, type ArrowHit, type Draw } from './arrows';
import { BowMachine, arrowDamage, arrowReach, arrowSpeed } from './bow';
import { CameraRig } from './camerarig';
import { blow, Momentum } from './combo';
import { fallbackDirection } from './direction';
import { bearing, resolveDefense, type Defense, type DefenseState } from './guard';
import { PlayerInput } from './input';
import { Interactor } from './interact';
import { Movement, type MoveIntent } from './movement';
import { Shove } from './shove';
import { clasp, Haul } from './haul';
import { THROW_TIME } from './spear';
import { Lungs } from './lungs';
import { Stamina } from './stamina';
import { chill, Striker } from './strike';
import { SwingMachine, type SwingKind } from './swing';
import { ALLIAGE, APT, CONVICTION, ACCENT, FLOW, FIN, FRAPPE, APPUI, AIM, ART, GRAVE, PLI, TOUR, TREMPE, FOURCHE, VOIE, BOW, BUFFER, CHASE, COMBO, EXECUTE, GUARD, HAUL, HARD_TARGET, HITSTOP_MAX, LUNGE, MOVE, PERFECT, SHOVE, SKILL, STAMINA, STEADY, WEAPONS, type WeaponTuning, SERIE, NOEUD, RENONCE, SURSAUT, ATTENTE, TEMPER, CONTRE, VOEU } from './tuning';
import { Serie } from './serie';
import { Sursaut } from './sursaut';
import { Attente } from './attente';
import { Conviction } from './conviction';
import { Regard } from './regard';
import { Souffle } from './souffle';
import { Alliage } from './alliage';
import { Contre } from './contre';
import { Voeu } from './voeu';
import { Noeud } from './noeud';
import { Renonce } from './renonce';
import { Temperament } from './temperament';
import { ViewModel, type ViewState } from './viewmodel';

/** Distance au banc, en mètres, après laquelle le héros est tout à fait debout. */
const RISE = 1.6;
const aim = new THREE.Vector3(), muzzle = new THREE.Vector3(), probe = new THREE.Vector3(), ahead = new THREE.Vector3();
/** Sans Sourd vivant à moins de `CALM` mètres, on peut inspecter son arme. */
const CALM = 14;
/** Part de l'allure gardée pendant un étourdissement. */
const REELING = 0.3;
/** Part de corde à partir de laquelle un trait part plein arc. */
const FULL = 0.97;
const ORDERS = ['attack', 'thrust', 'guard', 'space', 'jump', 'use'] as const;
/** Ce que montre le héros, aux mots de l'arène. Objet réutilisé : à lire, jamais à garder. */
export interface Posture { anim: DuelAnim; dir: Dir; guard: boolean; draw: number }
/** Recul en cours d'un vrai Sourd. */
interface Reeling { readonly knock?: THREE.Vector3 }

/** Ce qui ébranle autour d'un point ; `push` : repousse aussi. */
interface Jolt { readonly radius: number; readonly stagger: number; readonly push?: number }
export class Hero implements PlayerSystem {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly eye = new THREE.Vector3(0, MOVE.eyeHeight, 0);
  yaw = 0; pitch = 0; hp = 100; alive = true;
  /** `since` : horloge de jeu à laquelle la garde a été levée. */
  readonly guard = { up: false, dir: 'left' as Dir, since: 0 };
  readonly skill: { cooldown: number; active: number; waves?: number } = { cooldown: 0, active: 0 };
  readonly combo = new Momentum((lost, why) => this.ctx.bus.emit('player:combo', { count: this.combo.count, tier: this.combo.tier, lost, ...(why && { why }) }), () => this.ctx.stats().elan);

  private id: HeroId | null = null;
  private control = true;
  private combat = true;
  private fill = true;
  private clock = 0;
  private readonly breath = new Stamina();
  private readonly lungs: Lungs;
  private readonly input: PlayerInput;
  private readonly move: Movement;
  private readonly swing = new SwingMachine();
  private readonly bow = new BowMachine();
  private readonly striker: Striker;
  private readonly arrows: Arrows;
  private readonly anvil: AnvilStrike;
  /** Onde courte du Fracas, à part de la compétence. */ private readonly crash: AnvilStrike;
  private readonly haul: Haul;
  private readonly shove: Shove;
  /** Sens où la bourrade porte le héros : 1 en avant, -1 en arrière, 0 sur place. */ private carry = 0;
  /** Secondes pendant lesquelles l'arc se bande plus vite, au sortir d'une esquive. */ private nimble = 0;
  /** Voies : trait suivant plus vif (Franc-tir), secondes pour faucher (Fauche), coup lancé en courant (Fer de lance). */
  private keen = 0; private reap = 0; /** Coups de côté qui faucheront encore, et repos du trait lourd. */ private mows = 0; private plume = 0; private charge = false; /** Le coup qui touche en ce moment est un coup lancé. */ private rush = false;
  private readonly rig: CameraRig;
  private readonly view: ViewModel;
  private readonly interactor: Interactor;
  private readonly off: (() => void)[] = [];
  private sitting = false; private seat = 0; /** Descente vers l'assise, de 0 à 1. */ private sink = 1; private readonly seatAt = new THREE.Vector3();

  /* attaque */
  private queued: SwingKind | null = null;
  private queuedFor = 0;
  private holding = false;
  private lastDir: Dir = 'right';
  private riposte = 0; /** Temps où achever encore compte comme une suite, et ce qui est vrai du dernier achevé. */ private wake = 0; private readonly ends: Record<EndWay, boolean> = { foule: false, ecart: false, peine: false, suite: false };
  private readonly brink = new Sursaut(); private readonly wait = new Attente(); private readonly regard = new Regard(); private readonly alloy = new Alliage(() => this.ctx.stats().alliage); private readonly vow = new Voeu(() => this.ctx.stats().voeu, () => this.ctx.stats().fruit); private readonly counter = new Contre(() => this.ctx.stats().contre); /** Arrêté net : il chancelle dans l'image qui suit le coup. */ private halted: Foe | null = null; private readonly wind = new Souffle(() => this.ctx.stats().souffle); private gap = Infinity; private readonly creed = new Conviction(() => this.ctx.stats().conviction); private readonly temper = new Temperament(() => this.ctx.stats().temper); private readonly gone = new Renonce(() => this.ctx.stats().renonce);
  /** Deux gestes noués. */ private readonly knot = new Noeud(() => this.ctx.stats().noeud); /** Le Fracas en cours défait le nœud. */ private wide = false;
  private readonly serie = new Serie(); /** Trait de relais parti : le premier qu'il touche chancelle. */ private relay = 0;
  /** Le geste demandé ou en cours a été lancé à temps : il garde sa riposte même si le délai expire avant l'impact. */
  private claimed = false;
  /** Sourds à achever repérés quand l'arc s'est bandé. */
  private readonly prey: number[] = [];
  /** L'aube est là : plus rien ne peut abattre le héros avant sa remise à neuf. */
  private safe = false;
  private skillPress = 0;
  /* garde */
  private guardAge = Infinity;
  private guardPress = 0;
  /** Appui de garde encore à honorer, tant que le bouton reste tenu. */
  private guardDue = false;
  private shovePress = 0;
  /** Une bourrade vient d'avoir lieu : le clic encore tenu rebandera l'arc. */
  private resume = false;
  private lowered = 9;
  /* esquive */
  private dodgePress = 0;
  /** Appui : secondes depuis la dernière esquive, première d'une paire, Sourd déjà bousculé. */ private stepAge = Infinity; private chained = 0; private bumped = true;
  private dodgedFrom = -1;
  private dodgeAge = Infinity;
  private readonly dodgeAt = new THREE.Vector3();
  /** Endurance rendue si l'esquive est parfaite, et si c'est elle qui a mis à bout. */
  private dodgePaid = 0;
  private dodgeDrained = false;
  private mercy = 0;
  /** Un coup de côté vient de finir : reste à compter ceux qu'il a touchés. */ private counting = false;
  /** Tour de main : attente avant le prochain, course vive, coup qui ne fera rien. */ /** Sourds que l'arme gravée a déjà touchés. */ private readonly known = new Set<number>(); private knackWait = 0; /** Attente avant la prochaine botte. */ private thrustWait = 0; private fleet = 0; private bark = 0; /** Course légère après une esquive juste, attente avant un autre second souffle. */ private airy = 0; private secondIn = 0;
  /** Secondes d'étourdissement restantes ; ne doit rien au souffle. */
  private dazed = 0;
  private nearWall = false;
  private wallIn = 0;
  private steady = 1;
  private lookX = 0;
  private lookY = 0;

  private readonly intent: MoveIntent = { strafe: 0, forward: 0, run: false, factor: 1, speed: 4 };
  private readonly defense: Defense = { result: 'hit', damage: 0, stamina: 0, sameSide: false };
  private readonly state: DefenseState = { dodging: false, guardUp: false, guardDir: 'left', guardAge: 0, parryWindow: 0, guardEfficiency: 1, armor: 0 };
  private readonly viewState: ViewState;
  private readonly pose: Posture = { anim: 'idle', dir: 'left', guard: false, draw: 0 };
  /** Geste bref que rien d'autre ne garde en mémoire, et temps qu'il lui reste. */
  private brief: DuelAnim = 'idle';
  private briefFor = 0;
  /** Première manche : on salue une fois l'arme en main. */
  private greet = 0;

  constructor(private readonly ctx: Ctx, dom: HTMLElement) {
    this.lungs = new Lungs(ctx.bus);
    this.input = new PlayerInput(dom, () => ctx.settings.swapMouse, () => ctx.settings.keys);
    this.input.setEnabled(true);
    this.move = new Movement(ctx, this.position, this.velocity);
    this.rig = new CameraRig(ctx);
    this.view = new ViewModel(ctx);
    this.interactor = new Interactor(ctx);
    this.striker = new Striker(ctx, { contact: (f, k, c, foe, fin, at) => this.contact(f, k, c, foe, fin, at), clang: () => this.clang(), gaze: (f) => this.gaze(f) });
    this.arrows = new Arrows(ctx, (h) => this.arrowHit(h));
    this.anvil = new AnvilStrike(ctx, () => { this.shake(0.75); ctx.bus.emit('hitstop', { ms: 60 }); }, (first, foe, finished, at) => {
      if (first) this.combo.gain(COMBO.hit);
      if (this.tone('oric') === 'peine') { this.breath.refund(ACCENT.onde.peine.breath); if (first) this.art('accent_peine', 1); }
      if (finished) this.execute(foe, at);
    });
    this.haul = new Haul(ctx, {
      thrown: () => this.shake(0.2), hand: (out) => this.view.fist(out),
      caught: (first, count) => { this.shake(0.35); ctx.bus.emit('hitstop', { ms: 55 }); this.combo.gain(COMBO.hit * Math.min(3, count)); if (this.tone('ilse') === 'peine') { this.heal(ACCENT.chaine.peine * count); this.art('accent_peine', 1); } if (this.forks('haleuse', 1)) this.jolt('haleuse', this.position, FOURCHE.haleuse.around); else if ((this.walks('haleuse') && !(this.forks('haleuse', 0) && count > 1)) || (this.id ?? ctx.stats().hero) !== 'ilse') { this.riposte = Math.max(this.riposte, this.forks('haleuse', 0) ? FOURCHE.haleuse.long : VOIE.haleuse); this.art('haleuse', 0.5, first.position); } ctx.bus.emit('player:chain', { what: 'prise', at: first.position.clone() }); },
      touched: (foe, finished, at) => { if (finished) this.execute(foe, at); },
    });
    this.crash = new AnvilStrike(ctx, () => this.shake(0.3), (_first, foe, finished, at) => { if (finished) this.execute(foe, at); });
    this.shove = new Shove(ctx, (hits) => this.shoved(hits));
    this.off.push(ctx.bus.on('shake', (e) => this.rig.shake(e.power)), ctx.bus.on('hero:gesture', (e) => this.view.act(e.what)), ctx.bus.on('hero:carry', (e) => this.view.carry(e.on, e.what, e.heat)), ctx.bus.on('hero:sit', (e) => { this.sitting = true; this.sink = e.slow ? 0 : 1; this.seat = this.sink; this.seatAt.copy(this.position); this.placeEye(); }),
      ctx.bus.on('foe:hit', (e) => { if (faceKill(e)) this.fold('visage'); if (e.source === 'hero' && e.amount > 0) { if (e.killed) this.owed(e.foe); else this.creed.hurt(e.foe); this.marked(e.foe, e.killed); this.react('tete'); if (!e.killed) this.unsettle(e.foe); const back = this.brink.drink(); if (back > 0) this.heal(this.ctx.stats().maxHp * back); const due = this.temper.drink(); if (due > 0) { this.heal(due); this.art('temper_rendu', 0.6); } } }), ctx.bus.on('wave:end', () => this.combo.rest()), ctx.bus.on('wave:start', () => { this.give(); this.combo.arrive(); this.brink.rearm(); this.meet(); }), ctx.bus.on('wave:warn', (e) => this.wait.warn(e.from)), ctx.bus.on('wave:call', () => this.summon()), ctx.bus.on('boss:start', () => { this.combo.arrive(); this.brink.rearm(); this.wait.clear(); this.temper.clear(); this.gone.clear(); }),
      ctx.bus.on('night:dawn', () => { this.safe = true; if (this.alive) this.emote('victory'); }),
      ctx.bus.on('foe:hit', (e) => { if (e.source !== 'hero' || e.amount <= 0 || e.killed || !e.foe.arming || !this.combat) return; this.replied(e.foe.kind, 'arret'); if (this.counter.plays(e.foe.kind, 'arret')) { this.halted = e.foe; this.art('contre_arret', 0.6, e.point); } }),
      ctx.bus.on('hero:emote', (e) => this.view.emote(e.what)), ctx.bus.on('night:start', () => { this.vow.dawn(); this.emote('unsheathe'); }), ctx.bus.on('wave:end', () => { const back = this.vow.wave(); if (back > 0 && this.alive) this.heal(this.ctx.stats().maxHp * back); }),
      ctx.bus.on('duel:round', (e) => { this.emote('unsheathe'); this.greet = e.round <= 1 ? 1.2 : 0; }),
      ctx.bus.on('duel:end', (e) => { this.greet = 0; if (e.final && e.winner) this.emote(e.winner === 'me' ? 'victory' : 'defeat'); }));
    this.viewState = {
      swing: this.swing, guardUp: false, guardDir: 'left', running: false, pace: 0, stride: 0, lookX: 0, lookY: 0,
      drawing: false, draw: 0, vy: 0, lowered: false, bare: false, nearWall: false, flaming: false, boosted: false,
    };
  }

  /** Une compétence tient les deux mains. */
  private get casting(): boolean { return this.anvil.busy || this.haul.busy; }
  get stamina(): number { return this.breath.value; }
  set stamina(v: number) { this.breath.value = clamp(v, 0, this.breath.max); }
  get draw(): number { return this.bow.draw; }
  get exhausted(): boolean { return this.breath.exhausted; }
  /** Souffle coupé ou rendu de l'extérieur (cloche de Vorgar). Le Cri de ralliement passe outre. */
  set exhausted(v: boolean) {
    if (v === this.breath.exhausted || (v && (this.breath.free || !this.alive))) return;
    this.breath.exhausted = v;
    if (!v) return;
    this.release();
    this.ctx.bus.emit('player:exhausted', {});
  }
  /** Invulnérabilité d'esquive active. */
  get evading(): boolean { return this.move.invulnerable > 0; }
  /** Lu par l'arène à chaque envoi : ni allocation, ni effet. */
  get posture(): Posture {
    const p = this.pose, w = this.swing, m = this.move, v = this.view.showing;
    p.dir = w.busy ? w.dir : this.guard.dir; p.guard = this.guard.up; p.draw = this.bow.draw;
    p.anim = !this.alive ? 'dead' : this.dazed > 0 ? 'stagger' : m.dodge > 0 ? 'dodge' : this.briefFor > 0 && this.brief !== 'loose' ? this.brief : this.casting ? 'skill' : this.shove.busy ? 'shove'
      : w.busy ? (w.kind === 'thrust' ? 'thrust' : w.phase === 'windup' ? 'windup' : w.phase === 'active' ? 'swing' : 'recover')
      : this.bow.drawing ? 'draw' : this.briefFor > 0 ? 'loose' : this.guard.up ? 'guard'
      : v === 'salute' || v === 'victory' || v === 'defeat' ? v : m.running ? 'run' : m.pace > 0.15 ? 'move' : 'idle';
    return p;
  }
  /** Place quittée par une esquive encore assez récente pour être parfaite, sinon null. */
  get fled(): THREE.Vector3 | null { return this.dodgeAge < PERFECT.window ? this.dodgeAt : null; }

  /* --- commandes du jeu --- */
  setHero(id: HeroId, look: Look | null = null): void { this.id = id; this.view.setHero(id, look); this.restore(); }
  setControl(on: boolean): void {
    if (on === this.control) return;
    this.control = on; this.input.setEnabled(on);
    // Au village, un dialogue ou une boutique range l'arme ; en nuit, le geste reprend après la pause.
    if (!on) { this.release(); if (!this.combat) this.view.hush(); }
  }
  setCombat(on: boolean, keepMoving = false): void {
    if (on === this.combat) return;
    this.combat = on; if (keepMoving) this.input.arm(); else this.input.clear();
    if (!on) { this.release(); this.swing.cancel(); this.anvil.clear(); this.haul.clear(); this.crash.clear(); this.arrows.clear(); this.endRally(); this.combo.reset(); this.dazed = 0; }
  }
  teleport(p: THREE.Vector3, yaw: number): void {
    this.position.copy(p); this.position.y = this.ctx.level().heightAt(p.x, p.z);
    this.yaw = yaw; this.pitch = 0;
    this.restore();
  }
  /** Les serments réduisent les soins, sauf la remise à neuf d'un début de nuit. */
  heal(n: number): void {
    if (!this.alive || !(n > 0)) return;
    const max = this.ctx.stats().maxHp;
    this.hp = Math.min(max, this.hp + (n >= max ? n : n * modsOf(this.ctx).healing));
  }

  /** Remet le héros à neuf : pleine santé, plus rien en cours. */
  private restore(): void {
    this.alive = true; this.fill = true; this.safe = false;
    this.release(); this.swing.cancel(); this.anvil.clear(); this.haul.clear(); this.crash.clear(); this.arrows.clear(); this.carry = this.nimble = this.reap = this.keen = this.mows = this.plume = 0; this.charge = false;
    this.endRally(); this.skill.cooldown = 0;
    this.riposte = this.wake = this.mercy = this.briefFor = this.dazed = this.thrustWait = this.knackWait = this.fleet = this.bark = this.airy = this.secondIn = 0; this.lowered = 9; this.dodgedFrom = -1; this.dodgeAge = Infinity; this.stepAge = Infinity; this.chained = 0; this.bumped = true;
    this.shove.reset(); this.combo.reset(); this.serie.clear(); this.brink.clear(); this.wait.clear(); this.regard.clear(); this.creed.clear(); this.wind.clear(); this.alloy.clear(); this.temper.clear(); this.gone.clear(); this.knot.clear(); this.wide = false; this.relay = 0;
    this.move.reset(); this.rig.reset();
    this.refill(this.ctx.stats());
    this.sitting = false; this.seat = 0;
    this.placeEye();
  }
  /** Le feu de veille rend tout, sans toucher à la marche ni au regard. */
  renew(wounded = false): void {
    const { hp } = this;
    this.alive = true; this.safe = false; this.known.clear(); this.endRally(); this.skill.cooldown = 0; this.riposte = this.wake = this.mercy = this.dazed = this.thrustWait = this.knackWait = this.fleet = this.bark = this.airy = this.secondIn = 0; this.combo.reset(); this.serie.clear(); this.brink.clear(); this.wait.clear(); this.regard.clear(); this.creed.clear(); this.wind.clear(); this.alloy.clear(); this.temper.clear(); this.gone.clear(); this.knot.clear(); this.wide = false; this.relay = 0;
    this.refill(this.ctx.stats()); this.fill = !wounded; if (wounded) this.hp = Math.min(this.hp, Math.max(1, hp));
  }
  private refill(st: HeroStats): void { this.hp = st.maxHp; this.breath.reset(st.maxStamina); this.lungs.reset(); }
  /** Lâche tout sans rien déclencher. */
  private release(): void {
    this.queued = null; this.holding = false; this.guardPress = this.dodgePress = this.skillPress = this.shovePress = 0;
    this.guardDue = this.resume = this.claimed = false; this.shove.cancel();
    this.bow.cancel(); this.lower();
  }
  /** Étourdit : le geste en cours est perdu et aucun ordre ne passe, même sous le Cri. Regard libre, marche freinée. Arène seulement. */
  daze(seconds: number): void {
    if (!this.alive || !this.combat || !(seconds > 0)) return;
    this.view.interrupt(); this.release(); this.swing.cancel(); this.anvil.clear(); this.haul.clear();
    this.dazed = Math.max(this.dazed, seconds);
    this.view.staggered(this.dazed); this.brieve('stagger', this.dazed);
  }
  /** Les appuis donnés pendant l'étourdissement sont refusés, jamais gardés. */
  private deny(): void {
    const i = this.input; let asked = false;
    for (const k of ORDERS) if (i.take(k)) asked = true;
    this.holding = false;
    if (asked) this.refuse();
  }
  private emote(what: HeroEmote): void { this.ctx.bus.emit('hero:emote', { what }); }
  private brieve(what: DuelAnim, time: number): void { this.brief = what; this.briefFor = time; }
  /** Les ordres coupent le geste avant même d'être suivis ; R n'en demande un qu'au calme. */
  private gestures(dt: number, active: boolean): void {
    const i = this.input, ask = i.take('inspect');
    if (i.take('order')) { this.greet = 0; if (!this.swing.busy) this.view.hush(); }
    if (this.greet > 0 && (this.greet -= dt) <= 0 && this.alive) this.emote('salute');
    if (ask && active && !this.view.showing && this.calm()) this.emote('inspect');
  }
  private calm(): boolean {
    if (this.dazed > 0 || this.swing.busy || this.bow.drawing || this.guard.up || this.shove.busy || this.casting || this.move.running || this.move.dodge > 0) return false;
    if (!this.combat) return !this.sitting;
    const list = this.ctx.foes().list, p = this.position;
    for (let n = 0; n < list.length; n++) { const f = list[n]; if (f.alive && Math.hypot(f.position.x - p.x, f.position.z - p.z) < CALM) return false; }
    return true;
  }
  private has(id: ArtId): boolean { return this.ctx.stats().arts?.includes(id) === true; }
  private walks(id: VoieId): boolean { return this.ctx.stats().voie === id; }
  /** Cette voie, suivie de cette façon. */ private forks(id: VoieId, side: 0 | 1): boolean { const s = this.ctx.stats(); return s.voie === id && s.fork === side; }
  /** Le geste dont le corps a pris le pli rend du souffle. */
  private fold(id: PliId): void { if (this.ctx.stats().pli === id) this.breath.refund(PLI[id]); if (id !== 'visage') this.knack(id); }
  private tempered(id: TrempeId): boolean { const s = this.ctx.stats(); return s.trempe === id || s.trempe2 === id; }
  private fork<T>(id: VoieId, ways: readonly [NoInfer<T>, NoInfer<T>], plain: T): T { const s = this.ctx.stats(); return s.voie === id && s.fork !== undefined ? ways[s.fork] : plain; }
  private art(id: GameEvents['player:art']['id'], radius: number, at: THREE.Vector3 = this.position): void { this.ctx.bus.emit('player:art', { id, at: at.clone(), radius }); this.tie(id); if (this.alloy.heard(id)) this.answer(); }
  /** Un des trois gestes que l'on peut jurer. Sans Sourd debout, il ne rompt rien. */
  /** Une réponse de plus à cette espèce. */
  private replied(kind: FoeKind | undefined, way: CounterWay): void { const id = this.counter.note(kind, way); if (id) this.ctx.bus.emit('player:counter', { id }); }
  private swore(what: VowId): void {
    if (!this.combat || this.ctx.foes().aliveCount() <= 0) return; const how = this.vow.did(what); if (!how) return;
    if (how === 'rompu') { this.art('voeu_rompu', 0.8); this.ctx.bus.emit('player:vow', { what }); return; }
    if (what === 'garde') { this.jolt('voeu_garde', this.position, VOEU.garde); return; }
    if (what === 'esquive') { this.breath.refund(VOEU.breath); this.riposte = Math.max(this.riposte, GUARD.riposteWindow); } this.art(`voeu_${what}`, 0.8);
  }
  /** Deux habitudes viennent de se suivre : la seconde dit ce que cela donne. */
  private answer(): void {
    const b = this.ctx.stats().alliage?.b; if (!b || !this.alive) return; const metal = ALLIAGE.metal[b];
    if (metal === 'poids') { this.jolt('alliage_poids', this.position, ALLIAGE.poids); return; } if (metal === 'souffle') this.breath.refund(ALLIAGE.souffle); else this.alloy.whet(); this.art(`alliage_${metal}`, 0.9);
  }
  /** Un geste vient de réussir : tend-il le nœud ? */ private tie(id: string): void { if (this.knot.tie(id)) this.ctx.bus.emit('player:art', { id: 'noeud_tendu', at: this.position.clone(), radius: 0.8 }); }
  /** Le second geste part : défait-il le nœud ? */ private untie(id: ArtId, at: THREE.Vector3 = this.position): boolean { if (!this.has(id) || !this.knot.pull(id)) return false; this.ctx.bus.emit('player:art', { id: 'noeud_joue', at: at.clone(), radius: 1 }); return true; }
  /** Accent de la compétence portée, si c'est celle-là. */ private tone(id: HeroId): SkillUse | undefined { const s = this.ctx.stats(); return (s.skill ?? this.id ?? s.hero) === id ? s.accent : undefined; }
  private endRally(): void { this.skill.active = 0; this.breath.free = false; }
  private shake(power: number): void { this.ctx.bus.emit('shake', { power }); }

  /* --- boucle --- */
  update(dt: number, time: number): void {
    const st = this.ctx.stats(), w = WEAPONS[this.id ?? st.hero];
    this.clock = time;
    if (!this.id) this.setHero(st.hero);
    if (!this.ctx.camera.parent) this.ctx.scene.add(this.ctx.camera);
    // Les stats peuvent être recalculées juste après setHero : la jauge se remplit sur les bonnes valeurs.
    if (this.fill) { this.fill = false; this.refill(st); }
    this.breath.setMax(st.maxStamina); this.hp = Math.min(this.hp, st.maxHp);

    const active = this.control && this.alive;
    this.look(active, dt);
    this.timers(dt); this.gestures(dt, active);
    if (this.dazed > 0) this.deny();
    else if (active && this.combat) { this.defend(dt, st); this.dodge(); this.useSkill(st); this.attack(dt, st); }
    else if (active && this.input.take('space') && this.move.canJump()) this.move.jump();
    if (active && this.combat && this.input.take('jump') && this.move.canJump() && this.pay(STAMINA.jump)) this.move.jump();
    this.advanceSwing(dt, st);
    this.walk(dt, st, active);
    this.settle(dt); this.placeEye();
    if (this.combat && this.alive) { this.striker.hot = this.wait.on('feu'); this.striker.update(this.swing, w, st, this.power(), this.eye, this.yaw, this.pitch); if (this.counting) this.tally(w); }
    this.shove.update(dt, this.eye, this.yaw);
    this.anvil.update(dt, this.position, this.yaw, st.damage * this.power());
    this.haul.update(dt, this.position, this.yaw, st.damage * this.power());
    this.crash.update(dt, this.position, this.yaw, st.damage * this.power());
    this.arrows.update(dt);
    const busy = this.guard.up || this.swing.busy || this.bow.drawing || (this.combat && this.move.running);
    this.breath.update(dt, st.staminaRegen * this.combo.regen * (this.wait.on('feu') ? ATTENTE.feu.breath : 1) * this.wind.rate(Math.hypot(this.velocity.x, this.velocity.z), this.gap), busy); if (this.combat && this.alive) this.pant(dt);
    if (this.alive) this.lungs.update(dt, this.breath.value, this.breath.exhausted, this.move.running);
    const free = active && (!this.combat || this.ctx.foes().aliveCount() === 0); this.interactor.update(free, this.position, free && (!this.combat || this.interactor.close) && this.input.take('use'), this.combat);
    this.present(dt, st);
  }
  /** Pendant l'arrêt sur image d'un impact, la marche continue : seuls l'arme et les ennemis se figent. */
  coast(dt: number): void {
    if (!this.id || !this.alive || dt <= 0 || this.move.dodge > 0) return;
    this.move.update(dt, this.intent, this.yaw);
    this.placeEye();
    this.rig.update(dt, this.move, this.eye, this.yaw, this.pitch, this.alive);
  }
  private look(active: boolean, dt: number): void {
    const striking = this.swing.busy && this.swing.phase !== 'recover';
    this.steady += ((striking ? STEADY.strike : this.guard.up ? STEADY.guard : 1) - this.steady) * (1 - Math.exp(-STEADY.blend * dt));
    const i = this.input, zoom = this.bow.drawing ? 1 - 0.18 * this.bow.draw : 1;
    const k = active ? MOVE.lookScale * this.ctx.settings.sensitivity * zoom * this.steady : 0;
    this.lookX = i.lookX * k; this.lookY = i.lookY * k;
    i.lookX = i.lookY = 0;
    this.yaw -= this.lookX;
    this.pitch = clamp(this.pitch - this.lookY, -MOVE.pitchLimit, MOVE.pitchLimit);
  }
  private timers(dt: number): void {
    this.queuedFor -= dt; if (this.queuedFor <= 0) this.queued = null;
    // Tant que la lame vole, l'esquive et la compétence demandées attendent sans vieillir.
    if (this.swing.phase !== 'active' && !this.casting) { this.dodgePress -= dt; this.skillPress -= dt; }
    this.dodgeAge += dt; this.stepAge += dt; this.shovePress -= dt; this.briefFor -= dt; this.combo.update(dt);
    this.guardPress -= dt; this.mercy -= dt; this.riposte -= dt; this.dazed -= dt;
    this.nimble -= dt; this.wake -= dt; this.serie.tick(dt); this.brink.tick(dt); this.wait.tick(dt); this.regard.tick(dt); this.alloy.tick(dt); this.vow.tick(dt); this.counter.tick(dt); if (this.halted) { if (this.halted.alive) this.halted.stagger(CONTRE.arret.stagger); this.halted = null; } if (this.combat && this.alive) this.believe(dt); this.gone.tick(dt); this.knot.tick(dt); if (this.temper.tick(dt, Math.hypot(this.velocity.x, this.velocity.z)) && this.combat && this.alive) this.art('temper_retenu', 0.5); this.relay -= dt; this.reap -= dt; this.plume -= dt; this.knackWait -= dt; this.thrustWait -= dt; this.fleet -= dt; this.bark -= dt; this.airy -= dt; this.secondIn -= dt; this.lowered += dt; if (this.guard.up) this.guardAge += dt;
    if (this.skill.active > 0) { this.skill.active -= dt; if (this.skill.active <= 0) this.endRally(); }
    else this.skill.cooldown = Math.max(0, this.skill.cooldown - dt);
    if (this.gone.is('competence')) { this.skill.waves = this.gone.waves; this.skill.cooldown = this.gone.waves > 0 ? 0 : this.ctx.stats().skillCooldown; } else this.skill.waves = undefined;
  }
  private placeEye(): void { this.eye.set(this.position.x, this.move.smoothY + MOVE.eyeHeight - this.seat * 0.6, this.position.z); }
  /** Ce sont les pas qui relèvent, jamais le temps : l'œil ne bouge que si le joueur bouge. */
  private settle(dt: number): void {
    if (!this.sitting) return;
    if (this.sink < 1) { this.sink = Math.min(1, this.sink + dt / 0.55); this.seat = this.sink * this.sink * (3 - 2 * this.sink); }
    const u = this.combat ? 1 : Math.min(1, Math.hypot(this.position.x - this.seatAt.x, this.position.z - this.seatAt.z) / RISE);
    // Le minimum empêche de se rasseoir en revenant sur ses pas.
    this.seat = Math.min(this.seat, 1 - u * u * (3 - 2 * u));
    if (u >= 1) { this.sitting = false; this.seat = 0; }
  }
  private power(): number { return (this.breath.free && this.tone('brenna') !== 'peine' ? SKILL.rallyDamage : 1) * this.combo.damage * (this.brink.on('mur') ? SURSAUT.mur.power : 1) * this.temper.power * this.creed.power * this.vow.power; }

  /** Dépense si le héros a du souffle, sinon signale le refus. */
  private pay(cost: number): boolean {
    if (!this.breath.canAct) { this.refuse(); return false; }
    this.spend(cost);
    return true;
  }
  private apt(id: AttrId): boolean { return this.ctx.stats().apts?.includes(id) === true; }
  private refuse(): void { this.wind.refused(); this.ctx.bus.emit('player:refused', {}); this.view.refuse(); }
  private spend(cost: number): void {
    if (!this.breath.spend(cost)) return;
    if (this.secondIn <= 0 && this.apt('souffle')) { this.secondIn = APT.souffle.rest; this.breath.exhausted = false; this.breath.refund(this.breath.max * APT.souffle.back); this.art('corps_souffle', 1); return; }
    // À bout : l'enchaînement s'arrête, il faudra cliquer de nouveau.
    this.holding = false; this.queued = null;
    this.ctx.bus.emit('player:exhausted', {});
  }
  private mouse(threshold: number): Dir | null { return this.input.trail.direction(performance.now(), AIM.windowMs, threshold); }

  /* --- garde --- */
  private defend(dt: number, st: HeroStats): void {
    const i = this.input;
    if (i.take('guard')) {
      if (this.breath.canAct) { this.guardPress = BUFFER.guard; this.guardDue = true; this.queued = null; this.holding = false; } else this.refuse();
    }
    if (!i.guard) this.guardDue = false;
    // Lever la garde interrompt l'armement et le retour, jamais la lame en plein vol.
    if (this.guardDue && this.swing.phase !== 'active') {
      if (this.swing.busy) this.view.interrupt();
      this.swing.cancel(); this.bow.cancel();
    }
    const want = i.guard && this.breath.canAct && !this.swing.busy && !this.queued && !this.casting && this.move.dodge <= 0 && !this.bow.drawing && !this.gone.planted;
    // Sans garde : un appui franc, un instant, et c'est tout.
    if (want && this.gone.is('garde') && (this.guard.up ? this.guardAge > st.parryWindow * this.gone.parry * this.temper.parry : this.guardPress <= 0 || this.lowered < RENONCE.garde.rearm)) { this.guardDue = false; this.lower(); return; }
    if (!want) { this.lower(); return; }
    const dir = this.mouse(this.guard.up ? AIM.guardPixels : AIM.swingPixels) ?? this.guard.dir;
    if (!this.guard.up) {
      this.guard.up = true; this.guard.dir = dir; this.guard.since = this.clock;
      // Seul un appui franc peut parer : ni garde reprise après un coup, ni bouton martelé.
      this.guardAge = this.guardPress > 0 && this.lowered >= GUARD.rearm ? 0 : Infinity;
      this.guardPress = 0; this.guardDue = false;
      if (this.gone.is('garde')) { this.spend(RENONCE.garde.cost); this.art('renonce_garde', 0.6); }
      if (this.temper.raise()) this.art('temper_pose', 0.6);
      this.ctx.bus.emit('player:guard', { up: true, dir }); this.swore('garde');
    } else if (dir !== this.guard.dir) {
      this.guard.dir = dir;
      this.ctx.bus.emit('player:guard', { up: true, dir });
    }
    if (!this.brink.on('mur')) this.spend(STAMINA.guardPerSecond * this.temper.upkeep * dt / Math.max(0.5, st.guardEfficiency));
    if (!this.breath.canAct) this.lower();
  }
  private lower(): void {
    if (!this.guard.up) return;
    this.guard.up = false; this.guardAge = Infinity; this.lowered = 0;
    this.ctx.bus.emit('player:guard', { up: false, dir: this.guard.dir });
  }

  receiveHit(hit: IncomingHit): HitResult {
    if (!this.alive || !this.combat || this.safe) return 'ignored';
    const st = this.ctx.stats(), s = this.state;
    const angle = bearing(this.position.x, this.position.z, this.yaw, hit.from.x, hit.from.z);
    s.dodging = this.move.invulnerable > 0; s.guardUp = this.guard.up; s.guardDir = this.guard.dir; s.guardAge = this.guardAge;
    const rooted = this.temper.rooted, { planted } = this.gone;
    if (s.guardUp && this.gone.is('garde')) s.guardDir = hit.dir; s.parryWindow = st.parryWindow * this.temper.parry * this.gone.parry; s.guardEfficiency = st.guardEfficiency * this.temper.guard * (this.brink.on('tete') ? SURSAUT.tete.guard : 1); s.armor = st.armor; const wall = this.brink.on('mur'), before = this.hp; s.wide = wall ? SURSAUT.mur.wide : this.apt('garde') ? APT.wide : undefined;
    const who = this.foe(hit.sourceId)?.kind, d = resolveDefense(s, hit.amount * this.counter.hurt(who) * (this.wait.on('porte') ? ATTENTE.porte.hurt : 1) * (rooted ? TEMPER.racine.hurt : 1) * (planted ? RENONCE.esquive.hurt : 1), hit.dir, hit.kind, angle, hit.unblockable ?? false, this.defense);
    if (d.result === 'dodged') {
      // Un projectile traverse le héros pendant plusieurs images : une seule annonce.
      if (this.dodgedFrom !== hit.sourceId) { this.dodgedFrom = hit.sourceId; this.hurtEvent(hit, 0, 'dodged'); this.replied(who, 'esquive'); if (this.counter.plays(who, 'esquive')) { this.riposte = Math.max(this.riposte, GUARD.riposteWindow); this.art('contre_esquive', 0.7); } }
      if (this.dodgeAge < PERFECT.window) this.perfect(hit.sourceId);
      return 'dodged';
    }
    if (d.result === 'hit' && this.mercy > 0) return 'ignored';
    if (d.result === 'hit' && this.bark > 0) { this.bark = 0; this.mercy = GUARD.mercy; this.shake(0.2); this.art('tour_ecorce', 0.8); return 'ignored'; }
    const heavy = clamp(hit.amount / 30, 0.35, 1.3);
    if (d.result === 'parried' || (d.result === 'blocked' && d.sameSide)) this.replied(who, 'garde');
    if (d.result === 'parried') this.parry(hit, this.counter.plays(who, 'garde'));
    else {
      this.hp -= d.damage;
      if (d.damage > 0) { this.temper.wound(d.damage); this.mercy = GUARD.mercy; if (this.combo.wound()) this.art('elan_sang', 0.7); }
      const px = this.position.x - hit.from.x, pz = this.position.z - hit.from.z, l = Math.max(0.1, Math.hypot(px, pz));
      const push = planted ? 0 : (d.result === 'blocked' ? 2.2 : 3.4) * heavy; if (planted) { this.gone.spent(); this.riposte = Math.max(this.riposte, GUARD.riposteWindow); this.art('renonce_tenu', 1); }
      if (d.result === 'blocked' && d.sameSide && hit.kind !== 'arrow' && this.walks('enclume')) this.stand(hit.sourceId); else this.move.shove(px / l * push, pz / l * push);
      this.rig.hurt(angle, (d.damage > 0 ? 1.6 : 0.6) * heavy);
      this.shake((d.damage > 0 ? 0.45 : 0.24) * heavy);
      if (d.result === 'blocked') {
        this.view.blocked(this.guard.dir, 0.7 * heavy);
        this.ctx.bus.emit('hitstop', { ms: 40 });
        const spikes = d.sameSide && hit.kind !== 'arrow' && this.has('herisson');
        this.temper.held(); if (rooted) this.art('temper_racine', 0.7);
        if (!wall) this.spend(d.stamina * (rooted ? TEMPER.racine.stamina : 1) * (this.has('herisson') ? ART.herisson.cost : 1));
        if (spikes) this.spike(hit.sourceId, st);
        // Le bon côté, et assez de souffle pour rendre le coup.
        if (d.sameSide && hit.kind !== 'arrow' && this.breath.canAct && this.has('contrecoup')) { this.riposte = Math.max(this.riposte, ART.contrecoup); this.tie('contrecoup'); }
        if (!this.breath.canAct) { this.lower(); this.view.staggered(0.6); this.brieve('stagger', 0.6); this.shake(0.3); }
      } else { this.view.hush(); if (hit.amount >= 18 && !planted) { this.view.staggered(0.4); this.brieve('stagger', 0.4); } }
    }
    this.hurtEvent(hit, d.damage, d.result);
    if (this.hp <= 0) { this.die(hit.sourceId); return d.result; }
    if (d.result !== 'hit') this.react('mur'); else if (d.damage > 0) this.knack('blessure');
    this.teeter(before, st);
    return d.result;
  }
  /** La vague commence : où elle le trouve se retient, et son attente apprise part. */
  private meet(): void {
    if (!this.combat || !this.alive) return; const { ctx } = this, { did, way } = this.wait.start(this.position, ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null, ctx.stats().attente);
    if (did) ctx.bus.emit('player:wait', { way: did }); if (way) this.art(`attente_${way}`, 1);
  }
  private summon(): void {
    this.wait.call(); if (!this.combat || !this.alive || this.ctx.stats().attente !== 'appel') return;
    this.breath.refund(this.ctx.stats().maxStamina); this.skill.cooldown = 0; this.art('attente_appel', 1);
  }
  /** Sur le seuil : le premier coup sur chacun le fait chanceler. */
  private unsettle(f: Foe): void { if (f.kind === 'enclume' || isChief(f.kind) || !this.wait.first(f.id)) return; f.stagger(ATTENTE.porte.stagger); this.art('attente_porte', 0.5, f.position); }
  /** À bout : ce qu'il fait se retient, et le second souffle appris agit. */
  private pant(dt: number): void {
    this.gap = Infinity; if (this.breath.exhausted) { const { list } = this.ctx.foes(); for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && !f.mild) this.gap = Math.min(this.gap, Math.hypot(f.position.x - this.position.x, f.position.z - this.position.z) - f.radius); } this.near = this.gap; }
    const end = this.wind.tick(dt, this.breath.exhausted, this.position, this.breath.exhausted ? this.gap : this.near); if (!end) return; const own = this.ctx.stats().souffle; if (end.did) this.ctx.bus.emit('player:winded', { way: end.did }); if (end.aided && (own === 'pose' || own === 'champ')) this.art(`souffle_${own}`, 0.6);
  }
  private near = Infinity;
  private get hearth(): THREE.Vector3 | null { return this.ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null; }
  /** Celui qu'il a cessé de frapper s'en va. */
  private believe(dt: number): void { const f = this.creed.tick(dt, this.ctx.foes().aliveCount() > 0); if (f && this.ctx.foes().dismiss?.(f)) this.jolt('conviction_merci', f.position, CONVICTION.merci, f.id); }
  /** Il vient d'en abattre un : ce que cela lui rend. */
  private owed(f: Foe): void {
    const st = this.ctx.stats(), back = this.creed.felled(this.position, st.conviction === 'don' ? this.hearth : null); if (back > 0) { this.heal(st.maxHp * back); this.art('conviction_don', 0.7); } else if (st.conviction === 'prise') this.art('conviction_prise', 0.5, f.position);
  }
  /** Une vague commence : ce qu'il donne. Jamais jusqu'à le mettre en danger. */
  private give(): void { const { toll } = this.creed, st = this.ctx.stats(); if (toll > 0 && this.combat && this.alive && this.hp > st.maxHp * CONVICTION.don.floor) this.hp = Math.max(st.maxHp * CONVICTION.don.floor, this.hp - st.maxHp * toll); }
  /** Qui il choisit : cela se retient, et le regard appris fait peser le coup. */
  private gaze(f: Foe): number {
    if (f.mild) return 1; const bite = this.alloy.bite() * this.vow.bite(), { did, weight, way } = this.regard.strike(f, this.position, this.ctx.foes().list, this.ctx.stats().regard);
    if (did) this.ctx.bus.emit('player:gaze', { way: did }); if (way) this.art(`regard_${way}`, 0.5, f.position); return weight * bite;
  }
  /** Presque à terre : le sursaut appris part, et la première réaction se retient. */
  private teeter(before: number, st: HeroStats): void {
    const way = this.brink.struck(before, this.hp, st.maxHp, st.sursaut); if (!way) return;
    if (way !== 'large') { this.art(`sursaut_${way}`, 1); return; }
    this.breath.value *= SURSAUT.large.breath; this.fleet = Math.max(this.fleet, SURSAUT.large.time); this.jolt('sursaut_large', this.position, SURSAUT.large);
  }
  private react(way: BrinkWay): void { if (this.brink.react()) this.ctx.bus.emit('player:brink', { way }); }
  /** Hérisson : qui frappe la garde du bon côté s'embroche. */
  private spike(id: number, st: HeroStats): void {
    const list = this.ctx.foes().list, p = this.position;
    for (let n = 0; n < list.length; n++) {
      const f = list[n]; if (f.id !== id) continue;
      const x = f.position.x - p.x, z = f.position.z - p.z, l = Math.max(0.05, Math.hypot(x, z));
      if (!f.alive || l - f.radius > st.reach + ART.herisson.beyond) return;
      const point = new THREE.Vector3(f.position.x - x / l * f.radius * 0.75, f.position.y + f.height * 0.6, f.position.z - z / l * f.radius * 0.75), finish = f.finishable === true;
      f.takeHit({ amount: blow(f, st.damage * this.power() * ART.herisson.damage), dir: 'up', kind: 'thrust', source: 'hero', point, push: new THREE.Vector3(x / l * 2, 0, z / l * 2) });
      this.art('herisson', 0.5, point); if (finish && !f.alive) this.execute(f, point); return;
    }
  }
  private foe(id: number): Foe | null { const list = this.ctx.foes().list; for (let n = 0; n < list.length; n++) if (list[n].id === id && list[n].alive) return list[n]; return null; }
  /** Voie de l'Enclume : le choc retourne à celui qui l'a porté. Le chef tient bon. */
  private stand(id: number): void {
    const f = this.foe(id), p = this.position; if (!f || isChief(f.kind)) return;
    const x = f.position.x - p.x, z = f.position.z - p.z, l = Math.max(0.05, Math.hypot(x, z));
    if (this.forks('enclume', 1)) { this.riposte = Math.max(this.riposte, FOURCHE.enclume.riposte); this.art('enclume', 0.6); return; }
    const point = new THREE.Vector3(f.position.x - x / l * f.radius * 0.75, f.position.y + f.height * 0.6, f.position.z - z / l * f.radius * 0.75), ram = this.forks('enclume', 0), push = ram ? FOURCHE.enclume.push : VOIE.enclume.push;
    f.takeHit({ amount: 0, dir: this.guard.dir, kind: 'light', source: 'hero', stagger: VOIE.enclume.stagger, point, push: new THREE.Vector3(x / l * push, 0, z / l * push) });
    if (ram) this.jolt('enclume', f.position, FOURCHE.enclume.around, f.id);
    this.art('enclume', 0.6);
  }
  /** Tout ce qui se tient près de ce point, et en vue, chancelle, sauf le chef. */
  private jolt(id: 'alliage_poids' | 'voeu_garde' | 'conviction_merci' | 'defi' | 'rempart' | 'seisme' | 'enclume' | 'haleuse' | 'grave_deroute' | 'accent_foule' | 'corps_bras' | 'fin_foule' | 'elan_sommet' | 'sursaut_large' | 'renonce_competence', at: THREE.Vector3, { radius, stagger, push }: Jolt, skip = -1, amount = 0): void {
    const list = this.ctx.foes().list;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || f.id === skip || isChief(f.kind) || Math.hypot(f.position.x - at.x, f.position.z - at.z) - f.radius > radius) continue;
      if (!this.ctx.level().lineOfSight(this.eye, probe.set(f.position.x, f.position.y + f.height * 0.65, f.position.z))) continue;
      if (!push) { f.stagger(stagger); continue; }
      const x = f.position.x - at.x, z = f.position.z - at.z, l = Math.max(0.05, Math.hypot(x, z));
      f.takeHit({ amount, dir: this.guard.dir, kind: 'light', source: 'hero', stagger, point: probe.clone(), push: new THREE.Vector3(x / l * push, 0, z / l * push) });
    }
    this.art(id, radius, at);
  }
  private parry(hit: IncomingHit, known = false): void {
    this.spend(STAMINA.parry);
    this.riposte = GUARD.riposteWindow; this.combo.gain(COMBO.parry);
    this.view.parried(); this.brieve('parry', 0.35); this.shake(0.28);
    this.ctx.bus.emit('hitstop', { ms: 70 });
    this.fold('parade');
    if (known) { this.breath.refund(CONTRE.garde.breath); this.art('contre_garde', 0.7); }
    if (this.tempered('trempe_huile')) { this.breath.refund(TREMPE.huile); this.art('trempe_huile', 0.8); }
    if (this.walks('rempart')) this.jolt('rempart', this.position, this.fork<Jolt>('rempart', FOURCHE.rempart, VOIE.rempart));
    // Une flèche déviée ne fait pas chanceler un tireur à l'autre bout de la terrasse.
    const list = this.ctx.foes().list;
    if (hit.kind === 'arrow') { if (this.has('renvoi')) for (let n = 0; n < list.length; n++) if (list[n].id === hit.sourceId && list[n].alive) { this.sendBack(list[n]); break; } return; }
    for (let n = 0; n < list.length; n++) if (list[n].id === hit.sourceId) { list[n].stagger(GUARD.parryStagger * (known ? CONTRE.garde.stagger : 1) * wary(this.ctx.stats().wary, 'parade')); break; }
  }
  /** Le carreau paré repart vers celui qui l'a tiré, à hauteur de poitrine. */
  private sendBack(foe: Foe, id: 'renvoi' | 'volante' = 'renvoi', w: { power: number; damage: number } = ART.renvoi): void {
    muzzle.copy(this.eye); muzzle.y -= 0.25;
    this.throwAt(muzzle, foe, w.power, this.ctx.stats().damage * this.power() * w.damage, -1);
    this.art(id, 1);
  }
  /** Pied volant : un trait, deux plus faibles, ou un seul très lourd qui se fait attendre. */
  private feather(source: number): void {
    const f = this.foe(source); if (!f) return;
    if (this.forks('volante', 1)) { if (this.plume > 0) return; this.plume = FOURCHE.volante.rest; this.sendBack(f, 'volante', FOURCHE.volante.heavy); return; }
    if (!this.forks('volante', 0)) { this.sendBack(f, 'volante', VOIE.volante); return; }
    this.sendBack(f, 'volante', FOURCHE.volante.twin);
    const list = this.ctx.foes().list; let next: Foe | null = null, near = Infinity;
    for (let n = 0; n < list.length; n++) { const o = list[n], d = Math.hypot(o.position.x - f.position.x, o.position.z - f.position.z); if (o.alive && o.id !== f.id && d < near && this.ctx.level().lineOfSight(this.eye, probe.set(o.position.x, o.position.y + o.height * 0.65, o.position.z))) { next = o; near = d; } }
    if (next) this.sendBack(next, 'volante', FOURCHE.volante.twin);
  }
  /** Trait envoyé sur un Sourd, chute comprise. */
  private throwAt(from: THREE.Vector3, foe: Foe, power: number, damage: number, last: number): void {
    const speed = arrowSpeed(power);
    aim.set(foe.position.x, foe.position.y + foe.height * 0.65, foe.position.z).sub(from);
    const t = aim.length() / speed;
    aim.y += 0.5 * BOW.gravity * t * t;
    this.arrows.shoot(from, aim, speed, damage, false, false, null, false, last);
  }
  private hurtEvent(hit: IncomingHit, amount: number, result: HitResult): void {
    this.ctx.bus.emit('player:hurt', { amount, from: hit.from, dir: hit.dir, result, source: hit.sourceId });
  }
  private die(sourceId: number): void {
    this.hp = 0; this.alive = false;
    this.release(); this.swing.cancel(); this.anvil.clear(); this.haul.clear(); this.crash.clear(); this.endRally(); this.combo.reset();
    const foe = this.ctx.foes().list.find((f) => f.id === sourceId);
    this.emote('defeat');
    this.ctx.bus.emit('player:death', { by: foe?.kind ?? null });
  }

  /* --- esquive --- */
  private dodge(): void {
    if (this.gone.is('esquive')) { this.plant(); return; }
    if (this.input.take('space')) this.dodgePress = BUFFER.dodge;
    if (this.dodgePress <= 0 || !this.move.canDodge() || this.swing.phase === 'active' || this.casting) return;
    this.dodgePress = 0;
    const had = this.breath.value, side = Math.sign(this.input.strafe), ahead = Math.sign(this.input.forward), way: StepWay = ahead > 0 ? 'avant' : ahead < 0 ? 'arriere' : 'cote', { appui } = this.ctx.stats();
    // Deux temps : la seconde, de côté et tout de suite, est offerte ; la troisième se paie.
    const second = appui === 'cote' && way === 'cote' && this.chained === 1 && this.stepAge < APPUI.cote.within;
    const rolls = !second && this.temper.rolls; if (!second && !rolls && !this.pay(STAMINA.dodge * this.temper.toll * (appui === 'avant' ? APPUI.avant.cost : 1))) return;
    this.temper.step(); if (rolls) { this.riposte = Math.max(this.riposte, GUARD.riposteWindow); this.art('temper_delie', 0.9); }
    this.chained = appui === 'cote' && way === 'cote' && !second ? 1 : 0; this.stepAge = 0; this.bumped = false;
    this.dodgePaid = had - this.breath.value; this.dodgeDrained = this.breath.exhausted; this.dodgeAge = 0; this.nimble = ART.encoche.time; if (this.has('encoche')) this.tie('encoche'); this.dodgeAt.copy(this.position);
    if (this.swing.busy) this.view.interrupt();
    this.swing.cancel(); this.shove.cancel(); this.lower(); this.dodgedFrom = -1;
    this.move.startDodge(side, ahead, this.yaw, appui === way && way !== 'cote' ? APPUI[way].reach : 1, appui === 'avant'); if (this.chained) this.move.hurry(APPUI.cote.wait);
    this.react('large'); this.ctx.bus.emit('player:dodge', { way }); this.swore('esquive'); if (second) this.art('appui_cote', 0.8); else if (appui === way && way === 'arriere') this.art('appui_arriere', 1);
  }
  /** Sans esquive : il s'ancre. Le geste en cours s'arrête, les pieds aussi. */
  private plant(): void {
    if (this.input.take('space')) this.dodgePress = BUFFER.dodge;
    if (this.dodgePress <= 0 || !this.gone.ready || !this.move.grounded || this.swing.phase === 'active' || this.casting) return;
    this.dodgePress = 0; if (!this.pay(RENONCE.esquive.cost)) return;
    if (this.swing.busy) this.view.interrupt(); this.swing.cancel(); this.shove.cancel(); this.lower();
    this.gone.plant(); this.velocity.x *= RENONCE.esquive.slow; this.velocity.z *= RENONCE.esquive.slow; this.shake(0.12); this.art('renonce_esquive', 1);
  }
  /** Le pas qui entre : le premier Sourd croisé est jeté sur le côté. Le chef ne bouge pas, on le contourne quand même. */
  private bump(): void {
    if (this.bumped || !this.move.slips || this.move.dodge <= 0) return; const list = this.ctx.foes().list, p = this.position, { x: vx, z: vz } = this.velocity, v = Math.hypot(vx, vz) || 1, { touch, push, stagger } = APPUI.avant;
    for (let n = 0; n < list.length; n++) {
      const f = list[n], x = f.position.x - p.x, z = f.position.z - p.z; if (!f.alive || isChief(f.kind) || Math.hypot(x, z) > f.radius + MOVE.radius + touch) continue;
      const s = (vx * z - vz * x) < 0 ? -1 : 1, nx = (-vz / v) * s, nz = (vx / v) * s; this.bumped = true;
      f.takeHit({ amount: 0, dir: 'up', kind: 'area', source: 'arsenal', point: new THREE.Vector3(f.position.x - nx * f.radius, f.position.y + f.height * 0.6, f.position.z - nz * f.radius), push: new THREE.Vector3(nx * push, 0, nz * push) });
      if (f.kind !== 'enclume') f.stagger(stagger); this.art('appui_avant', 1); return;
    }
  }
  /** Une seule par esquive, même au milieu de plusieurs coups. */
  private perfect(source: number): void {
    this.dodgeAge = Infinity;
    const k = wary(this.ctx.stats().wary, 'esquive'); this.riposte = GUARD.riposteWindow * k;
    this.breath.refund(this.dodgePaid * k); this.fold('esquive');
    if (this.dodgeDrained) this.breath.exhausted = false;
    this.combo.gain(COMBO.dodge);
    if (this.walks('volante')) this.feather(source);
    if (this.apt('pied')) { this.airy = APT.pied; this.art('corps_pied', 1); }
    this.ctx.bus.emit('player:perfect', { at: this.position.clone() });
    this.ctx.bus.emit('slowmo', { rate: PERFECT.slow, time: PERFECT.slowTime });
  }

  /* --- compétence --- */
  private useSkill(st: HeroStats): void {
    if (this.gone.is('competence')) { this.pour(); return; }
    if (!this.interactor.close && this.input.take('use')) {
      // Presque prête : l'appui est retenu.
      if (this.skill.cooldown > BUFFER.skill - 0.05 || this.skill.active > 0) this.refuse(); else this.skillPress = BUFFER.skill;
    }
    if (this.skillPress <= 0 || this.skill.cooldown > 0 || this.skill.active > 0 || this.swing.phase === 'active' || this.casting) return;
    this.skillPress = 0;
    // Une compétence apprise d'un autre garde ses règles à lui ; le corps, lui, reste celui du héros.
    const own = this.id ?? st.hero, id = st.skill ?? own; if (own === 'sifa') this.bow.cancel();
    this.skill.cooldown = st.skillCooldown;
    this.swing.cancel(); this.shove.cancel(); this.lower(); this.queued = null; this.holding = false; this.shovePress = 0;
    let duration: number = SKILL.anvilWindup; const { accent } = st, use = this.moment(st);
    if (id === 'brenna') {
      const defi = this.has('defi');
      duration = this.skill.active = defi ? ART.defi.time : this.has('serment') ? ART.serment.time : SKILL.rallyTime;
      if (accent === 'foule') { duration = this.skill.active *= ACCENT.cri.foule.time; this.jolt('accent_foule', this.position, ACCENT.cri.foule); }
      else if (accent === 'peine') { this.heal(st.maxHp * ACCENT.cri.peine); this.art('accent_peine', 1); }
      else if (accent === 'entree') duration = this.skill.active *= ACCENT.cri.entree;
      if (defi) this.jolt('defi', this.position, ART.defi);
      this.breath.free = true; this.breath.exhausted = false;
      this.view.castSkill(0.55, id); this.brieve('skill', 0.55); this.shake(0.3);
    } else if (id === 'oric') { this.anvil.begin(accented(this.has('faille') ? FAILLE : this.has('appel') ? APPEL : SLAM, accent)); this.view.castSkill(0.75, id); }
    else if (id === 'ilse') { duration = HAUL.windup; this.haul.begin(this.has('rafle') ? 'rafle' : this.has('treuil') ? 'treuil' : 'droit', HAUL.windup, HAUL.near * WEAPONS[own].reach / WEAPONS.ilse.reach, clasp(own === 'ilse' ? HAUL : HAUL.lent, accent)); this.view.castSkill(THROW_TIME, id); this.brieve('skill', THROW_TIME); }
    else { duration = 0.4; this.view.castSkill(0.4, id); this.volley(st, accent); this.brieve('skill', 0.4); if (accent === 'peine') { this.move.startDodge(0, -1, this.yaw); this.art('accent_peine', 1); } }
    this.ctx.bus.emit('player:skill', { name: SKILL.names[id], duration, use }); this.swore('competence');
  }
  /** À quel moment la compétence part : la blessure passe avant la foule. */
  private moment(st: HeroStats): SkillUse {
    if (this.hp < st.maxHp * ACCENT.low) return 'peine'; const list = this.ctx.foes().list; let near = 0;
    for (let n = 0; n < list.length; n++) { const f = list[n]!; if (f.alive && Math.hypot(f.position.x - this.position.x, f.position.z - this.position.z) - f.radius < ACCENT.near) near++; }
    return near >= ACCENT.many ? 'foule' : 'entree';
  }
  private volley(st: HeroStats, accent?: SkillUse): void {
    const v = accent === 'foule' || accent === 'entree' ? ACCENT.volee[accent] : { count: 1, share: 1 };
    if (this.has('couronne')) {
      const count = Math.round(ART.couronne.count * v.count);
      for (let n = 0; n < count; n++) this.loose(st, BOW.volleyDraw, n / count * Math.PI * 2, false, null, ART.couronne.damage * v.share, Math.min(0, this.pitch) * 0.3 - 0.03);
      this.art('couronne', 2);
    } else {
      const count = Math.round(BOW.volleyCount * v.count), half = (count - 1) / 2, step = this.has('faisceau') ? ART.faisceau : BOW.volleyStep;
      for (let n = 0; n < count; n++) this.loose(st, BOW.volleyDraw, (n - half) * step, false, null, v.share);
    }
    this.view.loosed(1.5); this.shake(0.22);
  }

  /* --- attaque --- */
  private attack(dt: number, st: HeroStats): void {
    const i = this.input, bow = (this.id ?? st.hero) === 'sifa', cut = i.take('attack');
    // Geste annulé ou appui expiré : sa riposte ne survit que dans le délai d'origine.
    if (!this.queued && !this.bow.drawing && !(this.swing.busy && !this.swing.committed)) this.claimed = false;
    if (i.take('thrust')) { this.queued = 'thrust'; this.queuedFor = BUFFER.attack; this.guardDue = false; this.bow.cancel(); this.claim(); }
    else if (cut) {
      if (!this.breath.canAct && !this.wind.can(this.hp, st.maxHp)) this.refuse();
      else if (i.guard && this.riposte <= 0) {
        // En garde, le clic pousse : il ne frappe pas en plus, mais tenu, il enchaînera quand la garde se baissera.
        this.holding = true;
        if (this.shove.wait > BUFFER.shove - 0.05) this.refuse(); else this.shovePress = BUFFER.shove;
      } else {
        this.queued = 'cut'; this.queuedFor = BUFFER.attack; this.holding = true;
        // Riposte ouverte : le clic frappe même garde tenue. Elle remontera ensuite, sans parade gratuite.
        if (this.riposte > 0) { this.guardDue = false; this.guardPress = this.shovePress = 0; this.claim(); }
      }
    }
    if (!i.attack) this.holding = false;
    if (!this.holding) this.resume = false;
    this.bash();
    // À l'arc, tenir le clic ne rebande pas tout seul, sauf au sortir d'une bourrade.
    if (bow && this.resume && !this.guard.up && !this.queued) { this.resume = false; this.queued = 'cut'; this.queuedFor = BUFFER.attack; }
    if (bow) this.shootBow(dt, st);
    if ((this.guard.up && !this.queued) || this.shove.busy || this.swing.busy || this.casting || this.move.dodge > 0 || this.bow.drawing) return;
    let kind = this.queued ?? (this.holding && !bow ? 'cut' : null);
    if (!kind || (bow && kind === 'cut')) return;
    const chained = this.queued === null;
    this.queued = null;
    if (!this.breath.canAct) { if (!this.wind.can(this.hp, st.maxHp)) { this.holding = false; this.refuse(); return; } this.hp = this.wind.push(this.hp, st.maxHp); this.art('souffle_force', 0.5); }
    const w = WEAPONS[this.id ?? st.hero], base = st.swingTime > 0 ? st.swingTime : w.time;
    this.lower(); this.claim(); this.charge = kind === 'cut' && this.move.running && this.walks('fer_de_lance');
    // À la lance, un clic sans direction pique droit devant ; un mouvement de souris la fait balayer.
    const way = this.mouse(AIM.swingPixels); if (w.shaft && !way) kind = 'thrust';
    this.swing.begin(kind, way ?? fallbackDirection(this.lastDir), kind === 'thrust' ? w.thrustTime * base / w.time : base, w, chained);
  }
  private claim(): void { if (this.riposte > 0) this.claimed = true; }
  /** Un seul coup par riposte. */
  private spendRiposte(): boolean { const on = this.claimed || this.riposte > 0 || this.temper.loaded; this.claimed = false; this.riposte = 0; return on; }
  private bash(): void {
    if (this.shovePress <= 0) return;
    // Garde relâchée avant que le geste parte : l'appui redevient un coup.
    if (!this.input.guard) { this.shovePress = 0; this.queued = 'cut'; this.queuedFor = BUFFER.attack; return; }
    if (!this.guard.up || this.shove.wait > 0) return;
    this.shovePress = 0;
    const ram = this.has('belier'), round = this.has('moulinet');
    if (!this.pay(SHOVE.cost * (ram ? ART.belier.cost : 1))) return;
    this.resume = this.holding;
    // En avançant, la Percée emporte Brenna ; sans avancer, le Bond écarte Sifa. L'autre cas reste la bourrade de toujours.
    this.carry = this.input.forward > 0 && this.has('percee') ? 1 : this.input.forward <= 0 && this.has('bond') ? -1 : 0;
    this.shove.begin(this.carry > 0, ram, round); this.view.shove();
    if (this.carry) this.art(this.carry > 0 ? 'percee' : 'bond', 1); else if (ram) this.art('belier', 1); else if (round) this.art('moulinet', SHOVE.reach);
  }
  private shoved(hits: number): void {
    if (hits > 0) this.ctx.bus.emit('hitstop', { ms: SHOVE.hitstop });
    if (hits > 0) this.fold('bourrade');
    this.ctx.bus.emit('player:shove', { hits });
  }
  private shootBow(dt: number, st: HeroStats): void {
    const w = WEAPONS.sifa, time = BOW.drawTime * (st.swingTime > 0 ? st.swingTime / w.time : 1) * (this.keen > 0 ? (this.forks('tireuse', 0) ? FOURCHE.tireuse.twice : this.forks('tireuse', 1) ? FOURCHE.tireuse.held : VOIE.tireuse) : this.nimble > 0 && this.has('encoche') ? ART.encoche.draw : 1);
    if (this.queued === 'cut' && this.bow.ready && !this.swing.busy && !this.shove.busy && this.move.dodge <= 0) {
      this.queued = null; this.lower(); this.claim(); this.spot();
      this.bow.begin(time); this.keen = Math.max(0, this.keen - 1); this.ctx.bus.emit('player:draw', { time });
    }
    const power = this.bow.update(dt, this.input.attack);
    if (power < 0) return;
    const drawn = power > FULL ? 'plein' : 'vif'; this.follow(drawn, st); if (this.serie.won) this.relay = SERIE.arrow;
    const riposte = this.spendRiposte(); this.spend(BOW.cost * this.knot.toll('trait') * this.temper.swing() * this.serie.toll * (drawn === 'vif' && st.frappe === 'plein' ? 1 + FRAPPE.plein.extra : 1));
    // Une seule riposte par parade ou esquive parfaite : ce trait l'emporte.
    this.loose(st, power, 0, riposte, this.prey, 1, this.pitch, drawn);
    this.view.loosed(0.6 + 0.6 * power); this.brieve('loose', BOW.recover); this.shake(0.06 + 0.1 * power);
    this.ctx.bus.emit('player:swing', { dir: 'up', kind: 'arrow', chain: 0, way: drawn });
  }
  /** Retient les Sourds à achever devant elle : le chancellement peut finir avant que le trait n'arrive. */
  private spot(): void {
    const list = this.ctx.foes().list, p = this.position;
    this.prey.length = 0;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (f.finishable && Math.abs(bearing(p.x, p.z, this.yaw, f.position.x, f.position.z)) < Math.PI / 2) this.prey.push(f.id);
    }
  }
  private loose(st: HeroStats, power: number, spread: number, riposte = false, prey: readonly number[] | null = null, share = 1, pitch = this.pitch, draw: Draw = null): void {
    const yaw = this.yaw + spread, c = Math.cos(pitch), full = power > FULL, bounce = full && this.has('ricochet');
    aim.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
    // Le trait part de l'arc et rejoint l'axe du regard à une quinzaine de mètres.
    muzzle.copy(this.eye).addScaledVector(aim, 0.3); muzzle.y -= 0.1;
    aim.multiplyScalar(15).add(this.eye).sub(muzzle);
    this.arrows.shoot(muzzle, aim, arrowSpeed(power) * arrowReach(st.reach), st.damage * this.power() * arrowDamage(power) * share, full && !bounce, riposte, prey, bounce, -1, draw);
  }
  private arrowHit(h: ArrowHit): boolean {
    const finish = h.foe.finishable === true || (h.marked && h.foe.hp < h.foe.maxHp * EXECUTE.below);
    const hit: OutgoingHit = { amount: blow(h.foe, h.damage * (h.first ? this.gaze(h.foe) : 1) * (finish ? 1 : this.close(h)), finish), dir: h.dir, kind: 'arrow', point: h.point, push: h.push, source: 'hero', crit: h.head || h.riposte, stagger: chill(this.ctx, h.foe, h.point), burn: this.ctx.stats().flaming || this.wait.on('feu') ? ATTENTE.feu.burn : undefined };
    h.foe.takeHit(hit);
    const killed = !h.foe.alive;
    if (killed && h.draw === 'plein' && this.ctx.stats().frappe === 'plein') { this.breath.refund(FRAPPE.plein.breath); this.art('frappe_plein', 0.5, h.point); }
    if (h.first && h.draw) {
      this.serie.touched(h.draw);
      if (h.draw === 'vif' && this.relay > 0) { this.relay = 0; if (!killed && h.foe.kind !== 'enclume' && !isChief(h.foe.kind)) h.foe.stagger(SERIE.relais.stagger); this.art('serie_relais', 0.5, h.point); }
    }
    if (h.first) { this.combo.gain(COMBO.hit); if (h.riposte) this.melt(h.foe); }
    if (h.head && this.walks('tireuse')) { this.keen = this.forks('tireuse', 0) ? 2 : 1; if (this.forks('tireuse', 1)) this.breath.refund(FOURCHE.tireuse.breath); this.art('tireuse', 0.5, h.point); }
    if (!killed && h.foe.kind !== 'enclume' && !isChief(h.foe.kind) && this.has('cloue')) { const tied = h.first && this.untie('cloue', h.point); if (h.head || tied) { h.foe.stagger(tied ? NOEUD.cloue : ART.cloue); this.art('cloue', 0.5, h.point); } }
    if (h.bounce) this.bounce(h);
    // Plein arc : le trait cloue ; de près, il arrête net.
    if (finish && killed) this.execute(h.foe, h.point, true); else this.ctx.bus.emit('hitstop', { ms: h.head || killed ? 52 : 24 });
    return killed;
  }
  /** Corde vive : un trait lâché tôt vaut de près, et perd de loin. */
  private close(h: ArrowHit): number {
    if (h.draw !== 'vif' || this.ctx.stats().frappe !== 'vif') return 1;
    if (Math.hypot(h.foe.position.x - this.position.x, h.foe.position.z - this.position.z) > FRAPPE.vif.near) return FRAPPE.vif.less;
    this.art('frappe_vif', 0.5, h.point); return FRAPPE.vif.more;
  }
  /** Le large : le coup de côté est fini, on compte ceux qu'il a touchés. */
  private tally(w: WeaponTuning): void {
    this.counting = false; const n = this.striker.reached; if (!n || this.ctx.stats().frappe !== 'cote') return;
    if (n >= FRAPPE.cote.many) { this.breath.refund(w.sideCost); this.art('frappe_cote', 0.8); } else this.spend(w.sideCost * FRAPPE.cote.extra);
  }
  /** Un trait plein arc repart vers le Sourd le plus proche de celui qu'il vient de frapper. */
  private bounce(h: ArrowHit): void {
    const list = this.ctx.foes().list; let next: Foe | null = null, near: number = ART.ricochet.range;
    for (let n = 0; n < list.length; n++) {
      const f = list[n], d = Math.hypot(f.position.x - h.point.x, f.position.z - h.point.z);
      if (!f.alive || f.id === h.foe.id || d >= near || !this.ctx.level().lineOfSight(h.point, probe.set(f.position.x, f.position.y + f.height * 0.65, f.position.z))) continue;
      near = d; next = f;
    }
    if (!next) return;
    this.throwAt(h.point, next, ART.ricochet.power, h.damage * (this.untie('ricochet', h.point) ? NOEUD.ricochet : ART.ricochet.damage), h.foe.id);
    this.art('ricochet', 0.5, h.point);
  }
  private advanceSwing(dt: number, st: HeroStats): void {
    const m = this.swing, w = WEAPONS[this.id ?? st.hero];
    if (!m.busy) return;
    if (!m.committed) { const d = this.mouse(AIM.swingPixels); if (d) m.redirect(d); }
    const before = m.phase, engaged = m.advance(dt), thrust = m.kind === 'thrust';
    if (before === 'windup' && m.phase === 'active') {
      // La lame part : le corps et la vue partent avec elle, pas au moment du clic.
      this.rig.swing(m.dir, thrust ? 0.5 : w.heavy ? 1.9 : 1.15);
      const step = thrust ? (this.has('fente') ? ART.fente.step : 3) : this.charge ? (this.forks('fer_de_lance', 0) ? FOURCHE.fer_de_lance.step : VOIE.fer_de_lance.step) : w.heavy ? 1.9 : 1.2;
      if (this.input.forward >= 0 && this.move.grounded) this.move.shove(-Math.sin(this.yaw) * step, -Math.cos(this.yaw) * step);
    }
    if (before === 'active' && m.phase === 'recover' && !thrust && m.dir === 'down' && this.has('fracas')) {
      this.crash.begin(this.wide ? FRACAS_WIDE : FRACAS, (id) => this.striker.struck(id)); this.spend(ART.fracas.cost);
      this.art('fracas', (this.wide ? FRACAS_WIDE : FRACAS).radius, probe.set(this.position.x - Math.sin(this.yaw) * FRACAS.ahead, this.position.y, this.position.z - Math.cos(this.yaw) * FRACAS.ahead));
    }
    if (before === 'active' && m.phase === 'recover' && !thrust && (m.dir === 'left' || m.dir === 'right')) this.counting = true;
    if (!engaged) return;
    this.lastDir = m.dir;
    const vertical = m.dir === 'up' || m.dir === 'down';
    const way = thrust ? 'estoc' : vertical ? 'haut' : 'cote'; this.follow(way, st); const link = this.serie.won ? this.serie.link : null;
    const toll = this.knot.toll(way), lunge = thrust && this.untie('fente'), riposte = this.spendRiposte() || lunge || link === 'pointe' || link === 'dague', side = !thrust && !vertical, mow = side && this.reap > 0 && this.walks('faucheuse'), round = mow || (side && this.has('ronde') && (riposte || this.untie('ronde')));
    this.wide = !thrust && m.dir === 'down' && this.untie('fracas');
    this.striker.begin(riposte, this.eye, this.yaw, (st.reach > 0 ? st.reach : w.reach) * (mow && this.forks('faucheuse', 0) ? FOURCHE.faucheuse.reach : 1), this.shove.chasing ? CHASE.beyond : LUNGE.beyond, round, link === 'va' ? SERIE.va.push : 1, link === 'croix' ? SERIE.croix.stagger : 0);
    if (thrust && this.untie('crochet')) this.striker.knot = 'crochet'; else if (this.knot.taut && this.has('talon')) this.striker.knot = 'talon';
    if (link) this.art(`serie_${link}`, 0.6, probe.set(this.position.x - Math.sin(this.yaw) * 1.4, this.position.y + 1, this.position.z - Math.cos(this.yaw) * 1.4));
    if (round) this.art(mow ? 'faucheuse' : 'ronde', st.reach); if (mow && --this.mows <= 0) this.reap = 0;
    this.reachOut(w, st, thrust);
    this.view.swing(m); this.rig.windup(m.dir, thrust ? 0.4 : w.heavy ? 1.5 : 0.9);
    this.ctx.bus.emit('player:swing', { dir: m.dir, kind: thrust ? 'thrust' : w.heavy ? 'heavy' : 'light', chain: m.chain, way });
    if (!lunge) this.spend(toll * (thrust ? w.thrustCost + (this.has('fente') ? ART.fente.cost : 0) : vertical ? w.verticalCost : w.sideCost) * this.temper.swing() * this.serie.toll);
  }
  /** Un coup part : répond-il à celui qui vient de toucher ? */
  private follow(way: StrikeWay, st: HeroStats): void { this.serie.next(way, st.serie); if (this.serie.link) this.ctx.bus.emit('player:serie', { way: this.serie.link }); }
  /** Appel du pied : une cible au centre du regard, juste hors d'allonge, attire le pas. Jamais la vue, ni à reculons, ni à travers un mur.
   * Un Sourd que la bourrade vient d'écarter est attendu là où il sera à l'impact, et rattrapé de plus loin. */
  private reachOut(w: WeaponTuning, st: HeroStats, thrust: boolean): void {
    if (this.input.forward < 0 || !this.move.grounded) return;
    const list = this.ctx.foes().list, e = this.eye, reach = (st.reach > 0 ? st.reach : w.reach) * (thrust ? 1.12 : 1), level = this.ctx.level();
    const delay = this.swing.duration * (w.windup + w.active * CHASE.at) - AIM.afterClick;
    let best: Foe | null = null, need = Infinity, chase = false, bx = 0, bz = 0;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive) continue;
      const chased = this.shove.chases(f.id), at = chased ? this.foresee(f, delay) : f.position;
      const d = Math.hypot(at.x - e.x, at.z - e.z), gap = d - f.radius - reach;
      if (gap >= Math.min(need, chased ? CHASE.beyond : LUNGE.beyond) || Math.abs(bearing(e.x, e.z, this.yaw, at.x, at.z)) > Math.asin(Math.min(1, f.radius / Math.max(d, 0.01))) + LUNGE.slack) continue;
      const sight = Math.tan(this.pitch) * d - 0.2, feet = f.position.y - e.y;
      if (sight < feet - 0.45 || sight > feet + f.height + 0.45) continue;
      if (!level.lineOfSight(e, probe.set(at.x, f.position.y + f.height * 0.65, at.z))) continue;
      // Quelqu'un est déjà à portée : rien à rattraper.
      if (gap <= 0) return;
      best = f; need = gap; chase = chased; bx = at.x; bz = at.z;
    }
    if (!best) return;
    const dx = bx - e.x, dz = bz - e.z, l = Math.hypot(dx, dz), drag = this.input.forward || this.input.strafe ? MOVE.accel : MOVE.brake;
    // La vitesse donnée s'amortit : divisée par le freinage, elle vaut la distance voulue.
    let v = Math.min(chase ? CHASE.step : LUNGE.step, need + 0.12) * drag;
    if (chase) {
      // Le pas doit être fait à l'impact ; élan de la marche compris, il reste plus lent qu'une esquive.
      const along = Math.max(0, (this.velocity.x * dx + this.velocity.z * dz) / l);
      v = Math.max(0, Math.min(v / (1 - Math.exp(-drag * delay)), CHASE.speed - along));
    }
    this.move.shove(dx / l * v, dz / l * v);
  }
  /** Place d'un Sourd repoussé dans `delay` secondes ; la sienne si un mur doit l'arrêter avant. */
  private foresee(f: Foe, delay: number): THREE.Vector3 {
    const k = (f as Reeling).knock;
    ahead.copy(f.position);
    if (!k) return ahead;
    const t = (1 - Math.exp(-SHOVE.drag * delay)) / SHOVE.drag;
    ahead.x += k.x * t; ahead.z += k.z * t; ahead.y += f.height * 0.65;
    if (!this.ctx.level().lineOfSight(this.eye, ahead)) ahead.copy(f.position);
    return ahead;
  }
  private execute(foe: Foe, point: THREE.Vector3, shot = false): void {
    const hp = this.hp, st = this.ctx.stats(), way = this.ending(foe), own = st.fin, right = own !== undefined && this.ends[own];
    this.view.finish(shot);
    this.heal(own === 'foule' ? 0 : this.creed.finish * EXECUTE.heal * (st.pli === 'coup' ? PLI.heal : 1) * (own !== 'peine' ? 1 : right ? FIN.peine : 0));
    if (!((own === 'ecart' && this.ends.foule) || (own === 'suite' && !right))) this.breath.refund(EXECUTE.stamina);
    if (own && right) {
      if (own === 'foule') this.jolt('fin_foule', foe.position, FIN.foule, foe.id);
      else { if (own === 'ecart') this.skill.cooldown = Math.max(0, this.skill.cooldown - FIN.ecart); else if (own === 'suite') this.riposte = Math.max(this.riposte, FIN.suite); this.art(`fin_${own}`, 0.8, point); }
    }
    this.fold('coup'); this.store();
    if (this.skill.active > 0 && this.has('serment')) { this.skill.active = Math.min(ART.serment.most, this.skill.active + ART.serment.more); this.art('serment', 1.5); }
    this.reap = this.forks('faucheuse', 0) ? FOURCHE.faucheuse.long : this.forks('faucheuse', 1) ? FOURCHE.faucheuse.twice : VOIE.faucheuse; this.mows = this.forks('faucheuse', 1) ? 2 : 1; if (this.walks('seisme')) this.jolt('seisme', foe.position, this.fork<Jolt>('seisme', FOURCHE.seisme, VOIE.seisme));
    if (this.tempered('trempe_braise')) this.kindle(foe);
    if (this.apt('bras')) this.jolt('corps_bras', foe.position, APT.bras, foe.id);
    if (this.combo.full && this.ctx.stats().elan === 'sommet') { this.combo.pour(); this.breath.exhausted = false; this.breath.refund(this.breath.max); this.jolt('elan_sommet', this.position, FLOW.sommet, foe.id); }
    this.ctx.bus.emit('hitstop', { ms: HITSTOP_MAX });
    this.ctx.bus.emit('player:execute', { foe, point, heal: this.hp - hp, ...(way && { way }) });
  }
  /** Dans quelle situation il achève. Plusieurs peuvent être vraies ; on retient la plus pressante. */
  private ending(dead: Foe): EndWay | null {
    const e = this.ends, list = this.ctx.foes().list; let near = 0;
    for (let n = 0; n < list.length; n++) { const f = list[n]!; if (f.alive && f.id !== dead.id && Math.hypot(f.position.x - dead.position.x, f.position.z - dead.position.z) - f.radius < FIN.near) near++; }
    e.peine = this.hp < this.ctx.stats().maxHp * FIN.low; e.suite = this.wake > 0; e.foule = near >= FIN.many; e.ecart = near <= FIN.alone; this.wake = FIN.within;
    return e.peine ? 'peine' : e.suite ? 'suite' : e.foule ? 'foule' : e.ecart ? 'ecart' : null;
  }
  /** L'arme gravée reconnaît les siens : au premier coup, ou quand ils tombent. */
  private marked(foe: Foe, killed: boolean): void {
    const g = this.ctx.stats().grave; if (!g || g.kind !== foe.kind || !this.alive) return;
    if (g.how === 'effroi') { if (killed || this.known.has(foe.id)) return; this.known.add(foe.id); foe.stagger(GRAVE.effroi); this.art('grave_effroi', 0.6, foe.position); return; }
    if (!killed) return;
    if (g.how === 'moisson') { this.breath.refund(GRAVE.moisson.breath); this.heal(GRAVE.moisson.heal); this.art('grave_moisson', 0.8); } else this.jolt('grave_deroute', foe.position, GRAVE.deroute);
  }
  /** Le tour de main du joueur et la botte d'un champion, si c'est leur moment et qu'ils sont revenus. */
  private knack(on: TourWhen): void {
    const { tour, botte } = this.ctx.stats(); if (!this.alive) return;
    if (tour?.on === on && this.knackWait <= 0) { this.knackWait = TOUR.rest[on]; this.trick(tour.what); }
    if (botte?.on === on && this.thrustWait <= 0) { this.thrustWait = TOUR.rest[on]; this.trick(botte.what); }
  }
  private trick(what: TourWhat): void {
    if (what === 'ecart') { this.clear(); this.art('tour_ecart', TOUR.ecart.radius); }
    else if (what === 'braises') { this.ignite(this.position, TOUR.braises, -1); this.art('tour_braises', TOUR.braises.radius); }
    else if (what === 'elan') { this.fleet = TOUR.elan.time; this.art('tour_elan', 1); }
    else if (what === 'ecorce') { this.bark = TOUR.ecorce; this.art('tour_ecorce', 1); }
    else { this.skill.cooldown = Math.max(0, this.skill.cooldown - TOUR.reprise); this.art('tour_reprise', 1); }
  }
  /** Écarte ceux qui serrent le héros, sans mal ni mise à mort. Le chef ne bouge pas ; le poids des autres borne leur recul. */
  private clear(): void {
    const list = this.ctx.foes().list, p = this.position, { radius, push, stagger } = TOUR.ecart;
    for (let n = 0; n < list.length; n++) {
      const f = list[n], x = f.position.x - p.x, z = f.position.z - p.z, l = Math.hypot(x, z);
      if (!f.alive || isChief(f.kind) || l - f.radius > radius || !this.ctx.level().lineOfSight(this.eye, probe.set(f.position.x, f.position.y + f.height * 0.65, f.position.z))) continue;
      const nx = l > 0.05 ? x / l : -Math.sin(this.yaw), nz = l > 0.05 ? z / l : -Math.cos(this.yaw);
      f.takeHit({ amount: 0, dir: 'up', kind: 'area', source: 'arsenal', point: new THREE.Vector3(f.position.x - nx * f.radius, f.position.y + f.height * 0.6, f.position.z - nz * f.radius), push: new THREE.Vector3(nx * push, 0, nz * push) });
      if (f.kind !== 'enclume') f.stagger(stagger);
    }
  }
  /** Trempe à la braise : le feu saute du corps à ceux qui l'entourent. */
  private kindle(dead: Foe): void { if (this.ignite(dead.position, TREMPE.braise, dead.id)) this.art('trempe_braise', TREMPE.braise.radius, dead.position); }
  /** Met le feu autour d'un point. Le chef n'y prend pas. */
  private ignite(at: THREE.Vector3, { radius, burn }: { radius: number; burn: number }, skip: number): boolean {
    const list = this.ctx.foes().list; let caught = false;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || f.id === skip || isChief(f.kind) || Math.hypot(f.position.x - at.x, f.position.z - at.z) - f.radius > radius) continue;
      f.takeHit({ amount: 0, dir: 'up', kind: 'area', source: 'hero', burn, point: new THREE.Vector3(f.position.x, f.position.y + f.height * 0.6, f.position.z), push: new THREE.Vector3() }); caught = true;
    }
    return caught;
  }
  /** Trempe à la fonte : la riposte coule, et il ne faut pas rester là. */
  /** Sans compétence : ripostes et coups de grâce gardent une onde. */
  private store(): void { if (this.gone.load()) this.art('renonce_charge', 0.6); }
  /** La touche en libère une, là où il est. */
  private pour(): void {
    if (!this.interactor.close && this.input.take('use')) { if (this.gone.waves > 0) this.skillPress = BUFFER.skill; else this.refuse(); }
    if (this.skillPress <= 0 || this.swing.phase === 'active' || this.casting || !this.gone.pour()) return;
    this.skillPress = 0; this.bow.cancel(); this.swing.cancel(); this.shove.cancel(); this.lower(); this.queued = null; this.holding = false; this.shovePress = 0;
    this.view.castSkill(0.45, 'brenna'); this.brieve('skill', 0.45); this.shake(0.35);
    this.breath.exhausted = false; this.breath.refund(this.breath.max); this.heal(RENONCE.competence.heal);
    this.jolt('renonce_competence', this.position, RENONCE.competence, -1, this.ctx.stats().damage * this.power() * RENONCE.competence.share);
  }
  private melt(foe: Foe): void { this.store(); if (this.tempered('trempe_fonte')) this.ctx.bus.emit('hero:pour', { at: foe.position.clone() }); }
  private contact(first: boolean, killed: boolean, crit: boolean, foe: Foe, finished: boolean, point: THREE.Vector3): void {
    const w = WEAPONS[this.id ?? 'brenna'], hard = !killed && foe.height >= HARD_TARGET.height;
    // Un coup fatal traverse ; une carrure de fonte arrête la lame.
    this.swing.bite(w.bite * (first ? 1 : 0.45) * (hard ? HARD_TARGET.bite : killed ? 0.7 : 1), w.biteRate);
    // Repli : la pointe a mordu, elle reprend sa distance. Tenir « avancer » l'en empêche.
    if (first && this.swing.kind === 'thrust' && this.input.forward <= 0 && this.has('repli')) { this.move.shove(Math.sin(this.yaw) * ART.repli, Math.cos(this.yaw) * ART.repli); this.art('repli', 0.6); if (this.untie('repli')) this.breath.refund(NOEUD.repli); }
    // Trop près pour la pointe : c'est le Talon qui a défait le nœud.
    if (first && this.striker.knot === 'talon' && this.striker.shafted) this.untie('talon', foe.position);
    if (first && crit) this.melt(foe);
    if (first) { this.rush = this.charge; const { kind, dir } = this.swing; this.serie.touched(kind === 'thrust' ? 'estoc' : dir === 'up' || dir === 'down' ? 'haut' : 'cote'); }
    if (this.rush && (first || this.forks('fer_de_lance', 0))) {
      this.charge = false; if (this.forks('fer_de_lance', 1)) this.breath.refund(FOURCHE.fer_de_lance.breath); else if (!killed && foe.kind !== 'enclume' && !isChief(foe.kind)) foe.stagger(VOIE.fer_de_lance.stagger);
      if (first) this.art('fer_de_lance', 1);
    }
    if (first) {
      this.combo.gain(w.heavy ? COMBO.heavy : COMBO.hit);
      const power = (w.heavy ? 1.5 : 1) * (crit ? 1.25 : 1) * (hard ? 1.2 : 1);
      this.view.impact(this.swing.dir, power); this.rig.impact(this.swing.dir, power);
    }
    this.shake((first ? w.shake : w.shake * 0.35) * (crit ? 1.4 : 1));
    if (first) this.ctx.bus.emit('hitstop', { ms: Math.min(HITSTOP_MAX, w.hitstop * (killed || crit ? 1.45 : 1)) });
    if (finished) this.execute(foe, point);
  }
  private clang(): void { this.view.clang(this.swing.dir); this.shake(0.25); this.ctx.bus.emit('hitstop', { ms: 40 }); }

  /* --- déplacement et rendu --- */
  private walk(dt: number, st: HeroStats, active: boolean): void {
    const i = this.intent, k = this.input, tired = this.combat && this.breath.exhausted;
    i.strafe = active ? k.strafe : 0; i.forward = active ? k.forward : 0; i.speed = st.speed * k.pace * (this.fleet > 0 ? TOUR.elan.speed : 1);
    const held = this.dazed > 0 || this.guard.up || this.swing.busy || this.bow.drawing || this.casting;
    i.run = active && k.run && !held && !tired;
    if (active && !this.combat && k.soft) { i.run = false; i.speed = Math.min(i.speed * MOVE.softFactor, HUSH * 0.9); }
    i.factor = this.dazed > 0 ? REELING : this.casting ? 0.3 : this.guard.up ? MOVE.guardFactor : this.bow.drawing ? MOVE.drawFactor
      : this.swing.busy ? MOVE.swingFactor : tired ? this.wind.pace ?? MOVE.exhaustedFactor : 1;
    if (this.shove.busy && this.carry && this.move.grounded) {
      // Une vitesse tenue, que l'amortissement de la marche use à mesure.
      const v = (this.carry > 0 ? ART.percee : -ART.bond) * (k.forward || k.strafe ? MOVE.accel : MOVE.brake) * dt;
      this.move.shove(-Math.sin(this.yaw) * v, -Math.cos(this.yaw) * v);
    }
    const w = this.haul.winch;
    if (w && this.move.grounded) {
      // Treuil : une allure tenue, droite, comme la Percée.
      const x = w.x - this.position.x, z = w.z - this.position.z, l = Math.max(0.05, Math.hypot(x, z)), v = HAUL.winch.speed * (i.forward || i.strafe ? MOVE.accel : MOVE.brake) * dt;
      this.move.shove(x / l * v, z / l * v);
    }
    this.move.update(dt, i, this.yaw); this.bump();
    if (this.combat && this.move.running && this.airy <= 0) this.spend(st.runCost * dt);
  }
  private present(dt: number, st: HeroStats): void {
    this.wallIn -= dt;
    if (this.wallIn <= 0) {
      this.wallIn = 0.1;
      const c = Math.cos(this.pitch) * 0.85;
      probe.set(this.eye.x - Math.sin(this.yaw) * c, this.eye.y - 0.2, this.eye.z - Math.cos(this.yaw) * c);
      this.nearWall = !this.ctx.level().lineOfSight(this.eye, probe);
    }
    this.rig.update(dt, this.move, this.eye, this.yaw, this.pitch, this.alive);
    const v = this.viewState, m = this.move;
    v.guardUp = this.guard.up; v.guardDir = this.guard.dir; v.running = m.running; v.pace = m.pace; v.stride = m.stride;
    v.lookX = this.lookX; v.lookY = this.lookY; v.drawing = this.bow.drawing; v.draw = this.bow.draw; v.vy = this.velocity.y;
    v.lowered = !this.alive; v.bare = !this.combat; v.nearWall = this.nearWall; v.flaming = st.flaming || this.wait.on('feu'); v.boosted = this.breath.free;
    this.view.update(dt, v);
  }
  dispose(): void {
    for (const f of this.off) f(); this.input.dispose(); this.arrows.dispose(); this.anvil.dispose(); this.haul.dispose(); this.crash.dispose(); this.view.dispose();
  }
}
