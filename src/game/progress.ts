import type { Card, ChestLoot, Ctx, Foe, HeroId, HeroStats, NightReport, Profile, Progress, RunState, ShopItem, VillageEvent } from '../core/types';
import { Arsenal } from './arsenal';
import { BANISHES, GOLD_BY_KIND, HERO_BASE, NIGHT_COUNT, REROLLS, nightBonus, xpToNext } from './balance';
import { applyCard, drawCards, readyUniques, RECIPES, type CardKey } from './cards';
import { chestCost, DUPLICATE_GOLD, EVENT_COST, EVENT_DISCOUNT, EVENT_IDS, EVENTS, rollGear, shopItems, sumBonus } from './economy';
import { BOONS, CONTRACTS, DOOR_GIFT, doorLine, edgeBoon, giftDoor, MARBLES, posted, type BoonId, type ContractId } from './errands';
import { browserStore, defaultProfile, defaultVillage, loadSave, writeSave, type Store, type VillageMemory } from './profile';
import { defeatHint, NightWatch } from './report';
import { arsenalPower, computeStats } from './stats';

/** Sourds abattus à partir desquels une nuit perdue compte comme un vrai retour. */
const REAL_NIGHT_KILLS = 10;

/** Le contrat Progress, plus ce dont la boucle de jeu a besoin. */
export interface GameProgress extends Progress {
  readonly village: Readonly<VillageMemory>;
  readonly inRun: boolean;
  addXp(n: number): void;
  addGold(n: number): void;
  /** Tire éventuellement un événement au retour au village. */
  rollVillageEvent(): void;
  setHero(h: HeroId): void;
  /** Préparatif du village ; false s'il a déjà servi depuis le dernier retour. */
  prepare(what: 'puits' | 'foyer'): boolean;
  /** Fin du passage à l'enclume : coups bien placés, de 0 à 3. */
  sharpen(hits: number): BoonId | null;
  contracts(): ContractId[];
  accept(id: ContractId | null): void;
  /** Ramasse une bille ; rend le nombre de billes retrouvées. */
  marble(i: number): number;
  /** Les billes sont toutes là : Tobin tient parole, une seule fois. */
  payMarbles(): boolean;
  /** Frappe à une porte. `gold` : pièces glissées par l'entrebâillement. */
  knock(i: number): { name: string; line: string; gold: number };
  /** Ce qui attend la prochaine nuit, en clair. */
  ready(): string[];
  resetProfile(): void;
  /** Retire les objets de l'arsenal de la scène. */
  clearArsenal(): void;
  dispose(): void;
}

const emptyRun = (): RunState => ({ level: 1, xp: 0, xpNext: xpToNext(1), gold: 0, kills: 0, time: 0, weapons: [], gifts: [], rerolls: 0, banishes: 0 });

export class ProgressImpl implements GameProgress {
  readonly run: RunState = emptyRun();
  readonly profile: Profile;
  readonly village: VillageMemory;
  inRun = false;
  private hero: HeroId;
  private readonly cached: HeroStats = { ...HERO_BASE.brenna };
  private readonly banned = new Set<CardKey>();
  private hand: Card[] = [];
  private blessed = false;
  /** La dernière nuit a compté : entrer puis abandonner ne fait pas tourner le village. */
  private counted = true;
  private boons: BoonId[] = [];
  private xpFrac = 0;
  private goldFrac = 0;
  private xpMul = 1;
  private goldMul = 1;
  private readonly watch: NightWatch;
  private readonly arsenal: Arsenal;
  private readonly off: (() => void)[] = [];

  constructor(private readonly ctx: Ctx, private readonly store: Store | null = browserStore()) {
    const s = loadSave(store);
    // ctx.settings reste LA référence partagée : on y recopie les réglages sauvegardés.
    Object.assign(ctx.settings, s.profile.settings);
    s.profile.settings = ctx.settings;
    this.profile = s.profile;
    this.village = s.village;
    this.hero = s.profile.hero;
    this.watch = new NightWatch(ctx.bus);
    this.arsenal = new Arsenal(ctx, this.run);
    this.off.push(ctx.bus.on('foe:death', (e) => this.onKill(e.foe)));
    this.recompute();
  }

