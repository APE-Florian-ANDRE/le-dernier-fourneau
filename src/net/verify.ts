/** Forme exacte de chaque message, dans les deux sens. Lu aussi par le serveur : rien d'autre que des types importés. */
import type { DuelAnim, DuelHit, DuelPose, DuelVerdict, NetFault, ToClient, ToServer } from '../core/duel';
import type { AttackKind, Dir, HeroId, HitResult, Look } from '../core/types';

/** Taille d'un message, en octets, et messages admis par seconde. */
export const MAX_SIZE = 2048, MAX_RATE = 60;

/** Une table par type : le compilateur refuse un nom oublié. */
const set = <T extends string>(o: Record<T, 1>): ReadonlySet<string> => new Set(Object.keys(o));
const HEROES = set<HeroId>({ brenna: 1, oric: 1, sifa: 1, ilse: 1 });
const LOOKS = set<Look>({ bleui: 1, airain: 1, braise: 1 });
const DIRS = set<Dir>({ up: 1, down: 1, left: 1, right: 1 });
const KINDS = set<AttackKind>({ light: 1, heavy: 1, thrust: 1, arrow: 1, slam: 1, spin: 1, leap: 1, area: 1 });
const RESULTS = set<HitResult>({ hit: 1, blocked: 1, parried: 1, dodged: 1, ignored: 1 });
const ANIMS = set<DuelAnim>({ idle: 1, move: 1, run: 1, windup: 1, swing: 1, recover: 1, thrust: 1, guard: 1, parry: 1, stagger: 1, dodge: 1, shove: 1, draw: 1, loose: 1, skill: 1, salute: 1, victory: 1, defeat: 1, dead: 1 });
const FAULTS = set<NetFault>({ version: 1, salon_inconnu: 1, salon_plein: 1, message: 1, trop_de_messages: 1, serveur_plein: 1 });

type Raw = Record<string, unknown>;
class Bad extends Error {}
const bad = (): never => { throw new Bad('message refusé'); };
const rec = (v: unknown): Raw => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Raw : bad());
const num = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && v >= lo && v <= hi ? v : bad());
const int = (v: unknown, lo: number, hi: number): number => (Number.isInteger(v) ? num(v, lo, hi) : bad());
const bool = (v: unknown): boolean => (typeof v === 'boolean' ? v : bad());
const one = <T extends string>(v: unknown, of: ReadonlySet<string>): T => (typeof v === 'string' && of.has(v) ? v as T : bad());
const text = (v: unknown, form: RegExp): string => (typeof v === 'string' && form.test(v) ? v : bad());
const vec = (v: unknown, max: number): [number, number, number] => (Array.isArray(v) && v.length === 3 ? [num(v[0], -max, max), num(v[1], -max, max), num(v[2], -max, max)] : bad());
const score = (v: unknown): [number, number] => (Array.isArray(v) && v.length === 2 ? [int(v[0], 0, 9), int(v[1], 0, 9)] : bad());
const winner = (v: unknown): 0 | 1 | null => (v === 0 || v === 1 || v === null ? v : bad());

