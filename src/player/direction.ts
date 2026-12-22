/** Tampon glissant des mouvements de souris et choix de la direction. Pur : ni DOM ni WebGL. */
import type { Dir } from '../core/types';

const SIZE = 128;
export const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** y positif vers le bas, comme `MouseEvent.movementY`. Null sous le seuil. */
export function directionOf(dx: number, dy: number, threshold: number): Dir | null {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax * ax + ay * ay < threshold * threshold) return null;
  if (ax >= ay) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export class MouseTrail {
  private readonly t = new Float64Array(SIZE).fill(-Infinity);
  private readonly x = new Float32Array(SIZE);
  private readonly y = new Float32Array(SIZE);
  private head = 0;

  push(ms: number, dx: number, dy: number): void {
    this.t[this.head] = ms; this.x[this.head] = dx; this.y[this.head] = dy;
    this.head = (this.head + 1) % SIZE;
  }
  direction(now: number, windowMs: number, threshold: number): Dir | null {
    let dx = 0, dy = 0;
    for (let n = 1; n <= SIZE; n++) {
      const i = (this.head - n + SIZE) % SIZE;
      if (now - this.t[i] > windowMs) break;
      dx += this.x[i]; dy += this.y[i];
    }
    return directionOf(dx, dy, threshold);
  }
  clear(): void { this.t.fill(-Infinity); }
}

/** Sans mouvement de souris : gauche et droite alternent. */
export function fallbackDirection(last: Dir): Dir { return last === 'left' ? 'right' : 'left'; }
