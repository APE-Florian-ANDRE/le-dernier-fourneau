/** Une nuit, dans une arène : vagues, cartes, mort, relève et bilan. Chargé quand on part se battre. */
import { damp } from '../core/math';
import { isChief } from '../core/chief';
import { isNight } from '../core/route';
import type { Card, LevelId, NightSpec, PlaceRule } from '../core/types';
import { Companion, createDirector, PACE, Ring, VIGIL_SPEC, type Foes, type HoldNews } from '../foes';
import { Band } from '../game/band';
import { Besace } from '../game/besace';
import { Penombre } from '../game/penombre';
import { Miroir } from '../game/miroir';
import { Oreille } from '../game/oreille';
import { Porteur } from '../game/porteur';
import { Rapt } from '../game/rapt';
import { FLOW } from '../game/balance';
import { TRIP } from '../game/expedition';
import { Flambee } from '../game/flambee';
import { Fireside } from '../game/fireside';
import { Knell } from '../game/knell';
import { Mountain } from '../game/mountain';
import { SITE } from '../game/ouvrages';
import { RECALL_SAID } from '../game/rappel';
import type { GameHost, GameMode, Mood, NightOrder } from './mode';

/** Le numéro sous lequel la nuit se solde. */
const codeOf = (n: NightSpec): number => (n.leg ? TRIP.code : n.index);

export class NightMode implements GameMode<NightOrder> {
  readonly id = 'night';
  readonly live: ReadonlySet<string> = new Set(['play']);
  readonly band: Band;
  readonly director: ReturnType<typeof createDirector>;

  private night: NightSpec | null = null;
  /** Avancée du ciel vers l'aube : elle glisse, elle ne saute pas d'une vague à l'autre. */ private watch = 0;
  /** Règle de l'arène, ou celle de la veille. */ private rule: PlaceRule | null = null;
  /** Le temps qu'il fait, quand il s'en mêle. */ private readonly mountain: Mountain; private readonly knell: Knell; /** La besace d'un veilleur, ou sa lampe. */ private readonly besace: Besace; /** Le feu de veille, quand il tombe. */ private readonly penombre: Penombre; /** Hughes emmené, ou sa longe. */ private readonly rapt: Rapt; /** Celui qui regarde. */ private readonly miroir: Miroir; /** Quand ils écoutent. */ private readonly oreille: Oreille; /** La cloche qui marche. */ private readonly porteur: Porteur; /** Mathurin, quand il est monté. */ private readonly mate: Companion; /** Le feu, pendant une expédition. */ private readonly fire: Fireside; /** Le bois du village, au feu de veille. */ private readonly blaze: Flambee;
  /** Ils font cercle. */ private readonly ring: Ring;
  private levelUps = 0;
  private cardDelay = 0;
  /** Relève de la toute première nuit : encore offerte, puis en cours. */
  private rescue = false;
  private rising = false;
  private settled = false;
  /** Nuit gagnée, bilan à venir : quelle que soit la sortie, elle est payée. */
  private held = false;
  private won = false;
  /** L'interface propose de faire venir la suite de la vague. */
  private calling = false;

  constructor(private readonly host: GameHost) {
    this.listen();
    this.band = new Band(host.ctx, host.progress);
    this.director = createDirector(host.ctx); this.mountain = new Mountain(host.ctx); this.knell = new Knell(host.ctx, () => (this.night?.daily ? undefined : host.progress.village.chosen.glas)); this.besace = new Besace(host.ctx, host.progress); this.penombre = new Penombre(host.ctx, host.progress); this.rapt = new Rapt(host.ctx, host.progress); this.miroir = new Miroir(host.ctx, host.progress); this.oreille = new Oreille(host.ctx, host.progress); this.porteur = new Porteur(host.ctx, host.progress); this.mate = new Companion(host.ctx, (what) => this.mated(what)); this.ring = new Ring(host.ctx); this.blaze = new Flambee(host.ctx); this.fire = new Fireside(host.ctx, (k) => host.progress.warmth(k), () => host.progress.village.chosen.maud_6 === 1);
  }
  get foes(): Foes { return this.band.foes; }
  /** Le bilan affiché est celui d'une nuit gagnée. */ get tenue(): boolean { return this.won; }
  placeOf(o: NightOrder): LevelId { return o.spec.place; }

