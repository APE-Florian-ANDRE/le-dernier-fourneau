/** Habitants : ils suivent leur journée (routine.ts), saluent le héros, se tournent vers lui, parlent et remettent leur dû. Le soir, ils causent autour du feu. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import type { Ctx, FolkId, Interactable, ModelInstance, NpcClip } from '../../core/types';
import { neighbours } from './revival';
import { GATEWARD, HIDDEN, meetAt, stopAt, type Stop } from './routine';
import { straight, Walker, type Body, type Steer } from './walker';

const LABELS: Record<FolkId, string> = { maud: 'Parler à Maud, l’armurière', anselin: 'Ouvrir les coffres du père Anselin', lise: 'Consulter le tableau de guet de Lise', tobin: 'Écouter Tobin', odile: 'Parler à Odile, la boulangère', bremond: 'Parler au vieux Brémond' };
/** Loin de leur poste : ils ont toujours leurs clés et leur registre sur eux. */
const ABROAD: Partial<Record<FolkId, string>> = { anselin: 'Demander un coffre au père Anselin', lise: 'Demander le registre à Lise' };
const WAKE: Partial<Record<FolkId, string>> = { maud: 'Réveiller Maud', lise: 'Réveiller Lise' };
/** Vitesse du clip Walk de chacun (tools/blender/models/n_*.py). */
export const PACES: Readonly<Record<FolkId, number>> = { maud: 1.05, anselin: 0.7, lise: 1.15, tobin: 1.1, odile: 0.95, bremond: 0.7 };
/** Distances : il remarque le héros, lui parle, retourne à l'ouvrage, l'aura oublié et le saluera de nouveau. */
const NOTICE = 6.5, CHAT = 3.1, LEAVE = 8, FORGET = 24;
/** Un saut d'heure (retour de nuit, réglage) : chacun est déjà à sa place. */
const JUMP = 0.4;
/** Au-delà de ce temps de marche, il est gêné : on le pose à destination, hors de vue. */
const LOST = 80;
/** Heure d'un village dont personne ne donne l'heure. */
export const NOON = 9.5;
/** Heure où tous sont au feu, et cadence de qui s'y presse. */
const SHELTER = 20, HASTE = 1.7;
/** `left` : temps restant d'un geste unique, qui prime sur tout le reste. */
interface Npc { id: FolkId; m: ModelInstance; w: Walker; clip: NpcClip; near: boolean; met: boolean; left: number; /** Tours de parole. */ said: number; stop: Stop; there: boolean; late: number; spot: Interactable }
const eye = new THREE.Vector3();
export class Villagers {
  readonly group = new THREE.Group(); readonly interactables: Interactable[] = []; /** Obstacles mouvants. */ readonly bodies: Body[] = [];
  private all: Npc[] = []; private off: () => void; private hour: number; private rnd = mulberry32(904);
  /** Quelqu'un raconte : personne ne le coupe. */ private held = false;
  /** Causerie : qui parle, temps avant le suivant. */ private speaker: Npc | null = null; private pause = 1.5; private hum = 12;
  constructor(private ctx: Ctx, steer: Steer = straight) {
    this.group.userData.shared = true; this.hour = ctx.hour?.() ?? NOON;
    for (const id of ['maud', 'anselin', 'lise', 'tobin', ...neighbours(ctx.won?.() ?? 5)] as const) {
      const m = ctx.assets.spawn(`n_${id}`), stop = this.astray(id) ?? (ctx.meeting?.() === id ? meetAt(id) : null) ?? stopAt(id, this.hour), w = new Walker(m.root, PACES[id], 0.36, steer);
      const spot: Interactable = { id, label: LABELS[id], position: new THREE.Vector3(), radius: id === 'tobin' ? 2.2 : 2.6 };
      const n: Npc = { id, m, w, clip: 'Talk', near: false, met: false, left: 0, said: 0, stop, there: true, late: 0, spot }; this.settle(n);
      this.loop(n, this.rest(n), 0); m.mixer.update(this.all.length * 0.9); this.group.add(m.root); this.all.push(n); this.bodies.push(w); this.interactables.push(spot);
    }
    // « maud_2 » : la quête porte le nom de qui la donne.
    // À la veillée des noms, la parole ne tourne plus au hasard.
    const told = ctx.bus.on('village:tell', ({ who }) => { this.held = who !== null; const n = this.all.find((k) => k.id === who) ?? null; this.speaker = n?.there && n.stop.fire ? n : null; this.pause = 1.5; if (this.speaker) ctx.bus.emit('village:life', { what: 'murmure', who: this.speaker.id, at: this.speaker.w.at }); });
    // En dormant, elle tend la main contre le pilier.
    const tapped = ctx.bus.on('village:knock', (e) => { const n = e.own && this.all.find((k) => k.stop === GATEWARD); if (n) this.once(n, 'Give'); });
    const gave = ctx.bus.on('quest:claimed', (e) => { const n = this.all.find((k) => e.id.startsWith(`${k.id}_`)); if (n) this.once(n, 'Give'); });
    this.off = () => { told(); gave(); tapped(); };
  }
  /** Où est quelqu'un en ce moment. */
  where(id: FolkId): Walker { return this.all.find((n) => n.id === id)!.w; }
  private has(n: Npc, clip: NpcClip): number { return n.m.clips.find((c) => c.name === clip)?.duration ?? 0; }
  /** Un clip absent se rabat sur le repos. */
  private loop(n: Npc, clip: NpcClip, fade = 0.35): void {
    const c = this.has(n, clip) ? clip : 'Idle';
    if (c !== n.clip) { n.clip = c; n.m.play(c, { fade }); }
  }
  private once(n: Npc, clip: NpcClip): void {
    const d = this.has(n, clip); if (!d) return;
    n.left = d - 0.25; n.clip = clip; n.m.play(clip, { fade: 0.25, loop: false, restart: true });
  }
  private rest(n: Npc): NpcClip { return !n.there ? 'Walk' : n.stop.post ? 'Work' : n === this.speaker ? 'Talk' : 'Idle'; }
  /** À sa place, tout de suite. */
  private settle(n: Npc): void { n.w.put(n.stop.at[0], n.stop.at[1], n.stop.yaw); n.there = true; n.late = 0; this.tag(n); }
  private tag(n: Npc): void { n.spot.position.copy(n.w.at); n.spot.label = (n.there && n.stop.post ? null : ABROAD[n.id]) ?? LABELS[n.id]; if (n.stop === GATEWARD) n.spot.label = WAKE[n.id] ?? n.spot.label; if (HIDDEN.includes(n.stop)) n.spot.label = 'Appeler Tobin tout bas'; }
  /** Où il doit être : près du feu tant que les Sourds sont là, sauf qui tient la forge. */
  private astray(id: FolkId): Stop | null { const way = id === 'tobin' ? this.ctx.strayed?.() : null; return way != null ? HIDDEN[way] : null; }
  private due(id: FolkId, h: number): Stop { const gone = this.astray(id); if (gone) return gone; if (this.ctx.dreamer?.() === id) return GATEWARD; const a = this.ctx.alarm?.(); return a ? (a !== 'seul' && id === 'maud' ? stopAt(id, NOON) : stopAt(id, SHELTER)) : (this.ctx.meeting?.() === id ? meetAt(id) : null) ?? stopAt(id, h); }
  /** L'heure a tourné : qui doit partir se met en route. */
  private follow(): void {
    const h = this.ctx.hour?.() ?? NOON, d = Math.abs(h - this.hour), jump = Math.min(d, 24 - d) > JUMP; this.hour = h;
    for (const n of this.all) {
      const s = this.due(n.id, h); if (s === n.stop && !(jump && !n.there)) continue;
      n.stop = s; n.there = false; n.late = 0; if (n === this.speaker) this.speaker = null;
      // Il est parti avant l'aube : on ne le voit pas s'en aller.
      if (jump || HIDDEN.includes(s)) this.settle(n); else this.tag(n);
    }
  }
  /** À la veillée, chacun parle à son tour ; seul en chemin, Tobin fredonne. */
  private chatter(dt: number): void {
    if (this.ctx.alarm?.()) { this.speaker = null; return; }
    const { rnd, ctx } = this, round = this.all.filter((n) => n.there && n.stop.fire && n.left <= 0);
    if (!this.held && (this.pause -= dt) <= 0) {
      // La parole va à qui a le moins parlé.
      const was = this.speaker, wait = round.filter((n) => n !== was), least = Math.min(...wait.map((n) => n.said)), next = wait.filter((n) => n.said === least); this.speaker = round.length > 1 ? next[Math.floor(rnd() * next.length)]! : null; this.pause = 3.4 + rnd() * 3;
      if (this.speaker) this.speaker.said++;
      if (this.speaker) ctx.bus.emit('village:life', { what: was && rnd() < 0.18 ? 'rire' : 'murmure', who: this.speaker.id, at: this.speaker.w.at });
    }
    if ((this.hum -= dt) <= 0) {
      this.hum = 24 + rnd() * 30; const n = this.all[3]!; if (!n.stop.fire && !n.near && !HIDDEN.includes(n.stop)) ctx.bus.emit('village:life', { what: 'fredon', who: n.id, at: n.w.at });
    }
  }
  update(dt: number): void {
    this.ctx.camera.getWorldPosition(eye); this.follow(); const alarm = !!this.ctx.alarm?.(); this.chatter(dt);
    for (const n of this.all) {
      /** Il marche en dormant : rien ne l'arrête, il ne regarde personne. */ const numb = n.stop === GATEWARD;
      const { w } = n, p = w.at, dx = eye.x - p.x, dz = eye.z - p.z, d = Math.hypot(dx, dz), chat = d < (n.clip === 'Talk' && !n.stop.fire ? CHAT + 0.6 : CHAT);
      // Autour du feu, on ne se retourne que si le héros vient vraiment vous parler.
      const social = n.there && !!n.stop.fire; n.near = d < (n.near ? (social ? CHAT + 0.6 : LEAVE) : social ? CHAT : NOTICE); if (d > FORGET) n.met = false;
      if (n.left > 0) n.left -= dt;
      if (!n.there && n.left <= 0 && (!chat || alarm || numb)) {
        n.late += dt;
        if (n.late > LOST && d > 14) this.settle(n); else if (w.go(n.stop.at[0], n.stop.at[1], dt, this.bodies, alarm ? HASTE : numb ? 0.8 : 1)) n.there = true;
        this.loop(n, this.rest(n), 0.25); this.tag(n);
      } else if (numb) { w.pace = 0; w.face(n.stop.yaw, dt); if (n.left <= 0) this.loop(n, 'Idle'); } else {
        w.pace = 0; w.face(n.near ? Math.atan2(dx, dz) : n.there ? n.stop.yaw : w.yaw, dt);
        if (n.left <= 0 && n.near && !n.met) { n.met = true; if (!social || !this.all.some((k) => k !== n && k.left > 0)) this.once(n, 'Greet'); }
        if (n.left <= 0) this.loop(n, n.near && chat ? 'Talk' : n.near ? 'Idle' : this.rest(n));
      }
      if (d < 40) n.m.mixer.update(n.clip === 'Walk' ? dt * w.pace : dt);
    }
  }
  dispose(): void { this.off(); for (const n of this.all) n.m.mixer.stopAllAction(); }
}
