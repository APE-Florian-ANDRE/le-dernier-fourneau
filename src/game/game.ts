/** Boucle, menus, voyage entre les lieux et aiguillage vers les modes (src/modes). */
import * as THREE from 'three';
import { AssetLibrary } from '../core/assets';
import { EventBus } from '../core/events';
import { mulberry32 } from '../core/math';
import { weatherAt, weatherOf, type WeatherId } from '../core/weather';
import { canon, controls, learn } from '../core/controls';
import type { Audio, Card, Ctx, FoeKind, Fx, GameActions, HeroId, PlayerSystem, Settings } from '../core/types';
import { createAudio } from '../audio';
import type { Director } from '../foes';
import { NIGHTS, VIGIL_SPEC } from '../foes/nights';
import { HOURS } from './hours';
import { DAILY, dailyPlan, dailySpec, today } from './daily';
import { createFx } from '../fx';
import { createPlayer } from '../player';
import type { DuelMode } from '../modes/duel';
import { NOBODY, type GameHost, type GameMode, type GameUi, type ModeId, type Mood, type Phase, type UiFactory } from '../modes/mode';
import type { NightMode } from '../modes/night';
import type { PracticeMode } from '../modes/practice';
import { canDrill } from './foebook';
import { wornLook } from './looks';
import { VillageMode } from '../modes/village';
import { createRenderer } from '../world';
import { FLOW } from './balance';
import { Overlay, showFailure } from './overlay';
import { Places } from './places';
import { PhotoCam, savePicture } from './photo';
import { Pad } from './pad';
import { PointerLock } from './pointer';
import { defaultSettings } from './profile';
import { createGameProgress, type GameProgress } from './progress';
import { Timers } from './timers';
import { stepsFor, TimeWarp } from './timewarp';

interface Modes { village: VillageMode; night?: NightMode; duel?: DuelMode; essai?: PracticeMode }

export class Game implements GameHost {
  phase: Phase = 'loading';
  readonly ctx: Ctx;
  readonly progress: GameProgress;
  readonly ui: GameUi;
  readonly lock: PointerLock; private readonly pad: Pad;
  readonly places: Places;
  readonly overlay: Overlay;
  readonly warp = new TimeWarp();
  readonly timers = new Timers();
  /** Le mode en cours ; null au titre et pendant un voyage. */
  mode: GameMode<never> | null = null;
  busy = true;
  /** Appelé après chaque pas de simulation (robot de développement). */
  onStep: ((dt: number) => void) | null = null;

  private readonly gfx: ReturnType<typeof createRenderer>;
  private readonly audio: Audio;
  /** Créés après le préchargement : ils instancient des modèles dès leur construction. */
  private player!: PlayerSystem;
  private fx!: Fx;
  /** Les modes déjà chargés ; ils gardent leurs écouteurs jusqu'à la fermeture. */
  private readonly modes: Modes;
  private random = mulberry32((Date.now() ^ (performance.now() * 1000)) >>> 0);

  private time = 0;
  private readonly photo: PhotoCam;
  private last = 0;
  private control = false;
  private mood: Mood | null = null;
  private saveIn = 0;
  private lockWait = 0;

