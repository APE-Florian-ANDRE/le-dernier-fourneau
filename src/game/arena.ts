/** L'arène côté progression : champions, gains, et ce que l'interface demande à la Fosse. */
import type { CupView, DuelLink, DuelMode, DuelReport, NetFault, RivalView, ToClient } from '../core/duel';
import { PROTOCOL } from '../core/duel';
import type { GameActions, GrudgeView, HeroId, HeroStats, Look, Profile, StakeId } from '../core/types';
import type { Style } from '../duel/brain';
import { fit } from '../duel/rules';
import { HERO_BASE } from './balance';
import { advance, CUP, newCup, temper, temperView, type Cup } from './cup';
import { DUPLICATE_SHARDS, GEAR, type Gear } from './economy';

export interface Champion { id: string; name: string; title: string; hero: HeroId; line: string; gold: number; shards: number; /** Remet aussi une pièce précieuse. */ relic?: true; /** Parure qu'il porte. */ look: Look; style: Style }

/** Du plus indulgent au plus rude. `react` et `tell` baissent, le jugement monte ; vie, dégâts et souffle restent ceux du héros. */
export const CHAMPIONS: readonly Champion[] = [
  { id: 'perrine', name: 'Perrine Lagoutte', title: 'la Souffletière', hero: 'brenna', line: 'Je tiens le soufflet depuis l’enfance. Voyons si vous avez du souffle.', gold: 60, shards: 0,
    look: 'bleui', style: { react: 0.42, tell: 0.5, guard: 0.35, read: 0.55, parry: 0.05, dodge: 0.05, caution: 0.35, poise: 0, rest: 30, pace: [1.3, 2.2], chain: 0.1, taste: [4, 4, 1, 2, 0], cunning: 0.1, feint: 0, punish: 0.15, shove: 0, skill: 0.2, ring: 1.5, wobble: 0.06 } },
  { id: 'nielle', name: 'Nielle Corvaz', title: 'l’Œil du col', hero: 'sifa', line: 'Restez où vous êtes. C’est plus propre pour nous deux.', gold: 90, shards: 0,
    look: 'bleui', style: { react: 0.36, tell: 0.3, guard: 0.25, read: 0.65, parry: 0.12, dodge: 0.3, caution: 0.15, poise: 0.2, rest: 20, pace: [1.6, 2.6], chain: 0.3, taste: [3, 3, 1, 1, 3], cunning: 0.35, feint: 0.05, punish: 0.4, shove: 0.2, skill: 0.25, ring: 1.6, wobble: 0.19 } },
  { id: 'come', name: 'Côme Brandevin', title: 'le Portefaix', hero: 'oric', line: 'Un seul coup me suffit. J’ai tout mon temps pour le placer.', gold: 120, shards: 1,
    look: 'bleui', style: { react: 0.38, tell: 0.42, guard: 0.4, read: 0.6, parry: 0.08, dodge: 0.05, caution: 0.25, poise: 0.3, rest: 28, pace: [1.1, 1.9], chain: 0.15, taste: [2, 2, 1, 5, 0], cunning: 0.2, feint: 0, punish: 0.35, shove: 0.2, skill: 0.4, ring: 1.2, wobble: 0.05 } },
  { id: 'solenne', name: 'Solenne Ravier', title: 'la Haleuse', hero: 'ilse', line: 'J’ai sorti des bêtes plus lourdes que vous du torrent. Venez donc par ici.', gold: 140, shards: 1,
    look: 'bleui', style: { react: 0.33, tell: 0.34, guard: 0.45, read: 0.65, parry: 0.1, dodge: 0.15, caution: 0.3, poise: 0.35, rest: 25, pace: [0.8, 1.5], chain: 0.2, taste: [2, 2, 1, 1, 7], cunning: 0.4, feint: 0.1, punish: 0.5, shove: 0.35, skill: 0.45, ring: 0.9, wobble: 0.045 } },
  { id: 'mahaut', name: 'Mahaut Ferrecroix', title: 'la Riposte', hero: 'brenna', line: 'Frappez. J’apprends toujours beaucoup de la première erreur.', gold: 160, shards: 1,
    look: 'airain', style: { react: 0.27, tell: 0.24, guard: 0.85, read: 0.85, parry: 0.3, dodge: 0.2, caution: 0.3, poise: 0.52, rest: 22, pace: [0.45, 0.95], chain: 0.3, taste: [3, 3, 2, 3, 2], cunning: 0.75, feint: 0.4, punish: 0.95, shove: 0.3, skill: 0.15, ring: 0.7, wobble: 0.03 } },
  { id: 'gaspard', name: 'Gaspard Lorme', title: 'Double-Trempe', hero: 'oric', line: 'On m’a forgé deux fois. La première ne m’avait pas assez énervé.', gold: 210, shards: 2,
    look: 'airain', style: { react: 0.26, tell: 0.24, guard: 0.62, read: 0.75, parry: 0.22, dodge: 0.2, caution: 0.2, poise: 0.75, rest: 18, pace: [0.35, 0.85], chain: 0.5, taste: [4, 4, 2, 4, 1], cunning: 0.6, feint: 0.25, punish: 0.75, shove: 0.55, skill: 0.7, ring: 0.6, wobble: 0.03 } },
  { id: 'yselt', name: 'Yselt Crampon', title: 'la Cordée', hero: 'ilse', line: 'Je vous laisse choisir la distance. Une fois.', gold: 250, shards: 2,
    look: 'airain', style: { react: 0.24, tell: 0.18, guard: 0.8, read: 0.86, parry: 0.42, dodge: 0.35, caution: 0.35, poise: 0.95, rest: 20, pace: [0.28, 0.72], chain: 0.55, taste: [2, 2, 1, 2, 6], cunning: 0.75, feint: 0.25, punish: 0.92, shove: 0.75, skill: 0.75, ring: 0.7, wobble: 0.025 } },
  { id: 'hersande', name: 'Hersande Tisonnier', title: 'Maîtresse de la Fosse', hero: 'oric', line: 'Cette fosse a bu le nom de tous les autres. Donnez-lui le vôtre.', gold: 300, shards: 3, relic: true,
    look: 'braise', style: { react: 0.22, tell: 0.17, guard: 0.82, read: 0.88, parry: 0.5, dodge: 0.3, caution: 0.45, poise: 1, rest: 20, pace: [0.25, 0.7], chain: 0.6, taste: [3, 3, 2, 3, 2], cunning: 0.85, feint: 0.4, punish: 0.95, shove: 0.65, skill: 0.8, ring: 0.6, wobble: 0.02 } },
];
/** Partenaire d'entraînement : lisible, patient, sans récompense. */
const SPARRING: Style = { react: 0.36, tell: 0.42, guard: 0.45, read: 0.65, parry: 0.1, dodge: 0.12, caution: 0.25, poise: 0.15, rest: 26, pace: [1, 1.8], chain: 0.25, taste: [3, 3, 2, 2, 1], cunning: 0.3, feint: 0.05, punish: 0.3, shove: 0.25, skill: 0.4, ring: 1.1, wobble: 0.045 };
const PARTNERS: Readonly<Record<HeroId, string>> = { brenna: 'Apprentie au bouclier', oric: 'Apprenti au marteau', sifa: 'Apprentie à l’arc', ilse: 'Apprentie à la lance' };
export type Opponent = Omit<Champion, 'gold' | 'shards' | 'relic' | 'look'>;
export const sparring = (hero: HeroId): Opponent => ({ id: `entrainement:${hero}`, name: PARTNERS[hero], title: 'Partenaire d’entraînement', hero, line: 'Rien à gagner, rien à perdre. On y va doucement.', style: SPARRING });
/** Il a revu ses gardes : il lit mieux, et prévient un peu moins. Vie, dégâts et souffle ne changent pas. */
export const keener = (s: Style): Style => ({ ...s, react: s.react * 0.93, tell: s.tell * 0.92, guard: Math.min(0.9, s.guard + 0.08), parry: Math.min(0.55, s.parry + 0.06) });
export const championById = (id: string): Champion | null => CHAMPIONS.find((c) => c.id === id) ?? null;

