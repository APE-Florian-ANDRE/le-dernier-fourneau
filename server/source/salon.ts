/** Un salon : deux places, des manches, un score. Ni horloge ni socket ici : le temps arrive par `step`. */
import type { ToClient, ToServer } from '../../src/core/duel.ts';
import type { HeroId, Look } from '../../src/core/types.ts';

export interface Rules { wins: number; roundTime: number; countdown: number; pause: number; silence: number; grace: number;
  /** Manches au plus, égalités comprises. */ rounds: number; /** Attente des deux « prêt ». */ ready: number; /** Attente d'une revanche. */ after: number;
  /** Délai laissé à l'autre pour tomber aussi. */ twin: number; /** Absence cumulée admise par duel. */ away: number }
export type Seat = 0 | 1;
export interface Player {
  hero: HeroId; name: string; look?: Look | undefined; room: Room | null; seat: Seat; /** Ligne muette ou coupée. */ away: boolean; /** Secondes d'absence restantes : cette fois, et pour tout le duel. */ left: number; credit: number; /** Secondes de combat sans pose. */ mute: number;
  send(m: ToClient): void;
}
type Phase = 'attente' | 'face' | 'compte' | 'combat' | 'pause' | 'fin';

export class Room {
  readonly seats: [Player | null, Player | null] = [null, null];
  phase: Phase = 'attente';
  private round = 0; private score: [number, number] = [0, 0]; private left = 0; private twin = 0;
  private readonly ready = [false, false]; private readonly again = [false, false]; private readonly fell = [false, false]; private readonly share = [1, 1];
  /** null : ouvert au premier venu. */ readonly code: string | null; private readonly rules: Rules; private readonly gone: (r: Room) => void;
  // Champs écrits en toutes lettres : Node retire les types, il ne traduit pas.
  constructor(code: string | null, rules: Rules, gone: (r: Room) => void) { this.code = code; this.rules = rules; this.gone = gone; }

  /** En plein combat, seule une pose prouve qu'on joue encore. */ get fighting(): boolean { return this.phase === 'combat'; }
  get open(): boolean { const p = this.seats[0]; return this.phase === 'attente' && !!p && !p.away; }
  private other(p: Player): Player | null { return this.seats[p.seat === 0 ? 1 : 0]; }
  private all(m: ToClient): void { this.seats[0]?.send(m); this.seats[1]?.send(m); }

  join(p: Player): void {
    const seat: Seat = this.seats[0] ? 1 : 0;
    this.seats[seat] = p; p.room = this; p.seat = seat; p.left = this.rules.grace; p.credit = this.rules.away; p.mute = 0;
    if (seat === 0) { p.send(this.code ? { k: 'salon', code: this.code } : { k: 'attente' }); return; }
    this.phase = 'face'; this.left = this.rules.ready;
    for (const s of this.seats) { const o = this.other(s!)!; s!.send({ k: 'face', side: s!.seat, hero: o.hero, name: o.name, ...(o.look && { look: o.look }) }); }
  }

  /** Départ voulu, ou absence trop longue. */
  leave(p: Player, why: 'abandon' | 'absence'): void {
    const o = this.other(p), playing = this.phase !== 'attente' && this.phase !== 'fin';
    if (o && playing) {
      const end: ToClient = { k: 'fin', winner: o.away && why === 'absence' ? null : o.seat, score: this.score, why };
      // Un onglet caché garde sa ligne : lui aussi doit apprendre qu'il a perdu.
      o.send(end); if (why === 'absence') p.send(end);
    } else o?.send({ k: 'absent', left: 0 });
    this.shut();
  }
  shut(): void { for (const s of this.seats) if (s?.room === this) s.room = null; this.seats[0] = this.seats[1] = null; this.gone(this); }

  away(p: Player): void {
    p.away = true; p.left = Math.min(this.rules.grace, p.credit);
    this.other(p)?.send({ k: 'absent', left: p.left });
  }
  back(p: Player): void {
    p.away = false; p.mute = 0; const o = this.other(p);
    if (o?.away) { p.send({ k: 'absent', left: o.left }); return; }
    p.send({ k: 'retour' }); o?.send({ k: 'retour' });
    // Personne ne doit reprendre le décompte en cours de route.
    if (this.phase === 'compte') this.count();
  }

