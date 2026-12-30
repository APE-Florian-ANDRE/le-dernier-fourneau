/** L'arène, à un contre un : manches, coups échangés par le lien, bilan. Le lien vient de l'ordinateur (src/duel) ou d'Internet (src/net) ; ce mode ne fait pas la différence. */
import { serverOf } from '../game/profile';
import * as THREE from 'three';
import { DUEL, type DuelHit, type DuelLink, type DuelReport, type NetFault, type NetState, type ToClient } from '../core/duel';
import type { HeroId, HeroStats, LevelId, Look } from '../core/types';
import { DuelBody } from '../duel/body';
import { Film } from '../duel/film';
import { Replay } from '../duel/replay';
import { LocalLink, type Spot } from '../duel/local';
import { Mirror } from '../duel/mirror';
import { Face, Rival } from '../duel/rival';
import { drawn, facing, isShove, reel, RULES } from '../duel/rules';
import { ArenaDesk, championById, claim, duelSheet, keener, settleCup, sparring, type DuelOrder } from '../game/arena';
import { tempered } from '../game/cup';
import { REVANCHE } from '../game/revanche';
import { giftText, wornLook } from '../game/looks';
import { HERO_IDS } from '../game/balance';
import { GUARD, SHOVE } from '../player/tuning';
import type { GameHost, GameMode, Mood } from './mode';

export type { DuelOrder };
/** Secondes : présentation, voile avant de reprendre place, délai du bilan après un départ. */
const PACE = { versus: 3.2, veil: 0.35, bye: 1.8, note: 4 };
const OFFLINE: ReadonlySet<string> = new Set(['play', 'versus']), ONLINE: ReadonlySet<string> = new Set(['play', 'versus', 'pause', 'settings', 'offline']);
type Beat = 'versus' | 'attente' | 'compte' | 'combat' | 'pause' | 'fin';
type Won = boolean | null;

export class DuelMode implements GameMode<DuelOrder> {
  readonly id = 'duel'; readonly foes = new Face();
  readonly desk: ArenaDesk; readonly actions: ArenaDesk['actions'];
  private readonly mirror: Mirror; /** Le film se tourne avec son propre miroir. */ private readonly lens: Mirror; private readonly film = new Film(); readonly replay: Replay; private look: Look | null = null; private samples: DuelBody[] = [];
  private order: DuelOrder | null = null; private link: DuelLink | null = null; private local: LocalLink | null = null; private off: (() => void)[] = [];
  private body: DuelBody | null = null; private rival: Rival | null = null; private name = ''; private sheet: HeroStats = duelSheet('brenna');
  private side: 0 | 1 = 0; private beat: Beat = 'versus'; private wait = 0; private round = 0; private score: [number, number] = [0, 0]; private veiled = false; private away = false;
  private daze = 0; private since = 9; private over: 'victory' | 'defeat' | null = null; private byeIn = 0;
  private time = 0; private parries = 0; private hits = 0; /** Issue scellée : payée, comptée, sauvegardée. */ private sealed = false;