/** La fiche de duel : les valeurs de départ du héros, aux règles de la Fosse. Ni équipement, ni améliorations, ni serments. */
export const duelSheet = (hero: HeroId): HeroStats => fit(HERO_BASE[hero]);

/** La pièce promise : la première précieuse des coffres qui manque encore. */
const relic = (p: Profile): Gear | undefined => GEAR.find((g) => g.rarity === 'précieux' && !g.quest && !p.gear.includes(g.id));
const shardText = (n: number): string => `${n} éclat${n > 1 ? 's' : ''} de scorie`;
const prize = (c: Champion, p: Profile): string => [`${c.gold} or`, c.shards && shardText(c.shards), c.relic && (relic(p)?.name ?? shardText(DUPLICATE_SHARDS['précieux']))].filter(Boolean).join(', ');
export const rivalViews = (p: Profile): RivalView[] => CHAMPIONS.map((c, i) => ({
  id: c.id, name: c.name, title: c.title, hero: c.hero, rank: i + 1, line: c.line, beaten: p.arena.beaten.includes(c.id), open: unlocked(p, i), reward: prize(c, p),
}));
const unlocked = (p: Profile, i: number): boolean => i === 0 || p.arena.beaten.includes(CHAMPIONS[i]!.id) || p.arena.beaten.includes(CHAMPIONS[i - 1]!.id);

