/** Sur le chemin : deux pillards qui remontent du village, chacun avec un sac. On les voit partir en sortant de la galerie ; on en poursuit un. */
import * as THREE from 'three';
import { lastMouth, ORIGIN } from '../../core/route';
import type { Foe } from '../../core/types';
import { BAGS, RAID, raidDue } from '../pillards';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : d'où ils partent, et par où ils passent. Couchant, puis levant, qui finit par la dernière galerie ouverte. */
export const runsOf = (won: number): readonly [readonly At[], readonly At[]] => { const x = lastMouth(won); return [[[-9, 21], [-18.5, 16], [-39.5, -21], [-39.5, -36]], [[7.5, 11], [18, -4], [x, -22], [x, -36]]]; };
/** Allure en part de sa course, puis quand l'autre est tombé, vie en part de celle d'un Rôdeur, secondes au plus. */
export const LOPE = { pace: 0.9, scared: 1.35, hardness: 0.9, span: 70 } as const;
/** Bouche de la galerie du village : avant elle, on ne voit que la roche. */
const MOUTH = 30.5;
/** Tant qu'on ne les a pas vus, ils ne bougent pas. */
const NEVER = 1e3;
const SIDES = [0, 1] as const;

export class Pillards {
  private mood: 'absent' | 'guette' | 'court' = 'absent'; private readonly run: [Foe | null, Foe | null] = [null, null]; private won = 0; /** Où sont tombés leurs sacs. */ private readonly bags: [At | null, At | null] = [null, null];
  constructor(private readonly host: RoadHost, private readonly around: Around) {
    const { bus } = host.ctx;
    bus.on('foe:death', ({ foe }) => { const i = this.sideOf(foe); if (i !== null) this.drop(i, foe); });
    bus.on('foe:escape', ({ foe }) => { const i = this.sideOf(foe); if (i === null) return; this.run[i] = null; this.note(RAID.gone, RAID.goneLine, 4.5); });
  }
  /** Ce départ est à eux. */ get here(): boolean { return this.mood !== 'absent'; }
  /** On court après quelqu'un : l'arme sort, et l'on ne cause pas. */ get chased(): boolean { return this.mood === 'court' && (this.run[0] !== null || this.run[1] !== null); }
  private sideOf(f: Foe): 0 | 1 | null { return f === this.run[0] ? 0 : f === this.run[1] ? 1 : null; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  /** `out` : on quitte le village pour une nuit. `busy` : ce départ a déjà sa surprise. */
  enter(out: boolean, won: number, busy: boolean): void {
    const { village } = this.host.progress; this.clear(); this.won = won; this.mood = out && raidDue(village.tale.pillards, village.lot, won, busy) ? 'guette' : 'absent';
  }
  private clear(): void { for (const i of SIDES) { this.run[i] = null; this.bags[i] = null; this.around.show(`butin:besace:${i}`, null); } }
  leave(): void { this.mood = 'absent'; this.clear(); }

  step(): void {
    if (this.mood === 'absent') return; const { ctx, progress } = this.host;
    if (this.mood === 'court') { for (const i of SIDES) if (this.run[i] && !this.run[i]!.alive) this.run[i] = null; return; }
    const out = ctx.player().position.z - ORIGIN.chemin[1] <= MOUTH;
    if (!this.run[0]) { const band = out ? null : this.host.band(); if (band) for (const i of SIDES) { const [from, ...way] = runsOf(this.won)[i].map(([x, z]) => new THREE.Vector3(x + ORIGIN.chemin[0], 0, z + ORIGIN.chemin[1])); this.run[i] = band.foes.runner(from!, way, LOPE.hardness, LOPE.span, LOPE.pace); } else if (out) this.mood = 'absent'; return; }
    if (!out) { for (const f of this.run) still(f); return; }
    // Vus : ils détalent, et l'histoire est écrite, quoi qu'il arrive ensuite.
    this.mood = 'court'; for (const f of this.run) if (f) { (f as Foe & { thinkIn: number }).thinkIn = 0; ctx.bus.emit('foe:voice', { foe: f, what: 'alert' }); }
    progress.retell((t) => { t.pillards ??= { turn: progress.village.road.turn }; }); this.note(RAID.title, RAID.far, 8);
  }
  /** Son sac tombe à un pas de lui, du côté du héros. */
  private drop(i: 0 | 1, foe: Foe): void {
    this.run[i] = null; const { ctx } = this.host, p = foe.position.clone(), h = ctx.player().position, d = Math.hypot(h.x - p.x, h.z - p.z) || 1; p.x += (h.x - p.x) / d * 0.9; p.z += (h.z - p.z) / d * 0.9; ctx.level().resolve(p, 0.4);
    (foe as Foe & { body?: { carry(on: boolean): void } }).body?.carry(false); const at = this.bags[i] = [p.x - ORIGIN.chemin[0], p.z - ORIGIN.chemin[1]]; this.around.show(`butin:besace:${i}`, at); const other = this.run[1 - i] as (Foe & { lope: number }) | null | undefined; if (other) other.lope = LOPE.scared; this.note(RAID.down, other ? RAID.downOther : RAID.downLine, 4.5);
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const i = SIDES.find((k) => loot === `besace:${k}`); if (i === undefined) return false; const { host, around } = this, b = BAGS[i], s = RAID.sacks[b]; if (!this.bags[i] || around.awake()) return true;
    host.open({ speaker: s.name, text: [s.ask, s.give, s.keep].join('\n'), choices: [...s.choices, RAID.later], onChoice: (k) => {
      if ((k !== 0 && k !== 1) || !this.bags[i] || !host.progress.sack(b, k)) return; this.bags[i] = null; around.took(`butin:besace:${i}`, true); around.say(s.name, s.reply[k]);
    } });
    return true;
  }
}
/** Immobile, dos au village, jusqu'à ce qu'on le voie. */
function still(f: Foe | null): void { const u = f as (Foe & { thinkIn: number; wishSpeed: number; stuck: number; t: number }) | null; if (u) { u.thinkIn = NEVER; u.wishSpeed = 0; u.stuck = 0; u.t = 0; } }
