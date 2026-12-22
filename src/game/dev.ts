/** Outils de développement : `window.__jeu`. Jamais inclus dans la version livrée. */
import type { Card, HeroId } from '../core/types';
import { Bot } from './bot';
import type { Game } from './game';

export interface DevState {
  phase: string; ecran: string; lieu: string | null; heros: HeroId; pv: number; pvMax: number; endurance: number; vivant: boolean;
  position: [number, number, number]; vague: number; directeur: string; ennemis: number; niveau: number; renommee: string; victimes: number; or: number; temps: number;
  armes: string[]; dons: string[]; images: number;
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
  /** true : jouer sans capturer la souris (navigateur piloté). */
  sansCapture(on: boolean): void;
  graine(n: number): void;
  or(n: number): void;
  renommee(n: number): void;
}
declare global { interface Window { __jeu?: DevApi } }

const STEP = 1 / 60;
const round = (v: number): number => Math.round(v * 100) / 100;

export function install(game: Game): void {
  const bot = new Bot(game);
  game.onStep = (dt) => bot.step(dt);
  let frames = 0; let god = false;
  const count = (): void => { frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);

  const applyGod = (): void => {
    const p = game.ctx.player();
    // L'instance masque la méthode du prototype ; la retirer rend le héros mortel.
    if (god) p.receiveHit = () => 'ignored'; else Reflect.deleteProperty(p, 'receiveHit');
  };
  const state = (): DevState => {
    const p = game.ctx.player(); const { run } = game.progress; const s = game.progress.stats(); const { x, y, z } = p.position;
    return {
      phase: game.phase, ecran: game.ui.screen, lieu: game.places.id, heros: s.hero, pv: round(p.hp), pvMax: s.maxHp, endurance: round(p.stamina), vivant: p.alive,
      position: [round(x), round(y), round(z)], vague: game.director.wave + 1, directeur: game.director.state, ennemis: game.ctx.foes().aliveCount(),
      niveau: run.level, renommee: `${run.xp}/${run.xpNext}`, victimes: run.kills, or: run.gold, temps: round(run.time),
      armes: run.weapons.map((w) => `${w.unique ?? w.id} ${w.level}`), dons: run.gifts.map((g) => `${g.id} ${g.level}`), images: frames,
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
    sansCapture(on) { game.lock.ignored = on; },
    graine(n) { game.seed(n); },
    or(n) { game.progress.profile.gold += n; game.progress.save(); },
    renommee(n) { game.progress.addXp(n); },
  };
}