/** Paie un champion à sa première défaite, jamais deux fois. Rend le gain en clair, ou null. L'appelant sauvegarde. */
export function claim(p: Profile, id: string): string | null {
  const c = championById(id);
  if (!c || p.arena.beaten.includes(id)) return null;
  const text = prize(c, p), g = c.relic ? relic(p) : undefined;
  p.arena.beaten.push(id); p.gold += c.gold; p.shards += c.shards;
  if (g) { p.gear.push(g.id); p.equipped[g.slot] ??= g.id; } else if (c.relic) p.shards += DUPLICATE_SHARDS['précieux'];
  return text;
}

/** Solde un combat de Coupe : paie, avance, et dit où l'on en est. Une égalité se rejoue. L'appelant sauvegarde. */
export function settleCup(p: Profile, c: Cup, won: boolean | null, rng: () => number): { view: CupView; reward?: string } {
  const all = won === true && advance(c, rng), view: CupView = {
    bout: c.bout + 1, of: c.field.length, held: c.held.map((t) => temperView(t, p.hero).name), offer: c.offer.map((t) => temperView(t, p.hero)),
    next: championById(c.field[c.bout + 1] ?? '')?.name ?? null, over: all ? 'gagnee' : won === false ? 'perdue' : null,
  };
  if (!won) return { view };
  p.gold += CUP.bout + (all ? CUP.gold : 0); if (all) { p.shards += CUP.shards; p.arena.cups++; }
  return { view, reward: all ? `${CUP.bout + CUP.gold} or, ${shardText(CUP.shards)}` : `${CUP.bout} or` };
}

/* ---------- le guichet ---------- */
/** Ce qui oppose deux duellistes. */
export interface DuelOrder { mode: DuelMode; rival: string | null; cup?: Cup; /** Revanche : ce que l'on a mis en jeu. */ stake?: StakeId; online?: { side: 0 | 1; hero: HeroId; name: string; look?: Look } }
export interface DeskHooks {
  profile(): Profile; me(): { hero: HeroId; name: string; server: string; look: Look | null };
  rng(): number;
  /** Le module réseau, chargé à la première demande. */ net(): Promise<(url: string) => DuelLink>;
  /** Revanche demandée, et son refus. */ grudge(): GrudgeView | null; refuse(): void;
  start(o: DuelOrder): void; rematch(): void; leave(): void; busy(): boolean;
  /** Le salon se tient au village : y revenir si l'on en est loin. Tenu une fois le salon ouvert. */ lounge(): Promise<void>;
  /** La demande n'a pas abouti. */ fault(why: NetFault | 'serveur'): void;
}
const HEROES: readonly HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];

/** Champions, salon et liaison, tels que l'interface les voit. Garde le lien en ligne de la première demande à l'adieu. */
export class ArenaDesk {
  report: DuelReport | null = null; mode: DuelMode | null = null; /** Un geste est en jeu. */ staked = false; link: DuelLink | null = null;
  /** Dernière demande en ligne ; survit à `drop`, pour réessayer. */ asked: string | null = null;
  /** Coupe en cours, tenue par le mode : quitter la Fosse y met fin. */ cup: Cup | null = null;
  private code: string | null = null; private turn = 0; private met = false; private opening = false;
  /** Messages arrivés pendant que la Fosse se charge. */ private early: ToClient[] = []; private ear: ((m: ToClient) => void) | null = null;
  constructor(private readonly h: DeskHooks) {}

