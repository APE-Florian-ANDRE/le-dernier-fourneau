/** Direction de nuit : vagues, répits, chef, aube. */
import type * as THREE from 'three';
import { isChief } from '../core/chief';
import type { BellRule, Ctx, Foe, FoeKind, GateId, KnockRule, NightDirector, NightSpec, PlaceRule, Renown, WaveSpec } from '../core/types';
import { stream } from '../core/math';
import { modsOf } from '../core/mods';
import { BELL, BOSS, GLAS, KNOCK, sinks, SPECS, YIELD } from './specs';
import type { Foes } from './system';
import type { FoeUnit } from './unit';

export const PACE = {
  /** Mise en place avant la première vague, puis répit entre deux vagues. */
  opening: 7, respite: 9, warn: 4,
  /** Silence avant l'annonce d'une vague, et avant celle du chef. */ hush: 2, hushBoss: 3.5,
  /** Écart entre deux apparitions à la même porte. */
  gateGap: 0.6,
  /** Plafond de vivants par nuit (12 à 28). */
  cap: [12, 16, 20, 24, 28] as const,
  /** Hausse de dureté par vague. */
  waveRamp: 0.02,
  /** Veille sans fin : hausse par vague, puis emballement passé `vigilKnee` ; un élite assuré toutes les tant de vagues. */
  vigilRamp: 0.025, vigilKnee: 10, vigilSurge: 0.012, vigilElite: 3,
  /** Durée de l'aube, et instant de la victoire. */
  dawn: 8, won: 6,
  /** Or versé pour une vague appelée avant l'heure. */
  callGold: 2,
  /** Or d'une lampe de veille gardée toute la vague. */ lampGold: 2,
  /** Suite appelée en pleine vague : délai laissé avant elle, vivants tolérés, et gain à partir duquel l'interface le propose. */
  callLead: 1, callAlive: 2, callWorth: 2.5,
};
/** La vague de trop : secondes pour rappeler ceux qui s'en vont, dureté de ceux qui reviennent, et combien d'élites les mènent. */
export const CALLBACK = { time: 14, hard: 1.4, elites: 2 } as const;
const ALL: readonly GateId[] = ['col', 'galerie', 'corniche'];
/** Dureté d'une vague de veille, `wave` partant de 0. Le héros plafonne vers la douzième vague ; la montagne, non : une veille finit toujours. */
export const vigilHardness = (wave: number): number => 1 + PACE.vigilRamp * wave + PACE.vigilSurge * Math.max(0, wave - PACE.vigilKnee) ** 2;
interface Entry { kind: FoeKind; at: number; elite?: true }

export class Director implements NightDirector {
  state: NightDirector['state'] = 'idle';
  wave = 0;
  private night: NightSpec | null = null;
  /** Vague en préparation ou en cours ; null quand il ne reste que le chef. */
  private plan: WaveSpec | null = null;
  private t = 0; private wait = 0; private warned = false; private hushed = false;
  private queue: Entry[] = []; private head = 0;
  private gates: GateId[] = []; private turn = 0;
  private gateFree: Record<GateId, number> = { col: 0, galerie: 0, corniche: 0 };
  /** Vorgar de passage dans une vague de veille : tant qu'il est debout, rien ne s'appelle. */
  private guest: Foe | null = null;
  /** Le dernier Sourd appelé n'est pas sorti par sa porte. */ private detour = false;
  private boss: Foe | null = null; private won = false; private silence = -1;

  /** Vague où le dernier s'est arrêté ; Infinity : l'un d'eux a été abattu, plus aucun ne s'arrêtera, sauf si leurs morts ont été enterrés. */ private paused = -Infinity;
  /** Ce qu'il fait des siens, à la vague suivante. */ private favour: Renown | null = null; /** Seule porte qu'ils osent encore. */ private only: GateId | null = null;

  /** Ils s'en vont, et l'on peut encore les rappeler. */ parting = false; /** Déjà proposé cette nuit. */ private asked = false;

