/** Mode photo : la pause fige le lieu, la caméra quitte le héros et se promène autour de lui.
 * Elle ne penche jamais, ne change pas de focale et ne bouge que si le joueur le demande. */
import * as THREE from 'three';
import { canon, controls } from '../core/controls';
import type { CamView, Ctx } from '../core/types';

/** Distances en mètres, vitesses en m/s et en rad/s. `drag` : radians par pixel de souris glissée. */
export const PHOTO = { reach: 14, above: 7, floor: 0.3, skin: 0.35, speed: 2.4, fast: 2.6, turn: 1.3, drag: 0.0032, tilt: 1.45 } as const;
const DIRS: Readonly<Record<string, readonly [number, number, number]>> = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0] };
const LIFT: Readonly<Record<string, number>> = { KeyE: 1, KeyQ: -1 };
const TURN: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const two = (n: number): string => String(n).padStart(2, '0');
/** Nom de fichier sans caractère interdit sous Windows. */
export const photoName = (d: Date): string => `dernier-fourneau-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}h${two(d.getMinutes())}m${two(d.getSeconds())}.png`;

export class PhotoCam {
  on = false;
  /** Sans place donnée, on part des yeux du héros, et les flèches tournent la vue. */ private home: CamView | null = null;
  private readonly held = new Set<string>();
  private readonly from = { at: new THREE.Vector3(), turn: new THREE.Euler(), fov: 0 };
  /** Bras, arme et voiles tenus par la caméra : ils n'ont rien à faire sur la photo tant qu'on ne les demande pas. */
  private hidden: THREE.Object3D[] = [];
  private stick = [0, 0, 0, 0, 0];

  constructor(private readonly ctx: Ctx) {
    window.addEventListener('keydown', (e) => { if (this.on && !e.ctrlKey && !e.metaKey && !e.altKey) this.held.add(e.code); });
    window.addEventListener('keyup', (e) => { this.held.delete(e.code); });
    window.addEventListener('blur', () => this.held.clear());
  }

  start(view: CamView | null = null): void {
    if (this.on) return;
    const cam = this.ctx.camera;
    this.on = true; this.held.clear(); this.stick.fill(0);
    this.from.at.copy(cam.position); this.from.turn.copy(cam.rotation); this.from.fov = cam.fov;
    this.hidden = cam.children.filter((o) => o.visible && !(o as THREE.Light).isLight);
    this.arms(false); this.home = view; this.reset();
  }
  view(v: CamView): void { if (this.on) { this.home = v; this.reset(); } }
  /** Rend la caméra telle qu'elle était : le combat reprend exactement où il s'est arrêté. */
  stop(): void {
    if (!this.on) return;
    const cam = this.ctx.camera;
    this.arms(true); this.hidden = []; this.held.clear(); this.on = false;
    cam.position.copy(this.from.at); cam.rotation.copy(this.from.turn); cam.fov = this.from.fov; cam.updateProjectionMatrix();
  }
  reset(): void { const cam = this.ctx.camera, { home } = this; if (home) { cam.position.copy(home.at); cam.rotation.set(home.pitch, home.yaw, 0); return; } cam.position.copy(this.from.at); cam.rotation.set(this.from.turn.x, this.from.turn.y, 0); }
  arms(show: boolean): void { for (const o of this.hidden) o.visible = show; }
  /** Glissé de souris, en pixels : la vue suit la main. */
  drag(x: number, y: number): void { this.turn(-x * PHOTO.drag, -y * PHOTO.drag); }
  /** Manette : stick gauche, stick droit (−1 à 1, bas positif) et montée. Vrai si la caméra s'en sert. */
  sticks(mx: number, my: number, lx: number, ly: number, rise: number): boolean { if (this.on) this.stick = [mx, my, lx, ly, rise]; return this.on; }

  update(dt: number): void {
    if (!this.on || dt <= 0) return;
    const cam = this.ctx.camera, { keys } = this.ctx.settings; let x = this.stick[0]!, z = -this.stick[1]!, y = this.stick[4]!, yaw = -this.stick[2]!, pitch = -this.stick[3]!, fast = false;
    for (const code of this.held) {
      const c = canon(keys, code), d = DIRS[c]; if (d) { x += d[0]; z += d[2]; } else y += LIFT[code] ?? 0;
      if (c === 'ShiftLeft') fast = true;
      const t = controls.device === 'manette' || this.home ? undefined : TURN[code]; if (t) { yaw += t[0]; pitch += t[1]; }
    }
    if (yaw || pitch) this.turn(yaw * PHOTO.turn * dt, pitch * PHOTO.turn * dt);
    const l = Math.hypot(x, y, z); if (l < 1e-3) return;
    const step = PHOTO.speed * (fast ? PHOTO.fast : 1) * dt / Math.max(1, l), s = Math.sin(cam.rotation.y), c = Math.cos(cam.rotation.y), p = cam.position;
    p.x += (x * c - z * s) * step; p.z += (-x * s - z * c) * step; p.y += y * step;
    this.keep();
  }
  private turn(yaw: number, pitch: number): void { const r = this.ctx.camera.rotation; r.set(Math.max(-PHOTO.tilt, Math.min(PHOTO.tilt, r.x + pitch)), r.y + yaw, 0); }
  /** Près du héros, hors des murs, au-dessus du sol. */
  private keep(): void {
    const p = this.ctx.camera.position, o = this.home?.around ?? this.from.at, level = this.ctx.level(), d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d > PHOTO.reach) { p.x = o.x + (p.x - o.x) * PHOTO.reach / d; p.z = o.z + (p.z - o.z) * PHOTO.reach / d; }
    level.resolve(p, PHOTO.skin);
    p.y = Math.max(level.heightAt(p.x, p.z) + PHOTO.floor, Math.min(o.y + PHOTO.above, p.y));
  }
}

/** Écrit l'image affichée dans un fichier. À appeler juste après un rendu : le navigateur vide ensuite la surface. */
export function savePicture(canvas: HTMLCanvasElement, name = photoName(new Date())): Promise<boolean> {
  return new Promise((done) => {
    try {
      canvas.toBlob((b) => {
        if (!b) { done(false); return; }
        const url = URL.createObjectURL(b), a = document.createElement('a');
        a.href = url; a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000); done(true);
      }, 'image/png');
    } catch (e) { console.warn('[photo] image impossible', e); done(false); }
  });
}
