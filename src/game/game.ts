/** Boucle, menus, voyage entre les lieux et aiguillage vers les modes (src/modes). */
import * as THREE from 'three';
import { AssetLibrary } from '../core/assets';
import { EventBus } from '../core/events';
import { mulberry32 } from '../core/math';
import { weatherAt, weatherOf, whiteAt, type WeatherId } from '../core/weather';
import { canon, controls, learn } from '../core/controls';
import { isNight } from '../core/route';
import type { Audio, Card, Ctx, FoeKind, Fx, GameActions, HeroId, NightSpec, PlayerSystem, Settings } from '../core/types';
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
import type { RoadMode } from '../modes/road';
import type { Band } from './band';
import { canDrill } from './foebook';
import { wornLook } from './looks';
import { VillageMode } from '../modes/village';
import { createRenderer } from '../world';
import { FLOW } from './balance';
import { Overlay, showFailure } from './overlay';
import { Places, ROAD_FOES } from './places';
import type { ReplayActions } from '../core/duel';
import { PhotoCam, savePicture } from './photo';
import { Pad } from './pad';
import { PointerLock } from './pointer';
import { defaultSettings, fateOf, LOTS } from './profile';
import { createGameProgress, type GameProgress } from './progress';
import { Timers } from './timers';
import { stepsFor, TimeWarp } from './timewarp';
import { TRIP, tripOf } from './expedition';
import { Trek } from './trek';

/** Millisecondes pour qu'un voile se ferme sur un lieu déjà prêt. */
const VEIL = 260;
/** Mètres : plus près d'une porte des Sourds, un nouvel essai repart du feu, pas de l'endroit où l'on est tombé. */
const CLEAR = 12;
interface Modes { village: VillageMode; route?: RoadMode; night?: NightMode; duel?: DuelMode; essai?: PracticeMode }

