/** Le duel par Internet, avec le vrai serveur, de vrais WebSocket et deux joueurs simulés. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PROTOCOL, type DuelHit, type DuelLink, type DuelPose, type NetState, type ToClient, type ToServer } from '../src/core/duel';
import { createLink, safeUrl } from '../src/net';
import { cleanName, readToClient, readToServer } from '../src/net/verify';

interface Running { port: number; close(): Promise<void> }
type Start = (o: Record<string, unknown>) => Promise<Running>;
// Chemin variable : le serveur a ses propres types, hors du projet du jeu.
const PATH = '../server/source/serveur.ts';
let start: Start;
beforeAll(async () => {
  try { start = (await import(/* @vite-ignore */ PATH) as { startServer: Start }).startServer; }
  catch (e) { throw new Error('Serveur introuvable : lancez « npm install » dans server/.', { cause: e }); }
});

const FAST = { roundTime: 5, countdown: 0.1, pause: 0.1, twin: 0.08, grace: 3 };
const pose = (o: Partial<DuelPose> = {}): DuelPose => ({ t: 1, x: 0, y: 0, z: 3, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: 200, maxHp: 200, stamina: 100, anim: 'idle', dir: 'up', guard: false, draw: 0, ...o });
const hit = (n: number, o: Partial<DuelHit> = {}): DuelHit => ({ n, amount: 20, dir: 'left', kind: 'light', from: [0, 1, 0], push: [0, 0, 1], ...o });
const until = (ok: () => unknown, what: string, ms = 5000): Promise<void> => vi.waitFor(() => { if (!ok()) throw new Error(`attendu : ${what}`); }, { timeout: ms, interval: 5 });
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

const servers: Running[] = [], links: DuelLink[] = [], raws: WebSocket[] = [], proxies: { close(): void }[] = [];
const serve = async (o: Record<string, unknown> = {}): Promise<Running> => { const s = await start({ port: 0, rules: FAST, parAdresse: 50, ...o }); servers.push(s); return s; };
class Hero {
  readonly got: ToClient[] = []; readonly states: NetState[] = []; readonly link: DuelLink; side = -1;
  constructor(url: string, readonly name: string) {
    this.link = createLink(url); links.push(this.link);
    this.link.on((m) => { this.got.push(m); if (m.k === 'face') this.side = m.side; }); this.link.onState((s) => this.states.push(s));
    this.link.send({ k: 'bonjour', v: PROTOCOL, hero: 'brenna', name });
  }
  all<K extends ToClient['k']>(k: K): Extract<ToClient, { k: K }>[] { return this.got.filter((m): m is Extract<ToClient, { k: K }> => m.k === k); }
  async see<K extends ToClient['k']>(k: K, n = 1, ms = 5000): Promise<Extract<ToClient, { k: K }>> { await until(() => this.all(k).length >= n, `${this.name} : ${k} ×${n}, reçu ${this.got.map((m) => m.k).join(' ')}`, ms); return this.all(k)[n - 1]!; }
  send(m: ToServer): void { this.link.send(m); }
}
const meet = async (url: string, urlB = url): Promise<[Hero, Hero]> => {
  const a = new Hero(url, 'Maud'), b = new Hero(urlB, 'Isaure'); a.send({ k: 'creer' });
  b.send({ k: 'rejoindre', code: (await a.see('salon')).code }); await Promise.all([a.see('face'), b.see('face')]); return [a, b];
};
const begin = async (a: Hero, b: Hero, n = 1): Promise<void> => { a.send({ k: 'pret' }); b.send({ k: 'pret' }); await fighting(a, b, n); };
const fighting = async (a: Hero, b: Hero, n: number): Promise<void> => { await Promise.all([a.see('manche', n), b.see('manche', n)]); await wait(220); };
const at = (s: Running): string => `ws://127.0.0.1:${s.port}`;

