/** Les quêtes du chemin : Aubin, que l'on ne rencontre qu'une fois blessé, ses rondes s'il s'en est remis, et un masque que personne n'a arraché. */
import type { ArmId, HeroId, RoadSpot } from '../../core/types';
import { CAIRN_COUNT, AUBIN_ARM, AUBIN_NEED, AUBIN_PACK, LEFT, ROUNDS, roundsOf, type RoundId } from '../tale';
import { TRAITS } from '../traits';
import type { RoadHost } from '.';

type At = readonly [x: number, z: number];
/** En local du chemin. Blessé, il s'est traîné à l'écart du sentier ; debout, il garde le tournant. Le masque est au bout du sentier haut. */
export const TALES = { hurt: [-25, 19], guard: [-21, 19], pack: [-22.1, 19.8], mask: [-35, -11], /** Au pied de chaque cairn, côté sentier. */ cairns: [[21, -16.6], [-23, -16.8], [-20, 12.6]] } as const satisfies Record<string, At | readonly At[]>;
/** Compter les dormeurs : distance d'arrêt, et secondes à y rester. */
export const COUNT = { near: 5, hold: 1.5 } as const;
/** Nuits tenues avant que chacun se montre. */
export const FROM = { aubin: 1, mask: 2 } as const;

const HURT = ['Vous êtes vrai ? Bon. Aubin, garde de la descente. Il n’y a plus de descente, et plus beaucoup de gardes.', 'Un coup de pioche au mollet. Il visait le genou. J’ai eu de la chance, il paraît.'] as const;
const ASK = 'Je peux attendre le jour, ou essayer de descendre. Il me manque quelque chose dans les deux cas. Le bandage prend deux mesures de cuir, le feu deux de résine. Qu’est-ce que vous faites ?';
const DEEDS = ['Lui bander la jambe, avec votre cuir', 'Lui laisser votre résine, pour un feu', 'Lui prendre le fer de sa lance', 'Revenir plus tard'] as const;
const REPLY = [
  'Serrez. Plus fort. Voilà. Demain, je remonte faire mon tour. Il y en aura un de moins sur votre route, je vous le dois.',
  'Ça prendra, même mouillé. Je passe la nuit ici, et je regarde qui passe. Revenez me voir, j’aurai fait un paquet de ce que les autres ont laissé.',
  'Tenez. Le fer est bon, c’est la hampe qui a lâché. Moi, je garde le bâton.',
] as const;
const AFTER = ['Ça tient. Allez, avant que je change d’avis.', 'Il prendra quand il fera plus froid. Allez-y.', 'Je descendrai en me tenant aux pierres. Ne vous retournez pas, ça ira mieux pour nous deux.'] as const;
const SHORT = 'Vos sacs sont vides. Revenez, je ne bouge pas.';
const WALKS = 'Je marche. De travers, mais je marche.', TEACH = 'Je vous montre comment on pose le pied, chez nous. Regardez.', CLEARED = 'J’ai fait mon tour avant vous : un Sourd de moins sur votre route.';
const WATCHED = 'J’ai regardé le feu toute la nuit, et eux aussi. Ils ne sont pas venus. On respire, on attend, on ne bouge pas. C’est tout ce que je sais, et maintenant vous aussi. Le paquet est pour vous.';
const ROUND_ASK = 'Il me reste une ronde à faire, et une jambe pour la faire. Vous en prenez une ? Elle vaut pour aujourd’hui.', NOT_NOW = 'Pas aujourd’hui';
const ON_IT = 'Vous y êtes encore ? Prenez votre temps. Moi, je compte les flocons.', KEPT = 'Ronde faite. Je l’écris, même si plus personne ne lit le registre.', MISSED = 'Ça arrive. J’en ai manqué une, moi aussi. Ça m’a coûté un mollet.', HOME = 'Rentrez au chaud. Moi, je tiens encore un peu.';
const MASK = 'Posé à plat sur la neige, face au ciel. Les attaches ne sont pas rompues. Celui qui le portait l’a ôté lui-même, et il est parti sans.', MASK_DEEDS = ['Le briser', 'Le tourner vers la vallée', 'Le garder sous le manteau', 'Le laisser'] as const, MASK_SEEN = 'Il regarde les lumières d’en bas. La neige ne l’a pas recouvert.';