  constructor(private readonly host: GameHost) {
    const { ctx, progress, lock } = host;
    this.mirror = new Mirror(ctx); this.lens = new Mirror(ctx);
    this.replay = new Replay(ctx, host.photo, this.film, {
      cast: () => [{ hero: progress.profile.hero, stats: this.sheet, look: wornLook(progress.profile) }, { hero: this.rival!.duelist, stats: duelSheet(this.rival!.duelist), who: championById(this.order?.rival ?? '')?.id, look: this.look }],
      opened: () => { this.body!.root.visible = false; host.ui.show('replay'); },
      closed: () => { this.body!.root.visible = true; host.ui.show('duel', this.desk.report); },
    });
    this.desk = new ArenaDesk({
      profile: () => progress.profile, me: () => ({ hero: progress.profile.hero, name: ctx.settings.name, server: serverOf(ctx.settings), look: wornLook(progress.profile) }), rng: () => ctx.rng(), busy: () => host.busy, grudge: () => progress.grudge(), refuse: () => { progress.settleGrudge(null, false); },
      net: async () => (await import('../net')).createLink,
      start: (o) => { void this.depart(o); },
      // En ligne, l'autre peut refuser : la souris n'est reprise qu'à la nouvelle manche.
      rematch: () => { if (host.phase === 'report' && this.desk.report?.rematch) { if (!this.online) lock.request(); this.link?.send({ k: 'revanche' }); } },
      leave: () => { if (!host.busy) { lock.request(); void host.go('village', { back: false, onFoot: false, pit: true }); } },
      lounge: () => this.lounge(), fault: (why) => this.fault(why),
    });
    this.actions = this.desk.actions;
    const { bus } = ctx;
    bus.on('player:death', () => { if (this.beat === 'combat') this.link?.send({ k: 'tombe', round: this.round }); });
    bus.on('foe:hit', (e) => { if (e.foe === this.rival) this.hits++; });
    // Souris capturée, l'écran ne reçoit pas le clic : on l'écoute ici.
    addEventListener('pointerdown', () => this.skip());
  }

  /* ---------- aller et venir ---------- */
  /** Part dès que le jeu est libre, sauf si l'on a raccroché entre-temps. */
  private async depart(o: DuelOrder): Promise<void> {
    const { host } = this, { link } = this.desk, door = host.phase === 'village' && host.ctx.level().interactables.find((i) => i.id === 'arene'); host.lock.request();
    if (door) host.ctx.bus.emit('pit:door', { at: door.position });
    while (!(await host.go('duel', o))) { await host.idle(); if (this.desk.link !== link) return; }
  }
  /** Au village, salon ouvert. */
  private async lounge(data?: { ask: { code: string | null } }): Promise<void> {
    const { host } = this;
    do await host.idle(); while (host.phase !== 'village' && !(await host.go('village', { back: false, onFoot: false, pit: true })));
    if (data || host.ui.screen !== 'arena') { host.lock.release(); host.ui.show('arena', data); }
  }
  /** Un refus reçu en voyage se dit à l'arrivée. */
  private fault(why: NetFault | 'serveur'): void {
    const { host } = this; if (host.busy) { void host.idle().then(() => this.fault(why)); return; }
    if (host.phase !== 'village') return;
    host.lock.release(); if (why === 'serveur') this.offline(why, this.desk.asked); else host.ui.show('arena', { fault: why });
  }
  private offline(why: 'serveur' | 'coupure', code: string | null): void { this.host.ui.show('offline', { why, code, retry: () => { void this.lounge({ ask: { code } }); } }); }
  /** Hors ligne, la présentation se passe. */
  private skip(): void { if (this.beat === 'versus' && !this.online && this.host.ui.screen === 'versus') this.wait = 0; }
  key(code: string): void { if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.skip(); }

  private get online(): boolean { return this.order?.mode === 'ligne'; }
  /** En ligne, rien ne s'arrête derrière la pause. */
  get live(): ReadonlySet<string> { return this.online ? ONLINE : OFFLINE; }
  get shared(): boolean { return this.online; }
  /** Le compte à rebours tient les deux duellistes en place. */
  get still(): boolean { return this.host.phase === 'duel' && (this.beat === 'versus' || this.beat === 'attente' || this.beat === 'compte'); }
  /** Pour les outils de développement et les essais. */ get machine(): LocalLink | null { return this.local; } get opponent(): Rival | null { return this.rival; }
  stats(): HeroStats { const { hero } = this.host.progress.profile; return this.sheet.hero === hero ? this.sheet : (this.sheet = duelSheet(hero)); }

  placeOf(): LevelId { return 'arene'; }
  prepare(): THREE.Object3D {
    const g = new THREE.Group(), { assets } = this.host.ctx;
    this.samples = HERO_IDS.map((h) => new DuelBody(h, assets, duelSheet(h)));
    for (const b of this.samples) g.add(b.root);
    g.add(assets.spawn('w_fleche').root);
    return g;
  }
  release(): void { this.clear(); for (const b of this.samples) b.dispose(); this.samples = []; }