  read(p: Player, m: ToServer): void {
    const o = this.other(p), i = p.seat;
    if (!o) return;
    const fight = this.phase === 'combat' && !o.away && !p.away;
    switch (m.k) {
      case 'pose': p.mute = 0; if (fight) this.share[i] = m.p.hp / m.p.maxHp; if (!o.away) o.send(m); return;
      case 'coup': if (fight && !this.fell[i]) o.send(m); return;
      case 'verdict': if (fight) { o.send(m); if (m.r.hp <= 0) this.fall(i); } return;
      case 'tombe': if (this.phase === 'combat' && m.round === this.round) this.fall(i); return;
      case 'pret': if (this.phase === 'face') { this.ready[i] = true; if (this.ready[0] && this.ready[1]) this.next(); } return;
      case 'revanche':
        if (this.phase !== 'fin' || this.again[i]) return;
        this.again[i] = true; p.send({ k: 'revanche', mine: true }); o.send({ k: 'revanche', mine: false });
        if (this.again[0] && this.again[1]) { this.round = 0; this.score = [0, 0]; for (const s of this.seats) s!.credit = this.rules.away; this.next(); }
    }
  }
  private fall(i: Seat): void { if (!this.fell[0] && !this.fell[1]) this.twin = this.rules.twin; this.fell[i] = true; }

  private next(): void { this.round++; this.fell.fill(false); this.again.fill(false); this.share.fill(1); this.count(); }
  private count(): void { this.phase = 'compte'; this.left = this.rules.countdown; this.all({ k: 'manche', round: this.round, score: this.score, in: this.left }); }
  private finish(winner: Seat | null, why: 'ko' | 'temps'): void {
    if (winner !== null) { const s: [number, number] = [...this.score]; s[winner]++; this.score = s; }
    this.phase = 'pause'; this.left = this.rules.pause;
    this.all({ k: 'fin_manche', winner, score: this.score, why });
  }
  private get done(): boolean { return Math.max(...this.score) >= this.rules.wins || this.round >= this.rules.rounds; }
  private end(why: 'score' | 'absence'): void {
    const [a, b] = this.score;
    this.phase = 'fin'; this.left = this.rules.after;
    this.all({ k: 'fin', winner: a === b ? null : a > b ? 0 : 1, score: this.score, why });
  }

  step(dt: number): void {
    let frozen = false;
    // Compté aussi pendant l'absence de l'autre : deux onglets cachés ne se départagent pas.
    if (this.fighting) for (const p of this.seats) if (p && !p.away && (p.mute += dt) > this.rules.silence) this.away(p);
    for (const p of this.seats) if (p?.away) {
      frozen = true; p.left -= dt; p.credit -= dt;
      if (p.left <= 0) { p.room = null; this.leave(p, 'absence'); return; }
    }
    if (frozen || this.phase === 'attente') return;
    this.left -= dt;
    if (this.phase === 'combat') {
      const [a, b] = this.fell;
      if (a || b) { this.twin -= dt; if (this.twin <= 0 || (a && b)) this.finish(a && b ? null : a ? 1 : 0, 'ko'); }
      else if (this.left <= 0) { const d = this.share[0]! - this.share[1]!; this.finish(Math.abs(d) < 0.001 ? null : d > 0 ? 0 : 1, 'temps'); }
      return;
    }
    if (this.left > 0) return;
    if (this.phase === 'compte') { this.phase = 'combat'; this.left = this.rules.roundTime; for (const s of this.seats) if (s) s.mute = 0; }
    else if (this.phase === 'pause') { if (this.done) this.end('score'); else this.next(); }
    else if (this.phase === 'face') { this.all({ k: 'fin', winner: null, score: this.score, why: 'absence' }); this.shut(); }
    else { this.all({ k: 'absent', left: 0 }); this.shut(); }
  }
}