  constructor(private ctx: Ctx) {
    ctx.bus.on('foe:yield', (e) => { if (e.state === 'parti') this.favour = ctx.renown?.() ?? null; });
    ctx.bus.on('foe:death', (e) => { if (e.foe.yielded) { this.paused = ctx.forgiven?.() ? this.wave : Infinity; this.favour = this.only = null; ctx.bus.emit('foe:yield', { foe: e.foe, state: 'abattu' }); } });
    // Battu seul à seul : ceux qui n'étaient pas encore entrés repartent avec les autres.
    ctx.bus.on('night:circle', (e) => { if (e.state === 'tenu') { this.queue.length = this.head; this.halted = false; } });
    // À l'instant même de sa chute : dans la même image, un trait déjà parti pourrait encore toucher.
    ctx.bus.on('foe:death', (e) => { if (e.foe === this.boss) this.quell(); });
    // Vorgar plie le genou : les siens s'en vont, et la nuit attend ce que l'on fera de lui. Reparti, elle est gagnée.
    ctx.bus.on('night:kneel', (e) => { if (e.foe !== this.boss) return; if (e.state === 'offre') (ctx.foes() as Foes).rout(e.foe); else if (e.state === 'parti') this.silence = BOSS.silence; });
    // Un imprévu qui court : il compte dans la vague, qui attend sa chute ou sa sortie.
    ctx.bus.on('quest:surprise', (e) => { if (e.prey && e.state === 'offre' && this.state === 'wave' && this.night) (this.ctx.foes() as Foes).prey?.(this.night.hardness); });
  }

  start(n: NightSpec): void {
    this.stop();
    this.ctx.foes().clear();
    this.night = n; this.wave = 0; this.won = false; this.paused = -Infinity; this.favour = this.only = null;
    this.ctx.level().setWatch?.(0); this.ctx.level().setDawn(0);
    this.ctx.bus.emit('night:start', { name: n.name, intro: n.intro });
    this.rest(n, PACE.opening);
  }

  /** Part de la nuit déjà passée, de 0 à 1. Une veille n'en finit pas : elle s'approche de l'aube sans l'atteindre. */
  get progress(): number {
    const n = this.night; if (!n) return 0;
    if (this.state === 'dawn' || this.state === 'done') return 1;
    const wave = this.wave + (this.state === 'wave' ? 0.7 * this.head / Math.max(1, this.queue.length) : 0);
    return n.next ? 0.6 * (1 - Math.exp(-wave / 10)) : Math.min(1, wave / (n.waves.length + (n.boss ? 1 : 0)));
  }

  stop(): void {
    this.halted = false; this.state = 'idle'; this.parting = this.asked = false; this.night = null; this.plan = null; this.boss = this.guest = null;
    this.queue.length = 0; this.head = 0; this.t = 0;
  }

  update(dt: number, _time?: number): void {
    const n = this.night;
    if (!n || this.state === 'idle' || this.state === 'done' || dt <= 0) return;
    if (this.halted && this.state === 'wave') return;
    this.t += dt;
    if (this.state === 'respite') this.respite(n);
    else if (this.state === 'wave') this.fight(n);
    else if (this.state === 'boss') this.duel(dt);
    else this.sunrise();
  }

  /** Ce qu'un appel ferait venir : la vague suivante au répit, le groupe suivant en pleine vague, ou rien. */
  get callable(): 'vague' | 'suite' | null {
    if (this.parting) return 'vague';
    if (this.state === 'respite') return !this.warned && this.t < this.wait - PACE.warn ? 'vague' : null;
    return this.ahead > 0 ? 'suite' : null;
  }
  /** Secondes qu'un appel ferait gagner en pleine vague ; 0 s'il serait refusé. */
  get ahead(): number {
    if (this.state !== 'wave' || this.halted || this.head >= this.queue.length || this.guest?.alive) return 0;
    const gain = this.queue[this.head].at - PACE.callLead - this.t;
    // Sous la milliseconde, ce n'est que l'arrondi de l'appel précédent.
    return gain > 1e-3 && this.ctx.foes().aliveCount() <= PACE.callAlive ? gain : 0;
  }

  /** Le joueur appelle la suite. Au répit, saut jusqu'à l'annonce, qui dure toujours PACE.warn ; en vague, saut jusqu'à une seconde
   * avant le groupe suivant, les écarts d'après restant les mêmes. Faux s'il n'y a rien à avancer. */
  hasten(): boolean {
    const what = this.callable;
    if (!what) return false;
    if (what === 'suite') { this.t = this.queue[this.head].at - PACE.callLead; return true; }
    if (this.parting) { this.parting = false; this.ctx.bus.emit('night:recall', { state: 'prise' }); }
    this.t = this.wait - PACE.warn;
    this.ctx.bus.emit('wave:call', {}); this.announce();
    return true;
  }