  /* ---------- entrer, sortir ---------- */
  enter(order: DuelOrder): void {
    const { host } = this, { ctx, progress, ui } = host, foe = order.online ? null : this.opponentOf(order.rival);
    this.clear();
    // Raccroché pendant le voyage : retour au salon.
    if (order.online && !this.desk.link) { void this.lounge(); return; }
    this.order = order; this.side = order.online?.side ?? 0;
    // Les trempes de la Coupe comptent dès la mise en place : les PV s'y règlent.
    this.desk.cup = order.cup ?? null; this.sheet = tempered(duelSheet(progress.profile.hero), order.cup?.held ?? []);
    host.place(true); host.phase = 'duel';
    const champion = foe && championById(foe.id), look = order.online?.look ?? champion?.look ?? null;
    const hero: HeroId = order.online?.hero ?? foe!.hero, stats = duelSheet(hero); this.name = order.online?.name || foe?.name || 'Votre adversaire'; this.desk.mode = order.mode; this.desk.staked = order.stake !== undefined;
    if (foe) this.link = this.local = new LocalLink({ level: () => ctx.level(), rng: () => ctx.rng() }, { name: foe.name, stats, style: order.stake ? keener(foe.style) : foe.style, spot: () => this.spot(1) }); else this.link = this.desk.link;
    const { link, local } = this;
    this.look = look; this.body = new DuelBody(hero, ctx.assets, stats, champion?.id, look);
    this.rival = this.foes.rival = new Rival(ctx, { hero, stats, body: this.body, delay: local ? 0 : DUEL.delay, tell: () => local?.telling ?? 0 }, {
      send: (m) => { if (m.k === 'coup') this.film.sent(m.h, this.rival!.pose); this.link?.send(m); }, blow: (h) => this.blow(h), parried: () => this.stun(GUARD.parryStagger),
    });
    this.fresh(); this.stand();
    ui.show('versus', { mode: order.mode, me: { hero: progress.profile.hero, name: ctx.settings.name, look: wornLook(progress.profile) }, rival: { hero, look, name: this.name, title: foe?.title ?? 'Duel en ligne', line: order.stake ? REVANCHE.versus : foe?.line ?? '' }, ...(order.cup && { bout: { n: order.cup.bout + 1, of: order.cup.field.length } }) });
    ctx.bus.emit('duel:start', { rival: this.name, mode: order.mode });
    if (!link) { this.cut(); return; }
    if (local) { this.off.push(link.on((m) => this.read(m))); link.send({ k: 'bonjour', v: 0, hero: progress.profile.hero, name: ctx.settings.name }); } else this.desk.attach((m) => this.read(m));
    this.off.push(link.onState((s) => this.net(s))); this.net(link.state);
  }
  private opponentOf(id: string | null): ReturnType<typeof sparring> {
    const hero = HERO_IDS.find((h) => id === `entrainement:${h}`);
    return (id !== null && championById(id)) || sparring(hero ?? this.host.progress.profile.hero);
  }
  /** Compteurs d'un duel, remis à zéro à la revanche aussi. */
  private fresh(): void { this.beat = 'versus'; this.wait = PACE.versus; this.round = 0; this.score = [0, 0]; this.time = this.parries = this.hits = this.byeIn = 0; this.sealed = this.away = this.veiled = false; this.over = null; this.since = 9; this.daze = 0; this.film.clear(); }
  leave(): void { this.quit(); this.clear(); }
  /** Partir avant l'issue, c'est perdre ; l'entraînement ne compte pas. */
  private quit(): void { if (this.order && !this.sealed && this.host.phase !== 'report' && this.beat !== 'fin') this.seal(false, 'abandon'); }
  /** Aucun bilan pour qui s'en va : le duel est soldé sur place. */
  settle(closing: boolean): boolean { if (closing) { this.quit(); this.desk.drop(); } return false; }
  private clear(): void {
    this.replay.stop(); this.film.clear(); this.daze = 0; for (const f of this.off.splice(0)) f();
    if (this.local) this.local.close(); else if (this.link && this.link === this.desk.link) this.desk.drop();
    this.rival?.dispose(); this.body?.dispose(); this.foes.rival = this.rival = null; this.body = null; this.link = this.local = null; this.order = null; this.desk.mode = null; this.desk.staked = false; this.desk.cup = null; this.beat = 'fin';
    if (this.veiled) { this.veiled = false; this.host.overlay.fade(false); }
  }

