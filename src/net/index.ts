/** Le lien vers l'adversaire, par Internet. Rien ne remonte en exception : tout se lit dans `state` et dans les messages. */
import { DUEL, type DuelLink, type NetState, type ToClient, type ToServer } from '../core/duel';
import { MAX_RATE, parse, readToClient, readToServer } from './verify';

/** Délai d'une ouverture, puis du tout premier accueil par un serveur d'Internet : un hébergement gratuit s'endort et met près d'une minute à
 * se réveiller. Essais de retour, ping (millisecondes). */
const OPEN = 8000, WAKE = 75_000, RETRY = [300, 700, 1500, 2500], PING = 1000;
/** Fermetures décidées par le serveur : inutile d'insister. */
const REFUSED: ReadonlySet<number> = new Set([1002, 1003, 1007, 1008, 1009, 1013, 4001]);
/** À rejouer après une coupure, tant que le serveur n'y a pas répondu. */
const OWED: ReadonlySet<string> = new Set(['pret', 'tombe', 'revanche']);
const LASTING: ReadonlySet<string> = new Set(['salon', 'attente', 'face', 'manche', 'fin_manche', 'fin', 'revanche']);

const PRIVATE = /^(127|10)\.\d+\.\d+\.\d+$|^192\.168\.\d+\.\d+$|^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$|^169\.254\.\d+\.\d+$|^\[(::1|f[cd][0-9a-f]{2}:.*|fe[89ab][0-9a-f]:.*)\]$/;
/** Adresse admise, ou null : wss:// partout, ws:// seulement chez soi. */
export const safeUrl = (url: string): string | null => {
  let u: URL; try { u = new URL(url.trim()); } catch { return null; }
  const h = u.hostname, home = h === 'localhost' || h.endsWith('.localhost') || PRIVATE.test(h);
  if (u.username || u.password || !(u.protocol === 'wss:' || (u.protocol === 'ws:' && home))) return null;
  u.hash = ''; return u.href;
};