/** Client brut, pour ce qu'un vrai jeu n'enverrait jamais. */
const raw = async (url: string): Promise<{ ws: WebSocket; got: ToClient[]; closed: () => number }> => {
  const ws = new WebSocket(url), got: ToClient[] = []; let code = 0; raws.push(ws);
  ws.onmessage = (e) => { got.push(JSON.parse(e.data as string) as ToClient); }; ws.onclose = (e) => { code = e.code; }; ws.onerror = () => undefined;
  await until(() => ws.readyState !== 0, 'ouverture'); return { ws, got, closed: () => code };
};
/** Mandataire qui retarde chaque message, sans en changer l'ordre, et sait trancher la ligne. */
interface Sock { on(e: string, f: (d: unknown, binary: boolean) => void): void; send(d: unknown, o: { binary: boolean }): void; terminate(): void; readyState: number }
const lag = async (to: string, ms: number, jitter: number): Promise<{ url: string; cut(): void; mute(v: boolean): void }> => {
  const name = '../server/node_modules/ws/wrapper.mjs';
  const { WebSocket: WS, WebSocketServer } = await import(/* @vite-ignore */ name) as { WebSocket: new (u: string) => Sock; WebSocketServer: new (o: object) => Sock & { address(): { port: number }; close(): void } };
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' }), live = new Set<Sock>(); let silent = false;
  wss.on('connection', (c) => {
    const near = c as Sock, far = new WS(to), early: (() => void)[] = []; live.add(near); live.add(far);
    const pipe = (from: Sock, dest: Sock): void => {
      let due = 0; const line: (() => void)[] = []; // Deux minuteries voisines peuvent se doubler : chacune sert le plus ancien.
      from.on('message', (d, binary) => {
        if (silent) return;
        due = Math.max(due, performance.now() + ms + Math.random() * jitter);
        line.push(() => { if (dest.readyState === 1) dest.send(d, { binary }); else if (dest.readyState === 0) early.push(() => dest.send(d, { binary })); });
        setTimeout(() => line.shift()!(), due - performance.now());
      });
      from.on('error', () => undefined); from.on('close', () => dest.terminate());
    };
    far.on('open', () => { for (const f of early.splice(0)) f(); }); pipe(near, far); pipe(far, near);
  });
  await until(() => wss.address(), 'mandataire'); proxies.push(wss);
  return { url: `ws://127.0.0.1:${wss.address().port}`, cut: () => { for (const s of live) s.terminate(); live.clear(); }, mute: (v) => { silent = v; } };
};

const loose = vi.fn();
const proc = (globalThis as unknown as { process: { on(e: string, f: () => void): void; off(e: string, f: () => void): void } }).process;
beforeAll(() => { proc.on('unhandledRejection', loose); proc.on('uncaughtException', loose); });
afterEach(async () => {
  for (const l of links.splice(0)) l.close(); for (const w of raws.splice(0)) w.close(); for (const p of proxies.splice(0)) p.close();
  await Promise.all(servers.splice(0).map((s) => s.close()));
});
afterAll(() => { proc.off('unhandledRejection', loose); proc.off('uncaughtException', loose); expect(loose).not.toHaveBeenCalled(); });