  /** L'appel, quand Vorgar est à genoux : il sonne pour les siens. */
  toll(): boolean { return this.state === 'boss' && !!(this.boss as FoeUnit | null)?.toll?.(); }
  /** Un cercle s'est formé : plus personne n'entre, et le temps de la vague attend. */ halted = false;
  /** La moitié de la vague est entrée. */
  get ripe(): boolean { return this.state === 'wave' && this.head * 2 >= this.queue.length && !this.asked && !this.guest?.alive; }

  private rest(n: NightSpec, seconds: number): void {
    this.plan = n.next ? n.next(this.wave) : n.waves[this.wave] ?? null;
    this.state = 'respite'; this.t = 0; this.wait = seconds; this.warned = this.hushed = false; this.only = null;
    if (this.plan && this.favour === 'crainte') { const g = this.usable(this.plan.gates); this.only = g[Math.floor(this.ctx.rng() * g.length)] ?? null; }
    if (this.plan && !this.only && this.knock(n) === 'ramene') { const g = this.usable(this.plan.gates); if (g.length > 1) this.only = g[Math.floor(this.ctx.rng() * g.length)] ?? null; }
  }
  private knock(n: NightSpec): KnockRule | null { return n.daily ? null : this.ctx.knock?.() ?? null; }
  /** Les portes d'une vague : la seule qui reste, ou toutes si l'on a répondu au portail. */
  private doors(n: NightSpec, w: WaveSpec): GateId[] { return this.only ? [this.only] : this.usable(this.knock(n) === 'repondu' ? ALL : w.gates); }

  /** Une vague de plus, si le joueur la veut. Faux : le jour se lève. */
  private part(n: NightSpec): boolean {
    if (this.asked || n.next || n.daily || n.leg) return false;
    const w = this.ctx.recall?.(n.index); if (!w) return false;
    this.asked = this.parting = this.hushed = true; this.plan = w.wave; this.state = 'respite'; this.t = 0; this.wait = CALLBACK.time; this.warned = false; this.only = null;
    this.ctx.bus.emit('night:recall', { state: 'offre', title: w.title, line: w.line }); return true;
  }
  /** Le héros est tombé dans la vague rappelée : ils repartent, et le jour se lève. */
  concede(): void { if (this.asked && this.state !== 'dawn' && this.state !== 'done') { this.parting = false; this.queue.length = this.head = 0; this.dawn(); } }

  private respite(n: NightSpec): void {
    if (this.parting) { if (this.t >= this.wait) { this.parting = false; this.ctx.bus.emit('night:recall', { state: 'laisse' }); this.dawn(); } return; }
    const boss = !this.plan, left = this.wait - PACE.warn - this.t;
    if (!this.hushed && left <= (boss ? PACE.hushBoss : PACE.hush)) { this.hushed = true; this.ctx.bus.emit('wave:hush', { time: Math.max(0, left), boss }); }
    if (!this.warned && this.t >= this.wait - PACE.warn) this.announce();
    if (this.t < this.wait) return;
    const w = this.plan;
    if (w) this.launch(n, w); else if (n.boss) this.callBoss(n, n.boss);
  }
  private announce(): void {
    this.warned = true;
    const gates = [...this.bright(this.plan && this.night ? this.doors(this.night, this.plan) : this.only ? [this.only] : this.usable(['col']))], from: THREE.Vector3[] = [];
    for (const g of gates) { const p = this.ctx.level().gates[g]?.[0]; if (p) from.push(p.clone()); }
    this.ctx.bus.emit('wave:warn', { gates, from, time: PACE.warn });
  }

