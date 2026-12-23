/** Boucle, états et câblage : titre → héros → village → choix de nuit → nuit ⇄ cartes → bilan → village. */
import * as THREE from 'three';
import { AssetLibrary } from '../core/assets';
import { EventBus } from '../core/events';
import { mulberry32 } from '../core/math';
import type { Audio, Card, Ctx, FoeSystem, Fx, GameActions, HeroId, LevelId, NightSpec, PlayerSystem, Settings } from '../core/types';
import { createAudio } from '../audio';
import { createDirector, createFoes, type Director, NIGHTS, PACE, VIGIL_SPEC } from '../foes';
import { createFx } from '../fx';
import { createPlayer } from '../player';
import { createUi, type GameUi } from '../ui';
import { createRenderer } from '../world';
import { FLOW } from './balance';
import { Overlay, showFailure } from './overlay';
import { Pickups } from './pickups';
import { MODELS, Places } from './places';
import { PointerLock } from './pointer';
import { defaultSettings } from './profile';
import { createGameProgress, type GameProgress } from './progress';
import { Timers } from './timers';
import { stepsFor, TimeWarp } from './timewarp';
import { VillageTalk } from './village';

export type Phase = 'loading' | 'title' | 'village' | 'night' | 'report';
type Mood = Parameters<Audio['setMood']>[0];
/** Écrans derrière lesquels le village continue de vivre. */
const LIVE_PANELS: ReadonlySet<string> = new Set(['play', 'dialog', 'shop', 'chest', 'nights', 'anvil', 'gear', 'journal']);

export class Game {
  phase: Phase = 'loading';
  readonly ctx: Ctx;
  readonly progress: GameProgress;
  readonly ui: GameUi;
  readonly lock: PointerLock;
  readonly places: Places;
  /** Appelé après chaque pas de simulation (robot de développement). */
  onStep: ((dt: number) => void) | null = null;

  private readonly gfx: ReturnType<typeof createRenderer>;
  private readonly audio: Audio;
  /* Créés après le préchargement : ils instancient des modèles dès leur construction. */
  private player!: PlayerSystem;
  private foes!: FoeSystem;
  private fx!: Fx;
  private pickups!: Pickups;
  director!: Director;
  private readonly overlay: Overlay;
  private readonly talk: VillageTalk;
  private readonly warp = new TimeWarp();
  private readonly timers = new Timers();
  private random = mulberry32((Date.now() ^ (performance.now() * 1000)) >>> 0);

  private time = 0;
  private last = 0;
  private busy = true;
  private control = false;
  private night: NightSpec | null = null;
  private levelUps = 0;
  private cardDelay = 0;
  /** Relève de la toute première nuit : encore offerte, puis en cours. */
  private rescue = false;
  private rising = false;
  private settled = false;
  /** Nuit gagnée, bilan à venir : quelle que soit la sortie, elle est payée. */
  private held = false;
  private won = false;
  private mood: Mood | null = null;
  /** L'interface propose de faire venir la suite de la vague. */
  private calling = false;
  private saveIn = 0;
  private lockWait = 0;

