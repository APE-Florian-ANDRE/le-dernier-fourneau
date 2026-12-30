/** Le voyage à pied : quel lieu préparer ou rendre, quelles herses lever, et l'instant où l'on change de lieu. */
import { across, GALLERY, inGallery, isNight, mouthOf, PASSAGES, passagesOf, sideOf, type Passage } from '../core/route';
import type { Ctx, DoorId, Interactable, Level, LevelId, NightPlace, NightSpec } from '../core/types';
import { NIGHTS } from '../foes/nights';
import { SITE } from './ouvrages';

/** Ce que le voyage demande à Places, dont le rang est supérieur. */
export interface TrekPlaces {
  readonly id: LevelId | null; readonly spareId: LevelId | null;
  current(): Level; readiness(id: LevelId): string; approach(id: LevelId): Promise<void>; drop(id: LevelId): void; cross(id: LevelId): Level;
}
export interface TrekHost {
  readonly ctx: Ctx; readonly places: TrekPlaces;
  /** Le lieu vient de changer sous les pas du héros. `leave` d'abord, `enter` ensuite, dans la même image. */
  leaving(): void; entered(from: LevelId, to: LevelId): void;
}

/** Secondes : avant de préparer le chemin depuis le village, devant une porte pour qu'elle se prépare, devant une herse avant d'en dire la raison, entre deux essais manqués. */
const WAIT = { settle: 4, linger: 1, frozen: 3, retry: 5 } as const;
/** Mètres. `near`, `far` : du portail, où l'on garde le village, où l'on y renonce. `door` : portée d'une porte qui se prépare. `clear` : jamais de lieu rendu si le héros est plus près de sa galerie. */
const DIST = { near: 22, far: 28, door: 12, clear: 9, pit: 8, pitFar: 13 } as const;

export class Trek {
  /** On se bat ici : rien ne se prépare ailleurs, rien ne s'en va. */ held = false;
  /** On s'est battu depuis le dernier passage au village. */ fought = false; /** La dernière nuit commencée. */ last: NightSpec | null = null;
  private chosen: NightSpec | null = null;
  /** On rentre : plus de but, même s'il reste des nuits à tenir. */ private homing = false;
  private here: LevelId | null = null; private since = 0; private away = false; /** Près de l'escalier de la Fosse. */ private below = false;
  private lingering: NightPlace | null = null; private stay = 0;
  private frozen = 0; private told: DoorId | null = null; private toldFailed = false;
  /** Lieu qui n'a pas pu être préparé, et temps avant de réessayer. */ private failed: LevelId | null = null; private retry = 0;
  constructor(private readonly host: TrekHost) {}

  /** La nuit vers laquelle on marche. Sans choix : la première qui n'est pas tenue. */
  get goal(): NightSpec | null { return this.chosen ?? (this.homing ? null : NIGHTS[this.won] ?? null); }
  private get won(): number { return this.host.ctx.won?.() ?? 0; }
  aim(s: NightSpec | null): void { this.chosen = s; this.homing = s === null; }
  /** La nuit qui se joue dans cette arène, si l'on y allume le feu maintenant. */
  specAt(p: NightPlace): NightSpec | null {
    const { goal, won } = this; if (goal?.place === p) return goal;
    // En expédition, aucun autre feu ne s'allume.
    if (goal?.leg) return null;
    const open = NIGHTS.filter((n) => n.place === p && n.index <= won + 1); return open.find((n) => n.index === won + 1) ?? open.at(-1) ?? null;
  }
  /** Nuit tenue : celle qui suit, si elle se joue ailleurs. Au même endroit, le jour y est levé : il faut en sortir d'abord. */
  after(n: NightSpec): NightSpec | null { const next = NIGHTS.find((k) => k.index === n.index + 1); return next && next.place !== n.place ? next : null; }

  /** Arrivée derrière un écran : on repart de zéro. */
  reset(): void { this.here = null; this.settle(); }
  private settle(): void { this.since = 0; this.lingering = null; this.stay = 0; this.calm(); }

  step(dt: number): void {
    const { host } = this, { places } = host, id = places.id; if (!id || !passagesOf(id).length) return;
    const at = host.ctx.player().position;
    if (id !== this.here) { this.here = id; this.settle(); if (id === 'village') { this.chosen = null; this.homing = false; } }
    this.since += dt; if (this.retry > 0) this.retry -= dt;
    const want = this.held ? null : this.wanted(id, at.x, at.z, dt);
    if (want) this.prepare(want, at.x, at.z);
    this.gates(id, at.x, at.z, dt);
    this.fire(places.current());
    this.pass(id, at.x, at.z);
  }