  private launch(n: NightSpec, w: WaveSpec): void {
    const many = modsOf(this.ctx).count;
    this.state = 'wave'; this.t = 0; this.turn = 0; this.head = 0; this.queue.length = 0; this.guest = null;
    this.gates = this.doors(n, w);
    for (const g of ALL) this.gateFree[g] = 0;
    for (const g of w.groups) for (let i = 0, c = isChief(g.kind) ? g.count : Math.max(1, Math.round(g.count * many)); i < c; i++) this.queue.push({ kind: g.kind, at: g.delay + i * 0.35 });
    this.queue.sort((a, b) => a.at - b.at); const bell = this.bell(n); if (bell) this.lead(bell);
    if (this.knock(n) === 'repondu') this.spare(Math.floor(this.queue.length / KNOCK.less));
    if (this.favour === 'clemence') this.spare(Math.min(YIELD.held, Math.floor(this.queue.length / YIELD.per)));
    if (!n.daily && this.ctx.chosen?.()['glas'] === 1 && sinks(this.wave, n.waves.length, !!n.next)) this.spare(Math.floor(this.queue.length / GLAS.per));
    this.favour = null;
    if (n.next && (this.wave + 1) % PACE.vigilElite === 0) {
      const e = this.queue.find((q, i) => !isChief(q.kind) && i >= this.queue.length / 3);
      if (e) e.elite = true;
    }
    if (this.asked) for (let i = 0; i < Math.min(CALLBACK.elites, this.queue.length); i++) this.queue[i].elite = true;
    this.rule(n)?.wave?.(this.wave);
    this.ctx.bus.emit('wave:start', { index: this.wave, total: n.next ? 0 : Math.max(n.waves.length, this.wave + 1), title: w.title, line: w.line });
  }

  private bell(n: NightSpec): (typeof BELL)[BellRule] | null { const did = n.daily ? null : this.ctx.bell?.(); return did ? BELL[did] : null; }
  /** Comment ils montent, selon ce qu'est devenu Vorgar. */
  private lead(b: (typeof BELL)[BellRule]): void {
    if (b.more) for (let i = b.more - 1, n = this.queue.length; i < n; i += b.more) { const q = this.queue[i]; if (!isChief(q.kind)) this.queue.push({ kind: q.kind, at: this.queue[n - 1].at + i * 0.2 }); }
    if (b.pace !== 1) for (const q of this.queue) q.at *= b.pace;
    if (b.first && this.wave === 0) this.spare(Math.floor(this.queue.length * b.first));
  }
  /** Les derniers de la file ne montent pas ; le chef, lui, vient toujours. */
  private spare(left: number): void { for (let i = this.queue.length - 1; i >= 0 && left > 0; i--) if (!isChief(this.queue[i].kind)) { this.queue.splice(i, 1); left--; } }

  private fight(n: NightSpec): void {
    const foes = this.ctx.foes(), cap = PACE.cap[Math.min(PACE.cap.length, Math.max(1, n.index)) - 1];
    // Terrasse vide : la suite de la vague arrive sans attendre.
    if (this.head < this.queue.length && foes.aliveCount() === 0 && this.queue[this.head].at > this.t + PACE.callLead) this.t = this.queue[this.head].at - PACE.callLead;
    while (this.head < this.queue.length && this.queue[this.head].at <= this.t && foes.aliveCount() < cap) {
      const gate = this.door();
      if (!gate) break;
      const e = this.queue[this.head++], at = this.rule(n)?.entry?.(e.kind, gate, this.ctx.player().position) ?? gate, hard = n.hardness * (n.next ? vigilHardness(this.wave) : (1 + this.wave * PACE.waveRamp) * (this.asked ? CALLBACK.hard : 1));
      const foe = e.elite ? (foes as Foes).spawn(e.kind, at, hard, true) : foes.spawn(e.kind, at, hard);
      if (this.detour && !isChief(e.kind)) (foe as FoeUnit).hurried = true;
      if (this.head === 1 && !n.next && !isChief(e.kind) && this.ctx.saluted?.()) (foe as FoeUnit).salute();
      // Veille : le chef passe au milieu d'une vague, et la nuit continue après lui.
      if (isChief(e.kind)) { this.guest = foe; this.ctx.bus.emit('boss:start', { foe, name: SPECS[e.kind].name }); }
    }
    if (this.head >= this.queue.length && foes.aliveCount() === 1 && this.halts(n) && (foes as Partial<Foes>).yieldLast?.()) this.paused = this.wave;
    if (this.head < this.queue.length || foes.aliveCount() > 0) return;
    this.ctx.bus.emit('wave:end', { index: this.wave });
    this.wave++;
    if (n.next || this.wave < n.waves.length || n.boss) this.rest(n, Math.max(PACE.warn, PACE.respite * modsOf(this.ctx).respite * (this.bell(n)?.respite ?? 1))); else if (!this.part(n)) this.dawn();
  }

