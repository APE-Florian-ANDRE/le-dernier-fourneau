/** Page « Touches et manette » des réglages. */
import { ACTIONS, bindable, codeOf, keyName, learn, rebind, type ActionId } from '../core/controls';
import type { ScreenEnv } from './data';
import { h, key } from './dom';
import { padCommands } from './names';

export const padList = (): HTMLElement => h('dl', { class: 'cmds pad-cmds' }, ...padCommands().map((c) => h('div', null, h('dt', null, ...c.keys.map(key)), h('dd', null, c.what))));

export class KeyTable {
  private readonly rows = ACTIONS.map((a) => {
    const id = `touche-${a.id}`, cap = h('kbd', null), b = h('button', { class: 'bind', type: 'button', 'aria-describedby': id, onclick: () => this.ask(a.id) }, cap);
    return { a, cap, b, el: h('div', { class: 'opt' }, h('span', { id }, a.what), b) };
  });
  private readonly note = h('p', { class: 'bind-note', role: 'status' });
  private waiting: ActionId | null = null;
  readonly el: HTMLElement;
  constructor(private readonly env: ScreenEnv) {
    this.el = h('div', null, h('h2', null, 'Touches'), ...this.rows.map((r) => r.el), this.note,
      h('button', { class: 'ink', type: 'button', onclick: () => { this.stop(); env.actions.applySettings({ keys: {} }); this.say('Les touches d’origine sont revenues.'); this.paint(); } }, 'Touches d’origine'));
    this.paint();
    this.say('Choisissez une ligne, puis appuyez sur la nouvelle touche.');
  }
  private say(t: string): void { this.note.textContent = t; }
  paint(): void {
    for (const r of this.rows) {
      const on = r.a.id === this.waiting, name = keyName(codeOf(this.env.ctx.settings.keys, r.a.id));
      r.cap.textContent = on ? 'Appuyez…' : name; r.b.classList.toggle('on', on); r.b.setAttribute('aria-label', on ? `${r.a.what} : appuyez sur une touche` : `${r.a.what} : ${name}`);
    }
  }
  private ask(id: ActionId): void {
    if (this.waiting === id) { this.stop(); return; }
    this.stop(); this.waiting = id; this.say('Échap pour garder l’ancienne.'); this.paint();
    window.addEventListener('keydown', this.take, true); window.addEventListener('mousedown', this.away, true);
  }
  /** Cesse d'écouter le clavier. À appeler aussi quand l'écran se ferme. */
  stop(): void {
    window.removeEventListener('keydown', this.take, true); window.removeEventListener('mousedown', this.away, true);
    if (this.waiting) { this.waiting = null; this.paint(); }
  }
  private readonly away = (): void => { if (!this.el.isConnected) this.stop(); };
  private readonly take = (e: KeyboardEvent): void => {
    if (!this.el.isConnected) { this.stop(); return; }
    // La manette passe aussi par des événements clavier : elle navigue, elle ne choisit pas de touche.
    if (!e.isTrusted) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || !this.waiting) return;
    const id = this.waiting, { settings } = this.env.ctx, code = e.code === 'ShiftRight' ? 'ShiftLeft' : e.code;
    if (code === 'Escape') { this.stop(); this.say('Rien n’a changé.'); return; }
    if (!bindable(code)) { this.say('Cette touche est réservée. Essayez-en une autre.'); return; }
    learn(e.code, e.key);
    const other = ACTIONS.find((a) => a.id !== id && codeOf(settings.keys, a.id) === code), old = codeOf(settings.keys, id);
    this.env.actions.applySettings({ keys: rebind(settings.keys, id, code) });
    this.stop();
    this.say(other ? `« ${other.what} » passe sur ${keyName(old)}.` : 'C’est noté.');
  };
}
