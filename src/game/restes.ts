/** Ce que laissent au bord du chemin ceux qui se sont arrêtés : une pioche pour chacun de ceux qu'on a laissés partir, un masque pour chacun de ceux qu'on a abattus. À trois, on décide quoi en faire, et la règle change pour de bon. Texte et données. */
import type { FolkId, TaleLine } from '../core/types';

/** `n` : combien il y en a. `seen` : le héros s'est arrêté devant. `did` : ce qu'il en a fait. `said` : on lui en a parlé au village. */
export interface Pile { n: number; seen?: true; did?: 0 | 1; said?: true }
export type PileId = 'pioches' | 'masques';
export type Restes = Partial<Record<PileId, Pile>>;
export const PILE = 3;
/** Le fer de trois pioches. */
export const PILE_IRON = 6;

interface Deed { say: string; reply: string; /** Ce que cela change, en clair. */ rule: string; told: string; who: FolkId; word: string }
interface PileDef { title: string; /** Devant une, devant deux, devant trois. */ look: readonly [string, string, string]; count: readonly [string, string]; later: string; /** Une fois la chose faite, s'il en reste une trace. */ after: string; deeds: readonly [Deed, Deed] }
export const PILES: Readonly<Record<PileId, PileDef>> = {
  pioches: {
    title: 'Les pioches posées',
    look: [
      'Une pioche, tête en bas dans la neige, un chiffon noué au manche. Elle n’est pas tombée là. Celui que vous avez laissé partir l’a plantée au bord de votre route.',
      'Une deuxième pioche, à côté de la première. Le même nœud au chiffon, une autre main.',
      'Trois pioches debout, côte à côte. Les pas qui en repartent descendent tous vers la vallée. Aucun ne remonte à la mine.',
    ],
    count: ['Une pioche plantée au bord du chemin.', 'Deux pioches plantées au bord du chemin.'],
    later: 'Les laisser là pour l’instant',
    after: 'Trois manches vers le ciel. La neige tombe autour, et ne les couvre pas.',
    deeds: [
      { say: 'Les laisser debout, et le faire savoir', reply: 'Vous resserrez les trois nœuds. Quelque part sous les sapins, un pas s’arrête, puis s’éloigne sans se presser.', rule: 'Sur la route, les Sourds dorment plus profond.', told: 'Vous les avez laissées debout. Sur la route, les Sourds dorment plus profond.', who: 'lise', word: 'Trois pioches au bord du chemin, et personne au bout. J’ai changé ma ronde pour passer devant. Je ne sais pas pourquoi, cela me repose.' },
      { say: 'Les emporter à la forge', reply: 'Le fer est bon. Les chiffons restent dans la neige, défaits. Derrière vous, il n’y a plus un bruit.', rule: 'Six mesures de fer. Plus aucun Sourd ne s’arrêtera devant vous.', told: 'Vous les avez portées à la forge. Plus aucun Sourd ne s’arrête devant vous.', who: 'maud', word: 'Du fer de mine, trois fois forgé. Je l’ai pris, il est bon. Mais celui qui pose son outil au bord d’une route, d’habitude, il compte sur quelqu’un.' },
    ],
  },
  masques: {
    title: 'Les masques alignés',
    look: [
      'Un masque, posé droit contre une pierre, tourné vers le sentier. C’est celui d’un Sourd qui ne se défendait plus. Quelqu’un l’a redescendu jusqu’ici.',
      'Un deuxième masque, à côté du premier. Ils regardent l’endroit exact où vous passez.',
      'Trois masques en rang. Les attaches ont été recousues, une à une, avec du fil de cuir. On a pris son temps.',
    ],
    count: ['Un masque posé au bord du chemin.', 'Deux masques posés au bord du chemin.'],
    later: 'Passer votre chemin',
    after: 'Les trois masques regardent le sentier. Celui qui les a mis là n’est pas revenu.',
    deeds: [
      { say: 'Les enterrer sous les sapins', reply: 'La terre est dure, et il vous faut un long moment. Quand vous vous relevez, il y a une braise au loin, basse, immobile. Elle attend que vous ayez fini.', rule: 'Abattre l’un d’eux n’empêchera plus les autres de s’arrêter.', told: 'Vous les avez enterrés. Abattre l’un d’eux n’empêche plus les autres de s’arrêter.', who: 'anselin', word: 'On m’a montré trois petites bosses sous les sapins. J’y ai dit ce que je dis d’habitude. Ils n’entendent pas, je sais. Vous l’avez fait quand même.' },
      { say: 'Les laisser regarder', reply: 'Vous ne touchez à rien. Que ceux d’en haut les voient aussi, et qu’ils comptent.', rule: 'Un Sourd de moins sur la route. Plus aucun ne s’arrêtera devant vous.', told: 'Vous les avez laissés en vue. Il y a un Sourd de moins sur la route, et plus aucun ne s’arrête devant vous.', who: 'bremond', word: 'Le chemin sonne creux, depuis peu. Il y passe moins de monde. Je ne vous demande pas ce que vous y avez mis.' },
    ],
  },
};
export const PILE_IDS = Object.keys(PILES) as PileId[];
/** Un de plus. À trois, on n'en ajoute plus. */
export function lay(r: Restes, id: PileId): void { const p = (r[id] ??= { n: 0 }); if (p.did === undefined) p.n = Math.min(PILE, p.n + 1); }
/** Plus aucun ne s'arrête : on a pris leurs outils, ou laissé leurs morts en vue. */
export const closed = (r: Restes | undefined): boolean => r?.pioches?.did === 1 || r?.masques?.did === 1;
/** Un mort ne condamne plus les suivants. */
export const forgiven = (r: Restes | undefined): boolean => r?.masques?.did === 0;
/** Les dormeurs de la route n'entendent plus que de près. */
export const deep = (r: Restes | undefined): boolean => r?.pioches?.did === 0;
/** Un Sourd de moins en travers du chemin. */
export const shunned = (r: Restes | undefined): boolean => r?.masques?.did === 1;
/** Ce que l'on voit au bord du chemin : rien une fois emporté, ou enterré. Quand plus aucun ne s'arrête, la rangée laissée sans réponse s'en va aussi : elle promettait autre chose. */
export const standing = (r: Restes | undefined, id: PileId): number => { const p = r?.[id]; return !p || (p.did === undefined && closed(r)) || (p.did !== undefined && p.did !== (id === 'pioches' ? 0 : 1)) ? 0 : p.n; };
const BURIED = 'Vous les avez enterrés sous les sapins.';
/** Pour le journal, une fois que l'on s'est arrêté devant. */
export function pileLines(r: Restes | undefined): TaleLine[] {
  return PILE_IDS.flatMap((id): TaleLine[] => {
    const p = r?.[id], d = PILES[id]; if (!p?.seen || (p.did === undefined && closed(r))) return [];
    return [p.did !== undefined ? { title: d.title, text: id === 'masques' && p.did === 0 && closed(r) ? BURIED : d.deeds[p.did].told, state: 'unique' } : { title: d.title, text: p.n >= PILE ? d.look[2] : d.count[p.n === 2 ? 1 : 0], state: 'encours' }];
  });
}
/** Ce que quelqu'un en dit au village, une seule fois. */
export function pileWord(r: Restes | undefined, who: FolkId): string | null {
  for (const id of PILE_IDS) { const p = r?.[id]; if (p?.did === undefined || p.said) continue; const d = PILES[id].deeds[p.did]; if (d.who === who) { p.said = true; return d.word; } }
  return null;
}
export function cleanRestes(v: unknown): Restes | undefined {
  if (typeof v !== 'object' || v === null) return undefined; const out: Restes = {};
  for (const id of PILE_IDS) {
    const p = (v as Record<string, unknown>)[id]; if (typeof p !== 'object' || p === null) continue; const { n, seen, did, said } = p as Record<string, unknown>;
    if (n !== 1 && n !== 2 && n !== PILE) continue; const done = n === PILE && (did === 0 || did === 1);
    out[id] = { n, ...(seen === true || done ? { seen: true as const } : {}), ...(done ? { did: did as 0 | 1 } : {}), ...(done && said === true ? { said: true as const } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}
