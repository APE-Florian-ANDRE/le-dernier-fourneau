/** Mathurin, l'homme sans masque : épargné une nuit, on le retrouve sur le chemin. Il n'entend pas et ne parle pas ; il montre, et l'on choisit où il ira. */
import type { Matter, RoadSpot } from '../../core/types';
import { SWAP, type Doux } from '../tale';
import type { RoadHost } from '.';
import type { Around } from './recits';

/** En local du chemin : où il attend, puis garde la route ; et la dernière lanterne avant le portail. */
export const PLACES_OF = { wait: [8.6, 5.7], gate: [9.5, 22.8] } as const;
const ID: RoadSpot = 'passant:mathurin', NAME = 'Mathurin', NOBODY = 'L’homme sans masque';
const MEET = 'C’est lui, celui de cette nuit. Il vous a vu venir, il ne vous a pas entendu. Il touche son oreille : du plomb, coulé jusqu’au fond.';
/** Ce qu'il montre du masque, selon ce que l'on en a fait : brisé, tourné vers la vallée, gardé. */
const MASK = [
  'Il ouvre la main : des éclats de fonte. Ceux du masque que vous avez brisé, là-haut. Il hoche la tête, et les laisse tomber dans la neige.',
  'Il montre le haut du sentier, où son masque regarde la vallée. Puis il pose la main à plat sur son cœur.',
  'Il regarde votre manteau, à l’endroit où pèse le masque. Il ne le réclame pas.',
] as const, BARE = 'Il passe la main sur son visage nu, puis montre le haut du sentier. Ce qu’il portait est resté là-bas.';
const ASK = 'Du bout de sa botte, il trace un nom dans la neige : Mathurin. Puis trois traits, et il attend. Les lumières d’en bas. Le chemin. La mine.';
const WAYS = ['Montrer les lumières de Val-Tison', 'Montrer le chemin', 'Montrer la mine', 'Lui faire signe d’attendre'] as const;
const REPLY = [
  'Il regarde les fenêtres un long moment. Il n’ira pas jusqu’aux portes, il le montre bien. Mais jusqu’à la dernière lanterne, oui.',
  'Il se tourne vers les sapins, là où les autres dorment debout. Il les connaît. Il se frappe la poitrine, une fois.',
  'Il ferme les yeux, puis fait oui. Il en reste en bas qui n’ont pas choisi. Il montre le feu, puis vous : il repassera se chauffer.',
] as const, AFTER = ['Il compte déjà sur ses doigts. Il vous attendra au portail, demain.', 'Il est déjà à son affaire, l’œil sur les sapins.', 'Il regarde vers le haut. Il partira quand vous ne regarderez plus.'] as const;
const SORT = 'Il montre votre sac, puis la terre à ses pieds, où tout est trié sous la neige. Deux doigts, puis un. Deux mesures de ce que vous avez de trop, une de ce qui vous manque.';
const WANT: Readonly<Record<Matter, string>> = { fer: 'Montrer la ferraille', cuir: 'Montrer le cuir', resine: 'Montrer la résine' }, KINDS: readonly Matter[] = ['fer', 'cuir', 'resine'];
const DEAL = 'Il pèse, il trie, il vous tend votre part. Le compte y est.', POOR = 'Il regarde votre sac, et secoue la tête. Il n’y a pas deux mesures à y prendre.', NOTHING = 'Ne rien échanger';
const LEAD = 'Il montre les sapins, puis le fond du vallon. Il peut les emmener marcher, et le chemin sera vide à votre prochain départ. Vide de ce qu’ils portent, aussi.';
const LEADS = ['Lui faire signe d’y aller', 'Lui faire signe de les laisser'] as const, GONE = 'Il lève la main. Demain, donc.', LEFT_BE = 'Il hausse les épaules, et reprend sa garde.', SOON = 'Il montre les sapins, puis le fond du vallon. C’est entendu.', EMPTY = 'Il montre la neige, sans une trace neuve. Ils sont loin. Il a l’air content de lui.';

