/** Règle de la veille sans fin : un brasero par porte. Sans image ; le décor s'y abonne par `on`.
 *
 * Les Sourds marchent vers la clarté. On frappe un brasero pour l'éteindre, puis pour le rallumer. Porte noire : personne n'y passe,
 * ceux qui devaient en sortir font le tour et se hâtent. Une lampe restée allumée toute la vague paie. La dernière ne s'éteint pas. */
import type { GateId, PlaceRule, Strikeable } from '../../core/types';
import type { ArenaPlan } from '../build/arena-plan';

export interface LampPlan { readonly gate: GateId; /** Rang du brasero dans le décor. */ readonly fire: number; readonly at: readonly [x: number, y: number, z: number]; readonly radius: number }
/** Nom de la pièce montrée, suivi du rang du brasero. */
export const LAMP = 'lampe:';
/** `crowd` : un Sourd debout à moins de tant de mètres, et le coup est pour lui. `rest` : secondes entre deux coups sur la même lampe. */
export const LAMPS = { crowd: 3, rest: 0.8 } as const;
const SAID: Partial<Record<GateId, string>> = { col: 'Le col est noir', galerie: 'La galerie est noire', corniche: 'La corniche est noire' };

export const lampRule = (lamps: readonly LampPlan[]): NonNullable<ArenaPlan['vigil']> => (ctx, h) => {
  const lit = new Map<GateId, boolean>(), whole = new Set<GateId>(); let told = false, dimmed = false, clock = 0;
  const count = (): number => { let n = 0; for (const v of lit.values()) if (v) n++; return n; };
  const targets = lamps.map((l): Strikeable => {
    let last = -LAMPS.rest;
    return {
      id: `${LAMP}${l.gate}`, at: h.world(l.at[0], l.at[2], l.at[1]), radius: l.radius, enabled: false,
      struck() {
        if (!this.enabled || clock - last < LAMPS.rest) return;
        const { list } = ctx.foes(); for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f.alive && Math.hypot(f.position.x - this.at.x, f.position.z - this.at.z) < LAMPS.crowd) return; }
        const on = !lit.get(l.gate);
        if (!on && count() < 2) { h.say('La dernière lampe', 'Celle-ci ne s’éteint pas : il faut bien qu’ils viennent de quelque part.'); return; }
        last = clock; lit.set(l.gate, on); if (!on) whole.delete(l.gate);
        h.on(`${LAMP}${l.fire}`, on ? 1 : 0); h.act('lampe', this.at, on ? 1 : 0);
        if (!on && !dimmed) { dimmed = true; h.say(SAID[l.gate]!, 'Ceux qui devaient en sortir feront le tour, plus vite.'); }
      },
    };
  });
  const reset = (on: boolean): void => {
    told = dimmed = false; clock = 0; whole.clear();
    for (const l of lamps) { lit.set(l.gate, true); h.on(`${LAMP}${l.fire}`, 1); } for (const t of targets) t.enabled = on;
  };
  reset(false);
  const rule: PlaceRule = {
    start: () => reset(true), stop: () => reset(false), step: (dt) => { clock += dt; },
    wave: () => {
      whole.clear(); for (const [g, on] of lit) if (on) whole.add(g);
      if (!told) { told = true; h.say('Ils marchent vers la clarté', 'Frappez le brasero d’une porte pour la fermer. Une lampe gardée toute la vague paie.'); }
    },
    open: (g) => lit.get(g) ?? true, kept: () => whole.size,
  };
  return { rule, targets };
};