export interface Around {
  show(id: RoadSpot, at: At | null, which?: ArmId | HeroId): void; say(speaker: string, text: string): void; took(id: RoadSpot, rare: boolean): void;
  /** Il reste des Sourds en travers du chemin. */ foes(): boolean; /** Mètres du dormeur le plus proche. */ asleep(): number; awake(): boolean;
  /** Où ils dorment. */ beds(): At; /** Le feu les prend dans leur sommeil. */ scorch(): void;
}
export class Recits {
  /** Phrases dites depuis l'arrivée. */ private said = 0; private held = 0; private goal = false;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get turn(): number { return this.host.progress.village.road.turn; }
  private get tale() { return this.host.progress.village.tale; }
  private get round() { const { round } = this.tale; return round && round.turn === this.turn ? round : null; }
  /** Au tour qui suit le bandage, Aubin a couché un Sourd. */
  get cleared(): boolean { const a = this.tale.aubin; return a?.did === 0 && this.turn === a.turn + 1; }
  private note(title: string, line: string, time = 5): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  enter(won: number, goal: boolean): void {
    const { around, tale, turn } = this, { progress } = this.host, a = tale.aubin; this.said = 0; this.held = 0; this.goal = goal;
    // Blessé, il attend aussi longtemps qu'il faut ; laissé sans lance, on ne le revoit plus, et ses rondes avec lui.
    const at = !a ? (won >= FROM.aubin ? TALES.hurt : null) : turn === a.turn ? TALES.hurt : a.did === 2 ? null : TALES.guard;
    around.show('passant:aubin', tale.logis?.who === 'aubin' ? null : at); around.show('butin:paquet', a?.did === 1 && turn > a.turn && a.thanked && !progress.looted('paquet') && turn === a.turn + 1 ? TALES.pack : null);
    around.show('butin:masque', (tale.masque === undefined ? won >= FROM.mask : tale.masque === 1) ? TALES.mask : null); this.cairns();
  }
  private cairns(): void {
    const { round, around } = this, on = round?.id === 'cairns';
    for (let i = 0; i < CAIRN_COUNT; i++) { const lit = on && round.lit.includes(i); around.show(`butin:lueur:${i}`, lit ? TALES.cairns[i]! : null); around.show(`butin:cairn:${i}`, on && !lit && !round.over ? TALES.cairns[i]! : null); }
  }
  /** Le chemin quitté vers le bas ou vers le haut ne change rien : la ronde dure le tour. */
  step(dt: number): void {
    const { round, around } = this; if (!round || round.over) return;
    // Au retour, la route est vide de toute façon : cela ne compte pas.
    if (round.id === 'menage') { if (this.goal && !around.foes()) this.end(true); return; }
    if (round.id !== 'compter') return;
    if (around.awake()) { this.end(false); return; }
    this.held = around.asleep() <= COUNT.near ? this.held + dt : 0; if (this.held >= COUNT.hold) this.end(true);
  }
  /** Tombé en route : la ronde s'arrête là, sauf les cairns, qui attendront. */
  fallen(): void { if (this.round && !this.round.over && this.round.id !== 'cairns') this.end(false); }
  private end(ok: boolean): void {
    const { round, host } = this; if (!round) return; const d = ROUNDS[round.id];
    host.progress.retell((t) => { t.round!.over = ok ? 'tenue' : 'manquee'; });
    if (!ok) { this.note('Ronde manquée', d.title); return; }
    host.progress.reward(d.got, d.gold); this.note('Ronde faite', d.gold ? `${d.title}. +${d.gold} or.` : d.title);
  }
  private learn(which: 'aubin' | 'masque', i: 0 | 1 | 2): void { const t = TRAITS[LEFT[which][i]]; this.note(`Trait : ${t.name}`, [t.text, t.cost, 'À changer dans la maîtrise.'].join(' '), 7); }

  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const { host, around, tale } = this, { progress } = host;
    if (loot === 'paquet') { if (progress.takeMatter('paquet', AUBIN_PACK)) around.took('butin:paquet', true); return true; }
    if (loot === 'masque') { if (!around.awake()) this.mask(); return true; }
    const m = /^cairn:([0-2])$/.exec(loot); if (!m) return loot.startsWith('lueur:');
    const i = Number(m[1]), { round } = this; if (round?.id !== 'cairns' || round.over || round.lit.includes(i)) return true;
    around.took(`butin:cairn:${i}`, false); progress.retell((t) => { t.round!.lit.push(i); }); const done = tale.round!.lit.length >= CAIRN_COUNT;
    if (done) this.end(true); else this.note('Un lumignon de plus', `${tale.round!.lit.length} sur ${CAIRN_COUNT}.`, 3); this.cairns(); return true;
  }
  private mask(): void {
    const { host, around, tale } = this, name = 'Un masque de Sourd'; if (tale.masque !== undefined) { around.say(name, MASK_SEEN); return; }
    host.open({ speaker: name, text: MASK, choices: [...MASK_DEEDS], onChoice: (i) => {
      if (i > 2 || tale.masque !== undefined) return; const did = i as 0 | 1 | 2; host.progress.retell((t) => { t.masque = did; }, LEFT.masque[did]);
      if (did !== 1) around.took('butin:masque', true); this.learn('masque', did);
    } });
  }
  talk(): void {
    const { host, around, tale, turn } = this, { progress } = host, a = tale.aubin, say = (t: string): void => around.say('Aubin', t);
    if (!a) {
      if (this.said < HURT.length) { say(HURT[this.said++]!); return; }
      host.open({ speaker: 'Aubin', text: ASK, choices: [...DEEDS], onChoice: (i) => { if (i < 3) this.help(i as 0 | 1 | 2); } }); return;
    }
    if (turn === a.turn || a.did === 2) { say(AFTER[a.did]); return; }
    if (!a.thanked) {
      const did = a.did; progress.retell((t) => { t.aubin!.thanked = true; }, LEFT.aubin[did]); this.learn('aubin', did);
      if (did === 1) { if (turn === a.turn + 1) around.show('butin:paquet', TALES.pack); say(WATCHED); } else say([WALKS, ...(this.cleared && this.goal ? [CLEARED] : []), TEACH].join(' ')); return;
    }
    const { round } = this; if (round) { say(round.over ? round.over === 'tenue' ? KEPT : MISSED : ON_IT); return; }
    if (!this.goal) { say(HOME); return; }
    const list = roundsOf(progress.roadFate, around.foes());
    host.open({ speaker: 'Aubin', text: ROUND_ASK, choices: [...list.map((r) => ROUNDS[r].say), NOT_NOW], onChoice: (i) => { const id = list[i]; if (id) this.start(id); } });
  }
  private help(i: 0 | 1 | 2): void {
    const { host, around, turn } = this, { progress } = host; if (this.tale.aubin) return;
    if (i < 2 && !progress.spend(i === 0 ? { cuir: AUBIN_NEED.cuir } : { resine: AUBIN_NEED.resine })) { around.say('Aubin', SHORT); return; }
    progress.retell((t) => { t.aubin = { did: i, turn }; }, i === 2 ? LEFT.aubin[2] : undefined);
    if (i === 2) { progress.takeArm('fer_aubin', AUBIN_ARM); this.learn('aubin', 2); }
    around.say('Aubin', REPLY[i]);
  }
  private start(id: RoundId): void { this.host.progress.retell((t) => { t.round = { id, turn: this.turn, lit: [] }; }); this.held = 0; this.cairns(); this.around.say('Aubin', ROUNDS[id].brief); }
}
