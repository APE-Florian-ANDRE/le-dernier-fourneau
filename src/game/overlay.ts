/** Ce que le jeu affiche lui-même : fondu entre les lieux, invite de reprise, annonce brève, panne. */
const CSS = `
.jeu-voile{position:fixed;inset:0;background:#0b0807;opacity:0;pointer-events:none;transition:opacity .7s ease;z-index:1}
.jeu-voile.on{opacity:1;transition-duration:.25s}
.jeu-invite{position:fixed;inset:0;display:grid;place-items:center;border:0;padding:0;background:rgba(11,8,7,.55);color:#f3e6d3;font:600 22px/1.4 Georgia,'Times New Roman',serif;cursor:pointer;z-index:60}
.jeu-invite small{display:block;margin-top:8px;font-size:15px;font-weight:400;opacity:.75;text-align:center}
.jeu-invite[hidden]{display:none}
.jeu-annonce{position:fixed;left:0;right:0;top:30%;text-align:center;color:#ffd9a0;font:700 46px/1.1 Georgia,'Times New Roman',serif;text-shadow:0 2px 18px rgba(0,0,0,.8);opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease;pointer-events:none;z-index:40}
.jeu-annonce p{margin:10px 0 0;font-size:19px;font-weight:400;color:#f3e6d3}
.jeu-annonce.on{opacity:1;transform:none}
.jeu-panne{position:fixed;inset:0;display:grid;place-content:center;gap:12px;padding:24px;background:#0b0807;color:#f3e6d3;font:18px/1.5 Georgia,'Times New Roman',serif;text-align:center;z-index:100}
.jeu-panne button{justify-self:center;padding:10px 22px;font:inherit;color:#0b0807;background:#ffb45c;border:0;cursor:pointer}
@media (prefers-reduced-motion:reduce){.jeu-voile,.jeu-annonce{transition:none}}
`;
const div = (cls: string): HTMLDivElement => { const d = document.createElement('div'); d.className = cls; return d; };

export class Overlay {
  private readonly veil = div('jeu-voile');
  private readonly note = div('jeu-annonce');
  private readonly title = document.createTextNode('');
  private readonly line = document.createElement('p');
  private readonly ask = document.createElement('button');
  private noteLeft = 0;

  constructor(app: HTMLElement, onAsk: () => void) {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    this.note.setAttribute('role', 'status');
    this.note.append(this.title, this.line);
    this.ask.type = 'button'; this.ask.className = 'jeu-invite'; this.ask.hidden = true;
    const t = document.createElement('span'); t.textContent = 'Cliquez pour reprendre';
    const sm = document.createElement('small'); sm.textContent = 'La souris dirige le regard ; Échap la libère.';
    t.append(sm); this.ask.append(t);
    this.ask.addEventListener('click', onAsk);
    app.append(this.veil);
    document.body.append(this.note, this.ask);
  }
  fade(on: boolean): void { this.veil.classList.toggle('on', on); }
  prompt(on: boolean): void { if (this.ask.hidden === on) this.ask.hidden = !on; }
  announce(title: string, line: string, seconds: number): void {
    this.title.data = title; this.line.textContent = line; this.noteLeft = seconds; this.note.classList.add('on');
  }
  hush(): void { this.noteLeft = 0; this.note.classList.remove('on'); }
  update(dt: number): void { if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.hush(); }
}

/** `retry` : propose aussi de recommencer sans quitter la page. */
export function showFailure(message: string, error: unknown, retry?: () => void): void {
  console.error('[jeu]', message, error);
  const p = div('jeu-panne'); p.setAttribute('role', 'alert');
  const t = document.createElement('p'); t.textContent = message;
  const button = (label: string, fn: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); p.append(b); return b; };
  p.append(t);
  const again = retry && button('Réessayer', () => { p.remove(); retry(); });
  button('Recharger la page', () => location.reload());
  // Le style de la surcouche n'existe pas encore si la panne survient au démarrage.
  p.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;gap:12px;background:#0b0807;color:#f3e6d3;font:18px/1.5 Georgia,serif;text-align:center;z-index:100';
  document.body.append(p);
  again?.focus();
}