  constructor(private readonly app: HTMLElement, uiRoot: HTMLElement) {
    const settings = defaultSettings();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 400);
    camera.rotation.order = 'YXZ';
    const ctx: Ctx = {
      scene, camera, bus: new EventBus(), assets: new AssetLibrary(), settings,
      level: () => this.places.current(), player: () => this.player, foes: () => this.foes, stats: () => this.progress.stats(),
      rng: () => this.random(),
      mods: () => this.progress.mods(),
    };
    this.ctx = ctx;
    // La progression d'abord : elle recopie les réglages sauvegardés dans ctx.settings.
    this.progress = createGameProgress(ctx);
    this.gfx = createRenderer(app, settings);
    this.places = new Places(ctx, this.gfx.renderer);
    this.audio = createAudio(ctx);
    this.lock = new PointerLock(app, () => { if (this.ui.screen === 'play') this.pause(); });
    this.overlay = new Overlay(app, () => this.lock.insist());
    this.ui = createUi(uiRoot, ctx, this.progress, this.actions());
    this.talk = new VillageTalk(ctx, this.progress, this.ui, () => this.lock.release(), (at, yaw) => this.sitDown(at, yaw));
    this.listen();
  }

  private createSystems(): void {
    const ctx = this.ctx;
    this.player = createPlayer(ctx, this.app);
    // Dans les menus, Espace et les flèches appartiennent à l'interface.
    this.player.setControl(false);
    this.foes = createFoes(ctx);
    this.director = createDirector(ctx);
    this.fx = createFx(ctx);
    this.pickups = new Pickups(ctx, (xp) => this.progress.addXp(xp));
  }

  async boot(): Promise<void> {
    this.ui.show('title');
    this.ui.setLoading(0);
    this.gfx.resize();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    await this.ctx.assets.preload([...MODELS], (k) => this.ui.setLoading(k * 0.7));
    this.createSystems();
    await this.places.load('village', (k) => this.ui.setLoading(0.7 + k * 0.3));
    this.busy = false;
    this.enterTitle();
    this.ui.setLoading(null);
  }

  /* ---------- actions de l'interface ---------- */
  private actions(): GameActions {
    return {
      newGame: () => { if (!this.busy) this.ui.show('hero'); },
      chooseHero: (h: HeroId) => { if (this.busy) return; this.progress.setHero(h); void this.toVillage(); },
      startNight: (n) => { void this.startNight(n); },
      toVillage: () => { void this.toVillage(); },
      toTitle: () => { void this.toTitle(); },
      resume: () => this.resume(),
      pause: () => this.pause(),
      pick: (c) => this.pick(c),
      reroll: () => { const c = this.progress.reroll(); if (c) this.ui.show('cards', { cards: c }); },
      banish: (c) => { const l = this.progress.banish(c); if (l) this.ui.show('cards', { cards: l }); },
      closePanel: () => this.closePanel(),
      applySettings: (s) => this.applySettings(s),
    };
  }

  private applySettings(s: Partial<Settings>): void {
    Object.assign(this.ctx.settings, s);
    this.gfx.applySettings();
    this.audio.applySettings();
    this.ctx.bus.emit('settings:changed', {});
    // Un curseur que l'on fait glisser n'écrit pas la sauvegarde à chaque pixel.
    this.saveIn = 0.5;
  }

  private resume(): void {
    if (this.phase !== 'night' && this.phase !== 'village') return;
    this.ui.show('play');
    this.lock.request();
  }
  /** En pleine nuit, le journal et l'équipement ne s'ouvrent que depuis la pause : les fermer y ramène. */
  private closePanel(): void {
    const s = this.ui.screen;
    if (this.phase === 'night' && (s === 'journal' || s === 'gear')) this.ui.show('pause'); else this.resume();
  }
  private pause(): void {
    if (this.busy || this.ui.screen !== 'play' || (this.phase !== 'night' && this.phase !== 'village')) return;
    this.lock.release();
    this.ui.show('pause');
  }

  /* ---------- lieux ---------- */
  /** Change de lieu ; renvoie false si un autre changement est déjà en cours. */
  private async travel(id: LevelId): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    this.phase = 'loading';
    this.overlay.hush(); this.overlay.prompt(false);
    this.overlay.fade(true);
    this.clearPlace();
    if (this.places.id !== id) {
      this.ui.setLoading(0.05);
      // Une image de plus pour que l'écran de chargement s'affiche avant le travail lourd.
      await new Promise((r) => { setTimeout(r, 60); });
      try { await this.places.load(id, (k) => this.ui.setLoading(k)); } catch (e) {
        showFailure('Ce lieu n’a pas pu être chargé. Votre progression est sauvegardée.', e);
        return false;
      }
    }
    this.busy = false;
    this.overlay.fade(false);
    this.ui.setLoading(null);
    return true;
  }

  private clearPlace(): void {
    this.setControl(false);
    this.timers.clear(); this.warp.reset();
    this.director.stop(); this.foes.clear(); this.pickups.clear(); this.progress.clearArsenal(); this.fx.clear();
    this.night = null; this.levelUps = 0; this.cardDelay = 0; this.settled = this.held = this.rescue = this.rising = false;
  }

  private enterTitle(): void {
    this.phase = 'title';
    // Caméra hors de la scène : les bras du héros ne sont pas dessinés sur l'écran titre.
    this.ctx.camera.removeFromParent();
    this.ui.show('title');
  }
  private async toTitle(): Promise<void> {
    this.lock.release();
    if (this.phase === 'title') { this.ui.show('title'); return; }
    if (this.settleUp()) return;
    if (this.progress.inRun && this.night) this.progress.endRun(false, this.night.index);
    if (await this.travel('village')) this.enterTitle();
  }

  async toVillage(): Promise<void> {
    if (this.busy || this.settleUp()) return;
    this.lock.request();
    const back = this.phase === 'night' || this.phase === 'report';
    if (this.progress.inRun && this.night) this.progress.endRun(false, this.night.index);
    if (!(await this.travel('village'))) return;
    if (back) this.progress.rollVillageEvent();
    this.talk.tidy();
    this.place(false);
    this.phase = 'village';
    this.ui.show('play');
    this.timers.after(0.8, () => { if (this.phase === 'village' && this.ui.screen === 'play') this.talk.arrive(); });
  }

  /** La veille ne se gagne pas : on la quitte en passant par le bilan, qui paie les vagues tenues. */
  private get vigil(): boolean { return this.night === VIGIL_SPEC; }
  /** Veille ou nuit déjà tenue : on n'en sort que par le bilan. */
  private settleUp(): boolean {
    if (this.busy || this.phase !== 'night' || !(this.held || this.vigil)) return false;
    this.finish(this.held);
    return true;
  }

  async startNight(n: number, force = false): Promise<void> {
    if (this.held && this.settleUp()) return;
    const vigil = n === VIGIL_SPEC.index, spec = vigil ? VIGIL_SPEC : NIGHTS.find((k) => k.index === n);
    const open = vigil ? this.progress.unlocked('veille') : n <= this.progress.profile.nightsWon + 1;
    if (this.busy || !spec || (!force && !open)) return;
    this.lock.request();
    if (this.progress.inRun && this.night) this.progress.endRun(false, this.night.index);
    if (!(await this.travel('forge'))) return;
    this.progress.startRun(this.progress.profile.hero);
    this.rescue = n === 1 && this.progress.profile.nightsWon === 0; this.won = false;
    this.place(true);
    this.phase = 'night'; this.night = spec;
    // L'écran d'abord : l'interface se remet à zéro avant d'entendre night:start.
    this.ui.show('play');
    this.director.start(spec);
  }

  /** Pose le héros, soigné, au point de départ. */
  private place(combat: boolean): void {
    const { spawn } = this.places.current();
    if (!this.ctx.camera.parent) this.ctx.scene.add(this.ctx.camera);
    this.player.setHero(this.progress.profile.hero);
    this.player.setCombat(combat);
    this.player.teleport(spawn.position, spawn.yaw);
    this.player.heal(1e4);
  }

  /** S'asseoir passe par un bref fondu : la caméra n'est jamais tournée de force sous les yeux du joueur. */
  private sitDown(at: THREE.Vector3, yaw: number): void {
    this.overlay.fade(true);
    this.timers.after(0.32, () => {
      if (this.phase !== 'village') return;
      this.player.teleport(at, yaw); this.ctx.bus.emit('hero:sit', {});
      this.overlay.fade(false);
    });
  }

  /* ---------- événements ---------- */
  private listen(): void {
    const b = this.ctx.bus;
    b.on('hitstop', (e) => this.warp.hitstop(e.ms));
    b.on('slowmo', (e) => this.warp.slowmo(e.rate, e.time));
    b.on('level:up', () => { this.levelUps++; this.cardDelay = Math.max(this.cardDelay, FLOW.cardDelay); });
    b.on('foe:death', (e) => { if (e.foe.kind !== 'sonneur') return;
      // La nuit est gagnée : aucune carte ne doit couper sa chute.
      // En veille, elle continue : les cartes attendent seulement qu'il soit à terre.
      if (this.vigil) this.cardDelay = Math.max(this.cardDelay, FLOW.bossHold + FLOW.bossEase + FLOW.cardDelay);
      else if (this.player.alive && this.phase === 'night') { this.settled = this.held = true; this.levelUps = 0; }
      this.warp.slow(FLOW.bossSlow, FLOW.bossHold, FLOW.bossEase);
    });
    b.on('player:death', () => this.onDeath());
    b.on('wave:end', () => this.pickups.callAll());
    b.on('night:dawn', () => {
      this.settled = true; this.held ||= this.phase === 'night' && (this.player.alive || this.rising);
      this.levelUps = 0; this.pickups.callAll();
    });
    b.on('night:won', () => this.timers.after(FLOW.reportAfterWin, () => this.finish(true)));
    b.on('interact:use', (e) => {
      if (this.phase === 'village' && this.ui.screen === 'play') this.talk.use(e.id);
    });

    addEventListener('resize', () => this.gfx.resize());
    addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    // La page se ferme : une nuit tenue, une veille entamée ou une nuit déjà perdue est soldée, et le bilan sauvegarde.
    addEventListener('pagehide', () => {
      if (this.settleUp()) return;
      if (this.phase === 'night' && this.settled && !this.held && !this.rising && !this.player.alive) this.finish(false); else this.progress.save();
    });
    addEventListener('keydown', (e) => {
      this.audio.unlock();
      // Avec la souris capturée, Échap est avalée par le navigateur et la perte de capture met en pause.
      if (e.defaultPrevented || e.repeat) return;
      const s = this.ui.screen;
      if (e.code === 'Escape') { if (s === 'journal' || s === 'gear') this.closePanel(); else this.pause(); }
      else if (e.code === 'KeyJ' && !e.ctrlKey && !e.metaKey && !e.altKey) this.toggleJournal();
      else if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey && !e.altKey) this.callWave();
    });
    addEventListener('pointerdown', () => this.audio.unlock());
    this.gfx.renderer.domElement.addEventListener('webglcontextlost', (e: Event) => { e.preventDefault(); this.pause(); });
  }

  /** Touche G. Au répit, la vague suivante s'annonce tout de suite, et cela paie, sauf pendant la mise en place. En pleine vague,
   * le groupe suivant arrive plus tôt, sans or. */
  private callWave(): void {
    if (this.busy || this.phase !== 'night' || this.ui.screen !== 'play' || !this.lock.ready || !this.player.alive) return;
    const what = this.director.callable;
    if (this.director.hasten() && what === 'vague' && this.director.wave > 0) this.progress.addGold(PACE.callGold);
  }
  /** Prévient l'interface quand la suite de la vague devient appelable ou cesse de l'être ; rien le reste du temps.
   * Un gain trop court n'est pas proposé : la ligne ne ferait que passer. */
  private offerNext(): void {
    const on = this.phase === 'night' && this.ui.screen === 'play' && this.player.alive && (this.calling ? this.director.ahead > 0 : this.director.ahead >= PACE.callWorth);
    if (on !== this.calling) { this.calling = on; this.ui.callNext?.(on); }
  }

  /** Touche J, au village seulement : ouvre le journal, ou le referme. */
  private toggleJournal(): void {
    if (this.busy || this.phase !== 'village') return;
    if (this.ui.screen === 'journal') this.closePanel();
    else if (this.ui.screen === 'play') { this.lock.release(); this.ui.show('journal'); }
  }

  private onDeath(): void {
    if (this.phase !== 'night' || this.settled) return;
    if (this.rescue) {
      this.rescue = false; this.rising = true;
      this.warp.slow(0.3, FLOW.reviveAfter, 0.5);
      this.timers.after(FLOW.reviveAfter, () => this.standUp());
      return;
    }
    this.settled = true;
    this.warp.slow(0.25, 1.2, 1);
    this.timers.after(FLOW.reportAfterDeath, () => this.finish(false));
  }

  /** Première nuit, une seule fois : le héros se relève et les Sourds reculent. */
  private standUp(): void {
    const p = this.player; const s = this.progress.stats();
    const at = p.position.clone();
    // Ni setHero ni teleport : ils rendraient toute la vie. La caméra se redresse d'elle-même.
    p.alive = true; this.rising = false;
    p.hp = Math.round(s.maxHp * FLOW.reviveHp); p.stamina = s.maxStamina;
    this.ctx.bus.emit('arsenal:fire', { id: 'cor_de_brume', at: at.clone(), radius: FLOW.reviveRadius, duration: 0.8 });
    this.ctx.bus.emit('shake', { power: 0.5 });
    for (const f of this.foes.near(at, FLOW.reviveRadius)) {
      const push = f.position.clone().sub(at).setY(0);
      if (push.lengthSq() < 1e-4) push.set(1, 0, 0);
      f.takeHit({ amount: 4, dir: 'up', kind: 'area', source: 'arsenal', point: f.position.clone().setY(f.position.y + f.height * 0.6), push: push.setLength(9), fear: 2.6 });
    }
    this.overlay.announce('Encore debout', 'Le feu vous relève une fois, pas deux.', 3);
  }

  private finish(won: boolean): void {
    if (this.phase !== 'night' || !this.night) return;
    const report = this.progress.endRun(won, this.night.index);
    this.won = won;
    this.phase = 'report';
    this.lock.release(); this.setControl(false); this.pickups.clear();
    this.ui.show('report', report);
  }

  /* ---------- cartes ---------- */
  private offerCards(): void {
    const cards = this.progress.draw();
    if (!cards.length) {
      // Tout est au maximum : le niveau vaut de l'or, sans interrompre le combat.
      this.progress.addGold(FLOW.goldWhenFull * this.levelUps); this.levelUps = 0;
      return;
    }
    this.lock.release();
    this.ui.show('cards', { cards });
  }
  pick(c: Card): void {
    if (this.phase !== 'night' || this.ui.screen !== 'cards') return;
    this.progress.pick(c);
    this.levelUps = Math.max(0, this.levelUps - 1);
    if (this.levelUps > 0) { this.offerCards(); if (this.ui.screen === 'cards' && this.levelUps > 0) return; }
    this.resume();
    // Reprise progressive, le temps de retrouver ses repères.
    this.warp.slow(0.15, 0.12, 0.55);
  }

  /* ---------- boucle ---------- */
  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const real = Math.min(FLOW.maxFrame, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.advance(real, false);
    if (this.places.id) this.gfx.render(this.ctx.scene, this.ctx.camera, real);
  };

  /** Une image. `forced` : outils de développement, sans attendre la capture de la souris. */
  advance(real: number, forced: boolean): void {
    if (real > 0 && this.phase !== 'loading') this.simulate(real, forced);
    this.offerNext();
    this.setMood(this.wantedMood());
    this.audio.update(real);
    this.ui.update(real);
    this.overlay.update(real);
    if (this.saveIn > 0 && (this.saveIn -= real) <= 0) this.progress.save();
  }

  private simulate(real: number, forced: boolean): void {
    const screen = this.ui.screen; const playing = screen === 'play';
    const ready = forced || this.lock.ready;
    // L'invite n'apparaît que si la capture tarde : d'habitude elle est immédiate.
    this.lockWait = playing && !ready ? this.lockWait + real : 0;
    this.overlay.prompt(this.lockWait > 0.3);

    if (this.phase === 'title') { this.drift(real); this.ambient(real); return; }
    if (this.phase === 'report') { if (this.won) { this.director.update(real, this.time); this.foes.update(real, this.time); } this.ambient(real); return; }
    const live = this.phase === 'village' ? LIVE_PANELS.has(screen) && (!playing || ready) : playing && ready;
    this.setControl(playing && ready && (this.player.alive || this.phase === 'village'));
    if (!live) return;
    this.timers.update(real);
    if (this.busy) return;
    const dt = this.warp.step(real); const n = stepsFor(dt, FLOW.maxStep);
    for (let i = 0; i < n; i++) this.step(dt / n);
    if (this.warp.stolen > 0) this.player.coast(this.warp.stolen);
    if (this.levelUps > 0 && this.phase === 'night' && !this.settled && this.player.alive && (this.cardDelay -= real) <= 0) this.offerCards();
  }

  private step(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.player.update(dt, t);
    if (this.phase === 'night') {
      this.director.update(dt, t);
      this.foes.update(dt, t);
      if (this.player.alive && !this.settled) this.progress.update(dt, t);
      this.pickups.update(dt, t);
    }
    this.places.current().update(dt, t);
    this.fx.update(dt, t);
    this.onStep?.(dt);
  }

  private ambient(dt: number): void { this.time += dt; this.places.current().update(dt, this.time); this.fx.update(dt, this.time); }

  /** Écran titre : lente dérive de la caméra près de l'entrée du village. */
  private drift(real: number): void {
    const { spawn } = this.places.current(); const cam = this.ctx.camera; const a = this.time * 0.05;
    const x = spawn.position.x + Math.sin(a) * 1.6; const z = spawn.position.z + Math.cos(a * 0.8) * 0.8;
    cam.position.set(x, this.places.current().heightAt(x, z) + 2.5 + Math.sin(a * 1.3) * 0.25, z);
    cam.rotation.set(0.04 + Math.sin(a * 0.9) * 0.02, spawn.yaw + Math.sin(a * 0.7) * 0.22, 0);
    const fov = 55;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov += (fov - cam.fov) * Math.min(1, real * 4); cam.updateProjectionMatrix(); }
  }

  private setControl(on: boolean): void { if (on !== this.control) { this.control = on; this.player.setControl(on); } }

  private wantedMood(): Mood {
    switch (this.phase) {
      case 'loading': return this.mood ?? 'silence';
      case 'title': return 'calm';
      case 'village': return 'village';
      case 'report': return this.won ? 'dawn' : 'silence';
      case 'night': {
        if (!this.player.alive) return 'silence';
        const s = this.director.state;
        // En veille, Vorgar passe au milieu d'une vague : le directeur ne change pas d'état, la musique si.
        if (s === 'wave' && this.vigil && this.foes.list.some((f) => f.alive && f.kind === 'sonneur')) return 'boss';
        return s === 'wave' ? 'combat' : s === 'boss' ? 'boss' : s === 'dawn' || s === 'done' ? 'dawn' : 'calm';
      }
    }
  }
  private setMood(m: Mood): void { if (m !== this.mood) { this.mood = m; this.audio.setMood(m); } }

  /** Graine fixe pour rejouer une partie (développement). */
  seed(n: number): void { this.random = mulberry32(n); }
}
