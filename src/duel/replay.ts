/** Revoir un duel : deux corps rejouent le film dans la Fosse. La caméra reste où on la pose ; seul le joueur la déplace. */
import * as THREE from 'three';
import type { FilmBlow, FilmState, ReplayActions } from '../core/duel';
import type { CamView, Ctx, Foe, HeroId, HeroStats, Look } from '../core/types';
import { BOW, HAUL } from '../player/tuning';
import { DuelBody } from './body';
import type { Film, Reel } from './film';
import { Quiver } from './quiver';
import { copyPose, newPose, RULES } from './rules';
import { Tow } from './tow';

/** Allures, avance laissée avant un coup que l'on va revoir, temps où son commentaire reste, élan pris pour se remettre dans le geste. */
export const REPLAY = { speeds: [1, 0.5, 0.25], lead: 0.9, tell: 2.2, warm: 2.6 } as const;
/** Un peu sous les pieds : les duellistes restent au-dessus de la barre. */ const MID = new THREE.Vector3(0, -0.1, 0);
/** Plus près que cela, on change de côté. */ const CLOSE = 4;
/** Places du public : de côté, d'en face, derrière soi, d'en haut. */
const SEATS: readonly (readonly [number, number, number])[] = [[7.6, 2.3, 0], [0, 2.4, 8.4], [-7.6, 2.3, 0], [0.01, 6.4, 5.6]];
const viewOf = ([x, y, z]: readonly [number, number, number], to: THREE.Vector3): CamView => ({ at: new THREE.Vector3(x, y, z), yaw: Math.atan2(x - to.x, z - to.z), pitch: -Math.atan2(y - to.y, Math.max(3, Math.hypot(x - to.x, z - to.z))), around: MID });

/** La caméra libre, telle que le film s'en sert. */
export interface FreeCam { start(v: CamView): void; stop(): void; view(v: CamView): void; drag(x: number, y: number): void }
export interface Cast { hero: HeroId; stats: HeroStats; who?: string | null; look?: Look | null }
/** Un corps, ses traits et sa chaîne. */
class Actor {
  readonly body: DuelBody; readonly pose = newPose(); readonly foe: Foe; private readonly quiver: Quiver; private readonly tow: Tow; private was = ''; private power = 0;
  constructor(ctx: Ctx, readonly o: Cast, id: number) {
    this.body = new DuelBody(o.hero, ctx.assets, o.stats, o.who, o.look); this.quiver = new Quiver(ctx); this.tow = new Tow(ctx, this.body); ctx.scene.add(this.body.root);
    this.foe = { id, kind: 'rodeur', duelist: o.hero, position: new THREE.Vector3(), radius: RULES.radius, height: RULES.height, alive: true, hp: 1, maxHp: 1, takeHit: () => 0, stagger: () => undefined } as Foe;
  }
  reset(): void { this.body.reset(); this.quiver.clear(); this.tow.end(); this.was = ''; }
  /** `live` : l'image défile ; sinon on se remet seulement dans le geste. */
  update(dt: number, tell: number, other: { x: number; y: number; z: number }, live: boolean): void {
    const { pose: p, o } = this, fresh = p.anim !== this.was; this.was = p.anim;
    this.body.update(dt, p, tell); this.foe.position.set(p.x, p.y, p.z);
    if (live && fresh && o.hero === 'ilse' && p.anim === 'skill') this.tow.begin(HAUL.windup + tell);
    if (live && fresh && o.hero === 'sifa') {
      if (p.anim === 'loose') this.quiver.loose(p, p.draw || this.power);
      else if (p.anim === 'skill') { const half = (BOW.volleyCount - 1) / 2; for (let n = 0; n < BOW.volleyCount; n++) this.quiver.loose(p, BOW.volleyDraw, (n - half) * BOW.volleyStep); }
    }
    this.power = p.draw;
    if (live) { this.quiver.update(dt, other); this.tow.update(dt, p, other); }
  }
  dispose(): void { this.quiver.dispose(); this.tow.dispose(); this.body.dispose(); }
}

export class Replay {
  on = false;
  private cast: [Actor, Actor] | null = null; private reel: Reel | null = null; private t = 0; private want: number | null = null; private playing = false; private speed = 0; private seat = 0; private next = 0; /** Le coup vers lequel on vient de sauter. */ private goal = -1;
  private readonly spot = newPose(); /** On vient de sauter ailleurs : la place assise se tourne vers les duellistes, d'un coup, jamais en glissant. */ private aim = false; private readonly mid = new THREE.Vector3(); private readonly sat = new THREE.Vector3();
  constructor(private readonly ctx: Ctx, private readonly photo: FreeCam, private readonly film: Film, private readonly hooks: { cast(): [Cast, Cast]; /** Le bilan revient. */ closed(): void; opened(): void }) {}

  readonly actions: ReplayActions = {
    open: () => this.open(), close: () => { if (this.on) { this.stop(); this.hooks.closed(); } },
    rounds: () => this.film.reels.map((r) => ({ round: r.round, won: r.won, span: r.span, blows: r.blows })),
    pick: (i) => { const r = this.film.reels[i]; if (this.on && r) { this.reel = r; this.playing = this.aim = true; this.want = 0; this.goal = -1; } },
    state: () => this.state(),
    play: (on) => { if (on && this.reel && this.t >= this.reel.span - 0.05) this.want = 0; this.playing = on; },
    pace: () => { this.speed = (this.speed + 1) % REPLAY.speeds.length; },
    seek: (t) => { this.want = this.clamp(t); this.goal = -1; },
    jump: (way) => this.jump(way),
    seat: () => { this.seat = (this.seat + 1) % SEATS.length; this.photo.view(this.sit()); },
    drag: (x, y) => { if (this.on) this.photo.drag(x, y); },
  };
  private clamp(t: number): number { return Math.min(this.reel?.span ?? 0, Math.max(0, t)); }
  private open(): void {
    const { reels } = this.film; if (this.on || !reels.length) return;
    this.on = true; const [a, b] = this.hooks.cast(); this.cast = [new Actor(this.ctx, a, 2_000_000), new Actor(this.ctx, b, 2_000_001)];
    // La dernière manche d'abord : c'est elle que l'on vient de jouer.
    this.reel = reels.at(-1)!; this.t = 0; this.want = 0; this.playing = this.aim = true; this.speed = this.seat = 0; this.goal = -1;
    this.mid.copy(MID); this.photo.start(this.sit()); this.hooks.opened();
  }
  /** Rend la caméra et les corps, sans rien afficher. */
  stop(): void { if (!this.on) return; this.on = false; this.photo.stop(); for (const a of this.cast ?? []) a.dispose(); this.cast = this.reel = null; this.playing = false; }

