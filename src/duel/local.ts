/** Lien vers un adversaire tenu par l'ordinateur. Même contrat et mêmes règles que le serveur (server/source/salon.ts), sans réseau ; le temps est celui du jeu, la pause l'arrête. */
import { DUEL, type DuelHit, type DuelLink, type DuelPose, type NetState, type ToClient, type ToServer } from '../core/duel';
import type { HeroStats } from '../core/types';
import { Brain, type Style } from './brain';
import { Fighter, type Ground } from './fighter';
import { newPose, copyPose, RULES } from './rules';

export interface Spot { x: number; z: number; yaw: number }
export interface LocalSetup { name: string; stats: HeroStats; style: Style; /** Place du champion à chaque manche. */ spot(): Spot }
type Phase = 'attente' | 'face' | 'compte' | 'combat' | 'pause' | 'fin';
/** Délai laissé à l'autre pour tomber aussi ; durée du salut. */
const TWIN = 0.25, BOW = 1.3;

export class LocalLink implements DuelLink {
  state: NetState = 'accueil'; readonly ping = 0; phase: Phase = 'attente';
  readonly fighter: Fighter; readonly brain: Brain;
  private readonly ears = new Set<(m: ToClient) => void>(); private readonly watchers = new Set<(s: NetState) => void>();
  private round = 0; private score: [number, number] = [0, 0]; private left = 0; private twin = 0; private readonly fell = [false, false]; private clock = 0; private last: 0 | 1 | null = null;
  private readonly me: DuelPose = newPose(); private seen = false; private readonly kinds = new Map<number, DuelHit['kind']>();

  constructor(ground: Ground, private readonly o: LocalSetup) {
    this.fighter = new Fighter(ground, o.stats, (h) => { this.kinds.set(h.n, h.kind); if (this.kinds.size > 24) this.kinds.delete(this.kinds.keys().next().value!); this.tell({ k: 'coup', h }); });
    this.brain = new Brain(this.fighter, o.style, () => ground.level(), () => ground.rng());
  }
  on(fn: (m: ToClient) => void): () => void { this.ears.add(fn); return () => { this.ears.delete(fn); }; }
  onState(fn: (s: NetState) => void): () => void { this.watchers.add(fn); return () => { this.watchers.delete(fn); }; }
  private tell(m: ToClient): void { for (const f of [...this.ears]) f(m); }
  private go(s: NetState): void { if (this.state === s) return; this.state = s; for (const f of [...this.watchers]) f(s); }
  close(): void { if (this.state === 'ferme') return; this.phase = 'attente'; this.fighter.dispose(); this.go('ferme'); this.ears.clear(); this.watchers.clear(); }
  /** Ce qu'il laisse encore voir avant d'armer pour de bon. */
  get telling(): number { return this.fighter.tell?.left ?? this.fighter.hauling; }
  /** Secondes de combat restantes. */ get time(): number { return this.phase === 'combat' ? this.left : 0; }
  /** Outils de développement : amène la manche à sa fin. */ hurry(left: number): void { if (this.phase === 'combat') this.left = left; }

  send(m: ToServer): void {
    if (this.state === 'ferme') return;
    switch (m.k) {
      case 'bonjour': this.brain.against = m.hero; this.go('duel'); this.phase = 'face'; this.tell({ k: 'bienvenue', back: '' }); this.tell({ k: 'face', side: 0, hero: this.o.stats.hero, name: this.o.name }); return;
      case 'pret': if (this.phase === 'face') this.next(); return;
      case 'pose': copyPose(this.me, m.p); this.seen = true; return;
      case 'coup': if (this.phase === 'combat' && !this.fell[0]) this.take(m.h); return;
      case 'verdict': if (this.phase === 'combat') { const kind = this.kinds.get(m.r.n); if (kind) this.fighter.judged(m.r, kind); if (m.r.hp <= 0) this.fall(0); } return;
      case 'tombe': if (this.phase === 'combat' && m.round === this.round) this.fall(0); return;
      case 'revanche': if (this.phase !== 'fin') return; this.round = 0; this.score = [0, 0]; this.tell({ k: 'revanche', mine: true }); this.tell({ k: 'revanche', mine: false }); this.next(); return;
      case 'quitter': this.phase = 'attente'; this.go('accueil');
    }
  }
  private take(h: DuelHit): void { const r = this.fighter.receive(h); this.tell({ k: 'verdict', r }); if (r.hp <= 0) this.fall(1); }
  private fall(i: 0 | 1): void { if (!this.fell[0] && !this.fell[1]) this.twin = TWIN; this.fell[i] = true; }
  private next(): void {
    const s = this.o.spot(); this.round++; this.fell.fill(false); this.seen = false; this.kinds.clear();
    this.fighter.reset(s.x, s.z, s.yaw); this.brain.reset(); this.phase = 'compte'; this.left = DUEL.countdown;
    this.tell({ k: 'manche', round: this.round, score: this.score, in: this.left });
  }
  private finish(winner: 0 | 1 | null, why: 'ko' | 'temps'): void {
    if (winner !== null) { const s: [number, number] = [...this.score]; s[winner]++; this.score = s; }
    this.last = winner; this.phase = 'pause'; this.left = DUEL.pause; this.tell({ k: 'fin_manche', winner, score: this.score, why });
  }

  update(dt: number): void {
    if (this.state !== 'duel' || this.phase === 'attente' || this.phase === 'face') return;
    const { fighter: f, me } = this; this.clock += dt; this.left -= dt;
    if (this.phase === 'combat') { if (this.seen) this.brain.watch(me); this.brain.think(dt); } else { f.strafe = f.forward = 0; f.run = false; f.pull = false; f.lower(); f.tell = null; if (this.phase !== 'compte') f.swing.cancel(); }
    f.update(dt, me);
    const p = f.read(this.clock);
    if (f.alive && this.phase !== 'combat') {
      if (this.phase === 'compte') { if (this.round === 1 && this.left < DUEL.countdown - 0.5 && this.left > DUEL.countdown - 0.5 - BOW) p.anim = 'salute'; }
      else if (this.last !== null) p.anim = this.last === 1 ? 'victory' : 'defeat';
    }
    this.tell({ k: 'pose', p });
    this.referee(dt);
  }
  private referee(dt: number): void {
    if (this.phase === 'combat') {
      const [a, b] = this.fell;
      if (a || b) { if ((this.twin -= dt) <= 0 || (a && b)) this.finish(a && b ? null : a ? 1 : 0, 'ko'); }
      else if (this.left <= 0) { const d = (this.seen ? this.me.hp / this.me.maxHp : 1) - this.fighter.hp / this.fighter.st.maxHp; this.finish(Math.abs(d) < 0.001 ? null : d > 0 ? 0 : 1, 'temps'); }
    } else if (this.left > 0) return;
    else if (this.phase === 'compte') { this.phase = 'combat'; this.left = DUEL.roundTime; }
    else if (this.phase === 'pause') {
      if (Math.max(...this.score) < DUEL.wins && this.round < RULES.rounds) { this.next(); return; }
      const [a, b] = this.score; this.phase = 'fin'; this.tell({ k: 'fin', winner: a === b ? null : a > b ? 0 : 1, score: this.score, why: 'score' });
    }
  }
}