  /** Deux places face à face, la seconde en miroir de la première. */
  private spot(side: 0 | 1): Spot { const { position: p, yaw } = this.host.ctx.level().spawn; return side === 0 ? { x: p.x, z: p.z, yaw } : { x: -p.x, z: -p.z, yaw: yaw + Math.PI }; }
  private readonly at = new THREE.Vector3();
  private stand(): void {
    const me = this.spot(this.side), him = this.spot(this.side ? 0 : 1);
    this.film.cut(); this.daze = 0; this.host.ctx.player().teleport(this.at.set(me.x, 0, me.z), me.yaw); this.rival?.reset(him.x, him.z, him.yaw);
    if (this.veiled) { this.veiled = false; this.host.overlay.fade(false); }
  }

  /* ---------- le lien ---------- */
  private mine(s: readonly [number, number]): [number, number] { return this.side ? [s[1], s[0]] : [s[0], s[1]]; }
  private read(m: ToClient): void {
    const { rival } = this, { bus } = this.host.ctx; if (!rival) return;
    switch (m.k) {
      case 'pose': rival.push(m.p); return;
      case 'coup': rival.queue(m.h); return;
      case 'verdict': this.film.verdict(m.r); rival.verdict(m.r); return;
      case 'manche': this.begin(m.round, this.mine(m.score), m.in); return;
      case 'fin_manche': {
        if (this.beat === 'pause') return;
        const won: Won = m.winner === null ? null : m.winner === this.side; this.score = this.mine(m.score);
        const final = Math.max(...m.score) >= DUEL.wins || this.round >= RULES.rounds, [a, b] = this.score, all: Won = a === b ? null : a > b;
        this.film.end(won); this.hush(); if (won && m.why === 'ko') rival.die();
        this.over = won === null ? null : won ? 'victory' : 'defeat'; this.beat = 'pause'; this.wait = final ? Infinity : DUEL.pause - PACE.veil;
        if (final) this.seal(all, 'score');
        bus.emit('duel:end', { winner: final ? who(all) : who(won), final, score: this.score }); return;
      }
      case 'fin': {
        this.score = this.mine(m.score); const won: Won = m.winner === null ? null : m.winner === this.side;
        if (this.sealed) { this.show(); return; }
        this.hush(); this.seal(won, m.why); this.beat = 'fin'; this.byeIn = PACE.bye;
        this.over = won ? 'victory' : null; bus.emit('duel:end', { winner: who(won), final: true, score: this.score }); return;
      }
      case 'absent':
        if (this.sealed) { if (m.left <= 0) this.alone(); return; }
        this.away = true; this.hold(); this.host.overlay.announce(`${this.name} ne répond plus`, 'Le duel attend son retour.', Math.max(PACE.note, m.left)); return;
      case 'retour': this.away = false; this.hold(); this.host.overlay.hush(); return;
      case 'revanche': if (!m.mine && this.online) this.host.overlay.announce(`${this.name} propose une revanche`, 'La même Fosse, les mêmes règles.', 8);
    }
  }
  private net(s: NetState): void {
    if (this.online) this.host.ctx.bus.emit('duel:net', { state: s });
    if (s === 'coupe') { this.away = true; this.hold(); if (!this.sealed) this.host.overlay.announce('La liaison est coupée', 'On essaie de la rétablir.', DUEL.grace); }
    else if (s === 'ferme') { if (this.sealed) this.alone(); else this.cut(); }
  }
  /** Les coups ne portent qu'en plein combat, les deux présents. */
  private hold(): void { if (this.rival) this.rival.open = this.beat === 'combat' && !this.away; }
  private hush(): void { this.beat = 'pause'; this.hold(); this.daze = 0; }
  /** L'autre est parti, l'issue scellée : plus de revanche, et le bilan n'attend plus personne. */
  private alone(): void {
    const r = this.desk.report; if (!r) return;
    this.desk.report = { ...r, rematch: false };
    if (this.host.phase !== 'report') { if (this.byeIn <= 0) this.show(); return; }
    this.host.lock.release(); if (!r.rematch) return;
    if (this.host.ui.screen === 'duel') this.host.ui.show('duel', this.desk.report);
  }
  /** Liaison perdue pour de bon : ni gagné, ni perdu. */
  private cut(): void { if (this.sealed) return; this.hush(); this.seal(null, 'coupure'); this.show(); }

