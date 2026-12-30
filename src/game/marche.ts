/** La scène du marcheur : il va au portail en dormant, le héros le suit ou le réveille. Ses pas sont ceux des habitants (`world/village/npcs.ts`). */
import * as THREE from 'three';
import { HUSH } from '../core/hush';
import type { Ctx, FolkId } from '../core/types';
import { DREAM, DREAMS, MARCHE, sleeperOf, type Sleeper } from './marcheur';
import type { GameProgress } from './progress';

/** Mètres, du pilier au fond de la galerie d'où l'on répond. */ const DEEP = 14;
type Ask = (name: string, text: string, choices: [string, (() => void)?][]) => void;
export class Marche {
  /** `va` : il marche. `frappe` : il a frappé, on attend. `reponse` : on a répondu, au joueur de choisir. */
  private state: 'loin' | 'va' | 'frappe' | 'reponse' = 'loin'; private t = 0; private readonly was = new THREE.Vector3(); private still = 0;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly note: (title: string, line: string, time?: number) => void, private readonly ask: Ask) {}
  get walking(): boolean { return this.state !== 'loin'; }
  /** Qui marche en dormant, en ce moment. */ get who(): FolkId | null { return this.walking ? this.id : null; }
  private get id(): Sleeper { return sleeperOf(this.progress.village.lot); }
  private get at(): THREE.Vector3 | null { return this.ctx.level().interactables.find((i) => i.id === this.id)?.position ?? null; }
  start(): boolean {
    if (this.walking || !this.progress.dreaming || !this.at) return false;
    this.state = 'va'; this.t = this.still = 0; this.was.copy(this.at); this.note(...DREAMS[this.id].rise, 7); return true;
  }
  step(dt: number): void {
    if (!this.walking) return; const p = this.at; if (!p) { this.leave(); return; } this.t += dt;
    const h = this.ctx.player(), d = Math.hypot(h.position.x - p.x, h.position.z - p.z);
    if (this.state === 'va') {
      if (d < MARCHE.near && Math.hypot(h.velocity.x, h.velocity.z) > HUSH) { this.wake(); return; }
      // Il ne bouge plus : il est arrivé.
      const moved = Math.hypot(p.x - this.was.x, p.z - this.was.z); this.was.copy(p); this.still = moved < 0.05 * dt ? this.still + dt : 0; if (this.t < 3 || this.still < 0.8) return;
      this.knock(p, true); this.t = 0; this.state = 'frappe';
    } else if (this.state === 'frappe' && this.t >= MARCHE.listen) {
      if (d > MARCHE.lost) { this.note(DREAM.alone, DREAMS[this.id].alone, 7); this.end(null); return; }
      this.knock(p, false); this.state = 'reponse'; this.t = 0;
    } else if (this.state === 'reponse' && this.t >= 1.4) { this.t = -1e9; this.offer(); }
  }
  /** Vrai si l'on a touché le dormeur : cela le réveille, sauf quand il écoute au portail. */
  use(id: string): boolean {
    if (!this.walking || id !== this.id) return false; if (this.state === 'va') this.wake(); else if (this.state === 'reponse' && this.t < 0) this.offer(); return true;
  }
  /** On quitte le village : personne ne l'a suivi. */
  leave(): void { if (this.walking) this.end(null); }
  private offer(): void {
    const l = DREAMS[this.id], [a, b] = DREAM.answers, close = (did: 'repondu' | 'ramene', k: 0 | 1) => (): void => { if (!this.walking) return; if (did === 'repondu') { const p = this.at; if (p) this.knock(p, true); } this.end(did); this.ask(DREAM.gate, l.back[k], [[DREAM.ok]]); };
    this.ask(DREAM.gate, [l.gate, a.rule, b.rule].join('\n'), [[a.say, close('repondu', 0)], [b.say, close('ramene', 1)]]);
  }
  private wake(): void { const { id } = this; this.end('reveil'); this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.ask(id, DREAMS[id].woken, [[DREAM.ok]]); }
  private knock(p: THREE.Vector3, own: boolean): void { this.ctx.bus.emit('village:knock', { at: new THREE.Vector3(own ? p.x : p.x - 3, p.y + 1.3, p.z - (own ? 0.7 : DEEP)), own }); }
  private end(did: 'reveil' | 'repondu' | 'ramene' | null): void { this.state = 'loin'; this.progress.awaken(did); }
}
