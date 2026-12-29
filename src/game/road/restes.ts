/** Au bord du chemin : les pioches de ceux qu'on a laissés partir, les masques de ceux qu'on a abattus. */
import type { RoadSpot } from '../../core/types';
import { PILE, PILE_IDS, PILE_IRON, PILES, standing, type PileId, type Restes as Piles } from '../restes';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin. La première de chaque rangée porte l'invite. */
export const ROWS: Readonly<Record<PileId, readonly [At, At, At]>> = {
  pioches: [[-1.4, 3.4], [-2.3, 3.1], [-0.5, 3.2]],
  masques: [[13.4, -0.7], [12.6, -0.9], [14.2, -0.8]],
};
export class Restes {
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get piles(): Piles | undefined { return this.host.progress.village.tale.restes; }
  enter(): void { for (const id of PILE_IDS) { const n = standing(this.piles, id); ROWS[id].forEach((at, i) => this.around.show(`butin:${id}:${i}`, i < n ? at : null)); } }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const id = PILE_IDS.find((k) => loot.startsWith(`${k}:`)); if (!id) return false;
    const { host, around } = this, { progress } = host, pile = this.piles?.[id], d = PILES[id]; if (around.awake() || !pile || !standing(this.piles, id)) return true;
    if (!pile.seen) progress.retell((t) => { t.restes![id]!.seen = true; });
    if (pile.did !== undefined) { around.say(d.title, d.after); return true; }
    if (pile.n < PILE) { around.say(d.title, d.look[pile.n - 1]!); return true; }
    // On sait ce que l'on change avant de le changer : cela ne se refait pas.
    host.open({ speaker: d.title, text: [d.look[2], ...d.deeds.map((k) => `${k.say} : ${k.rule}`)].join('\n'), choices: [...d.deeds.map((k) => k.say), d.later], onChoice: (i) => {
      const deed = d.deeds[i]; if (!deed || pile.did !== undefined) return; progress.retell((t) => { t.restes![id]!.did = i as 0 | 1; });
      if (id === 'pioches' && i === 1) progress.reward({ fer: PILE_IRON }, 0);
      if (!standing(this.piles, id)) around.took(`butin:${id}:0` as RoadSpot, true);
      this.enter();
      around.say(d.title, deed.reply); host.ctx.bus.emit('village:note', { title: d.title, line: deed.rule, time: 7 });
    } });
    return true;
  }
}