  /* ---------- nuit ---------- */
  startRun(hero: HeroId): void {
    this.hero = hero; this.profile.hero = hero;
    this.arsenal.clear();
    Object.assign(this.run, emptyRun());
    this.run.weapons.push({ id: 'arme_heros', level: 1, cooldown01: 0 });
    this.run.rerolls = REROLLS + sumBonus(this.profile.upgrades, this.profile.gear).reroll;
    this.run.banishes = BANISHES;
    this.banned.clear(); this.hand = []; this.xpFrac = 0; this.goldFrac = 0;
    this.blessed = this.village.blessed; this.village.blessed = false;
    this.boons = this.village.boons; this.village.boons = [];
    // Les préparatifs partent avec la nuit : recharger la page en plein combat ne doit pas bloquer le puits.
    this.village.used = this.village.used.filter((u) => u === 'cadeau');
    this.watch.reset();
    this.inRun = true;
    this.recompute();
    this.save();
  }

  endRun(won: boolean, night: number): NightReport {
    const r = this.run; const p = this.profile;
    if (this.inRun && won) this.addGold(nightBonus(night));
    const before = p.best[night];
    const record = this.inRun && won && (before === undefined || r.time < before);
    const report: NightReport = { won, night, time: r.time, kills: r.kills, level: r.level, gold: r.gold, record };
    if (!won) report.hint = defeatHint(this.watch.log, r);
    if (this.inRun) {
      p.gold += r.gold;
      if (record) p.best[night] = r.time;
      if (won) p.nightsWon = Math.min(NIGHT_COUNT, Math.max(p.nightsWon, night));
      this.village.discount = false;
      const v = this.village;
      if (v.contract) {
        const c = CONTRACTS[v.contract], done = won && c.done(this.watch.log, r);
        report.contract = { text: `${c.title} : ${c.text}`, done, gold: c.gold };
        if (done) p.gold += c.gold;
        // Un avis manqué reste au clou tant que la nuit n'est pas tenue.
        if (won) v.contract = null;
      }
      this.counted = won || r.kills >= REAL_NIGHT_KILLS;
      if (this.counted) { v.used = []; v.turn++; v.news = report.contract?.done ? 'avis' : won ? 'tenue' : 'perdue'; } else v.used = v.used.filter((u) => u === 'cadeau');
    }
    this.inRun = false; this.blessed = false; this.boons = []; this.hand = [];
    this.arsenal.clear();
    this.recompute();
    this.save();
    return report;
  }

  update(dt: number, time: number): void {
    if (!this.inRun) return;
    this.run.time += dt;
    this.watch.log.low = Math.min(this.watch.log.low, this.ctx.player().hp / this.cached.maxHp);
    this.arsenal.update(dt, time);
  }

  addXp(n: number): void {
    if (!this.inRun || n <= 0) return;
    this.xpFrac += n * this.xpMul;
    const whole = Math.floor(this.xpFrac);
    this.xpFrac -= whole;
    this.run.xp += whole;
    while (this.run.xp >= this.run.xpNext) {
      this.run.xp -= this.run.xpNext;
      this.run.level++;
      this.run.xpNext = xpToNext(this.run.level);
      this.ctx.bus.emit('level:up', { level: this.run.level });
    }
  }

  addGold(n: number): void {
    this.goldFrac += n * this.goldMul;
    const whole = Math.floor(this.goldFrac + 1e-6);
    this.goldFrac -= whole;
    this.run.gold += whole;
  }

  private onKill(foe: Foe): void {
    if (!this.inRun) return;
    this.run.kills++;
    this.addGold(GOLD_BY_KIND[foe.kind]);
  }

  /* ---------- cartes ---------- */
  draw(): Card[] { return (this.hand = drawCards(this.run, this.hero, this.ctx.rng, { banned: this.banned })); }

  pick(c: Card): void {
    if (!this.inRun || !applyCard(this.run, c)) return;
    this.hand = [];
    const hp = this.cached.maxHp;
    this.recompute();
    // Un gain de PV maximum se ressent tout de suite.
    if (this.cached.maxHp > hp) this.ctx.player().heal(this.cached.maxHp - hp);
    if (c.kind === 'unique') this.ctx.bus.emit('unique:forged', { name: RECIPES.find((r) => r.id === c.id)?.name ?? c.name });
  }