describe('adresse et forme des messages', () => {
  it('ws:// reste chez soi, wss:// va partout', () => {
    for (const u of ['wss://duel.exemple.fr/salle', 'ws://localhost:8790', 'ws://127.0.0.1:1', 'ws://192.168.1.4:8790', 'ws://10.0.0.2', 'ws://172.31.0.9', 'ws://[::1]:8790', 'ws://[fd12:3456::1]']) expect(safeUrl(u), u).not.toBeNull();
    for (const u of ['', 'ws://duel.exemple.fr', 'ws://8.8.8.8', 'ws://172.32.0.1', 'ws://10.exemple.fr', 'ws://localhost.exemple.fr', 'http://localhost', 'https://exemple.fr', 'javascript:alert(1)', 'wss://nom:secret@exemple.fr', 'ws://[2001:db8::1]']) expect(safeUrl(u), u).toBeNull();
  });
  it('les noms sont nettoyés et courts', () => {
    expect(cleanName('  <b>Maud</b>\u202e\u0000  ')).toBe('b Maud b'); expect(cleanName('a'.repeat(90))).toHaveLength(16);
    for (const v of [null, 12, '', '\u200b\u202e', '😀']) expect(cleanName(v)).toBe('Sans nom');
    expect(cleanName('Élise d’Ys-2')).toBe('Élise d’Ys-2');
  });
  it('tout écart de forme est refusé, tout champ inconnu retiré', () => {
    expect(readToServer({ k: 'pose', p: { ...pose(), extra: 1 }, z: 2 })).toEqual({ k: 'pose', p: pose() });
    expect(readToServer({ k: 'pose', p: pose({ hp: -12 }) })).toEqual({ k: 'pose', p: pose({ hp: 0 }) });
    for (const o of [{ x: NaN }, { x: Infinity }, { x: 1e9 }, { x: '1' }, { maxHp: 0 }, { anim: 'constructor' }, { dir: 'toString' }, { guard: 1 }, { t: null }]) expect(readToServer({ k: 'pose', p: { ...pose(), ...o } }), JSON.stringify(o)).toBeNull();
    for (const o of [{ amount: 1e6 }, { amount: -1 }, { n: 1.5 }, { from: [0, 0] }, { push: [0, 0, NaN] }, { kind: 'x' }, { crit: 'oui' }]) expect(readToServer({ k: 'coup', h: { ...hit(1), ...o } }), JSON.stringify(o)).toBeNull();
    for (const m of [null, 3, [], {}, { k: '__proto__' }, { k: 'pose' }, { k: 'rejoindre', code: 'AB' }, { k: 'tombe', round: 0 }, { k: 'bonjour', v: 1, hero: 'autre', name: 'a' }, { k: 'bonjour', v: 1, hero: 'oric', name: 'a', back: 'zz' }]) expect(readToServer(m)).toBeNull();
    expect(readToClient({ k: 'face', side: null, hero: 'oric', name: 'a' })).toBeNull(); expect(readToClient({ k: 'manche', round: 1, score: [0, 0, 0], in: 3 })).toBeNull();
  });
});