  /** Le lieu à garder prêt en plus de celui-ci. */
  private wanted(id: LevelId, x: number, z: number, dt: number): LevelId | null {
    if (id === 'village') {
      if (this.since < WAIT.settle) return null;
      // Vers l'escalier de la Fosse, c'est elle qui se prépare : sa porte s'ouvrira sans attente.
      const pit = this.host.places.current().interactables.find((i) => i.id === 'arene')?.position;
      this.below = !!pit && Math.hypot(x - pit.x, z - pit.z) < (this.below ? DIST.pitFar : DIST.pit);
      return this.below ? 'arene' : 'chemin';
    }
    if (id !== 'chemin') return 'chemin';
    const { portail } = PASSAGES, d = Math.hypot(x - portail.at[0], z - portail.at[1]);
    this.away = d > (this.away ? DIST.near : DIST.far);
    if (!this.away) return 'village';
    const near = passagesOf('chemin').find((p) => { const [mx, mz] = mouthOf(p, 'chemin'); return isNight(p.b) && this.open(p) && Math.hypot(x - mx, z - mz) < DIST.door; })?.b as NightPlace | undefined;
    if (near !== (this.lingering ?? undefined)) { this.lingering = near ?? null; this.stay = 0; } else if (near) this.stay += dt;
    if (near && this.stay >= WAIT.linger) return near;
    const { goal } = this; return goal?.place ?? 'village';
  }
  /** Cette porte mène à un lieu dont une nuit au moins est ouverte. */
  private open(p: Passage): boolean { return [p.a, p.b].every((id) => !isNight(id) || id === this.host.places.id || this.specAt(id) !== null); }

  private prepare(id: LevelId, x: number, z: number): void {
    const { places } = this.host, state = places.readiness(id), old = places.spareId;
    if (state !== 'absent' && old === id) { places.approach(id).catch(() => undefined); return; }
    if (this.failed === id && this.retry > 0) return;
    // Le lieu d'à côté ne s'en va pas tant qu'on est dans sa galerie, ou tout près.
    if (old && old !== id) { const p = passagesOf(places.id!).find((k) => across(k, places.id!) === old); if (p) { const [mx, mz] = mouthOf(p, places.id!); if (inGallery(p, x, z) || Math.hypot(x - mx, z - mz) < DIST.clear) return; } }
    places.approach(id).then(() => { if (this.failed === id) this.failed = null; }, (e: unknown) => { console.warn(`[jeu] lieu indisponible : ${id}`, e); this.failed = id; this.retry = WAIT.retry; });
  }

  /** Une herse est levée quand le lieu d'après est prêt. Jamais baissée sur le héros. */
  private gates(id: LevelId, x: number, z: number, dt: number): void {
    const { ctx, places } = this.host, level = places.current(); let stuck: Passage | null = null;
    for (const p of passagesOf(id)) {
      const ready = this.open(p) && places.readiness(across(p, id)) === 'pret', [mx, mz] = mouthOf(p, id);
      const inside = inGallery(p, x, z), under = inside && Math.abs(x - p.at[0]) < GALLERY.gate + 0.9;
      if (ready || !under) this.shut(level, p, !ready, Math.hypot(x - p.at[0], z - p.at[1]) < 20);
      if (!ready && this.open(p) && (inside || Math.hypot(x - mx, z - mz) < 2.5)) stuck = p;
    }
    if (!stuck) { this.calm(); return; }
    if ((this.frozen += dt) < WAIT.frozen) return;
    const failed = this.failed === across(stuck, id);
    if (this.told === stuck.id && this.toldFailed === failed) return;
    this.told = stuck.id; this.toldFailed = failed; ctx.bus.emit('place:wait', { door: stuck.id, on: true, failed });
  }
  private calm(): void { this.frozen = 0; if (!this.told) return; const door = this.told; this.told = null; this.host.ctx.bus.emit('place:wait', { door, on: false, failed: false }); }
  private readonly down = new Map<string, boolean>();
  private shut(level: Level, p: Passage, on: boolean, heard: boolean): void {
    const key = `${level.id}:${p.id}`, was = this.down.get(key); level.seal?.(p.id, on);
    if (was === on) return; this.down.set(key, on);
    if (was !== undefined && heard) { const at = level.spawn.position.clone().set(p.at[0], p.floor + 1.5, p.at[1]); this.host.ctx.bus.emit('place:gate', { at, shut: on }); }
  }

  /** Le feu ne s'allume que de nuit : après l'aube, il faut être ressorti. */
  private fire(level: Level): void {
    if (!isNight(level.id)) return;
    const feu = level.interactables.find((i: Interactable) => i.id === 'feu'); if (feu) feu.hidden = this.dawned || !this.specAt(level.id);
    // Le bois qui attend un ouvrage : rien à y faire en expédition, ni au défi du jour.
    const yard = level.interactables.find((i: Interactable) => i.id === SITE), works = this.host.ctx.works?.(); if (yard) yard.hidden = !works || works[level.id] !== undefined || !!this.goal?.leg;
  }
  /** Le jour est levé sur l'arène où l'on est. */ dawned = false;

  private pass(id: LevelId, x: number, z: number): void {
    const { host } = this, { places, ctx } = host;
    for (const p of passagesOf(id)) {
      if (!inGallery(p, x, z)) continue;
      const to = across(p, id), side = sideOf(p, x, z) * (p.a === id ? 1 : -1);
      if (side < GALLERY.slack || !this.open(p) || places.readiness(to) !== 'pret') continue;
      host.leaving();
      const left = places.current(), level = places.cross(to);
      // Hors de vue, l'arène quittée se remet en ordre.
      left.rule?.stop(); left.vigil?.stop();
      level.seal?.(p.id, false); this.down.set(`${to}:${p.id}`, false);
      // Le jour ne se lève et ne tombe que hors de vue.
      if (isNight(to)) { level.setWatch?.(0); level.setDawn(0); }
      this.dawned = false; ctx.bus.emit('place:cross', { from: id, to });
      host.entered(id, to); return;
    }
  }
}