class Link implements DuelLink {
  state: NetState = 'connexion'; ping = 0;
  private ws: WebSocket | null = null;
  private hello: Extract<ToServer, { k: 'bonjour' }> | null = null;
  private back: string | null = null;
  private known = false; /** Vrai du retour jusqu'à « retour » ou « absent » : le serveur rejoue ses derniers messages. */ private replay = false;
  /** État à retrouver après la coupure. */ private was: NetState = 'accueil';
  private cutAt = 0; private tries = 0; private heard = 0; private ticked = 0; private openedAt = 0;
  private nextPose = 0; private credit: number = MAX_RATE; private creditAt = 0;
  private pinged = 0; private seen: string[] = [];
  /** Demande de salon sans réponse encore. */ private wish: ToServer | null = null;
  /** Départ annoncé : tout ce qui précède le pong de cette heure appartient au duel quitté. */ private mute: number | null = null;
  private readonly owed = new Map<string, ToServer>();
  private readonly ears = new Set<(m: ToClient) => void>(); private readonly watchers = new Set<(s: NetState) => void>();
  private timer: ReturnType<typeof setInterval> | null = null; private retry: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly url: string | null, private readonly patience: number) {
    // Après le retour de createLink : l'appelant a eu le temps de s'abonner.
    this.retry = setTimeout(() => { if (this.url) { this.timer = setInterval(() => this.tick(), PING / 2); this.open(); } else this.end(); }, 0);
  }

  on(fn: (m: ToClient) => void): () => void { this.ears.add(fn); return () => { this.ears.delete(fn); }; }
  onState(fn: (s: NetState) => void): () => void { this.watchers.add(fn); return () => { this.watchers.delete(fn); }; }
  /** Le lien vit de ses propres minuteries : une image sautée ne coupe pas la connexion. */
  update(_dt: number): void { /* rien */ }
  close(): void { if (this.state === 'ferme') return; if (this.known) this.write({ k: 'quitter' }); this.end(); }

  send(m: ToServer): void {
    if (this.state === 'ferme') return;
    if (m.k === 'pose') {
      const now = performance.now();
      if (this.state !== 'duel' || now < this.nextPose - 4) return;
      this.nextPose = Math.max(this.nextPose + 1000 / DUEL.rate, now);
      // Une ligne engorgée n'a que faire de vieilles positions.
      if ((this.ws?.bufferedAmount ?? 0) < 4096) this.write(m);
      return;
    }
    if (m.k === 'bonjour') { this.hello = { ...m }; if (this.ws?.readyState === 1) this.greet(); return; }
    if (OWED.has(m.k)) this.owed.set(m.k, m);
    if (m.k === 'quitter' || m.k === 'creer' || m.k === 'chercher' || m.k === 'rejoindre') {
      this.wish = m.k === 'quitter' ? null : m; this.owed.clear();
      if (this.state === 'coupe') this.was = 'accueil';
      else if (this.known && (m.k === 'quitter' || this.state !== 'accueil')) { this.leave(); this.go('accueil'); }
      if (m.k === 'quitter') return;
    }
    // Hors ligne, les coups et verdicts sont perdus, comme l'instant qui les portait.
    if (this.known) this.write(m);
  }

  private write(m: ToServer): void {
    const ws = this.ws; if (ws?.readyState !== 1) return;
    const now = performance.now(); this.credit = Math.min(MAX_RATE, this.credit + (now - this.creditAt) * MAX_RATE / 1000); this.creditAt = now;
    // Les poses laissent toujours de la place au reste.
    if (this.credit < (m.k === 'pose' ? 20 : 1)) return;
    const good = readToServer(m); if (!good) return;
    this.credit--;
    try { ws.send(JSON.stringify(good)); } catch { this.cut(ws); }
  }
  private leave(): void {
    this.seen.length = 0; this.write({ k: 'quitter' });
    this.mute = performance.now(); this.write({ k: 'ping', t: this.mute });
  }
  private greet(): void { if (this.hello) this.write(this.back ? { ...this.hello, back: this.back } : this.hello); }

  private open(): void {
    this.retry = null; this.heard = this.openedAt = this.ticked = performance.now();
    let ws: WebSocket; try { ws = new WebSocket(this.url!); } catch { this.end(); return; }
    this.ws = ws;
    ws.onopen = () => { if (this.ws === ws) this.greet(); };
    ws.onmessage = (e: MessageEvent) => { if (this.ws === ws) this.read(e.data); };
    // D'ordinaire onclose suit ; Node l'oublie quand la connexion est refusée.
    ws.onerror = () => { setTimeout(() => this.cut(ws), 100); };
    ws.onclose = (e: CloseEvent) => { if (this.ws === ws) { if (REFUSED.has(e.code)) this.end(); else this.cut(ws); } };
  }

  private read(raw: unknown): void {
    this.heard = performance.now();
    const m = readToClient(parse(raw)); if (!m) return;
    if (this.mute !== null) {
      if (m.k === 'pong' && m.t >= this.mute) this.mute = null; else if (m.k !== 'bienvenue' && m.k !== 'faute') return;
    }
    if (m.k === 'pong') { const rtt = Math.max(0, this.heard - m.t); if (rtt < 6e4) this.ping = this.ping ? this.ping * 0.7 + rtt * 0.3 : rtt; return; }
    if (m.k === 'bienvenue') { this.welcome(m); return; }
    if (LASTING.has(m.k)) {
      const key = raw as string;
      if (this.replay && this.seen.includes(key)) return;
      if (m.k === 'manche' || m.k === 'salon' || m.k === 'attente') this.seen = this.seen.filter((k) => m.k === 'manche' && k.startsWith('{"k":"face"'));
      this.seen.push(key); if (this.seen.length > 8) this.seen.shift();
    }
    if (m.k === 'retour' || m.k === 'absent') this.replay = false;
    if (m.k === 'manche' || m.k === 'fin_manche' || m.k === 'fin') this.owed.clear();
    if (m.k === 'salon' || m.k === 'attente' || m.k === 'face' || m.k === 'faute') this.wish = null;
    if (m.k === 'salon') this.go('salon'); else if (m.k === 'attente') this.go('recherche'); else if (m.k === 'face') this.go('duel');
    else if (m.k === 'faute' && (m.why === 'salon_inconnu' || m.why === 'salon_plein')) this.go('accueil');
    else if (m.k === 'retour' && this.state !== 'duel') return;
    this.tell(m);
    if (m.k === 'faute' && (m.why === 'version' || m.why === 'serveur_plein')) this.end();
  }
  private welcome(m: Extract<ToClient, { k: 'bienvenue' }>): void {
    const again = this.state === 'coupe', same = this.back === m.back;
    // Le serveur ne nous connaît plus : le duel est perdu.
    if (again && !same && this.was !== 'accueil') { this.end(); return; }
    this.back = m.back; this.known = true; this.tries = 0; this.replay = again && same;
    if (again) this.go(this.was); else if (this.state === 'connexion') this.go('accueil');
    this.tell(m);
    if (again && same && this.was === 'accueil') this.leave();
    if (this.wish) this.write(this.wish);
    for (const o of this.owed.values()) this.write(o);
  }

  private tick(): void {
    const now = performance.now(), late = now - this.ticked > 2000; this.ticked = now;
    // Onglet endormi ou machine en veille : on laisse une chance au ping suivant.
    if (late) this.heard = Math.max(this.heard, now - 1000);
    if (!this.known) {
      if (this.state === 'coupe' && now - this.cutAt > DUEL.grace * 1000) this.end();
      else if (this.ws && this.hello && now - this.openedAt > (this.state === 'coupe' ? OPEN / 2 : this.patience)) this.cut(this.ws);
      return;
    }
    if (now - this.heard > DUEL.silence * 1000 && this.ws) { this.cut(this.ws); return; }
    if (now - this.pinged >= PING - 50) { this.pinged = now; this.write({ k: 'ping', t: now }); }
  }

  private drop(): void {
    const ws = this.ws; this.ws = null; if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch { /* déjà fermé */ }
  }
  private cut(ws: WebSocket): void {
    if (this.ws !== ws) return;
    this.drop();
    // Jamais accueilli : le serveur est injoignable, on le dit tout de suite.
    if (this.state === 'connexion') { this.end(); return; }
    if (this.state !== 'coupe') { this.was = this.state; this.cutAt = performance.now(); this.tries = 0; }
    this.known = false; this.replay = false;
    this.retry = setTimeout(() => this.open(), RETRY[Math.min(this.tries++, RETRY.length - 1)]);
    this.go('coupe');
  }
  private end(): void {
    if (this.timer) clearInterval(this.timer); if (this.retry) clearTimeout(this.retry);
    this.timer = this.retry = null; this.known = false; this.wish = null; this.owed.clear(); this.drop(); this.go('ferme');
  }
  private go(s: NetState): void { if (this.state === s) return; this.state = s; for (const f of [...this.watchers]) this.safe(() => f(s)); }
  private tell(m: ToClient): void { for (const f of [...this.ears]) this.safe(() => f(m)); }
  /** Une erreur d'un écouteur se lit en console sans couper le lien. */
  private safe(f: () => void): void { try { f(); } catch (e) { console.error(e); } }
}

/** `patience` : attente du premier accueil. */
export const createLink = (url: string, patience = /^wss:/i.test(url.trim()) ? WAKE : OPEN): DuelLink => new Link(safeUrl(url), patience);
