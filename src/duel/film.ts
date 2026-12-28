/** Le film d'un duel : les deux duellistes, trente fois par seconde, et chaque coup avec son issue. Rien n'est écrit sur le disque. */
import type { DuelAnim, DuelHit, DuelPose, DuelVerdict, FilmBlow } from '../core/duel';
import type { Dir, HitResult } from '../core/types';
import { wrap } from '../player/guard';
import { facing, isShove } from './rules';

/** Écart entre deux images, durée gardée après la fin d'une manche, images au plus. */
export const FILM = { step: 1 / 30, tail: 2.4, most: 6000 } as const;
const ANIMS: readonly DuelAnim[] = ['idle', 'move', 'run', 'windup', 'swing', 'recover', 'thrust', 'guard', 'parry', 'stagger', 'dodge', 'shove', 'draw', 'loose', 'skill', 'salute', 'victory', 'defeat', 'dead'];
const DIRS: readonly Dir[] = ['left', 'right', 'up', 'down'];
/** Nombres par duelliste, puis par image : l'instant, les deux poses, l'élan que l'autre laisse voir. */
const POSE = 14, WIDE = POSE * 2 + 2;

const write = (a: Float32Array, i: number, p: DuelPose): void => {
  a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.yaw; a[i + 4] = p.pitch; a[i + 5] = p.vx; a[i + 6] = p.vz; a[i + 7] = p.hp; a[i + 8] = p.maxHp; a[i + 9] = p.stamina;
  a[i + 10] = ANIMS.indexOf(p.anim); a[i + 11] = DIRS.indexOf(p.dir); a[i + 12] = p.guard ? 1 : 0; a[i + 13] = p.draw;
};
/** La pose de l'image `i`, glissée vers la suivante `j` : le geste, lui, ne se mélange pas. */
const load = (a: Float32Array, i: number, j: number, k: number, p: DuelPose): void => {
  const at = (n: number): number => a[i + n]! + (a[j + n]! - a[i + n]!) * k;
  p.x = at(0); p.y = at(1); p.z = at(2); p.yaw = a[i + 3]! + wrap(a[j + 3]! - a[i + 3]!) * k; p.pitch = at(4); p.vx = at(5); p.vz = at(6);
  p.hp = a[i + 7]!; p.maxHp = a[i + 8]!; p.stamina = a[i + 9]!; p.anim = ANIMS[a[i + 10]!]!; p.dir = DIRS[a[i + 11]!]!; p.guard = a[i + 12] === 1; p.draw = at(13);
};

/** Une manche. */
export class Reel {
  readonly blows: FilmBlow[] = []; span = 0; count = 0; /** Gagnée, perdue ou nulle ; encore en cours, nulle aussi. */ won: boolean | null = null;
  private data = new Float32Array(WIDE * 512); private seen = ''; private tail = FILM.tail; private over = false;
  constructor(readonly round: number) {}
  /** La manche est jouée : on garde encore la chute. */
  end(won: boolean | null): void { this.won = won; this.over = true; }
  frame(dt: number, me: DuelPose, him: DuelPose, tell: number): void {
    if (this.over && (this.tail -= dt) < 0) return;
    if (this.count) this.span += dt;
    const key = `${me.anim}${me.dir}${him.anim}${him.dir}`, last = this.count ? this.data[(this.count - 1) * WIDE]! : -1;
    // Un geste qui change garde son instant exact.
    if (this.count >= FILM.most || (this.span - last < FILM.step - 1e-4 && key === this.seen)) return;
    this.seen = key;
    const i = this.count++ * WIDE;
    if (i + WIDE > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; }
    this.data[i] = this.span; write(this.data, i + 1, me); write(this.data, i + 1 + POSE, him); this.data[i + WIDE - 1] = tell;
  }
  /** Remplit les deux poses à l'instant `t`, et rend l'élan de l'autre. */
  read(t: number, me: DuelPose, him: DuelPose): number {
    if (!this.count) return 0;
    let lo = 0, hi = this.count - 1; const a = this.data;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (a[mid * WIDE]! <= t) lo = mid; else hi = mid - 1; }
    const i = lo * WIDE, j = Math.min(lo + 1, this.count - 1) * WIDE, gap = a[j]! - a[i]!, k = gap > 1e-6 ? Math.min(1, Math.max(0, (t - a[i]!) / gap)) : 0;
    load(a, i + 1, j + 1, k, me); load(a, i + 1 + POSE, j + 1 + POSE, k, him); me.t = him.t = t;
    return a[i + WIDE - 1]!;
  }
}

/** Toutes les manches d'un duel. Une manche relancée après une coupure remplace la première prise. */
export class Film {
  readonly reels: Reel[] = [];
  private now: Reel | null = null; private readonly thrown = new Map<number, { h: DuelHit; guard: Dir | null }>();
  clear(): void { this.reels.length = 0; this.now = null; this.thrown.clear(); }
  open(round: number): void {
    const old = this.reels.findIndex((r) => r.round >= round); if (old >= 0) this.reels.length = old;
    this.thrown.clear(); this.reels.push(this.now = new Reel(round));
  }
  /** Manche finie : la chute s'enregistre encore. */
  end(won: boolean | null): void { this.now?.end(won); }
  /** La place se prépare pour la suite : plus rien à garder. */
  cut(): void { this.now = null; }
  frame(dt: number, me: DuelPose, him: DuelPose, tell: number): void { this.now?.frame(dt, me, him, tell); }
  /** Mon coup part ; son issue viendra. */
  sent(h: DuelHit, him: DuelPose): void { if (this.now) this.thrown.set(h.n, { h, guard: him.guard ? him.dir : null }); }
  verdict(r: DuelVerdict): void { const s = this.thrown.get(r.n); if (!s) return; this.thrown.delete(r.n); this.note(true, s.h, r.result, r.damage, s.guard); }
  /** Un coup reçu, jugé ici. */
  got(h: DuelHit, result: HitResult, damage: number, guard: Dir | null): void { this.note(false, h, result, damage, guard); }
  private note(mine: boolean, h: DuelHit, result: HitResult, damage: number, guard: Dir | null): void {
    const { now } = this; if (!now || result === 'ignored') return;
    now.blows.push({ t: now.span, mine, dir: facing(h.dir), kind: h.kind, shove: isShove(h), result, damage, guard, push: [h.push[0], h.push[2]] });
  }
}
