/** Clavier et souris → intentions. Le verrouillage du pointeur est géré par le jeu. */
import { MouseTrail } from './direction';

const KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'KeyE', 'KeyF', 'KeyC']);
/** Certains navigateurs envoient un saut aberrant à la prise du pointeur. */
const SPIKE = 500;

export class PlayerInput {
  readonly trail = new MouseTrail();
  attack = false;
  guard = false;
  lookX = 0;
  lookY = 0;
  private enabled = false;
  private readonly down = new Set<string>();
  private pressed = { attack: false, thrust: false, guard: false, space: false, jump: false, use: false };
  private readonly ac = new AbortController();

  constructor(dom: HTMLElement, private readonly swapped: () => boolean) {
    const o = { signal: this.ac.signal };
    window.addEventListener('keydown', (e) => {
      // Aucun raccourci avec Ctrl ou Cmd : ils appartiennent au navigateur.
      if (!this.enabled || !KEYS.has(e.code) || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (e.repeat || this.down.has(e.code)) return;
      this.down.add(e.code);
      if (e.code === 'Space') this.pressed.space = true;
      else if (e.code === 'KeyC') this.pressed.jump = true;
      else if (e.code === 'KeyE') this.pressed.use = true;
      else if (e.code === 'KeyF') this.pressed.thrust = true;
    }, o);
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); }, o);
    window.addEventListener('blur', () => this.clear(), o);
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || Math.abs(e.movementX) > SPIKE || Math.abs(e.movementY) > SPIKE) return;
      this.lookX += e.movementX; this.lookY += e.movementY;
      this.trail.push(performance.now(), e.movementX, e.movementY);
    }, o);
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 1) { e.preventDefault(); this.pressed.thrust = true; return; }
      if (e.button !== 0 && e.button !== 2) return;
      if ((e.button === 0) !== this.swapped()) { this.attack = true; this.pressed.attack = true; }
      else { this.guard = true; this.pressed.guard = true; }
    }, o);
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      if ((e.button === 0) !== this.swapped()) this.attack = false; else this.guard = false;
    }, o);
    dom.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    window.addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); }, o);
  }
  setEnabled(on: boolean): void { if (on !== this.enabled) { this.enabled = on; this.clear(); } }
  clear(): void {
    this.down.clear(); this.attack = this.guard = false; this.lookX = this.lookY = 0; this.trail.clear();
    const p = this.pressed;
    p.attack = p.thrust = p.guard = p.space = p.jump = p.use = false;
  }
  /** Lit et consomme un appui. */
  take(k: keyof PlayerInput['pressed']): boolean { const v = this.pressed[k]; this.pressed[k] = false; return v; }
  private has(a: string, b: string): number { return this.down.has(a) || this.down.has(b) ? 1 : 0; }
  /** `code` désigne la touche physique : KeyW est Z sur un clavier AZERTY, KeyA est Q. */
  get strafe(): number { return this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft'); }
  get forward(): number { return this.has('KeyW', 'ArrowUp') - this.has('KeyS', 'ArrowDown'); }
  get run(): boolean { return this.has('ShiftLeft', 'ShiftRight') === 1; }
  dispose(): void { this.clear(); this.ac.abort(); }
}
