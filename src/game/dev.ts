/** Outils de développement : `window.__jeu`. Jamais inclus dans la version livrée. */
import type { Card, EliteId, FoeKind, HeroId, NightPlace, NightSpec, NpcId, OathId, Oaths, OathView, QuestState, QuestView } from '../core/types';
import { Vector3 } from 'three';
import { PASSAGES } from '../core/route';
import { NIGHTS } from '../foes/nights';
import { Bot } from './bot';
import type { Game } from './game';

export interface DevState {
  phase: string; ecran: string; lieu: string | null; heros: HeroId; pv: number; pvMax: number; endurance: number; vivant: boolean;
  position: [number, number, number]; vague: number; directeur: string; ennemis: number; niveau: number; renommee: string; victimes: number; or: number; temps: number;
  armes: string[]; dons: string[]; images: number; ferveur: number; elites: number; elan: number; eclats: number;
}
export interface DevApi {
  readonly game: Game;
  readonly 'état': DevState;
  /** Sans accent, pour les claviers qui n'en ont pas. */
  readonly etat: DevState;
  startNight(n: number, hero?: HeroId): Promise<DevState>;
  toVillage(): Promise<DevState>;
  god(on: boolean): void;
  killAll(): number;
  /** Avance la simulation de `seconds` sans rien afficher. Rend la main à l'écran suivant si le robot est éteint. */
  tick(seconds: number): DevState;
  bot(on: boolean): void;
  /** Le héros marche au clavier vers ce point du monde ; sans point, il s'arrête. Un seul nombre, de 1 à 5 : du lieu où l'on est au feu de cette nuit, puis au village. */
  marcher(x?: number, z?: number): void;
  /** true : jouer sans capturer la souris (navigateur piloté). */
  sansCapture(on: boolean): void;
  graine(n: number): void;
  or(n: number): void;
  renommee(n: number): void;
  /** Règle les serments donnés, sans toucher aux autres ; `{}` les relit. Ouvre le registre des serments au besoin. */
  serments(o?: Oaths): OathView[];
  /** Donne la pièce si besoin, puis la porte. */
  equiper(id: string): boolean;
  /** Amène la quête en cours de ce personnage (la première possible par défaut) à cet état. */
  quete(etat?: QuestState, npc?: NpcId): QuestView[];
  /** Fait apparaître un élite devant le héros ; rend son trait. */
  elite(trait?: EliteId, kind?: FoeKind): EliteId | null;
  /** Descend dans la Fosse contre ce champion (perrine, nielle, come, mahaut, gaspard, hersande), ou `entrainement:sifa`. */
  duel(rival?: string | null, hero?: HeroId): Promise<DevState>;
  /** Décide la manche en cours, puis avance jusqu'à la suivante ou au bilan. */
  manche(gagnee?: boolean): DevState;
  /** Règle le temps de combat restant, en secondes. */
  tempsDuel(secondes: number): void;
}
declare global { interface Window { __jeu?: DevApi } }

const STEP = 1 / 60;
const ORDER: readonly QuestState[] = ['scellee', 'offerte', 'active', 'prete', 'faite'];
const TRAITS: readonly EliteId[] = ['cuirasse', 'enrage', 'ardent', 'meneur'];
const round = (v: number): number => Math.round(v * 100) / 100;

