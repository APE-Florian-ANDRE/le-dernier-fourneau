/** Règle du Puits de relève : trois cloches, une volée chacune. Sans image ; le décor s'y abonne par `on`.
 *
 * Frappée, une cloche attire les Sourds proches, puis se fend pour la nuit. Ils gardent leurs attaques si le héros est à portée.
 * Vorgar vient aussi, et la brise en arrivant : la volée s'arrête là. Ni dégâts, ni ouverture. */
import type { Ctx, Strikeable } from '../../core/types';
import { PLAIN, tuned } from '../../core/works';
import type { ArenaPlan } from '../build/arena-plan';
import type { Spot } from '../build/round';

/** `time` : durée de la volée (s). `reach` : jusqu'où elle s'entend (m). `smash` : Vorgar est sur elle. `hold` : elle sonne au moins ce temps. */
export const CALL = { ...PLAIN.cloche, smash: 2.6, hold: 0.6 } as const;
/** Hauteur de la robe, et rayon qui déborde la potence. */
const BELL = { y: 1.7, radius: 1.2 } as const;
/** États montrés au décor. */
export const WHOLE = 0, RINGING = 1, CRACKED = 2;
export const bellName = (i: number): string => `cloche${i}`;
/** Le puits rougeoie tant que Vorgar est debout. */
export const WELL = 'puits';

export const bellRule = (spots: readonly Spot[]): ArenaPlan['rule'] => (ctx: Ctx, h) => {
  const bells = spots.map(([x, z], i) => ({ name: bellName(i), foot: h.world(x, z, 0), at: h.world(x, z, BELL.y), left: 0, rung: 0 }));
  let live = false, told = false, lit = false, by = PLAIN.cloche;
  const crack = (i: number, k: 0 | 1): void => { const b = bells[i]!; b.left = 0; h.on(b.name, CRACKED); h.act('cloche', b.at, k); };
  const targets: Strikeable[] = bells.map((b, i) => ({
    id: b.name, at: b.at, radius: BELL.radius, enabled: false,
    struck() {
      if (!this.enabled) return;
      this.enabled = false; bells[i]!.left = by.time; bells[i]!.rung++; h.on(b.name, RINGING); h.act('cloche', b.at, 1);
      if (!told) { told = true; h.say('La cloche de relève', by.peals > 1 ? 'Deux volées par cloche. S’il vient, il la brise.' : 'Une volée par cloche. Lui aussi l’entendra.'); }
    },
  }));
  const glow = (on: boolean): void => { if (lit === on) return; lit = on; h.on(WELL, on ? 1 : 0); };
  const reset = (on: boolean): void => {
    live = on; told = false; by = tuned(ctx, 'cloche'); glow(false);
    for (let i = 0; i < bells.length; i++) { bells[i]!.left = bells[i]!.rung = 0; targets[i]!.enabled = on; h.on(bells[i]!.name, WHOLE); }
  };
  return {
    targets,
    rule: {
      start: () => reset(true), stop: () => reset(false),
      step: (dt) => {
        if (!live) return;
        const { list } = ctx.foes(); let chief = null;
        for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && f.kind === 'sonneur') { chief = f; break; } }
        glow(!!chief);
        for (let i = 0; i < bells.length; i++) {
          const b = bells[i]!; if (b.left <= 0) continue;
          b.left -= dt;
          if (chief && b.left < by.time - CALL.hold && Math.hypot(chief.position.x - b.foot.x, chief.position.z - b.foot.z) < CALL.smash) crack(i, 1);
          else if (b.left <= 0) { if (b.rung < by.peals) { b.left = 0; targets[i]!.enabled = true; h.on(b.name, WHOLE); } else crack(i, 0); }
        }
      },
      lure: (_kind, from) => {
        let best = null, near: number = by.reach;
        for (let i = 0; i < bells.length; i++) { const b = bells[i]!; if (b.left <= 0) continue; const d = Math.hypot(from.x - b.foot.x, from.z - b.foot.z); if (d < near) { near = d; best = b.foot; } }
        return best;
      },
    },
  };
};
