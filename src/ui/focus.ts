/** Navigation clavier des écrans : flèches spatiales, Tab en boucle. */
const SELECTOR = 'button:not([disabled]):not([tabindex="-1"]),textarea,input:not([disabled]),[tabindex="0"]';
export const focusables = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(SELECTOR)].filter((e) => e.offsetParent !== null);

/** Un champ de texte a le focus. */
export const typing = (): boolean => { const e = document.activeElement; return e?.tagName === 'TEXTAREA' || e instanceof HTMLInputElement && (e.type === 'text' || e.type === 'url') && !e.readOnly; };

export function cycle(root: HTMLElement, back: boolean): void {
  const l = focusables(root);
  if (!l.length) return;
  const i = l.indexOf(document.activeElement as HTMLElement);
  l[i < 0 ? 0 : (i + (back ? -1 : 1) + l.length) % l.length]!.focus();
}

export function moveFocus(root: HTMLElement, code: string): boolean {
  const l = focusables(root), cur = document.activeElement as HTMLElement | null;
  if (!l.length) return false;
  if (!cur || !l.includes(cur)) { l[0]!.focus(); return true; }
  const horizontal = code === 'ArrowLeft' || code === 'ArrowRight';
  if (horizontal && cur instanceof HTMLInputElement && cur.type === 'range') return false;
  const sign = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1;
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, score = Infinity;
  for (const e of l) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const along = (horizontal ? dx : dy) * sign, off = Math.abs(horizontal ? dy : dx);
    if (along < 4) continue;
    // À gauche et à droite on reste sur la même ligne.
    if (horizontal && off > Math.max(a.height, b.height) * 0.75) continue;
    const s = along + off * (horizontal ? 2 : 0.35);
    if (s < score) { score = s; best = e; }
  }
  if (!best) return false;
  best.focus();
  best.scrollIntoView({ block: 'nearest' });
  return true;
}