export function install(game: Game): void {
  const bot = new Bot(game);
  /** Tournée en cours : jusqu'au feu de `to`, puis retour. */ let tour: { spec: NightSpec; to: NightPlace; back: boolean } | null = null;
  const next = new Vector3();
  const guide = (): void => {
    if (!tour) return;
    // Arriver au village efface le but : on le redit.
    if (!tour.back && game.trek.goal !== tour.spec) game.trek.aim(tour.spec);
    const level = game.places.current(), { id } = level, at = game.ctx.player().position, feu = level.interactables.find((i) => i.id === 'feu');
    if (!tour.back && id === tour.to && feu && Math.hypot(at.x - feu.position.x, at.z - feu.position.z) < feu.radius) tour.back = true;
    if (tour.back && id === 'village') { tour = null; bot.head(null); return; }
    if (id === tour.to && !tour.back) { bot.head(next.copy(feu!.position)); return; }
    const p = PASSAGES[id === 'village' ? 'portail' : id === 'chemin' ? (tour.back ? 'portail' : tour.to) : (id as NightPlace)];
    bot.head(next.set(p.at[0] + (p.a === id ? 1.5 : -1.5), 0, p.at[1]));
  };
  game.onStep = (dt) => { guide(); bot.step(dt); };
  let frames = 0; let god = false;
  const count = (): void => { frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);

  const applyGod = (): void => {
    const p = game.ctx.player();
    // L'instance masque la méthode du prototype ; la retirer rend le héros mortel.
    if (god) p.receiveHit = () => 'ignored'; else Reflect.deleteProperty(p, 'receiveHit');
  };
  const state = (): DevState => {
    const p = game.ctx.player(); const { run } = game.progress; const dir = game.phase === 'night' || (game.phase === 'report' && game.mode?.id === 'night') ? game.director : null; const s = game.progress.stats(); const { x, y, z } = p.position;
    return {
      phase: game.phase, ecran: game.ui.screen, lieu: game.places.id, heros: s.hero, pv: round(p.hp), pvMax: s.maxHp, endurance: round(p.stamina), vivant: p.alive,
      position: [round(x), round(y), round(z)], vague: (dir?.wave ?? 0) + 1, directeur: dir?.state ?? 'idle', ennemis: game.ctx.foes().aliveCount(),
      niveau: run.level, renommee: `${run.xp}/${run.xpNext}`, victimes: run.kills, or: run.gold, temps: round(run.time),
      armes: run.weapons.map((w) => `${w.unique ?? w.id} ${w.level}`), dons: run.gifts.map((g) => `${g.id} ${g.level}`), images: frames,
      ferveur: game.progress.mods().heat, elites: game.ctx.foes().list.filter((f) => f.alive && f.elite).length, elan: p.combo?.count ?? 0, eclats: game.progress.profile.shards,
    };
  };
  /** Le robot choisit ses cartes ; la main courante est relue depuis l'écran affiché. */
  let hand: Card[] = [];
  const show = game.ui.show.bind(game.ui);
  game.ui.show = (s, data) => {
    if (s === 'cards') hand = (data as { cards: Card[] }).cards;
    show(s, data);
    if (s === 'cards' && bot.on) setTimeout(pickNow, 600);
  };
  const pickNow = (): void => {
    if (!bot.on || game.ui.screen !== 'cards') return;
    const c = bot.choose(hand);
    if (c) game.pick(c);
  };

  window.__jeu = {
    game,
    get 'état'() { return state(); },
    get etat() { return state(); },
    async startNight(n, hero) {
      if (hero) game.progress.setHero(hero);
      await game.startNight(n, true);
      return state();
    },
    async toVillage() { await game.toVillage(); return state(); },
    god(on) { god = on; applyGod(); },
    killAll() {
      const list = game.ctx.foes().list.filter((f) => f.alive);
      for (const f of list) f.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: f.position.clone().setY(f.position.y + f.height * 0.6), push: f.position.clone().sub(game.ctx.player().position).setY(0).setLength(4) });
      return list.length;
    },
    tick(seconds) {
      bot.releaseAll();
      for (let i = Math.ceil(seconds / STEP - 1e-6); i > 0; i--) {
        if (game.ui.screen === 'cards') { if (!bot.on) break; pickNow(); }
        if (game.phase === 'loading' || game.phase === 'report') break;
        game.advance(STEP, true);
      }
      bot.releaseAll();
      return state();
    },
    bot(on) { bot.enable(on); if (on) game.lock.ignored = true; },
    marcher(x, z) {
      if (x !== undefined && z === undefined) { const spec = NIGHTS[x - 1]; if (!spec) return; game.lock.ignored = true; game.progress.profile.nightsWon = Math.max(game.progress.profile.nightsWon, x - 1); tour = { spec, to: spec.place, back: false }; return; }
      tour = null; bot.head(x === undefined || z === undefined ? null : new Vector3(x, 0, z)); },
    sansCapture(on) { game.lock.ignored = on; },
    graine(n) { game.seed(n); },
    or(n) { game.progress.profile.gold += n; game.progress.save(); },
    renommee(n) { game.progress.addXp(n); },
    serments(o = {}) {
      const { profile } = game.progress; const list = Object.entries(o) as [OathId, number][];
      if (list.length) profile.nightsWon = Math.max(1, profile.nightsWon);
      for (const [id, rank] of list) game.progress.setOath(id, rank);
      return game.progress.oaths();
    },
    equiper(id) {
      const { profile } = game.progress; const piece = game.progress.gear().items.find((g) => g.id === id);
      if (!piece) return false;
      if (!profile.gear.includes(id)) profile.gear.push(id);
      return piece.equipped || game.progress.equip(id);
    },
    quete(etat = 'prete', npc) {
      const { progress } = game; const want = ORDER.indexOf(etat);
      const q = progress.quests().find((k) => (!npc || k.npc === npc) && ORDER.indexOf(k.state) >= 1 && ORDER.indexOf(k.state) < want);
      if (q) {
        if (q.state === 'offerte') progress.acceptQuest(q.id);
        const mem = progress.profile.quests[q.npc];
        if (want >= 3 && mem) mem.count = q.goal;
        if (want >= 4) progress.claimQuest(q.id);
        progress.save();
      }
      return progress.quests();
    },
    async duel(rival = null, hero) {
      if (hero) game.progress.setHero(hero);
      await game.startDuel(rival);
      return state();
    },
    manche(gagnee = true) {
      const until = (ok: () => boolean): void => { for (let i = 0; i < 1200 && !ok(); i++) game.advance(STEP, true); };
      const open = (): boolean => !!game.duel?.opponent?.open || game.phase !== 'duel';
      until(open);
      const { duel } = game, foe = duel?.opponent, { player } = game.ctx;
      if (game.phase === 'duel' && foe) {
        // Il peut garder ou esquiver : on insiste.
        if (gagnee) until(() => {
          if (foe.alive && open()) foe.takeHit({ amount: 1e4, dir: 'left', kind: 'area', source: 'hero', point: foe.position.clone().setY(foe.position.y + 1.2), push: foe.position.clone().sub(player().position).setY(0).setLength(4) });
          return !foe.alive || !open();
        });
        else player().receiveHit({ amount: 1e3, dir: 'left', kind: 'light', from: foe.position.clone(), sourceId: foe.id, unblockable: true });
        until(() => !open()); until(open);
      }
      return state();
    },
    tempsDuel(secondes) { game.duel?.machine?.hurry(secondes); },
    elite(trait, kind = 'piocheur') {
      const { ctx } = game; const p = ctx.player(); const { mods, rng } = ctx;
      const at = p.position.clone(); at.x -= Math.sin(p.yaw) * 5; at.z -= Math.cos(p.yaw) * 5;
      // Le contrat ne nomme pas le trait : on force la chance, puis le tirage.
      if (mods) ctx.mods = () => ({ ...mods(), eliteChance: 1 });
      if (trait) ctx.rng = () => (TRAITS.indexOf(trait) + 0.5) / TRAITS.length;
      try { return ctx.foes().spawn(kind, at).elite ?? null; } finally { ctx.mods = mods; ctx.rng = rng; }
    },
  };
}