  reroll(): Card[] | null {
    if (!this.inRun || this.run.rerolls <= 0) return null;
    this.run.rerolls--;
    const avoid = new Set(this.hand.map((c) => c.id));
    return (this.hand = drawCards(this.run, this.hero, this.ctx.rng, { banned: this.banned, avoid }));
  }

  banish(c: Card): Card[] | null {
    // Une unique prête ne se bannit pas : ce serait gâcher toute la nuit.
    if (!this.inRun || this.run.banishes <= 0 || c.kind === 'unique') return null;
    const i = this.hand.findIndex((k) => k.id === c.id);
    if (i < 0) return null;
    this.run.banishes--;
    this.banned.add(c.id);
    // Seule la carte bannie change ; les autres restent à leur place.
    const shown = new Set<CardKey>([...this.banned, ...this.hand.map((k) => k.id)]);
    const forged = readyUniques(this.run).length;
    const next = drawCards(this.run, this.hero, this.ctx.rng, { banned: shown, count: forged + 1 }).find((k) => k.kind !== 'unique');
    if (next) this.hand = this.hand.map((k, j) => (j === i ? next : k));
    else this.hand = this.hand.filter((_, j) => j !== i);
    return this.hand;
  }

  /* ---------- valeurs ---------- */
  stats(): HeroStats { return this.cached; }

  private recompute(): void {
    const input = { hero: this.hero, run: this.run, upgrades: this.profile.upgrades, gear: this.profile.gear, blessed: this.blessed, boons: this.boons };
    computeStats(this.cached, input);
    const p = arsenalPower(input);
    this.arsenal.setPower(p.damage, p.area);
    const b = sumBonus(this.profile.upgrades, this.profile.gear);
    this.xpMul = 1 + b.xp; this.goldMul = 1 + b.gold;
  }

  setHero(h: HeroId): void { this.hero = h; this.profile.hero = h; this.recompute(); this.save(); }

  /* ---------- village ---------- */
  private discount(): number { return this.village.discount ? EVENT_DISCOUNT : 0; }
  shop(): ShopItem[] { return shopItems(this.profile.upgrades, this.discount()); }

  buy(id: string): boolean {
    const item = this.shop().find((i) => i.id === id);
    if (!item || item.level >= item.max || this.profile.gold < item.price) return false;
    this.profile.gold -= item.price;
    this.profile.upgrades[id] = item.level + 1;
    this.recompute(); this.save();
    this.ctx.bus.emit('gold:spent', { amount: item.price });
    return true;
  }

  chestPrice(): number { return this.village.freeChests > 0 ? 0 : chestCost(this.profile.gear.length, this.discount()); }

  openChest(): ChestLoot | null {
    const price = this.chestPrice();
    if (this.profile.gold < price) return null;
    if (this.village.freeChests > 0) this.village.freeChests--;
    else { this.profile.gold -= price; this.ctx.bus.emit('gold:spent', { amount: price }); }
    const g = rollGear(this.ctx.rng, this.profile.gear);
    const loot: ChestLoot = { id: g.id, name: g.name, text: g.text, rarity: g.rarity };
    if (this.profile.gear.includes(g.id)) {
      const back = DUPLICATE_GOLD[g.rarity];
      this.profile.gold += back;
      loot.text = `Vous l’aviez déjà : le père Anselin vous en rend ${back} or.`;
    } else this.profile.gear.push(g.id);
    this.recompute(); this.save();
    this.ctx.bus.emit('chest:open', { rarity: g.rarity });
    return loot;
  }

  rollVillageEvent(): void {
    const v = this.village;
    if (!this.counted || v.event || this.profile.nightsWon < 1 || this.ctx.rng() > 0.65) return;
    const c = EVENT_IDS.filter((id) => id !== v.last && !(id === 'marchand_ambulant' && v.discount));
    v.event = c[Math.floor(this.ctx.rng() * c.length)] ?? null;
    this.save();
  }

