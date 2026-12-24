/** Une nuit à la Porte des Soufflets : vagues, cartes, mort, relève et bilan. Chargé quand on part se battre. */
import * as THREE from 'three';
import { damp } from '../core/math';
import type { Card, FoeKind, ModelId, NightSpec } from '../core/types';
import { createDirector, createFoes, FoeBody, PACE, VIGIL_SPEC, type Foes } from '../foes';
import { Arsenal } from '../game/arsenal';
import { FLOW } from '../game/balance';
import { haloSample, LOAF_MODEL, Pickups, SLAG_MODEL } from '../game/pickups';
import type { GameHost, GameMode, Mood } from './mode';

/** Corps des Sourds : leur matière brûle et a donc son propre programme. */
const BODIES: readonly FoeKind[] = ['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'sonneur', 'bouclier', 'lanterne'];
const WARM: readonly ModelId[] = ['e_plaque', 'e_fers', 'e_hotte', 'e_fanion', 'w_javelot', 'w_fleche', 'p_brasero'];

export class NightMode implements GameMode<NightSpec> {
  readonly id = 'night'; readonly place = 'forge';
  readonly live: ReadonlySet<string> = new Set(['play']);
  readonly foes: Foes;
  readonly director: ReturnType<typeof createDirector>;
  private pickups: Pickups | null = null;
  /** Gardés jusqu'au départ : le programme partagé reste en mémoire pour le premier Sourd de la nuit. */
  private samples: FoeBody[] = [];
  private extras: THREE.Group | null = null;

  private night: NightSpec | null = null;
  /** Avancée du ciel vers l'aube : elle glisse, elle ne saute pas d'une vague à l'autre. */ private watch = 0;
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
    this.foes = createFoes(host.ctx);
    this.director = createDirector(host.ctx);
  }

  prepare(): THREE.Object3D {
    const { ctx, progress } = this.host, { assets } = ctx, extras = this.extras = new THREE.Group();
    this.pickups = new Pickups(ctx, (xp) => progress.addXp(xp));
    progress.arm(new Arsenal(ctx, progress.run));
    for (const m of WARM) extras.add(assets.spawn(m).root);
    this.samples = BODIES.map((k) => new FoeBody(k, assets));
    for (const b of this.samples) extras.add(b.root);
    // Une matière instanciée a son propre programme : on la prépare sous la forme où les prises la dessinent.
    for (const id of [SLAG_MODEL, LOAF_MODEL] as const) assets.spawn(id).root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) extras.add(new THREE.InstancedMesh(m.geometry, m.material, 1)); });
    extras.add(haloSample());
    return extras;
  }
  release(): void {
    this.foes.release(); this.host.progress.arm(null);
    this.pickups?.dispose(); this.pickups = null;
    // Les échantillons ont pu être dessinés pendant le chargement : leurs tampons partent avec eux.
    this.extras?.traverse((o) => { if (o instanceof THREE.InstancedMesh) { o.dispose(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    for (const b of this.samples) b.dispose();
    this.samples = []; this.extras = null;
  }

  enter(spec: NightSpec): void {
    const { host } = this, { progress } = host;
    progress.startRun(progress.profile.hero, spec.daily);
    this.rescue = spec.index === 1 && progress.profile.nightsWon === 0; this.won = false; this.watch = 0;
    host.place(true);
    host.phase = 'night'; this.night = spec;
    // L'écran d'abord : l'interface se remet à zéro avant d'entendre night:start.
    host.ui.show('play');
    this.director.start(spec);
  }
  leave(): void {
    const { progress } = this.host;
    if (progress.inRun && this.night) progress.endRun(false, this.night.index);
    this.director.stop(); this.foes.clear(); this.pickups?.clear();
    this.night = null; this.levelUps = 0; this.cardDelay = 0; this.settled = this.held = this.rescue = this.rising = false;
    this.offer(false);
  }

  /** L'exercice emprunte la population : il la rend vide, butin compris. */
  tidy(): void { this.foes.clear(); this.pickups?.clear(); }

  step(dt: number, time: number): void {
    this.director.update(dt, time);
    if (this.host.ctx.settings.hours) this.host.ctx.level().setWatch?.(this.watch = damp(this.watch, this.director.progress, 0.12, dt));
    this.foes.update(dt, time);
    if (this.host.ctx.player().alive && !this.settled) this.host.progress.update(dt, time);
    this.pickups?.update(dt, time);
  }
  late(real: number): void {
    if (this.levelUps > 0 && this.host.phase === 'night' && !this.settled && this.host.ctx.player().alive && (this.cardDelay -= real) <= 0) this.offerCards();
  }
  after(real: number, time: number): void { if (this.won) { this.director.update(real, time); this.foes.update(real, time); } }

  mood(): Mood {
    if (this.host.phase === 'report') return this.won ? 'dawn' : 'silence';
    if (!this.host.ctx.player().alive) return 'silence';
    const s = this.director.state;
    // En veille, Vorgar passe au milieu d'une vague : le directeur ne change pas d'état, la musique si.
    if (s === 'wave' && this.vigil && this.foes.list.some((f) => f.alive && f.kind === 'sonneur')) return 'boss';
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
    b.on('foe:death', (e) => { if (e.foe.kind !== 'sonneur') return;
      // La nuit est gagnée : aucune carte ne doit couper sa chute.
      // En veille, elle continue : les cartes attendent seulement qu'il soit à terre.
      if (this.vigil) this.cardDelay = Math.max(this.cardDelay, FLOW.bossHold + FLOW.bossEase + FLOW.cardDelay);
      else if (ctx.player().alive && host.phase === 'night') { this.settled = this.held = true; this.levelUps = 0; }
      warp.slow(FLOW.bossSlow, FLOW.bossHold, FLOW.bossEase);
    });
    b.on('player:death', () => this.onDeath());
    b.on('wave:end', () => this.pickups?.callAll());
    b.on('night:dawn', () => {
      this.settled = true; this.held ||= host.phase === 'night' && (ctx.player().alive || this.rising);
      this.levelUps = 0; this.pickups?.callAll();
    });
    b.on('night:won', () => timers.after(FLOW.reportAfterWin, () => this.finish(true)));
  }

  /** Touche G. Au répit, la vague suivante s'annonce tout de suite, et cela paie, sauf pendant la mise en place. En pleine vague,
   * le groupe suivant arrive plus tôt, sans or. */
  key(code: string): void {
    const { host, director } = this;
    if (code !== 'KeyG' || host.phase !== 'night' || host.ui.screen !== 'play' || !host.lock.ready || !host.ctx.player().alive) return;
    const what = director.callable;
    if (director.hasten() && what === 'vague' && director.wave > 0) host.progress.addGold(PACE.callGold);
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
    if (this.rescue) {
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
    overlay.announce('Encore debout', 'Le feu vous relève une fois, pas deux.', 3);
  }

  private finish(won: boolean): void {
    const { host } = this;
    if (host.phase !== 'night' || !this.night) return;
    const report = host.progress.endRun(won, this.night.index);
    this.won = won;
    host.phase = 'report';
    host.lock.release(); host.setControl(false); this.pickups?.clear();
    host.ui.show('report', report);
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
