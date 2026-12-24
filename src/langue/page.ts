/** Applique la traduction à la page : ce qui s'y trouve, puis tout ce qui s'y écrit. Le reste du jeu n'en sait rien. */
import type { Translator } from './translate';

const ATTRS = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
type Trace = { from: string; to: string };

export class PageLanguage {
  private readonly texts = new Map<Text, Trace>();
  private readonly attrs = new Map<Element, Map<string, Trace>>();
  private watch: MutationObserver | null = null;

  constructor(private readonly root: HTMLElement, private readonly tr: Translator) {}

  start(): void {
    if (this.watch) return;
    // Les changements sont traduits avant l'image suivante : le français n'apparaît pas.
    this.watch = new MutationObserver((l) => {
      for (const m of l) {
        if (m.type === 'attributes') this.attr(m.target as Element, m.attributeName!);
        else if (m.type === 'characterData') this.node(m.target);
        else { for (const n of m.addedNodes) this.node(n); if (m.removedNodes.length && this.texts.size > 3000) this.forget(); }
      }
    });
    this.node(this.root);
    this.watch.observe(this.root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  /** Rend le français, là où rien n'a changé depuis. */
  stop(): void {
    this.watch?.disconnect(); this.watch = null;
    for (const [n, t] of this.texts) if (n.data === t.to) n.data = t.from;
    for (const [e, l] of this.attrs) for (const [k, t] of l) if (e.getAttribute(k) === t.to) e.setAttribute(k, t.from);
    this.texts.clear(); this.attrs.clear();
  }

  private node(n: Node): void {
    if (n.nodeType === 3) {
      const t = n as Text, s = t.data; if (this.texts.get(t)?.to === s || t.parentElement?.closest('[lang="en"]:not(html), [translate="no"]')) return;
      const to = this.tr.text(s); if (to !== s) { this.texts.set(t, { from: s, to }); t.data = to; }
      return;
    }
    if (n.nodeType !== 1 || SKIP.has((n as Element).tagName)) return;
    for (const k of ATTRS) if ((n as Element).hasAttribute(k)) this.attr(n as Element, k);
    for (const c of n.childNodes) this.node(c);
  }
  private attr(e: Element, k: string): void {
    const s = e.getAttribute(k); if (!s || this.attrs.get(e)?.get(k)?.to === s) return;
    const to = this.tr.text(s); if (to === s) return;
    let l = this.attrs.get(e); if (!l) this.attrs.set(e, l = new Map());
    l.set(k, { from: s, to }); e.setAttribute(k, to);
  }
  /** Les écrans refermés ne se gardent pas en mémoire. */
  private forget(): void {
    for (const n of this.texts.keys()) if (!n.isConnected) this.texts.delete(n);
    for (const e of this.attrs.keys()) if (!e.isConnected) this.attrs.delete(e);
  }
}
