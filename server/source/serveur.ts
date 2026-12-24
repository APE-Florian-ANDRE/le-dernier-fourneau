/** Connexions, jetons, plafonds. Aucun journal : ni adresse, ni nom, ni message. */
import { randomBytes, randomInt } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { DUEL, PROTOCOL, type NetFault, type ToClient, type ToServer } from '../../src/core/duel.ts';
import { MAX_RATE, MAX_SIZE, parse, readToServer } from '../../src/net/verify.ts';
import { Room, type Player, type Rules, type Seat } from './salon.ts';

export interface Options { host?: string; port?: number; /** Derrière un mandataire : l'adresse du joueur est la dernière de X-Forwarded-For. */ proxy?: boolean;
  salons?: number; joueurs?: number; parAdresse?: number; rules?: Partial<Rules> }
export interface Running { host: string; port: number; close(): Promise<void> }

const RULES: Rules = { wins: DUEL.wins, roundTime: DUEL.roundTime, countdown: DUEL.countdown, pause: DUEL.pause, silence: DUEL.silence, grace: DUEL.grace, rounds: 5, ready: 60, after: 120, twin: 0.25, away: 45 };
/** Ni I, L, O, 0, 1, ni B, S, Z, 2, 5, 8 : rien ne se confond à la lecture. */
const SIGNS = 'ACDEFGHJKMNPQRTUVWXY34679';
/** Secondes pour dire bonjour ; fautes admises avant de raccrocher. */
const HELLO = 10, FAULTS = 20;
/** Messages à rejouer à qui revient : il a pu les manquer. */
const LASTING: ReadonlySet<string> = new Set(['salon', 'attente', 'face', 'manche', 'fin_manche', 'fin', 'revanche']);

class Client implements Player {
  hero: Player['hero'] = 'brenna'; name = ''; look: Player['look']; room: Room | null = null; seat: Seat = 0; away = false; left = 0; credit = 0; mute = 0;
  /** Adresse dont il occupe une place depuis sa coupure. */ place: string | null = null;
  readonly back = randomBytes(16).toString('hex');
  ws: WebSocket | null = null; heard = 0;
  private journal: { at: number; m: ToClient }[] = [];
  send(m: ToClient): void {
    if (LASTING.has(m.k)) { this.journal.push({ at: performance.now(), m }); if (this.journal.length > 8) this.journal.shift(); }
    post(this.ws, m);
  }
  /** Tout ce qui est parti depuis le dernier signe de vie, à une demi-seconde près ; le jeu écarte les doublons. */
  replay(since: number): void { for (const j of this.journal) if (j.at > since - 500) post(this.ws, j.m); }
  forget(): void { this.journal.length = 0; }
  /** Sorti sans jamais jouer : rien à lui rendre. */ get blank(): boolean { return !this.room && !this.journal.length; }
}
const post = (ws: WebSocket | null, m: ToClient): void => {
  if (ws?.readyState !== 1) return;
  if (ws.bufferedAmount > 262144) { ws.terminate(); return; }
  if (m.k === 'pose' && ws.bufferedAmount > 16384) return;
  ws.send(JSON.stringify(m), () => { /* une ligne coupée se voit à sa fermeture */ });
};