describe('duel complet', () => {
  it('salon à code, manches, coups, score, revanche, départ', async () => {
    const [a, b] = await meet(at(await serve()));
    expect((await a.see('salon')).code).toMatch(/^[ACDEFGHJKMNPQRTUVWXY34679]{5}$/);
    expect([a.all('face')[0], b.all('face')[0]]).toEqual([{ k: 'face', side: 0, hero: 'brenna', name: 'Isaure' }, { k: 'face', side: 1, hero: 'brenna', name: 'Maud' }]);
    await begin(a, b); expect(a.all('manche')[0]).toEqual({ k: 'manche', round: 1, score: [0, 0], in: 0.1 });
    a.send({ k: 'pose', p: pose({ x: 1.5 }) }); expect((await b.see('pose')).p.x).toBe(1.5);
    a.send({ k: 'coup', h: hit(7) }); expect((await b.see('coup')).h).toEqual(hit(7));
    b.send({ k: 'verdict', r: { n: 7, result: 'parried', damage: 0, hp: 200 } }); expect((await a.see('verdict')).r.result).toBe('parried');
    b.send({ k: 'tombe', round: 1 }); expect(await a.see('fin_manche')).toEqual({ k: 'fin_manche', winner: 0, score: [1, 0], why: 'ko' });
    await fighting(a, b, 2); b.send({ k: 'tombe', round: 1 }); await wait(150); expect(a.all('fin_manche')).toHaveLength(1); // tombe périmé
    b.send({ k: 'tombe', round: 2 }); expect(await b.see('fin')).toEqual({ k: 'fin', winner: 0, score: [2, 0], why: 'score' });
    a.send({ k: 'revanche' }); expect((await b.see('revanche')).mine).toBe(false); expect((await a.see('revanche')).mine).toBe(true);
    b.send({ k: 'revanche' }); expect(await a.see('manche', 3)).toMatchObject({ round: 1, score: [0, 0] });
    b.send({ k: 'quitter' }); expect(await a.see('fin', 2)).toEqual({ k: 'fin', winner: 0, score: [0, 0], why: 'abandon' }); expect(b.link.state).toBe('accueil');
    a.send({ k: 'revanche' }); expect(await a.see('absent')).toEqual({ k: 'absent', left: 0 });
    expect(a.link.ping).toBeGreaterThan(0); expect(a.link.ping).toBeLessThan(100);
  });
  it('temps écoulé : la plus grande part de PV ; à parts égales ou chute double, personne', async () => {
    const s = await serve({ rules: { ...FAST, roundTime: 0.5, rounds: 3 } }), [a, b] = await meet(at(s)); await begin(a, b);
    a.send({ k: 'pose', p: pose({ hp: 90, maxHp: 100 }) }); b.send({ k: 'pose', p: pose({ hp: 150, maxHp: 200 }) });
    expect(await a.see('fin_manche')).toEqual({ k: 'fin_manche', winner: 0, score: [1, 0], why: 'temps' });
    expect(await a.see('fin_manche', 2)).toMatchObject({ winner: null, score: [1, 0], why: 'temps' });
    await fighting(a, b, 3); a.send({ k: 'tombe', round: 3 }); b.send({ k: 'tombe', round: 3 });
    expect(await b.see('fin_manche', 3)).toMatchObject({ winner: null, why: 'ko' }); expect(await b.see('fin')).toMatchObject({ winner: 0, score: [1, 0], why: 'score' });
  });
  it('premier venu, salon plein, salon inconnu', async () => {
    const url = at(await serve()), a = new Hero(url, 'A'), b = new Hero(url, 'B'), c = new Hero(url, 'C');
    a.send({ k: 'chercher' }); await until(() => a.link.state === 'recherche', 'recherche'); b.send({ k: 'chercher' }); await Promise.all([a.see('face'), b.see('face')]);
    c.send({ k: 'rejoindre', code: 'AAAAA' }); expect((await c.see('faute')).why).toBe('salon_inconnu');
    const [d] = await meet(url); c.send({ k: 'rejoindre', code: d.all('salon')[0]!.code.toLowerCase() }); expect((await c.see('faute', 2)).why).toBe('salon_plein'); expect(c.link.state).toBe('accueil');
  });
  it('départ puis nouvelle recherche : rien de l’ancien duel ne revient', async () => {
    const s = await serve(), slow = await lag(at(s), 60, 10), [a, b] = await meet(at(s), slow.url); await begin(a, b);
    b.send({ k: 'quitter' }); const n = b.got.length; for (let i = 0; i < 5; i++) { a.send({ k: 'pose', p: pose() }); await wait(20); }
    b.send({ k: 'chercher' }); await until(() => b.link.state === 'recherche', 'recherche'); expect(b.got.slice(n).map((m) => m.k)).toEqual(['attente']);
  });
});

