/** Val-Tison entre les nuits. */
import type * as THREE from 'three';
import { mouthOf, PASSAGES } from '../core/route';
import { Assaut } from '../game/assaut';
import { HOURS, later } from '../game/hours';
import { VillageTalk } from '../game/village';
import type { FoeSystem, FolkId, LevelId } from '../core/types';
import type { GameHost, GameMode, VillageOrder } from './mode';

/** Secondes de jeu avant l'accueil, et patience quand le salon de l'arène se charge. */
const GREET = 0.8, LOUNGE = 6;
/** À pied, l'accueil attend que le héros soit sorti de la galerie et entré de huit mètres dans le village : Lise est alors en vue. */
const INSIDE = mouthOf(PASSAGES.portail, 'village')[1] + 8;

/** Secondes entre la chute et le moment où l'on se relève ; le voile couvre le redressement. */
const FALL = 2.6, VEIL = 0.4, LULL = 8;
const CALM: ReadonlySet<string> = new Set(['play', 'dialog', 'shop', 'chest', 'nights', 'anvil', 'etabli', 'gear', 'journal', 'carnet', 'faits', 'maitrise', 'arena']), ALERT: ReadonlySet<string> = new Set(['play']);

export class VillageMode implements GameMode<VillageOrder> {
  readonly id = 'village';
  /** Les Sourds sont là : tout écran fige le village, comme la pause. */ get live(): ReadonlySet<string> { return this.assault.on ? ALERT : CALM; }
  get foes(): FoeSystem | undefined { return this.assault.foes; }
  private readonly assault: Assaut; /** Secondes depuis la chute ; négatif : debout. */ private fallen = -1; /** Secondes de silence après l'alarme, le temps d'en lire la fin. */ private lull = 0;
  private readonly talk: VillageTalk;
  /** Qui marche en dormant vers le portail. */ get dreamer(): FolkId | null { return this.talk.marche.who; }
  /** Secondes de jeu avant l'accueil ; négatif : déjà fait. */ private due = -1; /** Encore dans la galerie, ou à peine sorti. */ private walkingIn = false;
  /** Heure attendue : la journée file jusque-là. */ private until: number | null = null;
  /** Banc où le héros s'est assis. */ private seat: THREE.Vector3 | null = null;

  /** Les deux pas qui mènent au banc. */ private walk: { from: THREE.Vector3; to: THREE.Vector3; t: number; span: number } | null = null;
  constructor(private readonly host: GameHost) {
    const { ctx, progress, ui, lock } = host;
    this.talk = new VillageTalk(ctx, progress, ui, () => lock.release(), (at) => this.sitDown(at), () => host.openArena(), (hour) => { this.until = hour; }, () => this.assault.start());
    this.assault = new Assaut({
      ctx, progress, band: () => (host.band?.ready ? host.band : null), note: (title, line, time) => ctx.bus.emit('village:note', { title, line, time }),
      ask: (speaker, text, choices, pick) => { lock.release(); ui.show('dialog', { speaker, text, choices: [...choices], must: true, onChoice: pick }); },
      arm: (on) => { host.trek.held = on; ctx.player().setCombat(on, true); ui.road?.(on); this.fallen = -1; if (!on) { ctx.player().renew(); this.lull = LULL; } },
    });
    ctx.bus.on('player:death', () => { if (host.phase === 'village' && this.assault.on) this.fallen = 0; });
    ctx.bus.on('interact:use', (e) => {
      if (host.phase !== 'village' || ui.screen !== 'play' || this.assault.on) return;
      // Le salon de l'arène met parfois du temps à venir : l'accueil ne passe pas devant.
      if (e.id === 'arene' && this.due > 0) this.due = LOUNGE;
      this.talk.use(e.id);
    });
  }

  placeOf(): LevelId { return 'village'; }

