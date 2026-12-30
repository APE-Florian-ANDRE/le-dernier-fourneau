/** Règle de la Porte des Soufflets : la herse de la grande porte. Sans image ; le décor s'y abonne par `on`.
 *
 * Dès la troisième vague, un coup sur le taquet la fait tomber, une seule fois par nuit. Le col est coupé vingt secondes :
 * les Sourds font le tour par la brèche. Elle ne tombe jamais sur personne : tant qu'un corps est dessous, elle attend. */
import type { Strikeable } from '../../core/types';
import { PLAIN, tuned } from '../../core/works';
import type { ArenaPlan } from '../build/arena-plan';

/** `wave` : première vague où le taquet se frappe, à partir de 0. `time` : secondes baissée. */
export const DROP = PLAIN.forge;
/** Nom de l'obstacle et de la pièce montrée. */
export const GATE = 'porte', PEG = 'taquet';
/** États montrés au décor. RAISED : en place, sans geste ; LIFTING : elle remonte sous les yeux du joueur. */
export const RAISED = 0, SHUT = 1, LIFTING = 2;
/** Marge laissée autour d'un corps avant de fermer. */
const ROOM = 0.25;

export interface GatePlan { readonly at: readonly [x: number, z: number]; readonly width: number; readonly depth: number; /** Le taquet : où frapper. */ readonly peg: readonly [x: number, y: number, z: number]; readonly radius: number }

export const gateRule = (g: GatePlan): ArenaPlan['rule'] => (ctx, h) => {
  const mid = h.world(g.at[0], g.at[1], 0), high = h.world(g.at[0], g.at[1], 1.4), hw = g.width / 2 + ROOM, hd = g.depth / 2 + ROOM;
  let live = false, told = false, armed = false, left = 0, drops = 0, by = DROP;
  const peg: Strikeable = {
    id: PEG, at: h.world(g.peg[0], g.peg[2], g.peg[1]), radius: g.radius, enabled: false,
    struck() { if (!this.enabled) return; this.enabled = false; armed = true; h.on(PEG, 1); h.act('herse', this.at, 0); },
  };
  const under = (x: number, z: number, r: number): boolean => Math.abs(x - mid.x) < hw + r && Math.abs(z - mid.z) < hd + r;
  /** Quelqu'un dans l'embrasure : héros ou Sourd debout. */
  const busy = (): boolean => {
    const p = ctx.player().position; if (under(p.x, p.z, 0.36)) return true;
    const { list } = ctx.foes(); for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && under(f.position.x, f.position.z, f.radius)) return true; }
    return false;
  };
  const reset = (on: boolean): void => { live = on; drops = 0; by = tuned(ctx, 'forge'); told = armed = false; left = 0; peg.enabled = false; h.grid(0); h.on(GATE, RAISED); h.on(PEG, 0); };
  return {
    targets: [peg],
    rule: {
      start: () => reset(true), stop: () => reset(false),
      wave: (i) => {
        if (!live || told || i < by.wave) return;
        told = true; peg.enabled = true; h.say('La herse de la grande porte', by.times > 1 ? 'Frappez le taquet : la herse tombe. Elle peut tomber deux fois.' : 'Frappez le taquet : la herse tombe. Ils feront le tour.');
      },
      step: (dt) => {
        if (!live) return;
        if (armed && !busy()) { armed = false; left = by.time; drops++; h.grid(1); h.on(GATE, SHUT); h.act('herse', high, 1); return; }
        if (left > 0 && (left -= dt) <= 0) { left = 0; h.grid(0); h.on(GATE, LIFTING); h.act('herse', high, 0); if (drops < by.times) { peg.enabled = true; h.on(PEG, 0); } }
      },
    },
  };
};