describe('coupures', () => {
  it('coupure et retour : le duel reprend, une chute annoncée hors ligne compte', async () => {
    const s = await serve(), line = await lag(at(s), 5, 0), [a, b] = await meet(at(s), line.url); await begin(a, b);
    line.cut(); expect((await a.see('absent')).left).toBeCloseTo(3, 1); await until(() => b.link.state === 'coupe', 'coupe'); b.send({ k: 'tombe', round: 1 });
    await Promise.all([a.see('retour'), b.see('retour')]); expect(b.link.state).toBe('duel');
    expect(await a.see('fin_manche')).toMatchObject({ winner: 0, score: [1, 0] }); await b.see('fin_manche');
    expect(b.all('face')).toHaveLength(1); expect(b.all('manche').filter((m) => m.round === 1)).toHaveLength(1);
  });
  it('la fin manquée pendant la coupure est rejouée', async () => {
    const s = await serve(), line = await lag(at(s), 5, 0), [a, b] = await meet(at(s), line.url); await begin(a, b);
    line.cut(); await a.see('absent'); a.send({ k: 'quitter' });
    expect(await b.see('fin')).toMatchObject({ winner: 1, why: 'abandon' });
  });
  /** Un onglet caché : plus une pose, mais les pings partent toujours. */
  const SHOW = { rules: { ...FAST, roundTime: 30, silence: 0.4, grace: 1 } };
  const playing = (...who: Hero[]): (() => void) => { const t = setInterval(() => { for (const h of who) h.send({ k: 'pose', p: pose() }); }, 40); return () => clearInterval(t); };
  it('ligne muette : absence, puis victoire par absence', async () => {
    const s = await serve({ rules: { ...FAST, silence: 1.5, grace: 1 } }), line = await lag(at(s), 0, 0), [a, b] = await meet(at(s), line.url); await begin(a, b);
    const stop = playing(a); line.mute(true); expect((await a.see('absent')).left).toBe(1); expect(await a.see('fin')).toMatchObject({ winner: 0, why: 'absence' }); stop();
  });
  it('pings sans poses en plein combat : absence, puis victoire à la fin du délai, et le perdant l’apprend', async () => {
    const s = await serve(SHOW), [a, b] = await meet(at(s)); await begin(a, b); const stop = playing(a);
    const from = performance.now(), chat = setInterval(() => b.send({ k: 'ping', t: performance.now() }), 100);
    expect((await a.see('absent')).left).toBe(1); expect(a.all('retour')).toHaveLength(0);
    expect(await a.see('fin')).toMatchObject({ winner: 0, why: 'absence' }); expect(await b.see('fin')).toMatchObject({ winner: 0, why: 'absence' });
    stop(); clearInterval(chat); expect(performance.now() - from).toBeGreaterThan(900); expect(b.states).not.toContain('coupe');
  });
  it('une pose ramène l’absent et le duel reprend ; le compteur repart à chaque manche', async () => {
    const s = await serve(SHOW), [a, b] = await meet(at(s)); await begin(a, b); let stop = playing(a);
    await a.see('absent'); b.send({ k: 'ping', t: 1 }); b.send({ k: 'coup', h: hit(1) }); await wait(150); expect(a.all('retour')).toHaveLength(0); expect(a.all('coup')).toHaveLength(0);
    stop(); stop = playing(a, b); await Promise.all([a.see('retour'), b.see('retour')]); a.send({ k: 'coup', h: hit(2) }); await b.see('coup');
    b.send({ k: 'tombe', round: 1 }); await a.see('fin_manche'); stop();
    // Entre deux manches, personne n'a de position à donner.
    await Promise.all([a.see('manche', 2), b.see('manche', 2)]); expect(a.all('absent')).toHaveLength(1); stop = playing(a, b); await wait(700); stop(); expect(a.all('absent')).toHaveLength(1);
  });
  it('deux onglets cachés : personne ne gagne', async () => {
    const s = await serve(SHOW), [a, b] = await meet(at(s)); await begin(a, b); expect(await a.see('fin')).toMatchObject({ winner: null, why: 'absence' }); expect(await b.see('fin')).toMatchObject({ winner: null });
  });
  it('serveur arrêté ou injoignable : aucun cri, un état clair', async () => {
    const s = await serve(), a = new Hero(at(s), 'A'); await a.see('bienvenue'); await s.close(); await until(() => a.link.state === 'coupe', 'coupe');
    for (const u of [at(s), 'ws://exemple.fr', 'n’importe quoi']) { const x = new Hero(u, 'X'); await until(() => x.link.state === 'ferme', `fermé : ${u}`); x.send({ k: 'creer' }); x.link.close(); }
  });
});

