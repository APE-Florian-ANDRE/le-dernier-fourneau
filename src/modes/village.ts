/** Val-Tison entre les nuits. */
import type * as THREE from 'three';
import { VillageTalk } from '../game/village';
import type { GameHost, GameMode } from './mode';

/** `back` : on rentre d'une nuit. */
export class VillageMode implements GameMode<boolean> {
  readonly id = 'village'; readonly place = 'village';
  readonly live: ReadonlySet<string> = new Set(['play', 'dialog', 'shop', 'chest', 'nights', 'anvil', 'gear', 'journal', 'arena']);
  private readonly talk: VillageTalk;

  constructor(private readonly host: GameHost) {
    const { ctx, progress, ui, lock } = host;
    this.talk = new VillageTalk(ctx, progress, ui, () => lock.release(), (at, yaw) => this.sitDown(at, yaw), () => host.openArena());
    ctx.bus.on('interact:use', (e) => { if (host.phase === 'village' && ui.screen === 'play') this.talk.use(e.id); });
  }

  enter(back: boolean): void {
    const { host } = this;
    if (back) host.progress.rollVillageEvent();
    this.talk.tidy();
    host.place(false);
    host.phase = 'village';
    host.ui.show('play');
    host.timers.after(0.8, () => { if (host.phase === 'village' && host.ui.screen === 'play') this.talk.arrive(); });
  }
  leave(): void { /* rien à ranger */ }
  step(): void { /* le décor vit seul */ }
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
      host.ctx.player().teleport(at, yaw); host.ctx.bus.emit('hero:sit', {});
      host.overlay.fade(false);
    });
  }
}
