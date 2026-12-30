/** La scène des petits pas : la neige couvre les deux pistes, le héros arrive au bout de l'une, ou d'aucune. */
import type { Ctx } from '../core/types';
import { forkOf, SENTES, stepsOf } from '../world/village/sentes';
import { STRAY, STRAY_SAID, type StrayEnd } from './petits';
import type { GameProgress } from './progress';

type Ask = (name: string, text: string, choices: [string, (() => void)?][]) => void;
export class SenteScene {
  /** Secondes depuis l'annonce ; négatif : rien en cours. */ private t = -1; private forked = false;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly note: (title: string, line: string, time?: number) => void, private readonly ask: Ask) {}
  get on(): boolean { return this.t >= 0; }
  start(): boolean {
    const way = this.progress.strayWay; if (this.on || way === null) return false;
    this.t = 0; this.forked = false; this.ctx.bus.emit('road:trail', { steps: stepsOf(SENTES[way]) }); this.note(STRAY_SAID.title, STRAY_SAID.news, 8); return true;
  }
  step(dt: number): void {
    if (!this.on) return; const way = this.progress.strayWay; this.t += dt;
    if (way !== null && !this.forked) { const [x, z] = forkOf(SENTES[way]), p = this.ctx.player().position; if (Math.hypot(p.x - x, p.z - z) < STRAY.near) { this.forked = true; this.note(STRAY_SAID.fork, STRAY_SAID.forkLine, 6); } }
    // Le jour avance aussi : passé l'heure, il est déjà rentré.
    if (way === null || this.t >= STRAY.time) { this.end('neige'); this.note(STRAY_SAID.over, STRAY_SAID.overLine, 7); }
  }
  /** Vrai si l'on est au bout d'une piste. */
  use(id: string): boolean {
    if (this.progress.strayWay === null || (id !== 'tobin' && id !== 'lampe')) return false;
    this.ctx.bus.emit('hero:gesture', { what: 'reach' });
    if (id === 'tobin') { this.end('petits'); this.ask('tobin', [STRAY_SAID.found, STRAY_SAID.foundRule].join('\n'), [[STRAY_SAID.thanks]]); }
    else { this.end('grands'); this.ask(STRAY_SAID.lamp, [STRAY_SAID.took, STRAY_SAID.tookRule].join('\n'), [[STRAY_SAID.keep]]); }
    return true;
  }
  /** On quitte le village sans l'avoir cherché jusqu'au bout. */
  leave(): void { if (this.on) this.end('neige'); }
  private end(did: StrayEnd): void { this.t = -1; this.progress.settleStray(did); this.ctx.bus.emit('road:trail', { steps: [] }); }
}