it('serveur endormi : on patiente le temps donné, puis on le dit', async () => {
  const name = 'node:net', { createServer } = await import(/* @vite-ignore */ name) as { createServer(f: (s: { on(e: string, f: () => void): void; destroy(): void }) => void): { listen(p: number, h: string, f: () => void): void; address(): { port: number }; close(): void } };
  const socks: { destroy(): void }[] = [], mute = createServer((s) => { s.on('error', () => undefined); socks.push(s); });
  await new Promise<void>((r) => { mute.listen(0, '127.0.0.1', r); }); proxies.push({ close: () => { for (const s of socks) s.destroy(); mute.close(); } });
  const l = createLink(`ws://127.0.0.1:${mute.address().port}`, 1500); links.push(l); l.send({ k: 'bonjour', v: PROTOCOL, hero: 'brenna', name: 'Maud' });
  await wait(1000); expect(l.state).toBe('connexion'); await until(() => l.state === 'ferme', 'abandon');
});

describe('serveur sur ses gardes', () => {
  const hello = JSON.stringify({ k: 'bonjour', v: PROTOCOL, hero: 'oric', name: 'Brut' });
  it('messages malveillants : signalés, puis raccrochés ; les autres jouent', async () => {
    const url = at(await serve()), [a, b] = await meet(url); await begin(a, b);
    const r = await raw(url); r.ws.send(hello);
    for (const m of ['{', 'null', '[]', '{"k":"pose","p":{"x":1e999}}', '{"__proto__":{"k":"creer"}}', '"a"', '{"k":"coup"}']) r.ws.send(m);
    r.ws.send(new Uint8Array([1, 2, 3])); await until(() => r.got.length >= 9, 'fautes'); expect(r.got.slice(1).every((m) => m.k === 'faute' && m.why === 'message')).toBe(true);
    for (let i = 0; i < 30; i++) r.ws.send('{'); await until(() => r.closed() === 1008, 'raccroché');
    const big = await raw(url); big.ws.send(`{"k":"bonjour","name":"${'a'.repeat(3000)}"}`); await until(() => big.closed() === 1009, 'trop gros');
    const early = await raw(url); early.ws.send('{"k":"creer"}'); await until(() => early.got[0]?.k === 'faute', 'bonjour d’abord');
    a.send({ k: 'coup', h: hit(1) }); await b.see('coup');
  });
  it('cadence, version, plafonds', async () => {
    const s = await serve({ parAdresse: 3, salons: 1 }), url = at(s), r = await raw(url); r.ws.send(hello);
    for (let i = 0; i < 400; i++) r.ws.send(`{"k":"ping","t":${i}}`);
    await until(() => r.closed() === 1008, 'cadence'); expect(r.got.some((m) => m.k === 'faute' && m.why === 'trop_de_messages')).toBe(true); expect(r.got.filter((m) => m.k === 'pong').length).toBeLessThan(140);
    const old = await raw(url); old.ws.send('{"k":"bonjour","v":99,"nouveau":true}'); await until(() => old.closed() === 1008, 'version'); expect(old.got).toEqual([{ k: 'faute', why: 'version' }]);
    const a = new Hero(url, 'A'), b = new Hero(url, 'B'); a.send({ k: 'creer' }); await a.see('salon'); b.send({ k: 'creer' }); expect((await b.see('faute')).why).toBe('serveur_plein');
    await raw(url); await raw(url); const last = new Hero(url, 'Z'); expect((await last.see('faute')).why).toBe('serveur_plein'); expect(last.link.state).toBe('ferme');
  });
  it('une adresse qui crée puis coupe en boucle ne ferme pas le service', async () => {
    const s = await serve({ parAdresse: 8, proxy: true, rules: { ...FAST, grace: 0.6 } }), name = '../server/node_modules/ws/wrapper.mjs';
    const { WebSocket: WS } = await import(/* @vite-ignore */ name) as { WebSocket: new (u: string, o: object) => Sock };
    /** Un joueur venu de cette adresse ; rend ce qu'il a reçu une fois sa demande traitée, ou sa ligne refusée. */
    const from = (ip: string, back?: string): Promise<{ ws: Sock; got: ToClient[] }> => new Promise((done) => {
      const ws = new WS(at(s), { headers: { 'x-forwarded-for': ip } }), got: ToClient[] = [], end = (): void => done({ ws, got });
      ws.on('error', end); ws.on('close', end); ws.on('open', () => { ws.send(JSON.stringify({ k: 'bonjour', v: PROTOCOL, hero: 'oric', name: 'x', ...(back ? { back } : null) }), { binary: false }); if (!back) ws.send('{"k":"creer"}', { binary: false }); });
      ws.on('message', (d) => { const m = JSON.parse(String(d)) as ToClient; got.push(m); if (m.k === 'salon' || m.k === 'faute' || (back && m.k === 'retour')) end(); });
    });
    const token = (g: ToClient[]): string => (g.find((m) => m.k === 'bienvenue') as { back: string }).back, rooms = async (): Promise<number> => ((await (await fetch(`http://127.0.0.1:${s.port}/sante`)).json()) as { salons: number }).salons;
    // Huit places prises, puis coupées : elles restent dues à leurs joueurs.
    const eight = await Promise.all(Array.from({ length: 8 }, () => from('9.9.9.9'))); for (const x of eight) x.ws.terminate(); await wait(60);
    expect((await from('9.9.9.9')).got).toEqual([{ k: 'faute', why: 'serveur_plein' }]);
    const again = await Promise.all(eight.map((x) => from('9.9.9.9', token(x.got)))); expect(again.every((x) => x.got.some((m) => m.k === 'retour'))).toBe(true);
    expect((await from('9.9.9.9')).got.at(-1)).toEqual({ k: 'faute', why: 'serveur_plein' }); for (const x of again) x.ws.terminate();
    let most = 0; for (let i = 0; i < 540; i++) { (await from('9.9.9.9')).ws.terminate(); if (i % 60 === 0) most = Math.max(most, await rooms()); }
    expect(most).toBeLessThanOrEqual(8); const other = await from('7.7.7.7'); expect(other.got.at(-1)!.k).toBe('salon'); other.ws.terminate();
    // Oubliés, ils rendent leur place.
    await vi.waitFor(async () => { const x = await from('9.9.9.9'); x.ws.terminate(); expect(x.got.at(-1)!.k).toBe('salon'); }, { timeout: 4000, interval: 100 });
  }, 20000);
  it('/sante répond, sans rien dire des joueurs', async () => {
    const s = await serve(); await meet(at(s)); const r = await fetch(`http://127.0.0.1:${s.port}/sante`);
    expect(await r.json()).toEqual({ ok: true, version: PROTOCOL, salons: 1, joueurs: 2 }); expect((await fetch(`http://127.0.0.1:${s.port}/`)).status).toBe(404);
  });
});

