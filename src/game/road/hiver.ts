/** Sur le chemin : l'objet que l'on ne trouve que dans cet hiver-là (`contes.ts`). */
import { ORIGIN } from '../../core/route';
import type { RoadSpot } from '../../core/types';
import { CONTE_FROM, CONTES, finOf } from '../contes';
import { SAISON_IDS, type SaisonId } from '../saisons';
import type { RoadHost } from '.';
import type { Around } from './recits';
import { GLIMPSE } from './signes';

/** En local du chemin : dans la neige, entre deux portes, loin des Sourds. */
export const CONTE_AT: readonly [x: number, z: number] = [-6, -25];
const spot = (id: SaisonId): RoadSpot => `butin:conte:${id}`, LATER = 'Plus tard', THINK = 'Je veux y réfléchir';

export class Hiver {
  private hinted = false;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get id(): SaisonId | null { return this.host.progress.village.saison; }
  private get tale() { return this.host.progress.village.tale.conte; }
  private get there(): boolean { return !!this.id && (this.host.ctx.won?.() ?? 0) >= CONTE_FROM && !finOf(this.id, this.tale)?.gone; }
  enter(): void { this.hinted = false; for (const id of SAISON_IDS) this.around.show(spot(id), id === this.id && this.there ? CONTE_AT : null); }
  /** Une fois par trajet, tant qu'il reste quelque chose à y faire. */
  step(): void {
    const { tale } = this; if (this.hinted || !this.there || this.around.awake() || tale?.step === 'promis' || tale?.step === 'dit') return;
    const p = this.host.ctx.player().position, [x, z] = CONTE_AT; if (Math.hypot(p.x - ORIGIN.chemin[0] - x, p.z - ORIGIN.chemin[1] - z) > GLIMPSE) return;
    this.hinted = true; this.host.ctx.bus.emit('village:note', { title: '', line: 'Il y a quelque chose dans la neige, entre deux portes.', time: 4 });
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean { if (!loot.startsWith('conte:')) return false; if (loot === `conte:${this.id}` && !this.around.awake()) this.look(this.id!); return true; }
  private look(id: SaisonId): void {
    const { host, around, tale } = this, d = CONTES[id], { progress } = host, brief = [d.brief, d.goalText].join('\n');
    if (!tale) { host.open({ speaker: d.title, text: d.find, choices: [d.yes, LATER], onChoice: (i) => { if (i || this.tale) return; progress.retell((t) => { t.conte = { step: 'promis' }; }); around.say(d.title, brief); } }); return; }
    if (tale.step !== 'tenu') { around.say(d.title, finOf(id, tale)?.seen ?? brief); return; }
    host.open({ speaker: d.title, text: d.back, choices: [...d.answers.map((a) => a.say), THINK], onChoice: (i) => {
      const a = d.answers[i]; if (!a || this.tale?.step !== 'tenu') return;
      progress.retell((t) => { t.conte = { step: 'dit', did: i as 0 | 1 }; }); if (a.gone) around.took(spot(id), true);
      around.say(d.title, a.reply); host.ctx.bus.emit('village:note', { title: progress.saison()?.name ?? '', line: a.now, time: 7 });
    } });
  }
}