  constructor(private readonly app: HTMLElement, uiRoot: HTMLElement, createUi: UiFactory) {
    const settings = defaultSettings();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 400);
    camera.rotation.order = 'YXZ';
    const assets = new AssetLibrary();
    const ctx: Ctx = {
      scene, camera, bus: new EventBus(), assets, settings,
      level: () => this.places.current(), player: () => this.player, foes: () => this.mode?.foes ?? NOBODY,
      stats: () => this.mode?.stats?.() ?? this.progress.stats(),
      rng: () => this.random(),
      mods: () => this.progress.mods(), won: () => this.progress.profile.nightsWon, chosen: () => this.progress.village.chosen,
      hour: () => (this.ctx.settings.hours ? this.progress.village.hour : HOURS.still),
      weather: () => this.sky(),
    };
    this.ctx = ctx;
    // La progression d'abord : elle recopie les réglages sauvegardés dans ctx.settings.
    this.progress = createGameProgress(ctx);
    this.gfx = createRenderer(app, settings);
    this.places = new Places(ctx, assets, this.gfx.renderer, { dress: () => { this.player.setHero(this.progress.profile.hero, wornLook(this.progress.profile)); this.fx.dress(); }, draw: () => this.gfx.render(ctx.scene, ctx.camera, 0) },
      () => ({ hero: this.progress.profile.hero, look: wornLook(this.progress.profile) }));
    this.audio = createAudio(ctx);
    this.lock = new PointerLock(app, () => { if (this.ui.screen === 'play') this.pause(); });
    this.overlay = new Overlay(app, () => this.lock.insist());
    this.ui = createUi(uiRoot, ctx, this.progress, this.actions());
    this.modes = { village: new VillageMode(this) };
    this.photo = new PhotoCam(ctx);
    this.listen();
    this.pad = new Pad({ ctx, playing: () => this.ui.screen === 'play' && !this.busy, pause: () => this.pause(), fly: (...s) => this.photo.sticks(...s), switched: () => {
      this.lock.pad = controls.device === 'manette';
      // De la manette au clavier, en plein jeu : la souris se reprend sur ce même appui.
      if (!this.lock.pad && this.ui.screen === 'play') this.lock.request();
      ctx.bus.emit('controls:changed', {});
    } });
  }

  async boot(): Promise<void> {
    this.ui.show('title');
    this.ui.setLoading(0);
    this.gfx.resize();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    await this.places.fetch('village', (k) => this.ui.setLoading(k * 0.4));
    this.player = createPlayer(this.ctx, this.app);
    // Dans les menus, Espace et les flèches appartiennent à l'interface.
    this.player.setControl(false);
    this.fx = createFx(this.ctx);
    await this.places.load(this.modes.village, (k) => this.ui.setLoading(Math.max(0.4, k)));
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
      practice: (kind, night) => { void this.practice(kind, night); },
      toVillage: () => { void this.toVillage(); },
      toTitle: () => { void this.toTitle(); },
      photo: {
        // En ligne, le combat continue pendant la pause : la caméra ne peut pas partir.
        start: () => { if (this.ui.screen !== 'pause' || !this.playing || this.busy || this.mode?.live.has('pause')) return; this.photo.start(); this.ui.show('photo'); },
        stop: () => { this.photo.stop(); if (this.ui.screen === 'photo') this.ui.show('pause'); },
        reset: () => this.photo.reset(), arms: (on) => this.photo.arms(on), drag: (x, y) => { if (this.photo.on) this.photo.drag(x, y); },
        shoot: () => { this.gfx.render(this.ctx.scene, this.ctx.camera, 0); return savePicture(this.gfx.renderer.domElement); },
      },
      resume: () => this.resume(),
      pause: () => this.pause(),
      pick: (c) => this.modes.night?.pick(c),
      reroll: () => { const c = this.progress.reroll(); if (c) this.ui.show('cards', { cards: c }); },
      banish: (c) => { const l = this.progress.banish(c); if (l) this.ui.show('cards', { cards: l }); },
      closePanel: () => this.closePanel(),
      applySettings: (s) => this.applySettings(s),
      // Sans le module de l'arène, des réponses neutres ; `openArena` le charge avant d'ouvrir l'écran.
      arena: {
        rivals: () => this.modes.duel?.actions.rivals() ?? [], state: () => this.modes.duel?.actions.state() ?? { net: 'ferme', code: null, ping: 0, mode: null }, last: () => this.modes.duel?.actions.last() ?? null,
        fight: (r) => this.modes.duel?.actions.fight(r), online: (c) => this.modes.duel?.actions.online(c),
        cancel: () => this.modes.duel?.actions.cancel(), rematch: () => this.modes.duel?.actions.rematch(), leave: () => this.modes.duel?.actions.leave(),
        cup: () => this.modes.duel?.actions.cup() ?? { open: false, need: 0, won: 0, prize: '' }, enterCup: () => this.modes.duel?.actions.enterCup(), temper: (id) => this.modes.duel?.actions.temper(id),
      },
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

  /** Un mode est en cours, hors bilan. */
  private get playing(): boolean { return this.mode !== null && this.phase !== 'report'; }
  resume(): void {
    if (!this.playing) return;
    this.ui.show('play');
    this.lock.request();
  }
  /** En pleine nuit, le journal et l'équipement ne s'ouvrent que depuis la pause : les fermer y ramène. */
  closePanel(): void {
    const s = this.ui.screen;
    if ((this.phase === 'night' || this.phase === 'essai') && (s === 'journal' || s === 'gear' || s === 'carnet' || s === 'faits' || s === 'maitrise')) this.ui.show('pause'); else this.resume();
  }
  private pause(): void {
    if (this.busy || this.ui.screen !== 'play' || !this.playing) return;
    this.lock.release();
    this.ui.show('pause');
  }

  /* ---------- lieux et modes ---------- */
  /** Le code d'un mode, chargé au premier besoin et gardé ensuite. */
  private async need(id: ModeId): Promise<GameMode<never>> {
    const m = this.modes;
    if (id === 'night') return (m.night ??= new (await import('../modes/night')).NightMode(this));
    if (id === 'duel') return (m.duel ??= new (await import('../modes/duel')).DuelMode(this));
    if (id === 'essai') { const night = await this.need('night') as NightMode; return (m.essai ??= new (await import('../modes/practice')).PracticeMode(this, night)); }
    return m.village;
  }
  /** Quitte le mode en cours et charge le lieu du suivant, sans y entrer ; null si un autre voyage est déjà en route. */
  private async travel(id: ModeId): Promise<GameMode<never> | null> {
    if (this.busy) return null;
    this.photo.stop();
    this.busy = true;
    this.phase = 'loading';
    this.overlay.hush(); this.overlay.prompt(false);
    this.overlay.fade(true);
    this.setControl(false);
    this.timers.clear(); this.warp.reset();
    this.mode?.leave(); this.mode = null; this.fx.clear();
    let mode: GameMode<never>;
    for (;;) try {
      mode = await this.need(id);
      if (!this.places.holds(mode.place)) {
        this.ui.setLoading(0.05);
        // Une image de plus pour que l'écran de chargement s'affiche avant le travail lourd.
        await new Promise((r) => { setTimeout(r, 60); });
        await this.places.load(mode, (k) => this.ui.setLoading(k));
        if (id !== 'village') await this.ui.rehearse?.();
      }
      break;
    } catch (e) {
      this.lock.release();
      await new Promise<void>((again) => { showFailure('Ce lieu n’a pas pu être chargé. Votre progression est sauvegardée.', e, again); });
      this.lock.request();
    }
    this.busy = false;
    this.overlay.fade(false);
    this.ui.setLoading(null);
    return mode;
  }
  async go(id: ModeId, order?: unknown): Promise<boolean> {
    const mode = await this.travel(id);
    if (!mode) return false;
    this.mode = mode;
    (mode as GameMode<unknown>).enter(order);
    return true;
  }
  async idle(): Promise<void> { while (this.busy) await new Promise((r) => { setTimeout(r, 30); }); }

  private enterTitle(): void {
    this.phase = 'title';
    // Caméra hors de la scène : les bras du héros ne sont pas dessinés sur l'écran titre.
    this.ctx.camera.removeFromParent();
    this.lock.release();
    this.ui.show('title');
  }
  private async toTitle(): Promise<void> {
    this.lock.release();
    if (this.phase === 'title') { this.ui.show('title'); return; }
    if (this.mode?.settle?.(false)) return;
    if (await this.travel('village')) this.enterTitle();
  }

  async toVillage(): Promise<void> {
    if (this.busy || this.mode?.settle?.(false)) return;
    this.lock.request();
    await this.go('village', this.mode?.id === 'night');
  }

  async startNight(n: number, force = false): Promise<void> {
    if (this.modes.night?.due) return;
    const vigil = n === VIGIL_SPEC.index, daily = n === DAILY.code, spec = vigil ? VIGIL_SPEC : daily ? dailySpec(NIGHTS, dailyPlan(today())) : NIGHTS.find((k) => k.index === n);
    const open = vigil ? this.progress.unlocked('veille') : daily ? this.progress.unlocked('defi') : n <= this.progress.profile.nightsWon + 1;
    if (this.busy || !spec || (!force && !open)) return;
    this.lock.request();
    await this.go('night', spec);
  }

  /** Un Sourd à la fois, sans enjeu. Jamais depuis une nuit en cours : elle serait perdue. */
  async practice(kind: FoeKind, night?: number): Promise<void> {
    if (this.busy || this.phase === 'night' || this.phase === 'title' || !canDrill(this.progress.profile, kind)) return;
    this.lock.request();
    await this.go('essai', { kind, night });
  }

  /** L'écran de l'arène a besoin de son module : champions, salon, liaison. */
  openArena(): void {
    this.need('duel').then(() => { if (this.playing) { this.lock.release(); this.ui.show('arena'); } }, (e: unknown) => {
      console.warn('[jeu] arène indisponible', e);
      this.ctx.bus.emit('village:note', { title: 'La Fosse reste fermée', line: 'L’arène n’a pas pu être chargée. Vérifiez la connexion, puis réessayez.' });
    });
  }

  place(combat: boolean): void {
    const { spawn } = this.places.current();
    if (!this.ctx.camera.parent) this.ctx.scene.add(this.ctx.camera);
    this.player.setHero(this.progress.profile.hero, wornLook(this.progress.profile));
    this.player.setCombat(combat);
    this.player.teleport(spawn.position, spawn.yaw);
    this.player.heal(1e4);
  }

  /* ---------- événements ---------- */
  private listen(): void {
    const b = this.ctx.bus;
    b.on('hitstop', (e) => this.warp.hitstop(e.ms));
    b.on('slowmo', (e) => { if (!this.mode?.shared) this.warp.slowmo(e.rate, e.time); });

    addEventListener('resize', () => this.gfx.resize());
    addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    // La page se ferme : une nuit tenue, une veille entamée ou une nuit déjà perdue est soldée, et le bilan sauvegarde.
    addEventListener('pagehide', () => { if (!this.mode?.settle?.(true)) this.progress.save(); });
    addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (e.isTrusted) {
        if (learn(e.code, e.key)) b.emit('controls:changed', {});
      }
      // Avec la souris capturée, Échap est avalée par le navigateur et la perte de capture met en pause.
      if (e.defaultPrevented || e.repeat) return;
      const s = this.ui.screen;
      if (e.code === 'Escape') { if (s === 'journal' || s === 'gear' || s === 'carnet' || s === 'faits' || s === 'maitrise') this.closePanel(); else this.pause(); }
      else if (!this.busy && !e.ctrlKey && !e.metaKey && !e.altKey) this.mode?.key?.(canon(this.ctx.settings.keys, e.code));
    });
    addEventListener('pointerdown', () => this.audio.unlock());
    this.gfx.renderer.domElement.addEventListener('webglcontextlost', (e: Event) => { e.preventDefault(); this.pause(); });
  }

  /* ---------- boucle ---------- */
  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const real = Math.min(FLOW.maxFrame, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.pad.poll(real);
    this.photo.update(real);
    this.advance(real, false);
    if (this.places.id) this.gfx.render(this.ctx.scene, this.ctx.camera, real);
  };

  /** Une image. `forced` : outils de développement, sans attendre la capture de la souris. */
  advance(real: number, forced: boolean): void {
    if (real > 0 && this.phase !== 'loading') this.simulate(real, forced);
    this.mode?.pulse?.();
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
    if (this.phase === 'report') { this.mode?.after?.(real, this.time); this.ambient(real); return; }
    // Un duel en ligne n'attend personne : il continue souris libre ou menu ouvert.
    const live = !!this.mode?.live.has(screen) && (!playing || ready || this.mode.live.has('pause'));
    this.setControl(playing && ready && (this.player.alive || this.phase === 'village') && !this.modes.duel?.still);
    if (!live) return;
    this.timers.update(real);
    if (this.busy) return;
    const dt = this.warp.step(real); const n = stepsFor(dt, FLOW.maxStep);
    for (let i = 0; i < n; i++) this.step(dt / n);
    if (this.warp.stolen > 0) this.player.coast(this.warp.stolen);
    this.mode?.late?.(real);
  }

  private step(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.player.update(dt, t);
    this.mode?.step(dt, t);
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

  /** Le ciel du village annonce la nuit qui vient. La toute première garde l'air calme : elle s'apprend. */
  private sky(): WeatherId {
    const { progress } = this, { seed } = progress.mods();
    return !this.ctx.settings.weather ? 'calme' : seed ? weatherOf(seed) : progress.profile.nightsWon ? weatherAt(progress.village.sky) : 'calme';
  }

  setControl(on: boolean): void { if (on !== this.control) { this.control = on; this.player.setControl(on); } }

  private wantedMood(): Mood {
    if (this.phase === 'title') return 'calm';
    return this.mode ? this.mode.mood() : this.mood ?? 'silence';
  }
  private setMood(m: Mood): void { if (m !== this.mood) { this.mood = m; this.audio.setMood(m, this.progress.profile.nightsWon); } }

  /* ---------- pour les outils de développement et les essais ---------- */
  get director(): Director {
    if (!this.modes.night) throw new Error('Aucune nuit chargée');
    return this.modes.night.director;
  }
  get duel(): DuelMode | null { return this.modes.duel ?? null; }
  /** Va droit au duel, sans passer par le salon ni regarder ce qui est ouvert. */
  async startDuel(rival: string | null): Promise<void> {
    if (this.busy) return;
    await this.need('duel');
    await this.go('duel', { mode: rival && !rival.startsWith('entrainement') ? 'defi' : 'entrainement', rival });
  }
  pick(c: Card): void { this.modes.night?.pick(c); }
  /** Graine fixe pour rejouer une partie (développement). */
  seed(n: number): void { this.random = mulberry32(n); }
}
