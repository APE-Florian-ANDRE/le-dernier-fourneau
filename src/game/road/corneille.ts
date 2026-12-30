/** Sur le chemin : la corneille que l'on suit, puis, si on lui a laissé une pièce, celle qui montre ce qui traîne. */
import { ORIGIN } from '../../core/route';
import { LAMPS_FROM } from '../lampes';
import { CROW, crowDue, NEST, tame, type Crow } from '../corneille';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin. Trois lanternes, de plus en plus haut vers le levant, puis la souche. */
export const PERCHES: readonly At[] = [[-1.6, 7.4], [16.2, -0.4], [18.6, -8.6]];
export const NEST_AT: At = [33, -5];
/** Mètres. `spot` : on peut la voir, elle crie. `near` : elle repart plus loin. `hear` : elle entend courir. `point` : elle a fini de montrer. */
export const SHY = { spot: 11, near: 6, hear: 13, point: 3.4 } as const;
/** Part de l'allure du héros au-delà de laquelle il court. */
export const RUNNING = 1.2;
/** À un pas de ce qu'elle montre, sans se poser dessus. */
const by = ([x, z]: At): At => { const d = Math.hypot(x, z) || 1; return [x - (z / d) * 1.1, z + (x / d) * 1.1]; };

export class Corneille {
  /** Elle attend d'être suivie ; elle montre ; elle n'est pas là. */ private mood: 'suivre' | 'montrer' | null = null;
  /** Perchoir où elle est, ou vers lequel elle vole ; au bout, le nid. */ private step_ = 0; private fly = 0; private seen = false; private finds: At[] = [];
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get crow(): Crow | undefined { return this.host.progress.village.tale.corneille; }
  /** Elle attend qu'on la suive. */ get calls(): boolean { return this.mood === 'suivre'; }
  private get path(): readonly At[] { return this.mood === 'montrer' ? this.finds : [...PERCHES, NEST_AT]; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }
  private send(to: At | null, fly: boolean): number { return this.host.ctx.level().road?.crow?.(to, fly) ?? (fly ? 1 : 0); }

  /** `out` : on quitte le village pour une nuit. `finds` : ce qui traîne encore, dans l'ordre où elle le montrera. */
  enter(out: boolean, won: number, finds: readonly At[]): void {
    const { village } = this.host.progress; this.step_ = this.fly = 0; this.seen = false; this.finds = finds.map(by);
    this.mood = tame(this.crow) ? (this.finds.length ? 'montrer' : null) : out && crowDue(this.crow, village.lot, won, won >= LAMPS_FROM && !village.tale.lampes) ? 'suivre' : null;
    this.send(this.mood ? this.path[0]! : null, false); this.paint();
  }
  step(dt: number): void {
    if (!this.mood) return; const { ctx } = this.host, p = ctx.player(), x = p.position.x - ORIGIN.chemin[0], z = p.position.z - ORIGIN.chemin[1];
    if (this.fly > 0) { this.fly -= dt; return; } if (this.around.awake()) return;
    const at = this.path[this.step_]!, d = Math.hypot(x - at[0], z - at[1]);
    if (!this.seen && d < SHY.spot) {
      this.seen = true; ctx.bus.emit('village:life', { what: 'corbeau', at: { x: at[0] + ORIGIN.chemin[0], y: p.position.y + 2, z: at[1] + ORIGIN.chemin[1] } });
      if (this.mood === 'suivre') this.note(CROW.title, CROW.far, 7); else this.note(CROW.guide, CROW.guideLine, 5); return;
    }
    if (this.mood === 'montrer') { if (d < SHY.point) this.next(); return; }
    // La première fois, on ne sait pas encore qu'il ne faut pas courir.
    if (this.step_ > 0 && d < SHY.hear && Math.hypot(p.velocity.x, p.velocity.z) > ctx.stats().speed * RUNNING) { this.settle(2); this.send(null, true); this.note(CROW.lost, CROW.lostLine, 6); return; }
    if (d < SHY.near) this.next();
  }
  /** Le perchoir suivant ; du dernier, elle s'en va. */
  private next(): void {
    const { path } = this, to = path[this.step_ + 1]; if (to) this.step_++; this.fly = this.send(to ?? null, true);
    if (this.mood === 'montrer') { if (!to) this.mood = null; return; }
    // Au nid, elle tourne au large et nous laisse seuls avec ce qu'elle a amassé.
    if (!to) { this.fly = Infinity; return; }
    if (this.step_ === 1) this.note(CROW.hop, CROW.hopLine, 6); else if (this.step_ === path.length - 1) this.note(CROW.home, CROW.homeLine, 6);
  }
  /** Partir après avoir commencé à la suivre, c'est la perdre ; sinon, elle sera là au prochain départ. */
  leave(): void { if (this.mood === 'suivre' && this.step_ > 0) this.settle(2); }
  /** Vrai si l'objet est à elle. */
  take(loot: string): boolean {
    if (loot !== 'nid') return false; const { host, around, crow } = this; if (around.awake()) return true;
    if (crow) { around.say(CROW.name, crow.did === 1 ? CROW.full : CROW.empty); return true; }
    host.open({ speaker: CROW.name, text: [CROW.ask, CROW.take, CROW.give].join('\n'), choices: [...CROW.choices], onChoice: (i) => {
      if ((i !== 0 && i !== 1) || this.crow) return;
      if (i === 1 && host.progress.profile.gold < NEST.coin) { around.say(CROW.name, CROW.poor); return; }
      host.progress.nest(i); this.mood = null; host.ctx.bus.emit('hero:gesture', { what: 'reach' }); if (i === 1) this.send(NEST_AT, true); else this.send(null, true); this.paint(); around.say(CROW.name, CROW.reply[i]);
    } });
    return true;
  }
  private settle(did: Crow['did']): void { this.mood = null; const { progress } = this.host; progress.retell((t) => { t.corneille ??= { did, turn: progress.village.road.turn }; }); this.paint(); }
  private paint(): void {
    const { around, crow } = this, there = this.mood === 'suivre' || !!crow;
    around.show('butin:nid', there ? NEST_AT : null); around.show('butin:tresor', there && (!crow || crow.did === 1) ? NEST_AT : null);
  }
}
