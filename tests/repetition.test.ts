/** Répétition de l'interface : tout est montré quelques images, puis retiré, même si la page ne dessine pas. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { El, fakeDocument } from './fauxdom';

let frames: (() => void)[] = [];
beforeEach(() => {
  frames = []; vi.useFakeTimers();
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true, addEventListener: () => undefined }), addEventListener: () => undefined });
  vi.stubGlobal('document', fakeDocument());
  Object.assign(El.prototype, { remove(this: El) { const q = this.parent; q?.replaceChildren(...q.kids.filter((k) => k !== this)); } });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const start = async (): Promise<{ root: El; done: () => boolean; p: Promise<void> }> => {
  const { rehearse } = await import('../src/ui/rehearse');
  const root = new El('div'); let over = false;
  const p = rehearse(root as unknown as HTMLElement, [new El('div') as unknown as HTMLElement]).then(() => { over = true; });
  return { root, done: () => over, p };
};

it('reste plusieurs images à l’écran, puis disparaît', async () => {
  const { root, done, p } = await start();
  expect(root.querySelector('.rehearse')).not.toBeNull();
  frames.shift()!(); await Promise.resolve(); expect(done()).toBe(false);
  while (frames.length) frames.shift()!();
  await p; expect(root.querySelector('.rehearse')).toBeNull();
});

it('n’attend pas une page cachée', async () => {
  const { root, p } = await start();
  await vi.advanceTimersByTimeAsync(2000); await p;
  expect(root.querySelector('.rehearse')).toBeNull();
});
