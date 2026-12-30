/** Règle du Deuxième Poste : un mur de neige arrête quatre traits, ou un seul coup lourd, puis se tasse jusqu'à l'aube.
 * Son talus reste : on n'y passe jamais, seul le regard passe. Tout se lit dans les événements du combat, sans rien y changer. */
import type { GameEvents } from '../../core/events';
import { PLAIN, tuned } from '../../core/works';
import type { ArenaPlan } from '../build/arena-plan';

/** Hauteur d'un mur debout, puis tassé ; largeur et épaisseur. */
export const FULL = 1.9, LOW = 0.5, WIDE = 3.2, THICK = 0.9;
/** Traits qui le fendent, puis le tassent. */
export const { crack: CRACK, slump: SLUMP } = PLAIN.neige;
/** Aspect d'un mur, tel que le décor le reçoit. */
export const STANDING = 0, CRACKED = 1, SLUMPED = 2;
/** Mètres : portée d'un coup lourd ; écart admis entre un cercle annoncé et son choc. */
const HEAVY = 2.5, SAME = 0.8;
/** Secondes laissées au Coup d'enclume pour toucher le sol. */
const ANVIL = 0.9;
/** Secondes d'écart admises entre la fin d'une annonce et son choc. */
const LATE = 0.5;
/** Un carreau s'annonce juste avant le mur, à une image de vol ; une flèche, plantée, est tenue en retrait. */
const NEAR = 1.4, AHEAD = 1;

interface Shot { e: GameEvents['projectile'] | null; x: number; z: number }
interface Ring { owner: number; x: number; z: number; /** Heure du choc ; -1 : annonce éteinte. */ due: number }
type Spot = readonly [x: number, z: number, ry: number];

/** Distance au pied du mur, en XZ ; 0 dessus. */
function gap([x, z, ry]: Spot, px: number, pz: number): number {
  const c = Math.cos(ry), s = Math.sin(ry), dx = px - x, dz = pz - z;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - WIDE / 2), Math.max(0, Math.abs(dx * s + dz * c) - THICK / 2));
}

export const snowRule = (walls: readonly Spot[]): ArenaPlan['rule'] => (ctx, h) => {
  // Réserves fixes : rien ne s'alloue pendant le combat.
  const shots: Shot[] = Array.from({ length: 32 }, () => ({ e: null, x: 0, z: 0 })), rings: Ring[] = Array.from({ length: 12 }, () => ({ owner: -1, x: 0, z: 0, due: -1 }));
  const zero = h.world(0, 0, 0), hits = walls.map(() => 0), tops = walls.map(([x, z]) => h.world(x, z).setY(1.1)), off: (() => void)[] = [];
  let clock = 0, anvil = -1, nextShot = 0, nextRing = 0, told = false, by = PLAIN.neige;

  const wear = (i: number, n: number): void => {
    const was = hits[i]!; if (was >= by.slump) return;
    const now = hits[i] = Math.min(by.slump, was + n);
    if (!told) { told = true; h.say('Le mur de neige', by.back ? 'Trois traits le tassent. À la vague suivante, il est relevé.' : by.slump > SLUMP ? 'La neige arrête six traits. Pas sept.' : 'La neige arrête quatre traits. Pas cinq.'); }
    if (now >= by.slump) { h.lift(`mur${i}`, LOW); h.on(`mur${i}`, SLUMPED); h.act('mur', tops[i]!, 1); }
    else if (was < by.crack && now >= by.crack) { h.on(`mur${i}`, CRACKED); h.act('mur', tops[i]!, 0); }
  };
  const heavy = (x: number, z: number): void => { for (let i = 0; i < walls.length; i++) if (gap(walls[i]!, x, z) <= HEAVY) wear(i, by.slump); };
  /** Le trait qui vient de s'arrêter ici, s'il y en a un. */
  const stopped = (p: GameEvents['world:clang']['point']): Shot | null => {
    let best: Shot | null = null, near = NEAR;
    for (const s of shots) { if (!s.e) continue; const d = s.e.object.position.distanceTo(p); if (d < near) { near = d; best = s; } }
    return best;
  };
  const clang = ({ point, surface }: GameEvents['world:clang']): void => {
    const x = point.x - zero.x, z = point.z - zero.z;
    for (const r of rings) if (r.due >= 0 && Math.abs(clock - r.due) < LATE && Math.hypot(r.x - x, r.z - z) <= SAME) { r.due = -1; heavy(x, z); return; }
    if (anvil >= 0 && clock - anvil < ANVIL) { anvil = -1; heavy(x, z); return; }
    // Le fer sur le fer, c'est une plaque ou une garde ; au ras du sol, le trait n'a pas atteint le mur.
    if (surface === 'metal' || point.y < 0.15) return;
    const s = stopped(point); if (!s) return;
    const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz) || 1; s.e = null;
    for (let i = 0; i < walls.length; i++) {
      if (hits[i]! >= by.slump || gap(walls[i]!, x, z) > AHEAD) continue;
      for (let t = 0; t <= AHEAD; t += 0.1) if (gap(walls[i]!, x + (dx / l) * t, z + (dz / l) * t) < 0.06) { wear(i, 1); return; }
    }
  };
  const listen = (): void => {
    off.push(
      ctx.bus.on('projectile', (e) => { const s = shots[nextShot]!; nextShot = (nextShot + 1) % shots.length; s.e = e; s.x = e.object.position.x - zero.x; s.z = e.object.position.z - zero.z; }),
      ctx.bus.on('telegraph', (e) => { if (e.shape !== 'circle') return; const r = rings[nextRing]!; nextRing = (nextRing + 1) % rings.length; r.owner = e.ownerId; r.x = e.at.x - zero.x; r.z = e.at.z - zero.z; r.due = clock + e.time; }),
      ctx.bus.on('telegraph:cancel', (e) => { for (const r of rings) if (r.owner === e.ownerId) r.due = -1; }),
      ctx.bus.on('player:skill', () => { const s = ctx.stats(); if ((s.skill ?? s.hero) === 'oric') anvil = clock; }),
      ctx.bus.on('world:clang', clang),
    );
  };
  const raise = (i: number): void => { hits[i] = 0; h.lift(`mur${i}`, FULL); h.on(`mur${i}`, STANDING); };
  const stop = (): void => {
    for (const f of off) f(); off.length = 0; anvil = -1;
    for (const s of shots) s.e = null; for (const r of rings) r.due = -1;
    for (let i = 0; i < walls.length; i++) raise(i);
  };
  return {
    rule: {
      start: () => { stop(); by = tuned(ctx, 'neige'); listen(); }, stop,
      // Entre deux vagues, les claies ont repris la neige : fendu ou tassé, le mur est neuf.
      wave: () => { if (by.back && off.length) for (let i = 0; i < walls.length; i++) if (hits[i]) raise(i); },
      // Un trait qui a touché quelqu'un, ou qui s'est perdu, ne compte plus.
      step: (dt) => { clock += dt; for (const s of shots) if (s.e && !s.e.alive()) s.e = null; },
    },
    targets: [],
  };
};
