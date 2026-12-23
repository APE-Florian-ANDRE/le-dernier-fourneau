/** Guide de la première nuit, et du premier duel contre l’ordinateur : bulles non bloquantes, une à la fois, validées par le geste lui-même. */
import { fill, hint } from '../../core/controls';
import type { Ctx, Progress } from '../../core/types';
import { FlagCell, h } from '../dom';
import { type TipId, Tips } from './tips';

interface Step { text: (sifa: boolean, duel: boolean) => string; done: () => boolean }
/** Une étape ignorée laisse la place à la suivante après ce délai ; une étape réussie reste brièvement cochée. */
const PATIENCE = 26, PRAISE = 0.9, MIN_SHOWN = 1.4, RESPITE_SHOWN = 7;

export class Guide {
  readonly el = h('div', { class: 'guide' });
  /** Place du panneau à l’écran, en pixels, relevée quand son texte change ; `rem` : taille de base. */
  readonly box = { left: 0, top: 0, right: 0, bottom: 0, rem: 16 };
  /** Le panneau est affiché. */
  shown = false;
  private body = h('p', null);
  private on: FlagCell; private ok: FlagCell;
  private running = false; private step = 0; private age = 0; private praise = 0;
  private walked = 0; private lx = 0; private lz = 0; private hasPos = false;
  private dirs = new Set<string>(); private swings = 0; private chained = false; private arrows = 0; private thrust = false;
  private guards = 0; private stopped = false; private dodged = false;
  private cardsSeen = false; private respite = 0; private respiteSeen = false;

  /** Leçon du duel, combat engagé (elle attend entre deux manches), et duel déjà mené à son terme depuis le lancement. */
  private duel = false; private fight = false; private fought = false;
  /** Les conseils parlent des Sourds : muets dans l’arène. */ private quiet = false;

  private tips: Tips; private tip: TipId | null = null;

  private steps: Step[] = [
    { text: () => fill('Déplacez-vous avec {{avant} {gauche} {arriere} {droite}|le stick gauche}. {courir} pour courir.'), done: () => this.walked > 5 },
    {
      text: (s) => (s ? `Maintenez ${the(hand('frapper'))} pour bander l’arc, relâchez pour tirer.` : `${cap(hand('frapper'))} pour frapper. ${fill('{Donnez un mouvement de souris|Poussez le stick droit}')} : le coup part dans ce sens.`),
      done: () => this.arrows >= 2 || (this.swings >= 3 && this.dirs.size >= 2),
    },
    {
      text: (s, d) => (s ? `${hint('estoc')} pour un estoc de dague, ${d ? 'au contact' : 'quand ils sont au contact'}.` : `Maintenez ${the(hand('frapper'))} : les coups s’enchaînent tant que l’endurance suit.`),
      done: () => this.chained || this.thrust,
    },
    {
      text: () => `Maintenez ${the(hand('garder'))} pour garder, du côté où le coup arrive. Levée juste avant l’impact, la garde devient une parade.`,
      done: () => this.stopped || this.guards >= 4,
    },
    { text: (_s, d) => `${hint('esquive')} pour esquiver de côté. ${d ? 'Un coup lourd s’évite mieux qu’il ne se garde.' : 'C’est la seule réponse aux zones rouges au sol.'}`, done: () => this.dodged },
  ];

  constructor(private ctx: Ctx, private progress: Progress) {
    this.el.append(h('i', { class: 'tick', 'aria-hidden': 'true' }), this.body);
    this.on = new FlagCell(this.el, 'on'); this.ok = new FlagCell(this.el, 'ok');
    let store: Storage | null = null;
    try { store = window.localStorage; } catch { /* stockage refusé */ }
    this.tips = new Tips(ctx, store);
    window.addEventListener('resize', () => this.measure());
    const b = ctx.bus;
    b.on('night:start', () => this.start());
    b.on('controls:changed', () => { this.tip = null; if (this.running && this.praise <= 0) this.write(); });
    b.on('duel:start', (e) => this.meet(e.mode !== 'ligne'));
    b.on('duel:go', () => { this.fight = true; });
    b.on('duel:round', () => { this.fight = false; });
    b.on('duel:end', (e) => { this.fight = false; if (e.final) { this.fought = true; if (this.duel) this.stop(); } });
    b.on('player:swing', (e) => {
      if (!this.running) return;
      if (e.kind === 'arrow') { this.arrows++; return; }
      if (e.kind === 'thrust') this.thrust = true;
      this.swings++; this.dirs.add(e.dir);
      if (e.chain >= 2) this.chained = true;
    });
    b.on('player:guard', (e) => { if (this.running && e.up) this.guards++; });
    b.on('player:hurt', (e) => { if (e.result === 'blocked' || e.result === 'parried') this.stopped = true; });
    b.on('player:dodge', () => { this.dodged = true; });
    b.on('wave:end', () => { if (this.running && !this.respiteSeen) { this.respiteSeen = true; this.respite = RESPITE_SHOWN; } });
    // Dès l’aube, et non à la victoire : une nuit tenue peut se quitter avant.
    b.on('night:dawn', () => this.finish());
  }

