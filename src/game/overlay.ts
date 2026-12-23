/** Ce que le jeu affiche lui-même : fondu entre les lieux, invite de reprise, annonce brève, panne. */
/* Style : src/ui/styles/overlay.css. */
const div = (cls: string): HTMLDivElement => { const d = document.createElement('div'); d.className = cls; return d; };

export class Overlay {
  private readonly veil = div('jeu-voile');
  private readonly note = div('jeu-annonce');
  private readonly title = document.createTextNode('');
  private readonly line = document.createElement('p');
  private readonly ask = document.createElement('button');
  private noteLeft = 0;

  constructor(app: HTMLElement, onAsk: () => void) {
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
  // La panne peut venir du chargement du style lui-même.
  p.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;gap:12px;background:#0b0807;color:#f3e6d3;font:18px/1.5 Georgia,serif;text-align:center;z-index:100';
  document.body.append(p);
  again?.focus();
}
