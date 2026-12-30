/** L'alarme au village : deux groupes sortent de la galerie, chacun va casser ce qu'il est venu chercher, et laisse son ouvrage dès que le héros est là. */
import * as THREE from 'three';
import type { AlarmWay, Ctx, FoeSystem, Interactable } from '../core/types';
import type { FoeUnit } from '../foes/unit';
import { ALARM, maimed, PRIZES, RAID_IN, SQUADS, WAYS } from './alarme';
import type { Band } from './band';
import type { GameProgress } from './progress';
import { hold, muster } from './muster';

type Phase = 'marche' | 'chasse';
interface Squad { units: FoeUnit[]; phase: Phase; /** De 0 à 1 : tout est cassé. */ done: number; /** 0 sauf, null perdu ; sans valeur : rien n'est joué. */ end: 0 | null | undefined; half: boolean }
/** Coups donnés par seconde de travail, pour le bruit ; coups de Maud sur l'enclume, et leur écart. */
/** Secondes laissées aux corps pour s'enfoncer, une fois le calme revenu. */ const SINK = 12;
const BEAT = 1.15, CALLS = 3, GAP = 0.85, NEAR = 0.55;
export interface AssautHost {
  readonly ctx: Ctx; readonly progress: GameProgress; band(): Band | null;
  note(title: string, line: string, time?: number): void; ask(speaker: string, text: string, choices: readonly string[], pick: (i: number) => void): void;
  /** L'arme sort, ou se range. */ arm(on: boolean): void;
}
export class Assaut {
  private squads: Squad[] = []; private asked = false; private way: AlarmWay = 'seul'; private beat = 0; private calls = 0; private ring = 0; private sinking = 0;
  /** Ce que l'on peut faire au village d'ordinaire, et qui attend la fin. */ private shut: Interactable[] = [];
  private readonly dir = new THREE.Vector3(); private readonly at = new THREE.Vector3();
  constructor(private readonly host: AssautHost) {}
  get on(): boolean { return this.squads.length > 0; }
  /** Ceux que voient le héros et l'affichage ; personne en temps de paix. */
  get foes(): FoeSystem | undefined { return this.on ? this.host.band()?.foes : undefined; }

  /** Faux si ce n'est pas l'heure, ou si leurs modèles ne sont pas là. */
  start(): boolean {
    const { host } = this, { ctx, progress } = host, { siege } = ctx.level(), p = ctx.player();
    if (this.on || this.asked || !siege || !progress.besieged || !host.band() || !p.alive || Math.hypot(p.position.x - siege.from[0]!.x, p.position.z - siege.from[0]!.z) < ALARM.clear) return false;
    this.asked = true;
    host.ask(RAID_IN.who, `${RAID_IN.ask}\n${RAID_IN.rule}`, WAYS.map((w) => RAID_IN.ways[w].say), (i) => { this.asked = false; const w = WAYS[i]; if (w) this.begin(w); });
    return true;
  }
  private begin(way: AlarmWay): void {
    const { host } = this, { ctx } = host, band = host.band(), { siege } = ctx.level(); if (!band || !siege || this.on) return;
    this.way = way; this.beat = this.ring = 0; this.calls = way === 'appel' ? CALLS : 0;
    // Deux files dans la galerie, là où le tournant les cache : personne ne paraît sous les yeux du joueur.
    this.squads = SQUADS.map((kinds, g) => ({ phase: 'marche', done: 0, end: undefined, half: false, units: kinds.map((k, i) => { const u = muster(ctx, band, k, siege.from[g * kinds.length + i]!.clone(), ALARM.hardness); hold(u); return u; }) }));
    host.progress.alarm = way; this.shut = ctx.level().interactables.filter((o) => !o.hidden); for (const o of this.shut) o.hidden = true;
    host.arm(true); host.note(RAID_IN.title, RAID_IN.ways[way].line, 6);
    if (way === 'appel') for (const s of this.squads) this.wake(s, false);
  }