  /* ---------- manches ---------- */
  private begin(round: number, score: [number, number], left: number): void {
    const { host } = this, again = host.phase === 'report' || this.sealed;
    this.replay.stop();
    // Le décompte peut repartir après un retour de coupure : même manche, mêmes places.
    if (again) {
      const { profile } = host.progress, o = this.order!;
      if (this.online) host.lock.request();
      // Un champion déjà battu ne rejoue que pour l'exercice.
      else if (o.mode === 'defi' && o.rival && profile.arena.beaten.includes(o.rival) && !this.desk.report?.staked) { const { stake: _done, ...rest } = o; this.order = { ...rest, mode: 'entrainement' }; this.desk.mode = 'entrainement'; this.desk.staked = false; }
      this.fresh(); host.overlay.hush(); host.phase = 'duel'; host.ctx.bus.emit('duel:start', { rival: this.name, mode: this.order!.mode });
    }
    if (host.ui.screen === 'versus' || again) host.ui.show('play');
    this.round = round; this.score = score; this.over = null; this.away = false; this.beat = 'compte'; this.wait = left;
    this.stand(); host.ctx.bus.emit('duel:round', { round, score, in: left });
  }
  private seal(won: Won, why: DuelReport['why']): void {
    if (this.sealed || !this.order) return;
    this.sealed = true;
    const { mode, rival } = this.order, { profile } = this.host.progress, reward = won && mode === 'defi' && rival ? claim(profile, rival) : null;
    if (mode !== 'entrainement' && why !== 'coupure' && won !== null) { if (won) profile.arena.won++; else profile.arena.lost++; }
    const { cup } = this.order, run = cup ? settleCup(profile, cup, won, () => this.host.ctx.rng()) : null, gain = reward ?? run?.reward;
    // La mise se solde avec l'issue ; une égalité ou une coupure la laisse en jeu.
    const bet = this.order.stake, stake = bet && won !== null && why !== 'coupure' ? this.host.progress.settleGrudge(bet, won) : null;
    const gift = reward && rival ? giftText(rival) : run?.view.over === 'gagnee' && profile.arena.cups === 1 ? giftText('coupe') : '';
    // En Coupe, seule une égalité se rejoue.
    this.desk.report = { mode, won, score: this.score, why, rival: this.name, time: Math.round(this.time), parries: this.parries, hits: this.hits, ...(gain ? { reward: gain } : null), ...(gift ? { look: gift } : null), ...(run ? { cup: run.view } : null), ...(stake ? { stake } : bet && won === null ? { staked: true as const } : null), rematch: why === 'score' && (!run || won === null), ...(this.film.reels.length ? { film: true } : null) };
    this.host.progress.save();
  }
  private show(): void {
    const { host } = this, r = this.desk.report; if (!r || host.phase === 'report') return;
    this.beat = 'fin'; host.phase = 'report'; host.overlay.hush(); host.lock.release();
    if (r.why === 'coupure') this.offline('coupure', this.desk.asked === null ? null : 'nouveau'); else host.ui.show('duel', r);
  }

