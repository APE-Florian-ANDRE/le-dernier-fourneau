/** Val-Tison entre les nuits. */
import type * as THREE from 'three';
import { later } from '../game/hours';
import { VillageTalk } from '../game/village';
import type { GameHost, GameMode } from './mode';

/** Secondes de jeu avant l'accueil, et patience quand le salon de l'arène se charge. */
const GREET = 0.8, LOUNGE = 6;

/** `back` : on rentre d'une nuit. */
export class VillageMode implements GameMode<boolean> {
  readonly id = 'village'; readonly place = 'village';
  readonly live: ReadonlySet<string> = new Set(['play', 'dialog', 'shop', 'chest', 'nights', 'anvil', 'gear', 'journal', 'carnet', 'faits', 'maitrise', 'arena']);
  private readonly talk: VillageTalk;
  /** Secondes de jeu avant l'accueil ; négatif : déjà fait. */ private due = -1;
  /** Banc où le héros s'est assis. */ private seat: THREE.Vector3 | null = null;

  constructor(private readonly host: GameHost) {
    const { ctx, progress, ui, lock } = host;
    this.talk = new VillageTalk(ctx, progress, ui, () => lock.release(), (at, yaw) => this.sitDown(at, yaw), () => host.openArena());
    ctx.bus.on('interact:use', (e) => {
      if (host.phase !== 'village' || ui.screen !== 'play') return;
      // Le salon de l'arène met parfois du temps à venir : l'accueil ne passe pas devant.
      if (e.id === 'arene' && this.due > 0) this.due = LOUNGE;
      this.talk.use(e.id);
    });
  }

  enter(back: boolean): void {
    const { host } = this;
    if (back) host.progress.rollVillageEvent();
    this.seat = null;
    this.talk.tidy();
    host.place(false);
    host.phase = 'village';
    this.due = GREET;
    host.ui.show('play');
  }
  leave(): void { /* rien à ranger */ }
  /** L'accueil attend que le joueur ait la main : rien ne se perd derrière un écran. */
  step(dt: number): void {
    const { progress } = this.host, at = this.host.ctx.player().position;
    if (this.seat && Math.hypot(at.x - this.seat.x, at.z - this.seat.z) > 0.3) this.seat = null;
    progress.setHour(later(progress.village.hour, dt, !!this.seat));
    if (this.due < 0) { if (this.host.ui.screen === 'play') this.talk.rise(); return; }
    if (this.host.ui.screen !== 'play') { this.due = Math.min(this.due, GREET); return; }
    if ((this.due -= dt) < 0) this.talk.arrive();
  }
  mood(): 'village' { return 'village'; }

  /** Touche J : ouvre le journal, ou le referme. */
  key(code: string): void {
    const { ui, lock } = this.host;
    if (code !== 'KeyJ') return;
    if (ui.screen === 'journal') this.host.closePanel();
    else if (ui.screen === 'play') { lock.release(); ui.show('journal'); }
  }

  /** S'asseoir passe par un bref fondu : la caméra n'est jamais tournée de force sous les yeux du joueur. */
  private sitDown(at: THREE.Vector3, yaw: number): void {
    const { host } = this;
    host.overlay.fade(true);
    host.timers.after(0.32, () => {
      if (host.phase !== 'village') return;
      host.ctx.player().teleport(at, yaw); host.ctx.bus.emit('hero:sit', {}); this.seat = at.clone();
      host.overlay.fade(false);
    });
  }
}