  readonly actions: Omit<GameActions['arena'], 'replay'> = {
    rivals: () => rivalViews(this.h.profile()),
    state: () => ({ net: this.link?.state ?? (this.opening ? 'connexion' : 'ferme'), code: this.code, ping: this.link?.ping ?? 0, mode: this.mode, staked: this.staked }),
    last: () => this.report,
    fight: (id) => {
      if (this.h.busy()) return;
      const i = CHAMPIONS.findIndex((c) => c.id === id), p = this.h.profile();
      if (i >= 0 ? !unlocked(p, i) : id !== null && !HEROES.some((x) => id === `entrainement:${x}`)) return;
      this.drop();
      if (i < 0) this.h.start({ mode: 'entrainement', rival: id ?? `entrainement:${HEROES[Math.floor(this.h.rng() * HEROES.length)]!}` });
      else this.h.start({ mode: p.arena.beaten.includes(id!) ? 'entrainement' : 'defi', rival: id });
    },
    grudge: () => this.h.grudge(), refuse: () => { if (!this.h.busy()) this.h.refuse(); },
    stake: (id) => { const g = this.h.busy() ? null : this.h.grudge(); if (!g?.stakes.some((s) => s.id === id)) return; this.drop(); this.h.start({ mode: 'defi', rival: g.who, stake: id }); },
    online: (code) => { void this.call(code); },
    // Jusqu'à l'entrée dans la Fosse, on peut encore renoncer.
    cancel: () => { if (!this.ear) this.drop(); },
    rematch: () => this.h.rematch(), leave: () => this.h.leave(),
    cup: () => { const { beaten, cups } = this.h.profile().arena; return { open: beaten.length >= CUP.need, need: CUP.need, won: cups, prize: `${CUP.bouts * CUP.bout + CUP.gold} or, ${shardText(CUP.shards)}` }; },
    enterCup: () => {
      if (this.h.busy() || this.h.profile().arena.beaten.length < CUP.need) return;
      this.drop(); this.bout(newCup(CHAMPIONS.map((c) => c.id), () => this.h.rng()));
    },
    temper: (id) => { const { cup } = this; if (!this.h.busy() && cup && temper(cup, id)) this.bout(cup); },
  };

  private bout(cup: Cup): void { this.h.start({ mode: 'tournoi', rival: cup.field[cup.bout]!, cup }); }
  private async call(code: string | null): Promise<void> {
    this.drop(); this.asked = code; this.opening = true;
    const turn = this.turn; await this.h.lounge(); if (turn !== this.turn) return;
    const me = this.h.me(); let link: DuelLink;
    try { const open = await this.h.net(); if (turn !== this.turn) return; link = open(me.server); } catch (e) { if (turn === this.turn) { console.warn('[arène] réseau indisponible', e); this.drop(); this.h.fault('serveur'); } return; }
    this.opening = false; this.link = link;
    link.on((m) => { if (this.link === link) this.read(m); });
    link.onState((s) => { if (s === 'ferme' && this.link === link && !this.met) { this.drop(); this.h.fault('serveur'); } });
    link.send({ k: 'bonjour', v: PROTOCOL, hero: me.hero, name: me.name, ...(me.look && { look: me.look }) });
    link.send(code === null ? { k: 'chercher' } : code === 'nouveau' ? { k: 'creer' } : { k: 'rejoindre', code });
  }
  private read(m: ToClient): void {
    if (m.k === 'salon') this.code = m.code;
    else if (m.k === 'face' && !this.met) { this.met = true; this.h.start({ mode: 'ligne', rival: null, online: { side: m.side, hero: m.hero, name: m.name, ...(m.look && { look: m.look }) } }); }
    else if (m.k === 'faute' && !this.met) { this.drop(); this.h.fault(m.why); }
    else if (this.met) { if (this.ear) this.ear(m); else if (m.k !== 'pose') this.early.push(m); }
  }
  /** La Fosse est prête : elle écoute, à commencer par ce qui a déjà été dit. */
  attach(fn: (m: ToClient) => void): void { this.ear = fn; for (const m of this.early.splice(0)) fn(m); }
  /** Raccroche et oublie le salon. */
  drop(): void {
    this.turn++; const l = this.link; this.link = null; this.code = null; this.met = this.opening = false; this.ear = null; this.early.length = 0;
    l?.close();
  }
}
