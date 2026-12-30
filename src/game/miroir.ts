/** Celui qui regarde (`apprenti.ts` en tient les règles) : il entre, se poste au bord de la place et refait, un temps après, les gestes du héros. La vague ne l'attend pas. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import type { Foes } from '../foes/system';
import type { FoeUnit } from '../foes/unit';
import { PUPIL, PUPIL_SAID, type PupilEnd, type Shown } from './apprenti';

/** Ce que la partie en sait. */
export interface PupilBook { watches(night: number): boolean; settlePupil(did: PupilEnd): void }
const COPY = { lame: ['Attack_A', 1.1], garde: ['Parry', 1.2], pas: ['Side_L', 0.55] } as const;
const eye = new THREE.Vector3(), head = new THREE.Vector3();

export class Miroir {
  private mood: 'calme' | 'attend' | 'regarde' | 'fini' = 'calme'; private readonly off: (() => void)[] = []; private left = 0; private hardness = 1; private him: FoeUnit | null = null;
  private next: Shown | null = null; private lag = 0; private busy = 0; private side: 1 | -1 = 1; private last: Shown = 'lame'; private hinted = false; private readonly n: Record<Shown, number> = { lame: 0, garde: 0, pas: 0 };
  constructor(private readonly ctx: Ctx, private readonly book: PupilBook) {}
  /** Gestes refaits. */ get copied(): number { return this.n.lame + this.n.garde + this.n.pas; }

  start(night: number, hardness: number): void {
    this.stop(); const { bus } = this.ctx; if (night <= 0 || !this.book.watches(night)) return; this.mood = 'attend'; this.hardness = hardness;
    this.off.push(
      bus.on('wave:start', (e) => { this.left = this.mood === 'attend' && e.index >= PUPIL.from && e.index < e.total - 1 ? PUPIL.after : 0; }),
      bus.on('wave:end', () => { this.left = 0; if (this.mood === 'regarde') this.leave(); }),
      bus.on('player:swing', () => this.see('lame')), bus.on('player:guard', (e) => { if (e.up) this.see('garde'); }), bus.on('player:dodge', () => this.see('pas')),
      bus.on('foe:hit', (e) => { if (e.foe === this.him && this.mood === 'regarde' && e.source === 'hero' && e.amount > 0 && e.kind !== 'area' && e.kind !== 'slam') this.struck(); }));
  }
  stop(): void { for (const f of this.off) f(); this.off.length = 0; this.mood = 'calme'; this.him = null; this.left = 0; this.forget(); }
  step(dt: number): void {
    if (dt <= 0) return; if (this.left > 0 && (this.left -= dt) <= 0) this.enter(); if (this.mood !== 'regarde') return; const { him } = this; if (!him?.alive) { this.mood = 'attend'; this.him = null; this.forget(); return; }
    this.busy -= dt; if (!this.next || this.busy > 0 || (this.lag -= dt) > 0) return; const what = this.next; this.next = null; const [clip, time] = COPY[what];
    if (!him.mimic(clip, time, what === 'pas' ? PUPIL.slide * (this.side = this.side === 1 ? -1 : 1) : 0)) return;
    this.busy = time; this.n[what]++; this.last = what; this.ctx.bus.emit('foe:mimic', { foe: him, what }); if (this.copied >= PUPIL.most) this.leave(); else if (!this.hinted && this.copied >= PUPIL.hint) { this.hinted = true; this.say(PUPIL_SAID.hint[this.lesson], PUPIL_SAID.hintLine); }
  }
  /** Ce qu'il a le plus refait ; à égalité, le dernier geste l'emporte. */
  private get lesson(): Shown { const { n, last } = this; return (['lame', 'garde', 'pas'] as const).reduce<Shown>((a, b) => (n[b] > n[a] ? b : a), last); }
  /** Une garde ou une esquive retient son œil plus qu'un coup de plus. */
  private see(what: Shown): void {
    if (this.mood !== 'regarde' || !this.him?.standing || (this.next && what === 'lame')) return; const a = this.him.position, b = this.ctx.player().position; if (Math.hypot(a.x - b.x, a.z - b.z) > PUPIL.sight || !this.ctx.level().lineOfSight(eye.copy(a).setY(a.y + 1.6), head.copy(b).setY(b.y + 1.5))) return;
    if (!this.next) this.lag = PUPIL.lag; this.next = what;
  }
  private enter(): void { this.him = (this.ctx.foes() as Partial<Foes>).pupil?.(this.hardness) ?? null; if (!this.him) return; this.mood = 'regarde'; this.say(PUPIL_SAID.title, PUPIL_SAID.seen, 8); }
  private leave(): void {
    (this.ctx.foes() as Partial<Foes>).excuse?.(this.him!, false); this.him = null; if (this.copied < PUPIL.least) { this.mood = 'attend'; this.forget(); this.say(PUPIL_SAID.bored, PUPIL_SAID.boredLine); return; }
    const did = this.lesson; this.mood = 'fini'; this.book.settlePupil(did); this.say(PUPIL_SAID.learnt, PUPIL_SAID.learntLine[did], 7);
  }
  private struck(): void { this.mood = 'fini'; const { him } = this; this.him = null; if (him!.alive) (this.ctx.foes() as Partial<Foes>).excuse?.(him!, true); this.book.settlePupil('chasse'); this.say(PUPIL_SAID.struck, PUPIL_SAID.struckLine, 7); }
  private forget(): void { this.n.lame = this.n.garde = this.n.pas = 0; this.next = null; this.lag = this.busy = 0; this.hinted = false; }
  private say(title: string, line: string, time = 6): void { this.ctx.bus.emit('village:note', { title, line, time }); }
}