  /** Texte à montrer dans l'écran des cartes, une seule fois. */
  cardsNote(): string | null {
    if (!this.running || this.cardsSeen) return null;
    this.cardsSeen = true;
    return 'Vos victoires font monter la renommée. À chaque niveau, une carte : arme automatique ou don. Une arme au niveau 5 et le bon don donnent une pièce unique.';
  }

  /** À l’exercice, rien à dire : le carnet a déjà tout dit. */
  rest(): void { this.reset(false); this.duel = false; this.quiet = true; }
  private start(): void {
    this.reset(!this.progress.profile.seenGuide); this.duel = this.quiet = false;
    this.tips.start(this.running);
    if (this.running) this.write();
  }
  /** Premier duel hors ligne : les gestes, sans la marche. `seenGuide` reste à la première nuit. */
  private meet(offline: boolean): void {
    const { seenGuide, arena } = this.progress.profile;
    this.reset(offline && !seenGuide && !this.fought && arena.won + arena.lost === 0);
    this.duel = this.running; this.quiet = true; this.fight = false; this.step = 1;
    if (this.running) this.write();
  }
  /** Fin de la leçon, sans rien retenir. */
  private stop(): void { this.running = this.duel = false; this.show(false); }
  private reset(run: boolean): void {
    this.running = run; this.tip = null;
    this.step = this.age = this.praise = this.walked = this.swings = this.arrows = this.guards = this.respite = 0;
    this.dirs.clear();
    this.chained = this.thrust = this.stopped = this.dodged = this.cardsSeen = this.respiteSeen = this.hasPos = false;
    this.show(false); this.ok.set(false);
  }
  private finish(): void {
    if (!this.running) return;
    this.running = false; this.show(false);
    this.progress.profile.seenGuide = true;
    this.progress.save();
  }
  private write(): void {
    const s = this.steps[this.step];
    if (s) this.put(s.text(this.ctx.stats().hero === 'sifa', this.duel));
  }
  private put(text: string): void { this.body.textContent = text; this.measure(); }
  private show(on: boolean): void { this.shown = on; this.on.set(on); }
  /** `offset*` ignore le glissement d’entrée : c’est la place finale. */
  private measure(): void {
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: t } = this.el, b = this.box;
    if (!w) { b.left = b.top = b.right = b.bottom = 0; return; }
    b.left = x; b.top = y; b.right = x + w; b.bottom = y + t;
    b.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  }

  update(dt: number): void {
    if (this.quiet) return;
    const busy = this.running && this.lesson(dt);
    this.tips.update(dt, !busy);
    if (busy) { this.tip = null; return; }
    const t = this.tips.current;
    if (t !== this.tip) { this.tip = t; if (t) this.put(this.tips.text(t)); }
    this.show(!!t);
    if (t) this.ok.set(this.tips.ok);
  }
  /** Leçon du duel, à chaque image dans l’arène. */
  teach(dt: number): void {
    if (!this.duel) return;
    // Quitter la Fosse ne s’annonce pas : le lieu le dit.
    if (this.ctx.level().id !== 'arene') this.stop(); else if (this.fight) this.lesson(dt); else this.show(false);
  }
  /** Leçon de la première nuit ; faux quand elle n’a rien à montrer. */
  private lesson(dt: number): boolean {
    const p = this.ctx.player().position;
    if (this.hasPos) this.walked += Math.min(0.5, Math.hypot(p.x - this.lx, p.z - this.lz));
    this.lx = p.x; this.lz = p.z; this.hasPos = true;
    // Le répit passe devant l'étape en cours, puis la rend.
    if (this.respite > 0) {
      if (this.respite === RESPITE_SHOWN) { this.put('Répit : votre endurance revient, pas votre vie. Placez-vous, la flèche ambre montrera d’où ils arrivent.'); this.ok.set(false); }
      this.respite -= dt; this.show(true);
      if (this.respite <= 0) { this.show(false); this.age = this.praise = 0; this.write(); }
      return true;
    }
    const s = this.steps[this.step];
    if (!s) { if (this.duel) this.stop(); else if (this.respiteSeen && this.cardsSeen) this.finish(); return false; }
    this.age += dt;
    this.show(true);
    if (this.praise > 0) {
      this.praise -= dt;
      if (this.praise <= 0) { this.step++; this.age = 0; this.ok.set(false); this.write(); }
    } else if (this.age > MIN_SHOWN && s.done()) { this.praise = PRAISE; this.ok.set(true); }
    else if (this.age > PATIENCE) { this.step++; this.age = 0; this.write(); }
    return true;
  }
}
/** « le clic gauche », mais « RT ». */
const the = (name: string): string => (name.startsWith('clic') ? `le ${name}` : name);
const hand = (id: 'frapper' | 'garder'): string => { const n = hint(id); return n.startsWith('Clic') ? n.toLowerCase() : n; };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
