/** Bords d'écran en DOM : voile directionnel au coup reçu, battement à PV bas. Seules opacity et transform changent. */
import type { FxKit } from './kit';

const VEILS = 3;
/** Le battement commence sous cette part de PV. */
const LOW = 0.32;
const div = (css: string): HTMLDivElement => { const d = document.createElement('div'); d.style.cssText = `position:absolute;opacity:0;will-change:opacity,transform;${css}`; return d; };

export class ScreenEdges {
  private readonly root: HTMLDivElement | null = null;
  private readonly veils: { el: HTMLDivElement; left: number; span: number; power: number; x: number; z: number; shown: number }[] = [];
  private pulse: HTMLDivElement | null = null;
  private head = 0; private beat = 0; private low = 0; private shown = 0;

  constructor(private readonly kit: FxKit) {
    if (typeof document === 'undefined') return;
    const root = this.root = document.createElement('div');
    root.id = 'fx-edges'; root.setAttribute('aria-hidden', 'true');
    root.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;contain:strict';
    for (let i = 0; i < VEILS; i++) {
      // Carré centré plus grand que la diagonale : il peut tourner sans découvrir les coins.
      const el = div('left:50%;top:50%;width:120vmax;height:120vmax;margin:-60vmax 0 0 -60vmax;'
        + 'background:radial-gradient(58% 34% at 50% 15%,rgba(120,4,2,.92),rgba(110,6,3,.55) 45%,rgba(90,4,2,0) 100%)');
      root.append(el); this.veils.push({ el, left: 0, span: 1, power: 0, x: 0, z: 0, shown: 0 });
    }
    this.pulse = div('inset:0;background:radial-gradient(ellipse 72% 72% at 50% 50%,rgba(60,0,0,0) 52%,rgba(92,4,3,.62) 86%,rgba(48,0,0,.9) 100%)');
    root.append(this.pulse);
    // Avant l'interface dans le document : le HUD reste toujours lisible par-dessus.
    const ui = document.getElementById('ui');
    if (ui?.parentNode) ui.parentNode.insertBefore(root, ui); else document.body.append(root);
  }

  /** `power` de 0 à 1 ; la source est gardée en coordonnées du monde, le voile suit donc le regard. */
  hurt(x: number, z: number, power: number): void {
    if (!this.veils.length) return;
    const v = this.veils[this.head]; this.head = (this.head + 1) % VEILS;
    v.x = x; v.z = z; v.power = power; v.left = v.span = 0.55 + power * 0.6;
  }
  update(dt: number): void {
    if (!this.root) return;
    const k = this.kit, p = k.ctx.player();
    for (const v of this.veils) {
      if (v.left <= 0) { if (v.shown > 0) { v.el.style.opacity = '0'; v.shown = 0; } continue; }
      v.left -= dt;
      const t = Math.max(0, v.left / v.span), o = v.power * t * t * (3 - 2 * t);
      const dx = v.x - p.position.x, dz = v.z - p.position.z;
      const ahead = dx * k.forward.x + dz * k.forward.z, side = dx * k.right.x + dz * k.right.z;
      v.el.style.transform = `rotate(${Math.atan2(side, ahead).toFixed(3)}rad)`;
      v.el.style.opacity = o.toFixed(3); v.shown = o;
    }
    const ratio = p.hp / Math.max(1, k.ctx.stats().maxHp), goal = p.alive && ratio < LOW ? 1 - ratio / LOW : 0;
    this.low += (goal - this.low) * Math.min(1, dt * 4);
    if (this.low < 0.01 && this.shown === 0) { this.beat = 0; return; }
    // Deux coups rapprochés puis un silence ; le rythme monte quand la vie baisse.
    this.beat = (this.beat + dt * (0.95 + this.low * 0.75)) % 1;
    const b = Math.exp(-(((this.beat - 0.1) / 0.06) ** 2)) + 0.65 * Math.exp(-(((this.beat - 0.32) / 0.075) ** 2));
    const o = this.low < 0.01 ? 0 : Math.min(1, (0.3 + this.low * 0.3) * Math.min(1, this.low * 5) + b * (0.16 + this.low * 0.2));
    if (this.pulse) { this.pulse.style.opacity = o.toFixed(3); this.shown = o; }
  }
  clear(): void {
    for (const v of this.veils) { v.left = 0; v.shown = 0; v.el.style.opacity = '0'; }
    this.low = this.shown = this.beat = 0;
    if (this.pulse) this.pulse.style.opacity = '0';
  }
  dispose(): void { this.root?.remove(); }
}