export class Game implements GameHost {
  phase: Phase = 'loading';
  readonly ctx: Ctx;
  readonly progress: GameProgress;
  readonly ui: GameUi;
  readonly lock: PointerLock; private readonly pad: Pad;
  readonly places: Places;
  readonly trek: Trek;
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
  readonly photo: PhotoCam;
  private last = 0;
  private control = false;
  private mood: Mood | null = null;
  private saveIn = 0;
  private lockWait = 0;
  /** La pause est passée par là depuis que le joueur a eu la main. */ private halted = false;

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
      mods: () => this.progress.mods(), won: () => this.progress.profile.nightsWon, chosen: () => (this.progress.village.winters.length ? { ...this.progress.village.chosen, hivers: 0 } : this.progress.village.chosen), spied: () => this.progress.spied, guest: () => this.progress.guest || this.progress.maybeBeside, relay: () => this.progress.pair, works: () => (this.trek.goal?.daily ? null : this.progress.works), tenant: () => this.progress.tenant, keyed: () => this.progress.keyed, inquiry: () => this.progress.theft, council: () => this.progress.table, ashes: () => this.progress.ashes, alarm: () => this.progress.alarm, broken: () => this.progress.broken, lot: () => 1 + Math.floor(Math.random() * LOTS), renown: () => this.progress.renown, forgiven: () => this.progress.forgiven, saluted: () => this.progress.saluted, kneels: () => this.progress.kneels, bell: () => this.progress.bell, heard: () => this.progress.heard,
      meeting: () => this.progress.meeting, knock: () => this.progress.heeded, watchman: () => this.progress.watchman, tether: () => this.progress.tethered, belled: () => this.progress.belled, strayed: () => this.progress.strayWay, iced: () => this.progress.iced, dreamer: () => this.modes.village?.dreamer ?? null, recall: (n) => this.progress.recallable(n),
      hour: () => (this.ctx.settings.hours ? this.progress.village.hour : HOURS.still),
      weather: () => this.sky(),
    };
    this.ctx = ctx;
    // La progression d'abord : elle recopie les réglages sauvegardés dans ctx.settings.
    this.progress = createGameProgress(ctx);
    this.gfx = createRenderer(app, settings);
    this.places = new Places(ctx, assets, this.gfx.renderer, { dress: () => { this.player.setHero(this.progress.profile.hero, wornLook(this.progress.profile)); this.fx.dress(); }, draw: () => this.gfx.render(ctx.scene, ctx.camera, 0), arrive: () => this.fx.dress() },
      {
        call: async (id) => { if (isNight(id)) await this.need('night'); else if (id === 'arene') await this.need('duel'); else if (id === 'chemin') { await this.need('route'); await this.need('night'); } },
        prepare: (id) => (isNight(id) ? this.modes.night!.band.prepare(this.places.kinds(id)) : id === 'arene' ? this.modes.duel!.prepare() : id === 'chemin' ? this.modes.night!.band.scout(this.progress.spied ? [...ROAD_FOES, 'lanterne'] : ROAD_FOES) : null),
        release: (id) => { if (isNight(id)) { this.fx.clear(); this.modes.night?.band.release(); } else if (id === 'arene') this.modes.duel?.release(); else if (id === 'chemin') this.modes.night?.band.recall(); },
      },
      () => ({ hero: this.progress.profile.hero, look: wornLook(this.progress.profile) }));
    this.trek = new Trek({
      ctx, places: this.places,
      leaving: () => this.band?.tidy(),
      entered: (from, to) => this.slip(to === 'village' ? 'village' : 'route', to === 'village' ? { back: this.trek.fought, onFoot: true } : { from }),
    });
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
    await this.places.load('village', (k) => this.ui.setLoading(Math.max(0.4, k)));
    // Ce que la marche et la première nuit demanderont, pendant que l'écran de lancement est là : en route, il n'y en a plus.
    try { await this.need('route'); await this.need('night'); await this.ui.rehearse?.(); } catch (e) { console.warn('[jeu] la marche se préparera plus tard', e); }
    this.foresee();
    this.busy = false;
    this.enterTitle();
    this.ui.setLoading(null);
  }

  /* ---------- actions de l'interface ---------- */
  private actions(): GameActions {
    const film = (): ReplayActions | undefined => this.modes.duel?.replay.actions;
    return {
      newGame: () => { if (!this.busy) this.ui.show('hero'); },
      chooseHero: (h: HeroId) => { if (this.busy) return; this.progress.setHero(h); void this.toVillage(); },
      startNight: (n) => { if (this.phase === 'village' || this.phase === 'route') this.setGoal(n); else void this.startNight(n); },
      continueRoad: () => this.walkOn(true), walkHome: () => this.walkOn(false),
      rescue: () => { if (this.phase === 'route') void this.toVillage(); },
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
        fight: (r) => this.modes.duel?.actions.fight(r), grudge: () => this.modes.duel?.actions.grudge() ?? null, stake: (id) => this.modes.duel?.actions.stake(id), refuse: () => this.modes.duel?.actions.refuse(), online: (c) => this.modes.duel?.actions.online(c),
        cancel: () => this.modes.duel?.actions.cancel(), rematch: () => this.modes.duel?.actions.rematch(), leave: () => this.modes.duel?.actions.leave(),
        cup: () => this.modes.duel?.actions.cup() ?? { open: false, need: 0, won: 0, prize: '' }, enterCup: () => this.modes.duel?.actions.enterCup(), temper: (id) => this.modes.duel?.actions.temper(id),
        replay: {
          open: () => film()?.open(), close: () => film()?.close(), rounds: () => film()?.rounds() ?? [], pick: (i) => film()?.pick(i), state: () => film()?.state() ?? { at: 0, t: 0, span: 0, playing: false, pace: 1, blow: null, life: [0, 0] },
          play: (on) => film()?.play(on), pace: () => film()?.pace(), seek: (t) => film()?.seek(t), jump: (w) => film()?.jump(w), seat: () => film()?.seat(), drag: (x, y) => film()?.drag(x, y),
        },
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
  /** En pleine nuit, le journal et l'équipement ne s'ouvrent que depuis la pause : les fermer y ramène. En route, ils s'ouvrent des deux façons. */
  closePanel(): void {
    const s = this.ui.screen;
    if ((this.phase === 'night' || this.phase === 'essai' || (this.phase === 'route' && this.halted)) && (s === 'journal' || s === 'gear' || s === 'carnet' || s === 'faits' || s === 'maitrise')) this.ui.show('pause'); else this.resume();
  }
  private pause(): void {
    if (this.busy || this.ui.screen !== 'play' || !this.playing) return;
    this.lock.release(); this.halted = true;
    this.ui.show('pause');
  }

  /* ---------- lieux et modes ---------- */
  /** Le code d'un mode, chargé au premier besoin et gardé ensuite. */
  async need(id: ModeId): Promise<GameMode<never>> {
    const m = this.modes;
    if (id === 'night') return (m.night ??= new (await import('../modes/night')).NightMode(this));
    if (id === 'duel') return (m.duel ??= new (await import('../modes/duel')).DuelMode(this));
    if (id === 'essai') { const night = await this.need('night') as NightMode; return (m.essai ??= new (await import('../modes/practice')).PracticeMode(this, night)); }
    if (id === 'route') return (m.route ??= new (await import('../modes/road')).RoadMode(this));
    return m.village;
  }
  get band(): Band | null { return this.modes.night?.band ?? null; }
  /** Quitte le mode en cours et charge le lieu du suivant, sans y entrer ; null si un autre voyage est déjà en route. */
  private async travel(id: ModeId, order?: unknown): Promise<GameMode<never> | null> {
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
      const place = (mode as GameMode<unknown>).placeOf(order);
      if (!this.places.holds(place)) {
        // Un lieu déjà prêt se rejoint d'un pas : le temps d'un voile, sans écran de chargement.
        const ready = this.places.readiness(place) === 'pret'; if (!ready) this.ui.setLoading(0.05);
        // Une image de plus pour que l'écran de chargement s'affiche avant le travail lourd ; ou le temps que le voile se ferme.
        await new Promise((r) => { setTimeout(r, ready ? VEIL : 60); });
        await this.places.load(place, (k) => { if (!ready) this.ui.setLoading(k); });
        if (place === 'village') this.foresee();
        if (id !== 'village') await this.ui.rehearse?.();
      }
      break;
    } catch (e) {
      this.lock.release();
      await new Promise<void>((again) => { showFailure('Ce lieu n’a pas pu être chargé. Votre progression est sauvegardée.', e, again); });
      this.lock.request();
    }
    this.busy = false; this.trek.reset(); this.trek.dawned = false;
    this.overlay.fade(false);
    this.ui.setLoading(null);
    return mode;
  }
  async go(id: ModeId, order?: unknown): Promise<boolean> {
    const mode = await this.travel(id, order);
    if (!mode) return false;
    this.mode = mode;
    (mode as GameMode<unknown>).enter(order);
    return true;
  }
  slip(id: ModeId, order?: unknown): void {
    const mode = this.modes[id] as GameMode<unknown> | undefined; if (!mode) throw new Error(`Mode pas chargé : ${id}`);
    this.mode?.leave(); this.mode = mode as GameMode<never>; mode.enter(order);
  }
  /** Télécharge d'avance l'arène vers laquelle on marchera. */
  private foresee(): void { this.places.foresee(this.trek.goal?.place); }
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
    await this.go('village', { back: this.mode?.id === 'night' || this.trek.fought, onFoot: false, ...(this.mode?.id === 'duel' && { pit: true }) });
  }

  /** La nuit de ce numéro, si elle est ouverte au joueur. */
  private specOf(n: number, force = false): NightSpec | null {
    const vigil = n === VIGIL_SPEC.index, daily = n === DAILY.code, trip = n === TRIP.code, spec = vigil ? VIGIL_SPEC : daily ? dailySpec(NIGHTS, dailyPlan(today())) : trip ? tripOf(NIGHTS, this.progress.fate, this.progress.profile.nightsWon) : NIGHTS.find((k) => k.index === n);
    const open = vigil ? this.progress.unlocked('veille') : daily ? this.progress.unlocked('defi') : trip ? this.progress.unlocked('expedition') : n <= this.progress.profile.nightsWon + 1;
    if (!spec || !(force || open)) return null;
    // Le chef du dernier feu se charge avec son lieu, pas avant.
    if (trip) { let end = spec; while (end.leg?.next) end = end.leg.next; this.places.guest = end.boss ? { id: end.place, kind: end.boss } : null; }
    return spec;
  }
  /** Droit au feu de l'arène, derrière un écran : nouvel essai, veille, robot. */
  async startNight(n: number, force = false): Promise<void> {
    if (this.modes.night?.due) return;
    const spec = this.specOf(n, force); if (this.busy || !spec) return;
    this.lock.request();
    if (this.onSpot(spec)) { await this.again(spec); return; }
    await this.go('night', { spec, onFoot: false });
  }
  /** Bilan d'une nuit perdue ici même : on peut la reprendre sans bouger, sauf devant une porte. */
  private onSpot(spec: NightSpec): boolean {
    if (this.phase !== 'report' || this.mode?.id !== 'night' || this.modes.night!.tenue || !this.places.holds(spec.place)) return false;
    const { doors, gates } = this.ctx.level(), { x, z } = this.player.position;
    return !!doors && !Object.values(gates).some((l) => l.some((g) => Math.hypot(g.x - x, g.z - z) < CLEAR));
  }
  /** Sous un voile court, les Sourds s'en vont, l'on se relève et la nuit recommence. */
  private async again(spec: NightSpec): Promise<void> {
    this.busy = true; this.setControl(false); this.overlay.fade(true);
    await new Promise((r) => { setTimeout(r, VEIL); });
    this.busy = false; this.timers.clear(); this.warp.reset();
    const p = this.player; p.teleport(p.position.clone(), p.yaw);
    this.slip('night', { spec, onFoot: true }); this.overlay.fade(false);
  }
  /** Au village et sur la route, choisir une nuit donne un but : on y va à pied. */
  private setGoal(n: number): void {
    const spec = this.specOf(n); if (this.busy || !spec) return;
    this.trek.aim(spec); this.resume(); if (this.phase === 'village') this.foresee();
    this.ctx.bus.emit('village:note', { title: spec.leg ? `L’expédition, ${spec.name}` : spec.name, line: this.phase === 'village' ? 'Le chemin part derrière le portail. Un feu de veille vous attend au bout.' : 'Suivez le chemin. Le feu de veille vous attend au bout.', time: 5 });
  }
  /** Nuit perdue ou abandonnée : sous un voile court les Sourds s'en vont, et l'on se relève au même endroit. */
  private async riseLost(drill = false): Promise<void> {
    this.busy = true; this.lock.request(); this.setControl(false); this.overlay.fade(true);
    try { await Promise.all([this.need('route'), new Promise((r) => { setTimeout(r, VEIL); })]); }
    catch (e) { console.warn('[jeu] retour à pied indisponible', e); this.busy = false; this.overlay.fade(false); await this.toVillage(); return; }
    this.busy = false; this.timers.clear(); this.warp.reset(); this.trek.aim(null);
    this.slip('route', { from: null, lost: true, ...(drill && { drill }) }); this.overlay.fade(false);
  }
  /** Bilan d'une nuit tenue à pied d'œuvre : on repart en marchant. Perdue, ou quittée depuis la pause : on se relève d'abord. */
  private walkOn(next: boolean): void {
    if (!this.busy && this.phase === 'essai') { void this.riseLost(true); return; }
    if (!this.busy && this.mode?.id === 'night' && ((this.phase === 'report' && !this.modes.night!.tenue) || (this.phase === 'night' && !next && this.ui.screen === 'pause'))) { if (!this.mode.settle?.(false)) void this.riseLost(); return; }
    if (this.busy || this.phase !== 'report' || this.mode?.id !== 'night') return;
    const { last } = this.trek; this.trek.aim(next && last ? this.trek.after(last) : null);
    this.lock.request(); void this.need('route').then(() => { if (this.phase === 'report') this.slip('route', { from: null }); });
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
    b.on('road:storm', (e) => { this.storm = e.on; });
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
    if (!this.manual) this.image(real, false);
  };
  /** Outils de développement : les images se demandent une à une, par `image`. */ manual = false;
  /** Une image entière : simulation, rendu, puis la part de travail du lieu voisin. */
  image(real: number, forced: boolean): void {
    this.pad.poll(real);
    this.photo.update(real);
    this.advance(real, forced);
    if (this.places.id) this.gfx.render(this.ctx.scene, this.ctx.camera, real);
    this.places.pacer.beat();
  }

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
    if (playing) this.halted = false;
    const ready = forced || this.lock.ready;
    // L'invite n'apparaît que si la capture tarde : d'habitude elle est immédiate.
    this.lockWait = playing && !ready ? this.lockWait + real : 0;
    this.overlay.prompt(this.lockWait > 0.3);

    if (this.phase === 'title') { this.drift(real); this.ambient(real); return; }
    if (this.phase === 'report') { this.mode?.after?.(real, this.time); this.ambient(real); return; }
    // Un duel en ligne n'attend personne : il continue souris libre ou menu ouvert.
    const live = !!this.mode?.live.has(screen) && (!playing || ready || this.mode.live.has('pause'));
    this.setControl(playing && ready && (this.player.alive || (this.phase === 'village' && !this.mode?.foes)) && !this.modes.duel?.still);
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
    if (this.phase === 'village' || this.phase === 'route') this.trek.step(dt);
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
  /** La tourmente ferme le chemin. */ private storm = false;
  private sky(): WeatherId {
    if (this.storm && this.ctx.level().id === 'chemin') return 'tourmente';
    const { progress } = this, { seed } = progress.mods(), { village } = progress;
    return !this.ctx.settings.weather ? 'calme' : seed ? weatherOf(seed) : village.tale.lien?.ciel ? village.tale.lien.ciel : village.saison === 'blanc' ? whiteAt(village.sky + village.lot, village.tale.conte?.did) : progress.profile.nightsWon || village.winters.length ? weatherAt(fateOf(progress.village, progress.village.sky)) : 'calme';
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