const TOKEN = /^[0-9a-f]{32}$/, CODE = /^[A-Z0-9]{5}$/;
/** Un nom montrable : lettres, chiffres et ponctuation simple, 16 signes au plus. Même règle dans src/game/profile.ts, au vide près. */
export const cleanName = (v: unknown): string => (typeof v !== 'string' ? '' : Array.from(v.slice(0, 200).normalize('NFKC')
  .replace(/[^\p{L}\p{M}\p{N} '’._-]/gu, ' ').replace(/(\p{M})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim()) || 'Sans nom';
export const cleanCode = (v: string): string => v.trim().toUpperCase();

/** Une parure inconnue, venue d'un jeu plus récent, s'ignore : elle ne vaut pas un refus. */
const look = (v: unknown): Look | undefined => (typeof v === 'string' && LOOKS.has(v) ? v as Look : undefined);

const pose = (v: unknown): DuelPose => {
  const p = rec(v), maxHp = num(p.maxHp, 1, 5000);
  return {
    t: num(p.t, 0, 1e9), x: num(p.x, -200, 200), y: num(p.y, -200, 200), z: num(p.z, -200, 200), yaw: num(p.yaw, -1e5, 1e5), pitch: num(p.pitch, -4, 4),
    vx: num(p.vx, -80, 80), vz: num(p.vz, -80, 80), hp: Math.min(maxHp, Math.max(0, num(p.hp, -5000, 5000))), maxHp, stamina: Math.max(0, num(p.stamina, -1000, 1000)),
    anim: one(p.anim, ANIMS), dir: one(p.dir, DIRS), guard: bool(p.guard), draw: Math.min(1, Math.max(0, num(p.draw, -1, 2))),
  };
};
const hit = (v: unknown): DuelHit => {
  const h = rec(v);
  const out: DuelHit = { n: int(h.n, 0, 1e9), amount: num(h.amount, 0, 1000), dir: one(h.dir, DIRS), kind: one(h.kind, KINDS), from: vec(h.from, 200), push: vec(h.push, 100) };
  if (h.stagger !== undefined) out.stagger = num(h.stagger, 0, 1000);
  if (h.crit !== undefined) out.crit = bool(h.crit);
  return out;
};
const verdict = (v: unknown): DuelVerdict => {
  const r = rec(v);
  return { n: int(r.n, 0, 1e9), result: one(r.result, RESULTS), damage: num(r.damage, 0, 5000), hp: Math.max(0, num(r.hp, -5000, 5000)) };
};

const toServer = (m: Raw): ToServer => {
  switch (m.k) {
    case 'bonjour': {
      const out: ToServer = { k: 'bonjour', v: int(m.v, 0, 1e6), hero: one(m.hero, HEROES), name: cleanName(m.name) };
      const l = look(m.look); if (l) out.look = l;
      if (m.back !== undefined) out.back = text(m.back, TOKEN);
      return out;
    }
    case 'creer': case 'chercher': case 'quitter': case 'pret': case 'revanche': return { k: m.k };
    case 'rejoindre': return { k: 'rejoindre', code: typeof m.code === 'string' ? text(cleanCode(m.code), CODE) : bad() };
    case 'pose': return { k: 'pose', p: pose(m.p) };
    case 'coup': return { k: 'coup', h: hit(m.h) };
    case 'verdict': return { k: 'verdict', r: verdict(m.r) };
    case 'tombe': return { k: 'tombe', round: int(m.round, 1, 99) };
    case 'ping': return { k: 'ping', t: num(m.t, 0, 1e12) };
    default: return bad();
  }
};
const toClient = (m: Raw): ToClient => {
  switch (m.k) {
    case 'bienvenue': return { k: 'bienvenue', back: text(m.back, TOKEN) };
    case 'salon': return { k: 'salon', code: text(m.code, CODE) };
    case 'attente': case 'retour': return { k: m.k };
    case 'face': {
      const out: ToClient = { k: 'face', side: winner(m.side) ?? bad(), hero: one(m.hero, HEROES), name: cleanName(m.name) }, l = look(m.look);
      if (l) out.look = l;
      return out;
    }
    case 'manche': return { k: 'manche', round: int(m.round, 1, 99), score: score(m.score), in: num(m.in, 0, 60) };
    case 'pose': return { k: 'pose', p: pose(m.p) };
    case 'coup': return { k: 'coup', h: hit(m.h) };
    case 'verdict': return { k: 'verdict', r: verdict(m.r) };
    case 'fin_manche': return { k: 'fin_manche', winner: winner(m.winner), score: score(m.score), why: m.why === 'ko' || m.why === 'temps' ? m.why : bad() };
    case 'fin': return { k: 'fin', winner: winner(m.winner), score: score(m.score), why: m.why === 'score' || m.why === 'abandon' || m.why === 'absence' ? m.why : bad() };
    case 'absent': return { k: 'absent', left: num(m.left, 0, 600) };
    case 'revanche': return { k: 'revanche', mine: bool(m.mine) };
    case 'pong': return { k: 'pong', t: num(m.t, 0, 1e12) };
    case 'faute': return { k: 'faute', why: one(m.why, FAULTS) };
    default: return bad();
  }
};

/** Rend un message neuf, réduit aux champs connus, ou null s'il n'est pas recevable. */
const guard = <T>(read: (m: Raw) => T) => (v: unknown): T | null => {
  try { return read(rec(v)); } catch (e) { if (e instanceof Bad) return null; throw e; }
};
export const readToServer = guard(toServer), readToClient = guard(toClient);
export const parse = (raw: unknown): unknown => { if (typeof raw !== 'string' || raw.length > MAX_SIZE) return null; try { return JSON.parse(raw) as unknown; } catch { return null; } };