  /** À pied, on vient d'allumer le feu : le héros reste où il est, tourné où il veut. */
  enter({ spec, onFoot }: NightOrder): void {
    const { host } = this, { progress } = host, level = host.ctx.level();
    // D'un feu à l'autre, c'est la même partie : mêmes cartes, mêmes blessures.
    const going = !!spec.leg?.n && progress.resumeRun(); if (!going) progress.startRun(progress.profile.hero, spec.daily, !!spec.leg);
    this.rescue = spec.index === 1 && progress.profile.nightsWon === 0; this.won = false; this.watch = 0;
    if (onFoot) { const p = host.ctx.player(); p.setCombat(true, true); p.renew(going); } else host.place(true);
    host.phase = 'night'; this.night = spec; host.trek.fought = true; host.trek.last = spec;
    // Allumé, le feu n'invite plus.
    const feu = level.interactables.find((i) => i.id === 'feu'); if (feu) feu.hidden = true;
    const yard = level.interactables.find((i) => i.id === SITE); if (yard) yard.hidden = true;
    level.seal?.('seuil', true); if (onFoot) host.ctx.bus.emit('place:gate', { at: level.doors?.[0]?.at ?? level.spawn.position, shut: true });
    // L'écran d'abord : l'interface se remet à zéro avant d'entendre night:start.
    host.ui.show('play');
    level.hearth?.(1); if (spec.leg) this.fire.start(spec.leg.n === 0); this.blaze.start(!spec.daily && progress.wood === 0);
    this.director.start(spec);
    // La veille a sa propre règle.
    level.rule?.stop(); level.vigil?.stop(); this.rule = (spec.next ? level.vigil : level.rule) ?? null; this.rule?.start(); if (!spec.next) this.mountain.start(); this.knell.start(!going, !!spec.next); this.besace.start(spec.next || spec.daily || spec.leg ? 0 : spec.index, !going); this.penombre.start(spec.next || spec.daily || spec.leg ? 0 : spec.index); this.rapt.start(spec.next || spec.daily || spec.leg ? 0 : spec.index, spec.hardness); this.miroir.start(spec.next || spec.daily || spec.leg ? 0 : spec.index, spec.hardness); this.oreille.start(spec.next || spec.daily || spec.leg ? 0 : spec.index); this.porteur.start(spec.next || spec.daily || spec.leg ? 0 : spec.index, spec.hardness);
    this.told = false; if (progress.beside && !spec.next && !spec.leg && !spec.daily) { this.mate.start(progress.village.tale.doux?.chutes === 1); progress.holds('aufeu'); }
  }
  leave(): void {
    const { progress } = this.host;
    if (progress.inRun && this.night) progress.endRun(false, codeOf(this.night));
    this.director.stop(); this.band.tidy(); this.host.ctx.level().seal?.('seuil', false);
    // Nuit tenue : le lieu reste tel qu'il a fini ; Trek le remet en ordre quand on en est sorti.
    if (!this.won) this.rule?.stop(); this.rule = null; this.mountain.stop(); this.fire.stop(); this.blaze.stop(); this.knell.stop(); this.besace.stop(); this.penombre.stop(); this.rapt.stop(); this.miroir.stop(); this.oreille.stop(); this.porteur.stop(); this.mate.stop(); this.ring.stop();
    this.night = null; this.levelUps = 0; this.cardDelay = 0; this.settled = this.held = this.rescue = this.rising = false;
    this.offer(false);
  }

  /** L'exercice emprunte la population : il la rend vide, butin compris. */
  tidy(): void { this.band.tidy(); }

  step(dt: number, time: number): void {
    this.director.update(dt, time); this.rule?.step(dt, time); this.mountain.step(dt); this.fire.step(dt); this.blaze.step(dt); this.besace.step(); this.penombre.step(dt); this.rapt.step(dt); this.miroir.step(dt); this.oreille.step(dt); this.porteur.step(dt);
    if (this.host.ctx.settings.hours) this.host.ctx.level().setWatch?.(this.watch = damp(this.watch, this.night?.leg ? (this.night.leg.n + this.director.progress) / this.night.leg.of : this.director.progress, 0.12, dt));
    if (this.host.progress.dared && this.director.ripe) this.ring.open(dt); this.ring.step(dt); this.director.halted = this.ring.state !== 'loin';
    this.foes.update(dt, time); this.mate.step(dt, time);
    if (this.host.ctx.player().alive && !this.settled) this.host.progress.update(dt, time);
    this.band.pickups?.update(dt, time);
  }
  late(real: number): void {
    if (this.levelUps > 0 && this.host.phase === 'night' && !this.settled && this.host.ctx.player().alive && (this.cardDelay -= real) <= 0) this.offerCards();
  }
  after(real: number, time: number): void { if (this.won) { this.director.update(real, time); this.foes.update(real, time); this.mate.step(real, time); this.rapt.step(real); } }

