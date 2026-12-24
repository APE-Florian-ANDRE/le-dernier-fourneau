/** Manette. En jeu, elle joue les mêmes commandes que le clavier et la souris : mêmes coûts, mêmes délais, même choix de direction.
 * Elle ne vise jamais à la place du joueur et ne tourne la caméra que si le stick droit est poussé. */
import { codeOf, controls, PAD, straight, type ActionId } from '../core/controls';
import type { Ctx } from '../core/types';
import { MOVE } from '../player/tuning';

/** Zones mortes ; vitesse du regard en rad/s, stick à fond ; part verticale ; courbe : fin au centre, vif au bord. */
const STICK = { dead: 0.17, full: 0.96, look: 3.3, rise: 0.75, curve: 1.8 };
/** Seuils d'appui et de relâchement des gâchettes : deux valeurs, pour ne pas trembler. */
const PRESS = 0.4, RELEASE = 0.25;
/** Menus : attente avant la répétition, puis cadence. */
const REPEAT = { first: 0.38, next: 0.13 };
const HELD: readonly ActionId[] = ['courir'], TAPPED: readonly ActionId[] = ['esquive', 'saut', 'action', 'estoc', 'arme', 'vague', 'journal'];
const L3 = 10;

export interface PadHost {
  readonly ctx: Ctx; playing(): boolean; pause(): void; /** L'appareil en main vient de changer. */ switched(): void;
  /** Mode photo : prend les sticks et les gâchettes ; vrai s'il s'en sert. */ fly?(mx: number, my: number, lx: number, ly: number, rise: number): boolean;
}
/** Zone morte ronde, puis étirée : le stick part de zéro, sans saut. */
export function shape(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y); if (!(l > STICK.dead)) return [0, 0];
  const k = Math.min(1, (l - STICK.dead) / (STICK.full - STICK.dead)) / l;
  return [x * k, y * k];
}

export class Pad {
  private readonly was: boolean[] = []; private readonly now: boolean[] = [];
  /** Ce qui est tenu en jeu : à relâcher quoi qu'il arrive. */ private readonly held = new Map<string, () => void>();
  private index = -1; private sprint = false; private playing = false;
  private nav = ''; private navIn = 0;

  constructor(private readonly host: PadHost, private readonly read: () => readonly (Gamepad | null)[] = () => navigator.getGamepads?.() ?? []) {
    const { bus, settings } = host.ctx, keyboard = (e: Event): void => { if (e.isTrusted) this.use('clavier'); };
    // Un frôlement de souris ne reprend pas la main : il faut un clic ou une touche.
    window.addEventListener('keydown', keyboard, true); window.addEventListener('mousedown', keyboard, true);
    window.addEventListener('gamepaddisconnected', (e) => {
      if ((e as GamepadEvent).gamepad?.index !== this.index) return;
      const active = controls.device === 'manette'; this.drop(); this.index = -1; if (active) { host.pause(); this.use('clavier'); }
    });
    const on = (): boolean => settings.rumble && controls.device === 'manette';
    bus.on('hitstop', (e) => { if (on()) this.rumble(Math.min(140, e.ms * 1.4), 0.15, 0.45); });
    bus.on('player:hurt', (e) => { if (on()) this.rumble(e.result === 'hit' ? 190 : 80, e.result === 'hit' ? 0.7 : 0.2, 0.35); });
  }

  private use(d: typeof controls.device): void {
    if (controls.device === d) return;
    controls.device = d; if (d === 'clavier') this.drop();
    this.host.switched();
  }
  private current(): Gamepad | null {
    let found: Gamepad | null = null;
    for (const g of this.read()) {
      if (!g?.connected) continue;
      // La dernière touchée l'emporte ; à défaut, celle déjà en main.
      if (g.buttons.some((b) => b.pressed) || Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > 0.5) { found = g; break; }
      if (!found || g.index === this.index) found = g;
    }
    return found;
  }

  /** Une fois par image, avant la simulation. `focused` : la fenêtre est devant. */
  poll(dt: number, focused = document.hasFocus()): void {
    const g = focused ? this.current() : null;
    if (!g) { this.drop(); this.was.fill(false); return; }
    if (g.index !== this.index) { this.drop(); this.was.length = 0; this.index = g.index; }
    const { was, now } = this;
    let touched = false;
    for (let i = 0; i < g.buttons.length; i++) { const v = Math.max(g.buttons[i]!.value, g.buttons[i]!.pressed ? 1 : 0); now[i] = v > (was[i] ? RELEASE : PRESS); if (now[i] && !was[i]) touched = true; }
    const [mx, my] = shape(g.axes[0] ?? 0, g.axes[1] ?? 0), [lx, ly] = shape(g.axes[2] ?? 0, g.axes[3] ?? 0);
    if (touched || mx || my || lx || ly) { controls.brand = /054c|playstation|dualshock|dualsense|wireless controller/i.test(g.id) ? 'playstation' : 'xbox'; this.use('manette'); }
    if (controls.device !== 'manette') { this.keep(); return; }
    const playing = this.host.playing();
    if (playing !== this.playing) { this.playing = playing; this.drop(); this.nav = ''; }
    if (playing) this.play(dt, mx, my, lx, ly); else if (this.host.fly?.(mx, my, lx, ly, (this.now[PAD.frapper!] ? 1 : 0) - (this.now[PAD.garder!] ? 1 : 0))) this.menu(dt, 0, 0, 0); else this.menu(dt, mx, my, ly);
    this.keep();
  }
  private keep(): void { for (let i = 0; i < this.now.length; i++) this.was[i] = this.now[i]!; }
  private hit(n: number): boolean { return !!this.now[n] && !this.was[n]; }