  /** À pied, on sort de la galerie : rien ne bouge, et l'accueil attend la place. */
  enter({ back, onFoot, pit }: VillageOrder): void {
    const { host } = this;
    host.trek.fought = false;
    // Rentrer clôt l'expédition : le feu suivant ne se rejoint plus.
    if (host.trek.goal?.leg?.n) host.trek.aim(null);
    if (back) host.progress.rollVillageEvent();
    this.seat = this.walk = this.until = null;
    this.talk.tidy();
    if (onFoot) host.ctx.player().setCombat(false, true); else host.place(false);
    const stairs = pit && host.ctx.level().interactables.find((i) => i.id === 'arene')?.seat; if (stairs) { host.ctx.player().teleport(stairs.at, stairs.yaw); host.ctx.bus.emit('pit:door', { at: stairs.at }); }
    host.phase = 'village';
    this.due = GREET; this.walkingIn = onFoot;
    host.ui.show('play');
  }
  leave(): void { this.assault.leave(); this.talk.leave(); }
  /** L'accueil attend que le joueur ait la main : rien ne se perd derrière un écran. */
  step(dt: number, time = 0): void {
    this.approach(dt); this.assault.step(dt, time); this.fall(dt);
    const { progress } = this.host, at = this.host.ctx.player().position;
    if (this.seat && Math.hypot(at.x - this.seat.x, at.z - this.seat.z) > 0.3) this.seat = null;
    if (this.until !== null) { const h = later(progress.village.hour, dt * HOURS.waiting, false); if (progress.village.hour < this.until && h >= this.until) { progress.setHour(this.until); this.until = null; } else progress.setHour(h); }
    else progress.setHour(later(progress.village.hour, dt, !!this.seat));
    if (this.assault.on || (this.lull > 0 && (this.lull -= dt) > 0)) return;
    if (this.due < 0) { if (this.host.ui.screen === 'play') this.talk.rise(dt); return; }
    if (this.host.ui.screen !== 'play') { this.due = Math.min(this.due, GREET); return; }
    if (this.walkingIn && at.z < INSIDE) return;
    this.walkingIn = false;
    if ((this.due -= dt) < 0) this.talk.arrive();
  }
  mood(): 'village' | 'combat' { return this.assault.on ? 'combat' : 'village'; }
  /** Tombé pendant l'alarme : on se relève où l'on est, et les Sourds sont repartis avec ce qu'ils voulaient. */
  private fall(dt: number): void {
    if (this.fallen < 0) return; const was = this.fallen, { overlay, ctx } = this.host; this.fallen += dt;
    if (was < FALL - VEIL && this.fallen >= FALL - VEIL) overlay.fade(true);
    if (this.fallen < FALL) return;
    const p = ctx.player(); p.teleport(p.position.clone(), p.yaw); p.renew(); this.assault.yield(true); this.fallen = -1; overlay.fade(false);
  }

  /** Touche J : ouvre le journal, ou le referme. */
  key(code: string): void {
    const { ui, lock } = this.host;
    if (code !== 'KeyJ') return;
    if (ui.screen === 'journal') this.host.closePanel();
    else if (ui.screen === 'play') { lock.release(); ui.show('journal'); }
  }

  /** On va s'asseoir en marchant : deux pas jusqu'au banc, puis l'œil descend. Le regard reste au joueur, rien ne le tourne. */
  private sitDown(at: THREE.Vector3): void {
    const from = this.host.ctx.player().position.clone(); this.walk = { from, to: at.clone(), t: 0, span: Math.min(0.9, Math.max(0.25, from.distanceTo(at) / 2.6)) };
  }
  private approach(dt: number): void {
    const { walk } = this, { ctx } = this.host; if (!walk) return;
    walk.t = Math.min(1, walk.t + dt / walk.span); ctx.player().position.lerpVectors(walk.from, walk.to, walk.t * walk.t * (3 - 2 * walk.t));
    if (walk.t >= 1) { this.walk = null; this.seat = walk.to; ctx.bus.emit('hero:sit', { slow: true }); }
  }
}