describe('réseau lent', () => {
  it('150 ms et de la gigue : ordre gardé, poses à 20 par seconde, duel mené à bien', async () => {
    const s = await serve(), far = await lag(at(s), 75, 40), other = await lag(at(s), 75, 40), [a, b] = await meet(far.url, other.url); await begin(a, b); await wait(200);
    const t0 = performance.now(); let i = 0; while (performance.now() - t0 < 1000) { a.send({ k: 'pose', p: pose({ t: ++i }) }); await wait(4); }
    a.send({ k: 'coup', h: hit(3) }); await b.see('coup'); const ts = b.all('pose').map((m) => m.p.t);
    expect(ts.length).toBeGreaterThan(14); expect(ts.length).toBeLessThan(24); expect(ts).toEqual([...ts].sort((x, y) => x - y));
    b.send({ k: 'verdict', r: { n: 3, result: 'hit', damage: 200, hp: 0 } }); await a.see('verdict'); expect(await a.see('fin_manche')).toMatchObject({ winner: 0, why: 'ko' });
    await fighting(a, b, 2); await wait(200); b.send({ k: 'tombe', round: 2 }); expect(await b.see('fin')).toMatchObject({ winner: 0, score: [2, 0] });
    await until(() => a.link.ping > 140, 'ping mesuré'); expect(a.link.ping).toBeLessThan(350);
  }, 15000);
});