const OFFER = 'Il montre le feu, là-haut, puis vous, puis lui. Il ouvre ses deux mains, vides, et les referme d’un coup sur son propre poignet. Il ne frappera pas. Il retiendra.';
const OFFER_AGAIN = 'Il montre le feu, puis vous. Il se tient le côté en se redressant, et vous fait signe que ce n’est rien. S’il tombe encore, il ne se relèvera pas. Il le sait. Il attend.';
const SIDES = ['Lui faire signe de venir', 'Lui faire signe de rester'] as const, COMES = 'Il passera par les sapins, plus vite que vous. Il sera au feu avant vous.', STAYS = 'Il baisse les mains. Il n’a pas l’air fâché.', AHEAD = 'Il montre les sapins, puis le feu. C’est entendu.';

export class Mathurin {
  /** On monte vers une nuit ordinaire. */ private up = false; private asked = false;
  /** Phrases passées depuis l'arrivée. */ private said = 0;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get turn(): number { return this.host.progress.village.road.turn; }
  private get doux(): Doux | undefined { return this.host.progress.village.tale.doux; }
  /** Ce tour-ci, il a emmené les Sourds ailleurs. */
  get cleared(): boolean { return this.doux?.lead === this.turn; }

  enter(up: boolean): void {
    const { doux: d } = this; this.said = 0; this.up = up; this.asked = false; if (!d || d.step === 'abattu' || d.chutes === 2 || d.avec === this.turn || this.host.progress.village.tale.logis?.who === 'mathurin') { this.around.show(ID, null); return; }
    // Il tient sa place le jour même ; ensuite, chacun va où on lui a montré.
    const at = d.step === 'epargne' || d.turn === this.turn || d.did === 1 ? PLACES_OF.wait   : d.did === 0 ? PLACES_OF.gate : up && this.host.progress.offersHold ? PLACES_OF.wait : null; this.around.show(ID, at);
  }
  talk(): void {
    const { doux: d, host, around } = this, { progress } = host; if (!d || d.step === 'abattu') return;
    if (d.step === 'epargne') {
      if (this.said === 0) { this.said++; around.say(NOBODY, MEET); return; } const { masque } = progress.village.tale;
      if (this.said === 1) { this.said++; around.say(NOBODY, masque === undefined ? BARE : MASK[masque]); return; }
      host.open({ speaker: NAME, text: ASK, choices: [...WAYS], onChoice: (i) => {
        if (i > 2 || this.doux?.step !== 'epargne') return; const did = i as 0 | 1 | 2; progress.retell((t) => { t.doux = { step: 'dit', did, turn: this.turn }; }); around.say(NAME, REPLY[did]);
      } }); return;
    }
    if (d.avec === this.turn) { around.say(NAME, AHEAD); return; }
    if (this.up && !this.asked && progress.offersHold) {
      host.open({ speaker: NAME, text: d.chutes ? OFFER_AGAIN : OFFER, choices: [...SIDES], onChoice: (i) => { if (i === 0) { if (progress.bring()) around.say(NAME, COMES); } else if (i === 1) { this.asked = true; around.say(NAME, STAYS); } } }); return;
    }
    const did = d.did ?? 0; if (d.turn === this.turn || did === 2) { around.say(NAME, AFTER[did]); return; }
    if (did === 0) { this.trade(); return; }
    if (this.cleared) { around.say(NAME, EMPTY); return; } if ((d.lead ?? 0) > this.turn) { around.say(NAME, SOON); return; }
    host.open({ speaker: NAME, text: LEAD, choices: [...LEADS], onChoice: (i) => { if (i === 0) progress.retell((t) => { t.doux!.lead = this.turn + 1; }); around.say(NAME, i === 0 ? GONE : LEFT_BE); } });
  }
  /** Il prend dans ce que l'on a le plus ; jamais dans ce que l'on demande. */
  private trade(): void {
    const { host, around } = this, { progress } = host;
    host.open({ speaker: NAME, text: SORT, choices: [...KINDS.map((k) => WANT[k]), NOTHING], onChoice: (i) => {
      const want = KINDS[i]; if (!want) return; const { matter } = progress.profile, from = KINDS.filter((k) => k !== want).sort((a, b) => matter[b] - matter[a])[0]!;
      if (!progress.spend({ [from]: SWAP })) { around.say(NAME, POOR); return; } progress.reward({ [want]: 1 }, 0); around.say(NAME, DEAL);
    } });
  }
}
