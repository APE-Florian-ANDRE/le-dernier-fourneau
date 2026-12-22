/** DOM réduit au strict nécessaire pour faire tourner les écrans et le HUD hors navigateur. */
export type Fn = (e: unknown) => void;
export class El {
  static active: El | null = null;
  parent: El | null = null; kids: (El | string)[] = []; attrs = new Map<string, string>(); on = new Map<string, Fn[]>(); scrollTop = 0;
  style: Record<string, unknown> = { setProperty: () => undefined };
  constructor(readonly tag: string) {}
  get classes(): string[] { return (this.attrs.get('class') ?? '').split(' ').filter(Boolean); }
  classList = { add: (c: string) => this.classList.toggle(c, true), remove: (c: string) => this.classList.toggle(c, false),
    toggle: (c: string, on: boolean) => { this.attrs.set('class', [...this.classes.filter((x) => x !== c), ...(on ? [c] : [])].join(' ')); } };
  dataset = new Proxy({} as Record<string, string>, { get: (_, k) => this.attrs.get(`data-${String(k)}`), set: (_, k, v) => { this.attrs.set(`data-${String(k)}`, String(v)); return true; } });
  get hidden(): boolean { return this.attrs.has('hidden'); }
  set hidden(v: boolean) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  set className(v: string) { this.attrs.set('class', v); }
  setAttribute(k: string, v: string): void { this.attrs.set(k, String(v)); }
  getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string): void { this.attrs.delete(k); }
  append(...l: (El | string)[]): void { for (const c of l) { if (c instanceof El) c.parent = this; this.kids.push(c); } }
  replaceChildren(...l: (El | string)[]): void { for (const c of this.kids) if (c instanceof El) c.parent = null; this.kids = []; this.append(...l); }
  get firstElementChild(): El | null { return this.kids.find((k): k is El => k instanceof El) ?? null; }
  get textContent(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
  set textContent(t: string) { this.replaceChildren(t); }
  get offsetParent(): El | null { return this.hidden ? null : this.parent ? this.parent.offsetParent : this; }
  addEventListener(k: string, f: Fn): void { this.on.set(k, [...(this.on.get(k) ?? []), f]); }
  focus(): void { El.active = this; for (const f of this.on.get('focus') ?? []) f({}); }
  blur(): void { El.active = null; }
  click(): void { for (const f of this.on.get('click') ?? []) f({ target: this }); }
  scrollIntoView(): void { /* rien */ }
  getAnimations(): [] { return []; }
  animate(): void { /* rien */ }
  all(): El[] { return this.kids.flatMap((k) => (k instanceof El ? [k, ...k.all()] : [])); }
  private is(s: string): boolean {
    const tag = /^[a-z0-9]+/.exec(s)?.[0];
    return (!tag || tag === this.tag) && [...s.matchAll(/\.([\w-]+)/g)].every((m) => this.classes.includes(m[1]!)) && [...s.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every((m) => (m[2] === undefined ? this.attrs.has(m[1]!) : this.attrs.get(m[1]!) === m[2]));
  }
  querySelectorAll(sel: string): El[] {
    const [last, ...up] = sel.split(' ').reverse();
    return this.all().filter((e) => { if (!e.is(last!)) return false; let p = e.parent; for (const s of up) { while (p && !p.is(s)) p = p.parent; if (!p) return false; p = p.parent; } return true; });
  }
  querySelector(sel: string): El | null { return this.querySelectorAll(sel)[0] ?? null; }
}

export const fakeDocument = () => ({
  body: new El('body'), getElementById: () => null, get activeElement() { return El.active; },
  createElement: (t: string) => { const e = new El(t); return t === 'template' ? Object.assign(e, { content: { firstElementChild: new El('svg') } }) : e; },
});