  villageEvent(): VillageEvent | null { return this.village.event ? EVENTS[this.village.event] : null; }

  resolveEvent(choice: number): string {
    const v = this.village; const id = v.event;
    if (!id) return '';
    let text: string;
    if (id === 'marchand_ambulant') {
      v.discount = choice === 0;
      text = choice === 0 ? 'J’y cours ! Maud et le père Anselin te feront trente pour cent de moins, jusqu’à la prochaine nuit.' : 'Comme tu veux. Sa mule a mangé mon bonnet, de toute façon.';
    } else if (id === 'blesse_du_col') {
      if (choice === 0 && this.profile.gold < EVENT_COST) {
        // L'événement reste ouvert : le joueur peut revenir avec de quoi payer.
        return 'Tu n’as pas assez… Je lui tiens la main en attendant. Reviens vite.';
      }
      if (choice === 0) {
        this.profile.gold -= EVENT_COST; v.blessed = true;
        this.ctx.bus.emit('gold:spent', { amount: EVENT_COST });
        text = 'Il dormira. Il m’a dit où ils sont fragiles, sous le masque, et il t’a laissé sa cotte. Prochaine nuit : PV +15, dégâts +8 %.';
      } else text = 'Il n’a rien dit. Il a juste tourné la tête vers la montagne.';
    } else { v.freeChests++; text = 'Le coffre est chez le père Anselin. Tu me montreras ce qu’il y a dedans ?'; }
    v.last = id; v.event = null;
    this.save();
    return text;
  }

  private once(what: string): boolean {
    if (this.village.used.includes(what)) return false;
    this.village.used.push(what);
    return true;
  }
  prepare(what: 'puits' | 'foyer'): boolean {
    if (!this.once(what)) return false;
    this.village.boons.push(what === 'puits' ? 'eau' : 'chaleur');
    this.save();
    return true;
  }
  sharpen(hits: number): BoonId | null {
    if (!this.once('enclume')) return null;
    const b = edgeBoon(hits);
    if (b) this.village.boons.push(b);
    this.save();
    return b;
  }
  contracts(): ContractId[] { return posted(this.village.turn); }
  accept(id: ContractId | null): void { this.village.contract = id; this.save(); }
  marble(i: number): number {
    const m = this.village.marbles;
    if (i >= 0 && i < MARBLES && !m.includes(i)) { m.push(i); m.sort((a, b) => a - b); this.save(); }
    return m.length;
  }
  payMarbles(): boolean {
    const v = this.village;
    if (v.marblesPaid || v.marbles.length < MARBLES) return false;
    v.marblesPaid = true; v.freeChests++;
    this.save();
    return true;
  }
  knock(i: number): { name: string; line: string; gold: number } {
    const gold = i === giftDoor(this.village.turn) && this.profile.nightsWon > 0 && this.once('cadeau') ? DOOR_GIFT : 0;
    if (gold) { this.profile.gold += gold; this.save(); }
    return { ...doorLine(i, this.profile.nightsWon), gold };
  }
  ready(): string[] {
    const v = this.village, out = v.boons.map((b) => `${BOONS[b].name}, ${BOONS[b].text}`);
    if (v.blessed) out.push('Cotte du blessé, PV +15, dégâts +8 %');
    if (v.contract) out.push(`Avis : ${CONTRACTS[v.contract].text}, ${CONTRACTS[v.contract].gold} or`);
    return out;
  }
  pledge(): string | null {
    const id = this.village.contract;
    return this.inRun && id ? `Avis : ${CONTRACTS[id].text}, ${CONTRACTS[id].at(this.watch.log)}` : null;
  }

  resetProfile(): void {
    Object.assign(this.profile, defaultProfile(this.ctx.settings));
    Object.assign(this.village, defaultVillage());
    this.inRun = false; this.counted = true; this.recompute(); this.save();
  }
  save(): void { writeSave(this.store, { profile: this.profile, village: this.village }); }
  clearArsenal(): void { this.arsenal.clear(); }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; this.watch.dispose(); this.arsenal.dispose(); }
}

export const createGameProgress = (ctx: Ctx, store?: Store | null): GameProgress => new ProgressImpl(ctx, store);
