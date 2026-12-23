/** Mon héros, tel que l'autre le verra : son état public, mis aux mots du lien. */
import type { DuelAnim, DuelPose } from '../core/duel';
import type { Ctx, Dir, PlayerSystem } from '../core/types';
import { newPose } from './rules';

/** Ce que le héros dit de son geste, au-delà du contrat ; repli sur le contrat seul s'il se tait. */
interface Telling { readonly posture?: { anim: DuelAnim; dir: Dir; guard: boolean; draw: number } }

export class Mirror {
  private readonly pose = newPose(); private clock = 0;
  constructor(private readonly ctx: Ctx) {}
  /** Toujours le même objet : à envoyer, pas à garder. */
  read(dt: number, dazed: boolean, over: 'victory' | 'defeat' | null): DuelPose {
    const h: PlayerSystem & Telling = this.ctx.player(), st = this.ctx.stats(), p = this.pose, s = h.posture, v = h.velocity, pace = Math.hypot(v.x, v.z);
    p.t = this.clock += dt; p.x = h.position.x; p.y = h.position.y; p.z = h.position.z; p.yaw = h.yaw; p.pitch = h.pitch; p.vx = v.x; p.vz = v.z;
    p.hp = Math.max(0, h.hp); p.maxHp = st.maxHp; p.stamina = Math.max(0, h.stamina); p.guard = h.guard.up; p.dir = s?.dir ?? h.guard.dir; p.draw = s?.draw ?? h.draw;
    p.anim = !h.alive ? 'dead' : over ?? (dazed ? 'stagger' : s?.anim ?? (h.draw > 0 ? 'draw' : h.guard.up ? 'guard' : pace > 0.4 ? 'move' : 'idle'));
    return p;
  }
}
