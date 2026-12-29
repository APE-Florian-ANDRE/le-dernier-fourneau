/** Clavier et souris → intentions. Le verrouillage du pointeur est géré par le jeu. */
import { ACTIONS, canon, controls, type Keys } from '../core/controls';
import { MouseTrail } from './direction';

/** Touches d'origine : `canon` y ramène celles que le joueur a choisies. */
const KEYS = new Set([...ACTIONS.filter((a) => a.id !== 'vague' && a.id !== 'journal').map((a) => a.code), 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Certains navigateurs envoient un saut aberrant à la prise du pointeur. */
const SPIKE = 500;

export class PlayerInput {
  readonly trail = new MouseTrail();
  attack = false;
  guard = false;
  lookX = 0;
  lookY = 0;
  private enabled = false;
  /** Bouton qui tient la garde, -1 si aucun : le relâcher suffit, même si les boutons ont été intervertis entre-temps. */
  private guardButton = -1;
  /** Touches physiquement enfoncées, suivies même commandes coupées : la marche reprend sans nouvel appui. */
  private readonly down = new Set<string>();
  private pressed = { attack: false, thrust: false, guard: false, space: false, jump: false, use: false, inspect: false, /** Un ordre quelconque, hors marche et regard. */ order: false };
  private readonly ac = new AbortController();

  constructor(dom: HTMLElement, private readonly swapped: () => boolean, private readonly keys: () => Keys = () => ({})) {
    const o = { signal: this.ac.signal };
    window.addEventListener('keydown', (e) => {
      // Aucun raccourci avec Ctrl ou Cmd : ils appartiennent au navigateur.
      const code = canon(this.keys(), e.code);
      if (!KEYS.has(code) || e.ctrlKey || e.metaKey) return;
      if (this.enabled) e.preventDefault();
      if (e.repeat || this.down.has(e.code)) return;
      this.down.add(e.code);
      if (!this.enabled) return;
      if (code === 'KeyR') { this.pressed.inspect = true; return; }
      if (['Space', 'KeyC', 'KeyE', 'KeyF'].includes(code)) this.pressed.order = true;
      if (code === 'Space') this.pressed.space = true;
      else if (code === 'KeyC') this.pressed.jump = true;
      else if (code === 'KeyE') this.pressed.use = true;
      else if (code === 'KeyF') this.pressed.thrust = true;
    }, o);
    window.addEventListener('keyup', (e) => {
      // macOS tait le relâchement d'une lettre tant que Cmd est tenue : on oublie tout plutôt que de laisser une touche collée.
      if (e.code === 'MetaLeft' || e.code === 'MetaRight' || e.key === 'Meta') this.down.clear();
      else this.down.delete(e.code);
    }, o);
    window.addEventListener('blur', () => this.clear(), o);
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || Math.abs(e.movementX) > SPIKE || Math.abs(e.movementY) > SPIKE) return;
      this.lookX += e.movementX; this.lookY += e.movementY;
      this.trail.push(performance.now(), e.movementX, e.movementY);
    }, o);
    window.addEventListener('mousedown', (e) => {
      if (this.enabled && e.button <= 2) this.pressed.order = true;
      if (e.button === 1) { if (this.enabled) { e.preventDefault(); this.pressed.thrust = true; } return; }
      if (e.button !== 0 && e.button !== 2) return;
      if ((e.button === 0) !== this.swapped()) { if (this.enabled) this.attack = this.pressed.attack = true; }
      else { this.guard = true; this.guardButton = e.button; if (this.enabled) this.pressed.guard = true; }
    }, o);
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      if (e.button === this.guardButton) { this.guard = false; this.guardButton = -1; } else this.attack = false;
    }, o);
    dom.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    window.addEventListener('contextmenu', (e) => {
      if (this.enabled) e.preventDefault();
      // Le menu du système avale le relâchement du bouton.
      else if (!e.defaultPrevented) { this.guard = false; this.guardButton = -1; }
    }, o);
  }
  /** Coupe ou rend les commandes. Ce qui est tenu reste tenu, sauf l'attaque : elle demande un nouveau clic. */
  setEnabled(on: boolean): void { if (on !== this.enabled) { this.enabled = on; this.forget(); } }
  /** Oublie tout, y compris ce qui est tenu. */
  clear(): void { this.down.clear(); this.guard = false; this.guardButton = -1; this.forget(); }
  /** L'arme sort : le coup demande un nouveau clic, la marche et le regard continuent. */
  arm(): void { const { lookX, lookY } = this; this.forget(); this.lookX = lookX; this.lookY = lookY; }
  private forget(): void {
    this.attack = false; this.lookX = this.lookY = 0; this.trail.clear();
    const p = this.pressed;
    p.attack = p.thrust = p.guard = p.space = p.jump = p.use = p.inspect = p.order = false;
  }
  /** Lit et consomme un appui. */
  take(k: keyof PlayerInput['pressed']): boolean { const v = this.pressed[k]; this.pressed[k] = false; return v; }
  /** Une touche tenue vaut `a` ou `b`, touches d'origine. */
  private has(a: string, b: string): number { for (const c of this.down) { const k = canon(this.keys(), c); if (k === a || k === b) return 1; } return 0; }
  private static mix(keys: number, stick: number): number { return Math.max(-1, Math.min(1, keys + stick)); }
  /** `code` désigne la touche physique : KeyW est Z sur un clavier AZERTY, KeyA est Q. */
  get strafe(): number { return PlayerInput.mix(this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft'), controls.move.x); }
  get forward(): number { return PlayerInput.mix(this.has('KeyW', 'ArrowUp') - this.has('KeyS', 'ArrowDown'), controls.move.y); }
  /** Stick à moitié poussé : on marche plus lentement. Au clavier, toujours 1. */
  get pace(): number { const l = Math.hypot(controls.move.x, controls.move.y); return l > 0 && l < 1 ? Math.max(0.35, l) : 1; }
  get run(): boolean { return this.has('ShiftLeft', 'ShiftLeft') === 1; }
  /** Pas légers, hors combat. */
  get soft(): boolean { return this.has('KeyX', 'KeyX') === 1; }
  dispose(): void { this.clear(); this.ac.abort(); }
}