export const startServer = (o: Options = {}): Promise<Running> => {
  const rules = { ...RULES, ...o.rules }, maxRooms = o.salons ?? 500, maxPlayers = o.joueurs ?? 1000, perAddress = o.parAdresse ?? 8;
  const clients = new Map<string, Client>(), codes = new Map<string, Room>(), rooms = new Set<Room>(), addresses = new Map<string, number>();
  /** Places prises par une adresse : lignes ouvertes, et joueurs gardés en mémoire après une coupure. */
  const tally = (a: string, d: 1 | -1): void => { const n = (addresses.get(a) ?? 0) + d; if (n > 0) addresses.set(a, n); else addresses.delete(a); };
  const release = (c: Client): void => { if (c.place !== null) tally(c.place, -1); c.place = null; };
  const forget = (c: Client): void => { release(c); clients.delete(c.back); };

  const http = createServer((req, res) => {
    const ok = req.url === '/sante' && (req.method === 'GET' || req.method === 'HEAD');
    res.writeHead(ok ? 200 : 404, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(ok ? JSON.stringify({ ok: true, version: PROTOCOL, salons: rooms.size, joueurs: wss.clients.size }) : '{"ok":false}');
  });
  http.headersTimeout = 5000; http.requestTimeout = 5000; http.maxHeadersCount = 50;
  const addressOf = (req: IncomingMessage): string => {
    const seen = o.proxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim() : '', a = seen || req.socket.remoteAddress || '?';
    // Un foyer en IPv6 reçoit tout un /64 : il compte pour une adresse.
    return a.includes(':') && !a.includes('.') ? a.split(':').slice(0, 4).join(':') : a;
  };
  // Au double du plafond, plus même une explication.
  const wss = new WebSocketServer({ server: http, maxPayload: MAX_SIZE, perMessageDeflate: false,
    verifyClient: ({ req }, done) => { const full = wss.clients.size >= maxPlayers * 2 || (addresses.get(addressOf(req)) ?? 0) >= perAddress * 2; done(!full, 503); } });

  const openRoom = (code: string | null): Room => {
    const r = new Room(code, rules, (x) => { rooms.delete(x); if (x.code) codes.delete(x.code); });
    rooms.add(r); if (code) codes.set(code, r); return r;
  };
  const newCode = (): string => { for (;;) { const c = Array.from({ length: 5 }, () => SIGNS[randomInt(SIGNS.length)]).join(''); if (!codes.has(c)) return c; } };
  const quit = (c: Client): void => { c.room?.leave(c, 'abandon'); c.forget(); };

  /** Rend la faute à signaler, ou null. */
  const serve = (c: Client, m: ToServer): NetFault | null => {
    switch (m.k) {
      case 'ping': post(c.ws, { k: 'pong', t: m.t }); return null;
      case 'quitter': quit(c); return null;
      case 'creer': case 'chercher': case 'rejoindre': {
        quit(c);
        if (m.k === 'rejoindre') {
          const r = codes.get(m.code); if (!r) return 'salon_inconnu';
          if (!r.open) return 'salon_plein';
          r.join(c); return null;
        }
        if (m.k === 'chercher') for (const r of rooms) if (!r.code && r.open) { r.join(c); return null; }
        if (rooms.size >= maxRooms) return 'serveur_plein';
        openRoom(m.k === 'creer' ? newCode() : null).join(c); return null;
      }
      default:
        if (c.room) c.room.read(c, m); else if (m.k === 'revanche') c.send({ k: 'absent', left: 0 });
        return null;
    }
  };

  wss.on('error', () => { /* le serveur http porte l'erreur d'écoute */ });
  wss.on('connection', (ws, req) => {
    const address = addressOf(req); let mine: Client | null = null, faults = 0, credit = MAX_RATE * 2, at = performance.now();
    tally(address, 1);
    ws.on('error', () => { /* « close » suit */ });
    const refuse = (why: NetFault, code: number): void => { post(ws, { k: 'faute', why }); ws.close(code); setTimeout(() => ws.terminate(), 1000).unref(); };
    const hello = setTimeout(() => ws.close(1008), HELLO * 1000);
    ws.on('close', () => {
      clearTimeout(hello);
      if (mine?.ws !== ws) { tally(address, -1); return; }
      // La ligne tombe, sa place reste au joueur jusqu'à son retour ou son oubli.
      mine.ws = null; mine.place = address;
      if (mine.blank) forget(mine); else if (mine.room && !mine.away) mine.room.away(mine);
    });
    if (wss.clients.size > maxPlayers) { refuse('serveur_plein', 1013); return; }

    const fault = (why: NetFault): void => { if (++faults > FAULTS) refuse(why, 1008); else post(ws, { k: 'faute', why }); };
    ws.on('message', (data: RawData, binary: boolean) => {
      if (ws.readyState !== 1) return;
      const now = performance.now(); credit = Math.min(MAX_RATE * 2, credit + (now - at) * MAX_RATE / 1000); faults = Math.max(0, faults - (now - at) / 1e4); at = now;
      if (credit < 1) { fault('trop_de_messages'); return; }
      credit--;
      const raw = binary ? null : parse(data.toString()) as { k?: unknown; v?: unknown } | null;
      // La version passe avant la forme : un jeu plus récent doit le savoir.
      if (raw?.k === 'bonjour' && raw.v !== PROTOCOL) { refuse('version', 1008); return; }
      const m = readToServer(raw);
      if (!m || (!mine && m.k !== 'bonjour')) { fault('message'); return; }
      if (m.k === 'bonjour') {
        const old = mine ?? (m.back ? clients.get(m.back) : undefined), c = old ?? new Client(), since = c.heard;
        // Le plafond se juge ici : avant le bonjour, rien ne distingue un retour d'un nouveau venu.
        if (!old && (clients.size >= maxPlayers * 2 || addresses.get(address)! > perAddress)) { refuse('serveur_plein', 1013); return; }
        clearTimeout(hello); release(c); mine = c; clients.set(c.back, c); c.heard = now;
        if (!c.room) { c.hero = m.hero; c.name = m.name; c.look = m.look; }
        const last = c.ws; c.ws = ws; if (last && last !== ws) last.close(4001);
        post(ws, { k: 'bienvenue', back: c.back });
        if (old && last !== ws) { c.replay(since); if (c.room) { if (!c.away) c.room.away(c); c.room.back(c); } else post(ws, { k: 'retour' }); }
        return;
      }
      const c = mine!; if (c.ws !== ws) return;
      c.heard = now; if (c.away && c.room && (m.k === 'pose' || !c.room.fighting)) c.room.back(c);
      const why = serve(c, m); if (why) { if (why === 'serveur_plein') post(ws, { k: 'faute', why }); else fault(why); }
    });
  });

  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
    for (const c of clients.values()) {
      const quiet = (now - c.heard) / 1000;
      if (c.ws && c.room && !c.away && quiet > rules.silence) c.room.away(c);
      if (c.ws && quiet > rules.grace) c.ws.terminate();
      if (!c.ws && !c.room && quiet > rules.grace) forget(c);
    }
    for (const r of rooms) r.step(dt);
  }, 50);

  return new Promise((done, fail) => {
    http.once('error', (e) => { clearInterval(timer); fail(e); });
    http.listen(o.port ?? 8790, o.host ?? '127.0.0.1', () => {
      const a = http.address() as AddressInfo; let closing: Promise<void> | null = null;
      done({ host: a.address, port: a.port, close: () => closing ??= new Promise((end) => {
        clearInterval(timer); for (const ws of wss.clients) ws.close(1001);
        const force = setTimeout(() => { for (const ws of wss.clients) ws.terminate(); http.closeAllConnections(); }, 1500);
        wss.close(); http.close(() => { clearTimeout(force); end(); });
      }) });
    });
  });
};
