/** Le feu au village : il gagne tant que le joueur a la main, le seau se remplit au puits, et chaque feu a sa fin. */
import type { Ctx, Interactable } from '../core/types';
import { BLAZE, FIRE, HEARTHS, type Blaze } from './brasier';
import type { GameProgress } from './progress';

/** 0 le puits, 1 et 2 l'eau, 3 et 4 les mains. */
const SPOTS = 5, BREATH = 0.4;
type Ends = [0 | 1 | null | undefined, 0 | 1 | null | undefined];
export class Incendie {
  private heat: [number, number] = [0, 0]; /** Sans valeur : il brûle encore. `null` : perdu. */ private ends: Ends = [undefined, undefined];
  private lit = false; private full = false; private breath = 0;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly note: (title: string, line: string, time?: number) => void, private readonly ask: (name: string, text: string, choices: [string, (() => void)?][]) => void) {}
  get burning(): boolean { return this.lit; }
  /** Faux si le lieu ne sait pas brûler, ou si ce n'est pas l'heure. */
  start(): boolean {
    if (this.lit || !this.progress.blazing || !this.ctx.level().blaze) return false;
    this.lit = true; this.full = false; this.breath = 0; this.heat = [BLAZE.start, BLAZE.start]; this.ends = [undefined, undefined];
    this.paint(); this.note(FIRE.title, FIRE.news, 7); return true;
  }
  step(dt: number): void {
    if (!this.lit) return; const { blaze } = this.ctx.level(); if (!blaze) { this.leave(); return; }
    const puff = (this.breath -= dt) <= 0; if (puff) this.breath = BREATH;
    for (const i of [0, 1] as const) {
      if (this.ends[i] !== undefined) continue;
      this.heat[i] += BLAZE.grow * dt;
      if (this.heat[i] >= BLAZE.full) { this.end(i, null); continue; }
      if (puff) this.ctx.bus.emit('village:fire', { at: blaze.at[i], heat: this.heat[i] });
    }
  }
  /** Vrai si ce lieu d'interaction est à lui. */
  use(id: string): boolean {
    if (!id.startsWith('brasier:')) return false; const n = Number(id.slice(8)); if (!this.lit) return true;
    if (n === 0) { if (!this.full) { this.carry(true); this.ctx.bus.emit('village:act', { what: 'well' }); this.note(FIRE.full, FIRE.fullLine, 3); } return true; }
    const i = n % 2 ? 0 : 1; if (this.ends[i] !== undefined) return true;
    if (n < 3) this.pour(i); else this.bare(i);
    return true;
  }
  /** On s'en va : ce qui brûle encore est perdu. */
  leave(): void { if (this.lit) for (const i of [0, 1] as const) if (this.ends[i] === undefined) this.end(i, null, true); }
  private pour(i: 0 | 1): void {
    if (!this.full) return; this.carry(false); this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.heat[i] -= BLAZE.bucket;
    this.ctx.bus.emit('village:fire', { at: this.ctx.level().blaze!.at[i], heat: Math.max(0, this.heat[i]), wet: true });
    if (this.heat[i] <= 0) this.end(i, 0); else this.note(FIRE.less, FIRE.lessLine, 3);
  }
  private bare(i: 0 | 1): void {
    const f = FIRE.fires[HEARTHS[i]], [yes, no] = FIRE.choices;
    this.ask(f.name, `${f.ask}\n${FIRE.rule}`, [[yes, () => { if (this.lit && this.ends[i] === undefined && !this.burnt) { this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.end(i, 1); } }], [no]]);
  }
  private get burnt(): boolean { return this.ends.includes(1); }
  private end(i: 0 | 1, how: 0 | 1 | null, quiet = false): void {
    const { blaze } = this.ctx.level(), f = FIRE.fires[HEARTHS[i]]; this.ends[i] = how; blaze?.done(i, how);
    if (blaze) this.ctx.bus.emit('village:fire', { at: blaze.at[i], heat: 0, wet: how === 0 });
    if (!quiet) this.note(how === null ? f.lost : f.saved[how], how === null ? f.lostLine : f.line[how], 6);
    if (this.ends.every((e) => e !== undefined)) {
      const [chariot, tonneaux] = this.ends, b: Omit<Blaze, 'turn'> = { ...(chariot != null ? { chariot } : {}), ...(tonneaux != null ? { tonneaux } : {}), ...(this.burnt ? { sore: true as const } : {}) };
      this.lit = false; this.carry(false); this.progress.quench(b);
    }
    this.paint();
  }
  private carry(on: boolean): void { if (this.full !== on) { this.full = on; this.ctx.bus.emit('hero:carry', { on }); } this.paint(); }
  /** Seuls les gestes possibles se proposent. */
  private paint(): void {
    const { lit, full, ends } = this, open = (i: 0 | 1): boolean => lit && ends[i] === undefined, show = [lit && !full, open(0) && full, open(1) && full, open(0) && !full && !this.burnt, open(1) && !full && !this.burnt];
    for (const o of this.ctx.level().interactables as Interactable[]) if (o.id.startsWith('brasier:')) o.hidden = !show[Number(o.id.slice(8)) % SPOTS];
  }
}