  /** La première prise de la nuit se dit ; les suivantes se voient. */ private told = false;
  private mated(what: HoldNews): void { if (what === 'tient') { if (this.told) return; this.told = true; } this.host.progress.holds(what); }

  mood(): Mood {
    if (this.host.phase === 'report') return this.won ? 'dawn' : 'silence';
    if (!this.host.ctx.player().alive) return 'silence';
    const s = this.director.state;
    // En veille, Vorgar passe au milieu d'une vague : le directeur ne change pas d'état, la musique si.
    if (s === 'wave' && this.vigil && this.foes.list.some((f) => f.alive && isChief(f.kind))) return 'boss';
    return s === 'wave' ? 'combat' : s === 'boss' ? 'boss' : s === 'dawn' || s === 'done' ? 'dawn' : 'calm';
  }

  /** La veille ne se gagne pas : on la quitte en passant par le bilan, qui paie les vagues tenues. */
  private get vigil(): boolean { return this.night === VIGIL_SPEC; }
  /** Veille ou nuit déjà tenue : on n'en sort que par le bilan. Page fermée : une nuit déjà perdue est soldée aussi. */
  settle(closing: boolean): boolean {
    if (this.host.busy || this.host.phase !== 'night') return false;
    const lost = closing && this.settled && !this.rising && !this.host.ctx.player().alive;
    if (!this.held && !this.vigil && !lost) return false;
    this.finish(this.held);
    return true;
  }
  /** Une nuit tenue passe par son bilan avant la suivante ; une veille en cours s'abandonne. */
  get due(): boolean { return this.held && this.settle(false); }

  private listen(): void {
    const { host } = this, { ctx, warp, timers } = host, b = ctx.bus;
    b.on('level:up', () => { this.levelUps++; this.cardDelay = Math.max(this.cardDelay, FLOW.cardDelay); });
    b.on('foe:death', (e) => { if (!isChief(e.foe.kind)) return;
      // La nuit est gagnée : aucune carte ne doit couper sa chute.
      // En veille, elle continue : les cartes attendent seulement qu'il soit à terre.
      if (this.vigil) this.cardDelay = Math.max(this.cardDelay, FLOW.bossHold + FLOW.bossEase + FLOW.cardDelay);
      else if (ctx.player().alive && host.phase === 'night') { this.settled = this.held = true; this.levelUps = 0; }
      warp.slow(FLOW.bossSlow, FLOW.bossHold, FLOW.bossEase);
    });
    // À genoux, il ne se bat plus : la nuit est déjà gagnée, quoi que l'on fasse de lui.
    b.on('night:kneel', (e) => { if (e.state === 'offre' && host.phase === 'night') { this.settled = this.held = true; this.levelUps = 0; } });
    b.on('player:death', () => this.onDeath());
    // La nuit est déjà gagnée quand ils s'en vont : quoi qu'il arrive ensuite, elle passe par son bilan.
    b.on('night:recall', (e) => { if (e.state === 'offre') this.held = true; });
    b.on('wave:end', () => { this.band.pickups?.callAll(); const n = this.rule?.kept?.() ?? 0; if (n) host.progress.addGold(n * PACE.lampGold); });
    b.on('night:dawn', () => {
      this.settled = true; this.held ||= host.phase === 'night' && (ctx.player().alive || this.rising);
      this.levelUps = 0; this.band.pickups?.callAll();
      // Le jour ouvre la grille : on peut repartir à pied.
      const level = ctx.level(); if (host.phase !== 'night' || !isNight(level.id)) return;
      level.seal?.('seuil', false); ctx.bus.emit('place:gate', { at: level.doors?.[0]?.at ?? level.spawn.position, shut: false });
    });
    b.on('night:won', () => { if (host.phase === 'night' && this.mate.fit) host.progress.holds('aube'); timers.after(FLOW.reportAfterWin, () => this.finish(true)); });
  }

  /** Touche G. Au répit, la vague suivante s'annonce tout de suite, et cela paie, sauf pendant la mise en place. En pleine vague,
   * le groupe suivant arrive plus tôt, sans or. */
  key(code: string): void {
    const { host, director } = this;
    if (code !== 'KeyG' || host.phase !== 'night' || host.ui.screen !== 'play' || !host.lock.ready || !host.ctx.player().alive) return;
    if (director.toll()) return;
    const what = director.callable, back = director.parting;
    if (director.hasten() && what === 'vague' && director.wave > 0 && !back && host.ctx.stats().attente !== 'appel') host.progress.addGold(PACE.callGold);
  }
  /** Prévient l'interface quand la suite de la vague devient appelable ou cesse de l'être ; rien le reste du temps.
   * Un gain trop court n'est pas proposé : la ligne ne ferait que passer. */
  pulse(): void {
    const { host, director } = this;
    this.offer(host.phase === 'night' && host.ui.screen === 'play' && host.ctx.player().alive && (this.calling ? director.ahead > 0 : director.ahead >= PACE.callWorth));
  }
  private offer(on: boolean): void { if (on !== this.calling) { this.calling = on; this.host.ui.callNext?.(on); } }