  /* ---------- les coups ---------- */
  /** Un coup d'en face m'atteint à l'écran : mon héros le reçoit par sa voie ordinaire, et je rends le verdict. */
  private blow(h: DuelHit): void {
    const p = this.host.ctx.player(), before = p.hp, guard = p.guard.up ? p.guard.dir : null, { rival, link } = this; if (!rival || !link) return;
    if (this.beat !== 'combat' || this.away || !p.alive) { link.send({ k: 'verdict', r: { n: h.n, result: 'ignored', damage: 0, hp: Math.max(0, p.hp) } }); return; }
    const shove = isShove(h), from = new THREE.Vector3(...h.from), result = p.receiveHit({ amount: h.amount, dir: facing(h.dir), kind: h.kind, from, sourceId: rival.id, unblockable: shove });
    if (result === 'parried') this.parries++;
    if (shove && result === 'hit') { const x = p.position.x - from.x, z = p.position.z - from.z, l = Math.max(0.1, Math.hypot(x, z)); p.velocity.x += x / l * SHOVE.push; p.velocity.z += z / l * SHOVE.push; }
    const tow = result === 'hit' ? drawn(h, p.position.x, p.position.z) : 0;
    if (tow) { const x = from.x - p.position.x, z = from.z - p.position.z, l = Math.max(0.1, Math.hypot(x, z)); p.velocity.x += x / l * tow; p.velocity.z += z / l * tow; }
    // Le contrat laisse TypeScript croire que rien n'a bougé : le coup a pu l'abattre.
    this.film.got(h, result, Math.max(0, before - p.hp), guard);
    const alive = this.host.ctx.player().alive, span = alive ? reel(h, result, this.since) : 0; if (span > 0) this.stun(span);
    link.send({ k: 'verdict', r: { n: h.n, result, damage: Math.max(0, before - p.hp), hp: alive ? Math.max(0.01, p.hp) : 0 } });
  }
  /** Déséquilibre : le héros perd son geste et ses ordres, pas son souffle. Le compte d'ici sert à l'image envoyée et au répit. */
  private stun(seconds: number): void { const p = this.host.ctx.player(); if (!p.alive) return; this.daze = Math.max(this.daze, seconds); this.since = 0; p.daze?.(seconds); }
  private reel(dt: number): void { if (this.daze > 0) { this.since = 0; this.daze = Math.max(0, this.daze - dt); } else this.since += dt; }

  /* ---------- la boucle ---------- */
  step(dt: number): void {
    const { host, local } = this; if (!this.rival) return;
    if (this.beat === 'combat') this.time += dt;
    this.reel(dt); this.clock(dt);
    if (local) { local.send({ k: 'pose', p: this.mirror.read(dt, this.daze > 0, this.over) }); local.update(dt); }
    if (host.phase === 'duel') this.rival?.update(dt);
    if (this.rival && !this.away) this.film.frame(dt, this.lens.read(dt, this.daze > 0, this.over), this.rival.pose, local?.telling ?? 0);
  }
  late(real: number): void { if (this.online) this.link?.send({ k: 'pose', p: this.mirror.read(real, this.daze > 0, this.over) }); }
  /** Derrière le bilan, l'adversaire respire encore. */
  after(real: number): void { this.local?.update(real); if (this.replay.on) this.replay.update(real); else this.rival?.update(real); }

  private clock(dt: number): void {
    const { host } = this;
    if (this.byeIn > 0 && (this.byeIn -= dt) <= 0) { this.show(); return; }
    if (this.beat === 'fin' || this.beat === 'attente' || this.beat === 'combat' || (this.wait -= dt) > 0) return;
    if (this.beat === 'versus') { this.beat = 'attente'; if (host.ui.screen === 'versus') host.ui.show('play'); this.link?.send({ k: 'pret' }); }
    else if (this.beat === 'compte') { this.beat = 'combat'; this.film.open(this.round); this.hold(); host.ctx.bus.emit('duel:go', {}); }
    else { this.wait = Infinity; this.veiled = true; host.overlay.fade(true); }
  }
  mood(): Mood { return this.host.phase === 'report' ? 'silence' : 'combat'; }
}
const who = (won: Won): 'me' | 'rival' | null => (won === null ? null : won ? 'me' : 'rival');
