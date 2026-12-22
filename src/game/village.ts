/** Interactions de Val-Tison : qui parle, et quel écran s'ouvre. */
import type * as THREE from 'three';
import type { Ctx, Ui } from '../core/types';
import { NIGHTS } from '../foes';
import { BENCH_LINES, BOONS, CONTRACTS, MARBLES } from './errands';
import type { GameProgress } from './progress';
import { anselinLine, DOOR_TELLERS, liseLine, liseTopics, MARBLES_DONE, marblesLost, maudLine, NEWS_LINES, NPC_NAME, tobinLine, WELCOME, type Teller } from './villagers';

export class VillageTalk {
  private greeted = false;
  private visits = { anselin: 0, tobin: 0, bench: 0 };
  /** Qui a déjà parlé de la dernière nuit, à ce retour. */
  private readonly told = new Set<Teller>();
  private turn = -1;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly ui: Ui, private readonly freeMouse: () => void, private readonly seat: (at: THREE.Vector3, yaw: number) => void) {}

  /** Les billes déjà ramassées ne reparaissent pas. */
  tidy(): void {
    const list = this.ctx.level().interactables, found = this.progress.village.marbles;
    for (let i = list.length - 1; i >= 0; i--) { const o = list[i]!; if (o.id.startsWith('bille:') && found.includes(index(o.id))) { if (o.prop) o.prop.visible = false; list.splice(i, 1); } }
  }

  private freshen(): void {
    const { turn } = this.progress.village;
    if (turn !== this.turn) { this.turn = turn; this.told.clear(); }
  }
  /** Le mot de chacun sur la nuit passée, une seule fois par retour ; null s'il l'a déjà dit. */
  private news(who: Teller): string | null {
    const { news } = this.progress.village;
    if (!news || this.told.has(who)) return null;
    this.told.add(who);
    return NEWS_LINES[who][news];
  }

  /** À l'arrivée : accueil de Lise la toute première fois, sinon Tobin accourt s'il a une nouvelle. */
  arrive(): void {
    this.freshen();
    if (!this.greeted && this.progress.profile.nightsWon === 0 && !this.progress.profile.seenGuide) {
      this.greeted = true;
      this.open('dialog', { speaker: NPC_NAME.lise, text: WELCOME });
      return;
    }
    this.greeted = true;
    if (this.progress.villageEvent()) this.event();
  }

  use(id: string): void {
    const { profile, village } = this.progress;
    this.freshen();
    switch (id) {
      // Un rabais ou un coffre offert s'annoncent d'abord : la nouvelle attend la visite suivante.
      case 'maud': this.open('shop', { note: (village.discount ? null : this.news('maud')) ?? maudLine(profile.nightsWon, village.discount) }); break;
      case 'anselin': this.open('chest', { note: (village.freeChests > 0 ? null : this.news('anselin')) ?? anselinLine(village.freeChests, this.visits.anselin++) }); break;
      // Le conseil de Lise sert à la nuit suivante : la nouvelle le précède, sans le remplacer.
      case 'lise': { const n = this.news('lise'), tip = liseLine(profile.nightsWon); this.lise(n ? `${n}\n${tip}` : tip); break; }
      case 'tobin': this.tobin(); break;
      case 'portail': this.nights(); break;
      case 'puits': this.prepare('puits', 'drink', 'well', 'L’eau vous glace les dents, puis les idées.', 'Un seau suffit. Le reste attendra votre retour.'); break;
      case 'foyer': this.prepare('foyer', 'warm', 'hearth', 'Vous remettez une bûche. La chaleur vous suit jusque dans les os.', 'Vous avez déjà chaud. Le feu, lui, se porte bien.'); break;
      case 'tableau': this.board(); break;
      case 'enclume': this.anvil(); break;
      default: this.spot(id);
    }
  }

  private spot(id: string): void {
    const i = index(id), { bus } = this.ctx;
    if (id.startsWith('banc:')) {
      const s = this.ctx.level().interactables.find((o) => o.id === id)?.seat;
      if (s) this.seat(s.at, s.yaw);
      bus.emit('village:act', { what: 'sit' });
      this.note('', this.news('banc') ?? BENCH_LINES[(this.visits.bench++ + i) % BENCH_LINES.length]!, 5);
    } else if (id.startsWith('porte:')) {
      const r = this.progress.knock(i), who = DOOR_TELLERS[i];
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'knock' });
      if (r.gold) bus.emit('village:act', { what: 'gift' });
      // Le don remplace la réplique : on ne refuse pas d'ouvrir en tendant de l'or.
      this.note(r.name, r.gold > 0 ? `La porte s’entrouvre. Une main vous tend ${r.gold} pièces, puis se retire.` : (who && this.news(who)) ?? r.line, 5);
    } else if (id.startsWith('bille:')) {
      const n = this.progress.marble(i);
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'marble' });
      this.tidy();
      this.note(`Bille ${n} sur ${MARBLES}`, n < MARBLES ? 'Du verre soufflé, encore tiède de lumière.' : 'Elles y sont toutes. Tobin sera content.');
    }
  }
  private note(title: string, line: string, time?: number): void { this.ctx.bus.emit('village:note', { title, line, time }); }
  private prepare(what: 'puits' | 'foyer', gesture: 'drink' | 'warm', act: 'well' | 'hearth', first: string, again: string): void {
    const b = BOONS[what === 'puits' ? 'eau' : 'chaleur'], ok = this.progress.prepare(what);
    this.ctx.bus.emit('hero:gesture', { what: gesture }); this.ctx.bus.emit('village:act', { what: act });
    this.note(ok ? `Prochaine nuit : ${b.text}` : '', ok ? first : again, 4);
  }
  private board(): void {
    const { village } = this.progress, list = this.progress.contracts(), cur = village.contract;
    const text = cur ? `Vous avez pris l’avis « ${CONTRACTS[cur].title} » : ${CONTRACTS[cur].text}. ${CONTRACTS[cur].gold} or à l’aube. Il ne se paie que si la nuit est tenue.`
      : `Trois avis sont cloués au bois. Un seul à la fois, payé à l’aube si la nuit est tenue.\n${list.map((c) => `${CONTRACTS[c].title} : ${CONTRACTS[c].text}, ${CONTRACTS[c].gold} or.`).join('\n')}`;
    this.ctx.bus.emit('hero:gesture', { what: 'reach' });
    this.open('dialog', {
      speaker: 'Le tableau', text, choices: cur ? ['Garder cet avis', 'Le reclouer'] : [...list.map((c) => CONTRACTS[c].title), 'Laisser'],
      onChoice: (i: number) => {
        const next = cur ? (i === 0 ? cur : null) : (list[i] ?? null);
        if (next === cur) return;
        this.progress.accept(next); this.ctx.bus.emit('village:act', { what: 'board' });
      },
    });
  }
  private anvil(): void {
    if (this.progress.village.used.includes('enclume')) { this.note(NPC_NAME.maud, 'Laissez le fer tranquille. On y reviendra après la nuit.', 4); return; }
    this.ctx.bus.emit('hero:gesture', { what: 'forge' });
    this.open('anvil', {
      onDone: (hits: number) => {
        const b = this.progress.sharpen(hits);
        return b ? `${BOONS[b].name}. Prochaine nuit : ${BOONS[b].text}.` : 'Le fer a refroidi de travers. Ce sera pour le prochain retour.';
      },
    });
  }
  private lise(text: string): void {
    const topics = liseTopics(this.progress.profile.nightsWon);
    this.open('dialog', {
      speaker: NPC_NAME.lise, text, choices: ['Voir le registre des nuits', ...topics.map((t) => t.ask), 'Plus tard'],
      onChoice: (i: number) => { if (i === 0) this.nights(); else { const t = topics[i - 1]; if (t) this.lise(t.answer); } },
    });
  }
  private tobin(): void {
    if (this.progress.villageEvent()) { this.event(); return; }
    const { village } = this.progress, say = (text: string): void => this.open('dialog', { speaker: NPC_NAME.tobin, text });
    if (this.progress.payMarbles()) { say(MARBLES_DONE); return; }
    if (village.marblesPaid) { say(this.news('tobin') ?? tobinLine(this.visits.tobin++)); return; }
    this.open('dialog', {
      speaker: NPC_NAME.tobin, text: this.news('tobin') ?? tobinLine(this.visits.tobin++), choices: ['Et tes billes ?', 'À plus tard'],
      onChoice: (i: number) => { if (i === 0) say(marblesLost(village.marbles)); },
    });
  }

  private event(): void {
    const e = this.progress.villageEvent();
    if (!e) return;
    this.open('dialog', {
      speaker: e.speaker, text: e.text, choices: e.choices,
      onChoice: (i: number) => { this.open('dialog', { speaker: e.speaker, text: this.progress.resolveEvent(i) }); },
    });
  }
  private nights(): void { this.open('nights', { nights: NIGHTS.map((n) => ({ index: n.index, name: n.name, intro: n.intro })), ready: this.progress.ready() }); }
  private open(screen: 'dialog' | 'shop' | 'chest' | 'nights' | 'anvil', data: unknown): void { this.freeMouse(); this.ui.show(screen, data); }
}
/** Numéro porté par l'identifiant : « porte:3 » → 3. */
const index = (id: string): number => Number(id.slice(id.indexOf(':') + 1));