  /* ---------- en jeu ---------- */
  private play(dt: number, mx: number, my: number, lx: number, ly: number): void {
    const { settings } = this.host.ctx, swap = settings.swapMouse;
    const [sx, sy] = straight(mx, -my); controls.move.x = sx; controls.move.y = sy;
    if (lx || ly) {
      const l = Math.hypot(lx, ly), k = Math.pow(l, STICK.curve - 1) * STICK.look * settings.padLook * dt / (MOVE.lookScale * Math.max(0.05, settings.sensitivity));
      // Même chemin que la souris : le sens du stick donne le sens du coup et de la garde.
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: lx * k, movementY: ly * k * STICK.rise * (settings.padInvert ? -1 : 1) }));
    }
    this.mouse(PAD.garder!, swap ? 0 : 2); this.mouse(PAD.frapper!, swap ? 2 : 0);
    if (this.hit(L3)) this.sprint = !this.sprint;
    if (-my < 0.3) this.sprint = false;
    for (const id of HELD) this.hold(id, !!this.now[PAD[id]!] || this.sprint);
    for (const id of TAPPED) if (this.hit(PAD[id]!)) this.tap(codeOf(settings.keys, id));
    if (this.hit(PAD.pause!)) this.tap('Escape');
  }
  private mouse(n: number, button: number): void {
    const id = `souris${n}`;
    if (this.hit(n)) { window.dispatchEvent(new MouseEvent('mousedown', { button, cancelable: true })); this.held.set(id, () => window.dispatchEvent(new MouseEvent('mouseup', { button, cancelable: true }))); }
    else if (!this.now[n]) this.free(id);
  }
  private hold(id: ActionId, on: boolean): void {
    if (!on) { this.free(id); return; }
    if (this.held.has(id)) return;
    const code = codeOf(this.host.ctx.settings.keys, id); this.key('keydown', code); this.held.set(id, () => this.key('keyup', code));
  }
  private free(id: string): void { const f = this.held.get(id); if (f) { this.held.delete(id); f(); } }
  /** Relâche tout ce que la manette tenait. */
  private drop(): void { controls.move.x = controls.move.y = 0; this.sprint = false; for (const id of [...this.held.keys()]) this.free(id); }
  /** Appui bref : sans le relâchement, le héros garderait la touche enfoncée au retour en jeu. Vrai si un écran s'en est servi. */
  private tap(code: string): boolean { const used = this.key('keydown', code); this.key('keyup', code); return used; }
  private key(type: 'keydown' | 'keyup', code: string): boolean { return !window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })); }

  /* ---------- menus ---------- */
  private menu(dt: number, mx: number, my: number, ly: number): void {
    const { now } = this, far = Math.abs(mx) > Math.abs(my);
    const nav = now[12] || (!far && my < -0.55) ? 'ArrowUp' : now[13] || (!far && my > 0.55) ? 'ArrowDown' : now[14] || (far && mx < -0.55) ? 'ArrowLeft' : now[15] || (far && mx > 0.55) ? 'ArrowRight' : '';
    if (nav !== this.nav) { this.nav = nav; this.navIn = REPEAT.first; if (nav) this.move(nav); }
    else if (nav && (this.navIn -= dt) <= 0) { this.navIn = REPEAT.next; this.move(nav); }
    if (this.hit(PAD.valider!)) this.accept();
    else if (this.hit(PAD.retour!) || this.hit(PAD.pause!)) this.tap('Escape');
    if (ly) for (let e = document.activeElement?.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += ly * 900 * dt; break; }
  }
  private move(code: string): void {
    const e = document.activeElement;
    if ((code === 'ArrowLeft' || code === 'ArrowRight') && e instanceof HTMLInputElement && e.type === 'range') {
      if (code === 'ArrowLeft') e.stepDown(); else e.stepUp();
      e.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    this.tap(code);
  }
  private accept(): void {
    if (this.tap('Enter')) return;
    const e = document.activeElement;
    if (e instanceof HTMLButtonElement) e.click();
    // Rien n'est choisi : le premier appui montre où l'on est.
    else if (!(e instanceof HTMLInputElement)) this.tap('ArrowDown');
  }

  private rumble(ms: number, strong: number, weak: number): void {
    const g = this.read().find((x) => x?.index === this.index);
    try { void g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => undefined); } catch { /* moteur absent */ }
  }
}