  /** Ni à la première vague, ni quand plus aucune ne suit. */
  private halts(n: NightSpec): boolean { return this.wave > 0 && this.wave - this.paused >= (n.next ? YIELD.vigilEvery : YIELD.every) && (!!n.next || this.wave + 1 < n.waves.length) && !!this.ctx.renown?.(); }

  private callBoss(n: NightSpec, kind: FoeKind): void {
    this.state = 'boss'; this.t = 0; this.silence = -1;
    const g = this.usable(['col'])[0], at = (g && this.ctx.level().gates[g]?.[0]) ?? this.ctx.level().spawn.position;
    this.boss = this.ctx.foes().spawn(kind, at, n.hardness); if (kind === 'sonneur' && !n.daily && !n.leg && this.ctx.kneels?.()) (this.boss as FoeUnit).pledge = true;
    this.ctx.bus.emit('boss:start', { foe: this.boss, name: SPECS[kind].name });
  }

  /** Chef à terre : tous les Sourds se figent, le temps que le corps tombe et que la cloche se taise. */
  private duel(dt: number): void {
    if (!this.boss || (this.boss.alive && this.silence < 0)) return;
    if (this.silence < 0) this.quell();
    this.silence -= dt;
    if (this.silence <= 0) this.dawn();
  }
  /** Plus rien ne doit blesser : la nuit est gagnée. */
  private quell(): void {
    this.silence = BOSS.silence;
    const foes = this.ctx.foes();
    (foes as Partial<Foes>).hush?.();
    for (const f of foes.list) if (f.alive) f.stagger(BOSS.silence * 2);
  }

  private dawn(): void {
    this.state = 'dawn'; this.t = 0; this.boss = null;
    this.ctx.foes().rout();
    this.ctx.bus.emit('night:dawn', this.night?.leg?.next ? { still: true } : {});
  }

  private sunrise(): void {
    const k = Math.min(1, this.t / PACE.dawn);
    // Entre deux feux d'une expédition, il fait encore nuit.
    if (!this.night?.leg?.next) this.ctx.level().setDawn(k * k * (3 - 2 * k));
    if (!this.won && this.t >= PACE.won) { this.won = true; this.ctx.bus.emit('night:won', {}); }
    if (this.t >= PACE.dawn && this.state === 'dawn') this.state = 'done';
  }

  /** Portes de la vague réellement présentes dans le niveau. */
  private usable(want: readonly GateId[]): GateId[] {
    const g = this.ctx.level().gates, ok = want.filter((k) => g[k]?.length);
    return ok.length ? ok : ALL.filter((k) => g[k]?.length);
  }

  /** Celles qu'une lampe éclaire encore ; toutes les autres portes éclairées, si aucune de celles-là ne l'est. */
  private bright(want: readonly GateId[]): readonly GateId[] {
    const r = this.night && this.rule(this.night); if (!r?.open) return want;
    const ok = want.filter((g) => r.open!(g)); return ok.length ? ok : this.usable(ALL.filter((g) => r.open!(g)));
  }

  /** La règle du lieu ; la veille a la sienne. */
  private rule(n: NightSpec): PlaceRule | undefined { const l = this.ctx.level(); return n.next ? l.vigil : l.rule; }

  /** Porte libre suivante, à tour de rôle ; null si toutes viennent de servir. */
  private door(): THREE.Vector3 | null {
    const ways = this.bright(this.gates);
    for (let i = 0; i < this.gates.length; i++) {
      const due = this.gates[(this.turn + i) % this.gates.length], g = ways.includes(due) ? due : ways[(this.turn + i) % ways.length];
      if (this.gateFree[g] > this.t) continue;
      const pts = this.ctx.level().gates[g];
      if (!pts?.length) continue;
      this.gateFree[g] = this.t + PACE.gateGap;
      this.turn += i + 1; this.detour = g !== due;
      const { seed } = modsOf(this.ctx), roll = seed ? stream(seed, 3, this.wave, this.head)() : this.ctx.rng();
      return pts[Math.floor(roll * pts.length)];
    }
    return null;
  }
}