  private state(): FilmState {
    const { reel, cast } = this, t = this.want ?? this.t; if (!reel || !cast) return { at: 0, t: 0, span: 0, playing: false, pace: 1, blow: null, life: [0, 0] };
    const blow = reel.blows.filter((b) => b.t <= t + 1e-3 && t - b.t < REPLAY.tell).at(-1) ?? null, life = (a: Actor): number => Math.max(0, a.pose.hp / Math.max(1, a.pose.maxHp));
    return { at: this.film.reels.indexOf(reel), t, span: reel.span, playing: this.playing, pace: REPLAY.speeds[this.speed]!, blow, life: [life(cast[0]), life(cast[1])] };
  }
  /** Au coup précédent ou suivant, avec un peu d'avance pour le voir venir. */
  private jump(way: 1 | -1): void {
    const { reel } = this; if (!reel) return;
    // Avant d'arriver au coup visé, c'est de lui que l'on part ; après, de l'instant affiché.
    const t = Math.max(this.want ?? this.t, this.goal), b = way > 0 ? reel.blows.find((x) => x.t > t + 1e-3) : reel.blows.filter((x) => x.t < t - 1e-3).at(-1);
    if (way > 0 && !b) return;
    this.goal = b?.t ?? -1;
    this.want = this.clamp((b?.t ?? 0) - REPLAY.lead); this.playing = this.aim = true;
  }

  update(real: number): void {
    const { reel, cast } = this; if (!this.on || !reel || !cast) return;
    if (this.want !== null) { this.place(this.want); this.want = null; return; }
    if (!this.playing || real <= 0) return;
    const dt = Math.min(real * REPLAY.speeds[this.speed]!, reel.span - this.t); this.t += dt;
    this.pose(dt, true);
    for (; this.next < reel.blows.length && reel.blows[this.next]!.t <= this.t; this.next++) this.strike(reel.blows[this.next]!);
    if (this.t >= reel.span - 1e-4) this.playing = false;
  }
  private pose(dt: number, live: boolean): void {
    const [a, b] = this.cast!, tell = this.reel!.read(this.t, a.pose, b.pose); copyPose(this.spot, a.pose);
    a.update(dt, 0, b.pose, live); b.update(dt, tell, this.spot, live);
    this.mid.set((a.pose.x + b.pose.x) / 2, MID.y, (a.pose.z + b.pose.z) / 2);
  }
  /** Se tourne vers les duellistes ; trop près d'eux, on passe en face. */
  private sit(): CamView { const [x, y, z] = SEATS[this.seat]!, k = Math.hypot(this.mid.x - x, this.mid.z - z) < CLOSE ? -1 : 1, v = viewOf([x * k, y, z * k], this.mid); this.sat.copy(v.at); return v; }
  /** Le joueur qui a quitté sa place garde sa vue. */
  private face(): void { if (this.ctx.camera.position.distanceTo(this.sat) < 0.01) this.photo.view(this.sit()); }
  /** Se remet au milieu d'un geste : on le rejoue vite, sans un bruit, depuis un peu avant. */
  private place(t: number): void {
    for (const a of this.cast!) a.reset();
    const step = 1 / 30; for (this.t = Math.max(0, t - REPLAY.warm); this.t < t - 1e-6; this.t = Math.min(t, this.t + step)) this.pose(step, false);
    this.pose(0, false); if (this.aim) { this.aim = false; this.face(); }
    const i = this.reel!.blows.findIndex((b) => b.t > t); this.next = i < 0 ? this.reel!.blows.length : i;
  }
  private strike(b: FilmBlow): void {
    if (b.result === 'dodged') return;
    const [me, him] = this.cast!, to = b.mine ? him : me, from = b.mine ? me : him, x = from.pose.x - to.pose.x, z = from.pose.z - to.pose.z, l = Math.max(0.1, Math.hypot(x, z));
    const point = new THREE.Vector3(to.pose.x + x / l * 0.3, to.pose.y + 1.2, to.pose.z + z / l * 0.3), push = new THREE.Vector3(b.push[0], 0, b.push[1]), heading = to.pose.yaw + Math.PI, { bus } = this.ctx;
    if (b.result !== 'hit') { bus.emit('world:clang', { point, surface: 'metal' }); to.body.recoil(push, heading, b.result === 'parried' ? 0.8 : 1.8, 0); return; }
    to.body.recoil(push, heading, Math.min(6.5, 2.6 + b.damage * 0.11), b.kind === 'thrust' || b.kind === 'arrow' ? 0 : b.dir === 'left' ? -1 : b.dir === 'right' ? 1 : 0);
    if (b.damage > 0) bus.emit('replay:hit', { foe: to.foe, amount: b.damage, point, push, dir: b.dir, kind: b.kind, crit: false, killed: false, source: 'arsenal' });
  }
}
