/** Petits outils DOM : construction d'éléments et écritures filtrées (rien n'est écrit si la valeur n'a pas changé). */
type Handler = (e: Event) => void;
type AttrValue = string | number | boolean | undefined | Handler;
export type Kid = Node | string | null | false | undefined;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, AttrValue> | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.slice(2), v);
    // L'attribut style est refusé par la politique de sécurité de la page ; la propriété, non.
    else if (k === 'style') el.style.cssText = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}

/** Balisage interne uniquement (icônes, titre) : jamais de texte venu des données. */
export function markup(html: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

export const key = (label: string): HTMLElement => h('kbd', null, label);

/** Grand bouton de menu : un intitulé, et ce qu'il fait. */
export const gate = (label: string, sub: string, fn: () => void): HTMLButtonElement =>
  h('button', { class: 'gate', type: 'button', onclick: fn }, h('span', { class: 'gate-l' }, label), h('span', { class: 'gate-s' }, sub));

export class TextCell {
  private last: string | number | null = null;
  constructor(readonly el: HTMLElement) {}
  set(v: string | number): void {
    if (v === this.last) return;
    this.last = v;
    this.el.textContent = String(v);
  }
}

/** Jauge : écrit scaleX ou scaleY par pas de 1/400. */
export class ScaleCell {
  private last = -1;
  constructor(readonly el: HTMLElement, private axis: 'X' | 'Y' = 'X') {}
  set(k: number): void {
    const q = Math.round(Math.min(1, Math.max(0, k)) * 400);
    if (q === this.last) return;
    this.last = q;
    this.el.style.transform = `scale${this.axis}(${q / 400})`;
  }
}

export class OpacityCell {
  private last = -1;
  constructor(readonly el: HTMLElement) {}
  set(k: number): void {
    const q = Math.round(Math.min(1, Math.max(0, k)) * 50);
    if (q === this.last) return;
    this.last = q;
    this.el.style.opacity = String(q / 50);
  }
}

export class FlagCell {
  private last: boolean | null = null;
  constructor(private el: HTMLElement, private cls: string) {}
  set(on: boolean): void {
    if (on === this.last) return;
    this.last = on;
    this.el.classList.toggle(this.cls, on);
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = (): boolean => reduced.matches;

/** Animation ponctuelle (transform et opacity seulement). En mouvement réduit, seule l'opacité est jouée. */
export function burst(el: HTMLElement, frames: Keyframe[], ms: number, easing = 'cubic-bezier(.15,.8,.3,1)'): void {
  const f = reduced.matches ? frames.map((k) => ({ opacity: k.opacity ?? 1 })) : frames;
  for (const a of el.getAnimations()) a.cancel();
  el.animate(f, { duration: ms, easing });
}

export const clock = (s: number): string => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)} min ${String(t % 60).padStart(2, '0')}`;
};
const nf = new Intl.NumberFormat('fr-FR');
export const num = (n: number): string => nf.format(Math.round(n));