  step(dt: number, time: number): void {
    if (this.sinking > 0) { const b = this.host.band(); this.sinking -= dt; if (!b) this.sinking = 0; else if (this.sinking > 0) b.foes.update(dt, time); else b.tidy(); }
    if (!this.on) return; const { host } = this, { ctx } = host, band = host.band(), { siege } = ctx.level(); if (!band || !siege) { this.leave(); return; }
    if (this.calls && (this.ring -= dt) <= 0) { this.ring = GAP; this.calls--; ctx.bus.emit('world:clang', { point: siege.anvil, surface: 'metal' }); }
    this.beat += dt; const knock = this.beat >= BEAT; if (knock) this.beat = 0;
    this.squads.forEach((s, i) => this.lead(s, i as 0 | 1, dt, knock));
    // Même quand il n'en reste aucun debout : c'est ce pas qui fait tomber le dernier.
    band.quiet(true); band.foes.update(dt, time);
    if (this.squads.every((s) => s.units.every((u) => !u.alive))) { this.finish(RAID_IN.over, RAID_IN.overLine); this.sinking = SINK; }
  }
  private lead(s: Squad, i: 0 | 1, dt: number, knock: boolean): void {
    const { ctx } = this.host, siege = ctx.level().siege!, hero = ctx.player(), h = hero.position;
    if (s.units.every((u) => !u.alive)) { if (s.end === undefined) this.close(s, i, 0); return; }
    if (s.phase === 'chasse') return;
    if (s.units.some((u) => u.hp < u.maxHp || !u.alive || u.state !== 'move' || (hero.alive && Math.hypot(u.position.x - h.x, u.position.z - h.z) < ALARM.wake))) { this.wake(s, true); return; }
    let busy = 0; const goal = siege.goals[i];
    s.units.forEach((u, k) => {
      const spot = siege.stands[i][k]!, p = u.position, d = Math.hypot(spot.x - p.x, spot.z - p.z); hold(u);
      if (u.toil || d < NEAR) { u.toil = true; busy++; u.turnTo(Math.atan2(goal.x - p.x, goal.z - p.z), 4, dt); return; }
      if (d < 1.4) this.dir.set((spot.x - p.x) / d, 0, (spot.z - p.z) / d); else ctx.level().steer(p, spot, this.dir);
      // Coincé derrière un autre, à deux pas du but : il frappe d'où il est.
      if (d < 1.6 && (u.balk += dt) > 2) u.toil = true;
      u.wish.copy(this.dir); u.wishSpeed = u.spec.walk * ALARM.hurry * Math.min(1, 0.5 + d);
    });
    if (!busy) return;
    if (knock) { this.at.copy(goal); ctx.bus.emit('world:clang', { point: this.at.clone(), surface: i ? 'wood' : 'metal' }); }
    s.done += (dt * busy) / s.units.length / (ALARM.spoil * (i === 0 && this.way === 'maud' ? ALARM.held : 1));
    if (!s.half && s.done >= 0.5) { s.half = true; this.host.note(RAID_IN.half[PRIZES[i]], RAID_IN.halfLine, 4); }
    if (s.done >= 1) { this.close(s, i, null); this.wake(s, true); }
  }
  /** Ils laissent leur ouvrage et viennent sur le héros. */
  private wake(s: Squad, heard: boolean): void {
    s.phase = 'chasse'; for (const u of s.units) { u.toil = false; u.faceHero = true; u.alerted = true; if (u.alive) u.thinkIn = 0; }
    const first = s.units.find((u) => u.alive); if (heard && first) this.host.ctx.bus.emit('foe:voice', { foe: first, what: 'alert' });
  }
  private close(s: Squad, i: 0 | 1, end: 0 | null, quiet = false): void {
    s.end = end; const p = PRIZES[i], t = RAID_IN.prize[p], hurt = i === 0 && end === null && maimed({ way: this.way }); if (end === null) this.host.ctx.level().siege?.fell(i);
    if (!quiet) this.host.note(end === 0 ? t.saved : hurt ? RAID_IN.hurt : t.lost, end === 0 ? t.savedLine : hurt ? RAID_IN.hurtLine : t.lostLine, 6);
  }
  /** Tout est joué : on retient, on range, et le village reprend. */
  private finish(title: string, line: string, quiet = false): void {
    const { host, squads } = this, [forge, coffres] = squads; if (!forge || !coffres) return;
    this.squads = []; for (const o of this.shut) o.hidden = false; this.shut = []; host.progress.alarm = null;
    host.arm(false); host.progress.withstand({ way: this.way, ...(forge.end === 0 ? { forge: 0 } : {}), ...(coffres.end === 0 ? { coffres: 0 } : {}) });
    if (!quiet) host.note(title, line, 6);
  }
  /** Le héros est tombé, ou s'en va : ce qui n'était pas sauf est perdu. */
  yield(fell: boolean): void {
    if (!this.on) return; this.squads.forEach((s, i) => { if (s.end === undefined) this.close(s, i as 0 | 1, null, true); });
    this.host.band()?.tidy(); this.finish(RAID_IN.fell, RAID_IN.fellLine, !fell);
  }
  leave(): void { this.asked = false; this.sinking = 0; this.yield(false); }
}