  private onDeath(): void {
    const { warp, timers, phase } = this.host;
    if (phase !== 'night' || this.settled) return;
    if (this.rescue || this.host.progress.recalled === 'prise') {
      this.rescue = false; this.rising = true;
      warp.slow(0.3, FLOW.reviveAfter, 0.5);
      timers.after(FLOW.reviveAfter, () => this.standUp());
      return;
    }
    this.settled = true;
    warp.slow(0.25, 1.2, 1);
    timers.after(FLOW.reportAfterDeath, () => this.finish(false));
  }

  /** Première nuit, une seule fois : le héros se relève et les Sourds reculent. */
  private standUp(): void {
    const { ctx, progress, overlay } = this.host, p = ctx.player(), s = progress.stats(), at = p.position.clone();
    // Ni setHero ni teleport : ils rendraient toute la vie. La caméra se redresse d'elle-même.
    p.alive = true; this.rising = false;
    p.hp = Math.round(s.maxHp * FLOW.reviveHp); p.stamina = s.maxStamina;
    ctx.bus.emit('arsenal:fire', { id: 'cor_de_brume', at: at.clone(), radius: FLOW.reviveRadius, duration: 0.8 });
    ctx.bus.emit('shake', { power: 0.5 });
    for (const f of this.foes.near(at, FLOW.reviveRadius)) {
      const push = f.position.clone().sub(at).setY(0);
      if (push.lengthSq() < 1e-4) push.set(1, 0, 0);
      f.takeHit({ amount: 4, dir: 'up', kind: 'area', source: 'arsenal', point: f.position.clone().setY(f.position.y + f.height * 0.6), push: push.setLength(9), fear: 2.6 });
    }
    if (progress.recalled === 'prise') { this.director.concede(); overlay.announce(RECALL_SAID.fell, RECALL_SAID.fellLine, 4); return; }
    overlay.announce('Encore debout', 'Le feu vous relève une fois, pas deux.', 3);
  }

  private finish(won: boolean): void {
    const { host } = this;
    if (host.phase !== 'night' || !this.night) return;
    if (this.night.leg) host.progress.embers(this.fire.heat);
    const onward = won ? this.night.leg?.next : null;
    if (onward) { this.halt(onward); return; }
    const report = host.progress.endRun(won, codeOf(this.night));
    this.won = won;
    host.phase = 'report';
    host.lock.release(); host.setControl(false); this.band.pickups?.clear();
    const next = won && !this.vigil && !this.night.daily && !this.night.leg ? host.trek.after(this.night) : null;
    // Perdue, ou veille achevée : on se relève où l'on est et l'on redescend.
    host.ui.show('report', host.ctx.level().doors ? { ...report, onFoot: { next: next !== null } } : report);
  }

  /** Un feu d'expédition tient : l'or est à l'abri, et l'on repart à pied. */
  private halt(next: NightSpec): void {
    const { host } = this; if (this.won) return;
    this.won = true; this.held = false; host.progress.holdLeg(); host.trek.aim(next);
    void host.need('route').then(() => { if (host.phase === 'night' && this.night) host.slip('route', { from: null, halt: next }); });
  }

  /* ---------- cartes ---------- */
  private offerCards(): void {
    const { progress, lock, ui } = this.host, cards = progress.draw();
    if (!cards.length) {
      // Tout est au maximum : le niveau vaut de l'or, sans interrompre le combat.
      progress.addGold(FLOW.goldWhenFull * this.levelUps); this.levelUps = 0;
      return;
    }
    lock.release();
    ui.show('cards', { cards });
  }
  pick(c: Card): void {
    const { host } = this;
    if (host.phase !== 'night' || host.ui.screen !== 'cards') return;
    host.progress.pick(c);
    this.levelUps = Math.max(0, this.levelUps - 1);
    if (this.levelUps > 0) { this.offerCards(); if (host.ui.screen === 'cards' && this.levelUps > 0) return; }
    host.resume();
    // Reprise progressive, le temps de retrouver ses repères.
    host.warp.slow(0.15, 0.12, 0.55);
  }
}
