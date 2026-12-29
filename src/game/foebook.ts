/** Carnet des Sourds : ce que l'on sait de chacun, et l'exercice qui l'apprend. Pur. */
import type { Answer, FoeKind, FoeNote, Profile } from '../core/types';

export interface FoeMove { /** Clé de l'attaque dans src/foes/specs.ts. */ id: string; name: string; sign: string; answer: string }
export interface FoePage { kind: FoeKind; name: string; first: number; text: string; moves: FoeMove[]; /** Lu après `need` Sourds de cette espèce abattus. */ weak: string; need: number; /** Se répète à l'exercice. */ drill: boolean }

/** Bonnes réponses de suite, sans blessure, pour qu'un Sourd soit appris. */
export const DRILL_GOAL = 5;
/** Dans l'ordre des nuits où on les rencontre. */
export const FOE_BOOK: readonly FoePage[] = [
  { kind: 'rodeur', name: 'Rôdeur', first: 1, need: 10, drill: true,
    text: 'Il court, tourne autour de vous et frappe seul. C’est contre lui qu’on apprend à lire un bras.',
    moves: [{ id: 'lame', name: 'La lame', sign: 'Le bras part du côté d’où viendra le coup.', answer: 'Gardez de ce côté. Au dernier instant, la garde devient une parade.' }],
    weak: 'N’importe quel coup interrompt son geste : frappez pendant qu’il arme.' },
  { kind: 'piocheur', name: 'Piocheur', first: 1, need: 10, drill: true,
    text: 'Plus lent, plus solide. Son pic retombe souvent deux fois.',
    moves: [
      { id: 'pic', name: 'Le pic', sign: 'Il arme loin, le plus souvent au-dessus de la tête.', answer: 'Parez, ou esquivez de côté : le coup est lourd.' },
      { id: 'reprise', name: 'La reprise', sign: 'Le second coup part plus vite, en général de l’autre côté.', answer: 'Changez votre garde de côté, ou sortez de sa portée après le premier.' }],
    weak: 'Un pic qui frappe le vide le laisse sans défense un long moment. Reculez d’un pas, puis revenez.' },
  { kind: 'arbaletrier', name: 'Arbalétrier', first: 2, need: 8, drill: true,
    text: 'Il se tient loin, vise longtemps et tire à travers la mêlée.',
    moves: [
      { id: 'trait', name: 'Le trait', sign: 'Une ligne rouge se fixe sur vous.', answer: 'Un pas de côté quand elle se fige. Une garde levée face à lui l’arrête aussi.' },
      { id: 'crosse', name: 'La crosse', sign: 'Il lâche sa visée quand vous êtes au contact.', answer: 'Un coup faible : gardez, puis frappez.' }],
    weak: 'Au contact, n’importe quel coup interrompt son tir. Courez sur lui dès que son carreau est parti.' },
  { kind: 'fouisseur', name: 'Fouisseur', first: 3, need: 8, drill: true,
    text: 'Une bête de sape. Elle tourne bas, hors de portée, puis saute.',
    moves: [
      { id: 'bond', name: 'Le bond', sign: 'Un trait rouge au sol, tout droit.', answer: 'Esquivez de côté, jamais en arrière.' },
      { id: 'morsure', name: 'La morsure', sign: 'Elle avance le museau, tout près.', answer: 'Gardez vers le bas.' }],
    weak: 'Un bond manqué la laisse étourdie plus d’une seconde : frappez à la réception.' },
  { kind: 'enclume', name: 'Porte-enclume', first: 4, need: 5, drill: true,
    text: 'Il porte ce qui l’écrase. Lent à tourner, très dur à arrêter.',
    moves: [
      { id: 'bloc', name: 'Le bloc', sign: 'Un cercle rouge au sol.', answer: 'Aucune garde ne tient : sortez du cercle.' },
      { id: 'chaine', name: 'La chaîne', sign: 'Il ramène le bras de côté, plus loin qu’on ne croit.', answer: 'Gardez de ce côté. La parade marche aussi sur lui.' }],
    weak: 'Le bloc tombé, il lui faut près de deux secondes pour le relever. Passez dans son dos.' },
  { kind: 'sonneur', name: 'Vorgar, le Sonneur', first: 5, need: 1, drill: false,
    text: 'La cloche marche avec lui. Il ne se répète pas à l’exercice : il se rencontre.',
    moves: [
      { id: 'battant', name: 'Le battant', sign: 'Un bras levé, puis des coups qui s’enchaînent à mesure qu’il s’échauffe.', answer: 'Gardez du même côté. Une parade l’ouvre.' },
      { id: 'cercle', name: 'Le cercle', sign: 'Un anneau rouge autour de lui.', answer: 'Reculez de cinq pas.' },
      { id: 'charge', name: 'La charge', sign: 'Un couloir rouge.', answer: 'Écartez-vous de côté.' },
      { id: 'masse', name: 'La masse', sign: 'Elle retombe juste après le cercle, à la fin du combat.', answer: 'Bougez encore, il vise l’endroit où vous êtes.' },
      { id: 'cloche', name: 'Le glas', sign: 'Il s’arrête et sonne.', answer: 'Frappez-le sans arrêt pour briser sa cloche.' }],
    weak: 'Tout grand coup qu’il manque le met à découvert, et il encaisse alors bien davantage.' },
  { kind: 'bouclier', name: 'Bouclier de fonte', first: 6, need: 8, drill: true,
    text: 'Un fondeur qui a gardé la porte de son four. Devant elle, les lames et les traits ne servent à rien.',
    moves: [
      { id: 'poussee', name: 'La poussée', sign: 'Il se tasse derrière la fonte, puis la jette en avant.', answer: 'Gardez vers le bas. Une parade ouvre sa porte.' },
      { id: 'ecrasement', name: 'L’écrasement', sign: 'La porte monte au-dessus de sa tête, un cercle rouge au sol.', answer: 'Aucune garde ne tient. Frappez son ventre nu, puis sortez du cercle.' }],
    weak: 'Une bourrade écarte la porte près de deux secondes. Il tourne lentement : son dos se prend aussi.' },
  { kind: 'lanterne', name: 'Porte-lanterne', first: 6, need: 6, drill: true,
    text: 'Il marche derrière les autres. Tant que sa lampe brûle, ceux qu’elle éclaire courent plus vite et frappent plus souvent.',
    moves: [{ id: 'perche', name: 'La perche', sign: 'Au contact, il ramène sa lampe de côté.', answer: 'Gardez de ce côté. Une parade souffle la lampe.' }],
    weak: 'Une bourrade éteint sa lampe sept secondes. L’abattre l’éteint pour de bon : allez le chercher.' },
  { kind: 'fondeuse', name: 'Ysaure, la Fondeuse', first: 7, need: 1, drill: false,
    text: 'Elle coulait les cloches. Elle attend au dernier feu des expéditions, et c’est le sol qu’elle vous prend.',
    moves: [
      { id: 'louche', name: 'La louche', sign: 'Le long manche recule à sa droite, puis balaie.', answer: 'Gardez de ce côté. Une parade l’ouvre.' },
      { id: 'versee', name: 'La versée', sign: 'Un cercle rouge, la poche levée.', answer: 'Sortez du cercle. La flaque y reste et brûle, vous comme les Sourds.' },
      { id: 'coulee', name: 'La coulée', sign: 'Un couloir rouge, quand vous êtes loin.', answer: 'Écartez-vous de côté, vers un sol encore libre.' },
      { id: 'puisee', name: 'La puisée', sign: 'Sa poche éteinte, elle court au feu et s’y penche.', answer: 'Frappez-la sans arrêt pour renverser sa poche. Sinon elle emporte une part du feu.' }],
    weak: 'D’un feu mort, elle ne tire presque rien. À vous de voir si le froid vaut ce prix.' },
];
export const FOE_KINDS: readonly FoeKind[] = FOE_BOOK.map((p) => p.kind);
export const pageOf = (kind: FoeKind): FoePage => FOE_BOOK.find((p) => p.kind === kind)!;

type Known = Pick<Profile, 'foes'>;
/** Le Rôdeur se connaît d'avance : on s'exerce avant sa première nuit. */
export const isMet = (p: Known, kind: FoeKind): boolean => kind === 'rodeur' || p.foes[kind] !== undefined;
export const canDrill = (p: Known, kind: FoeKind): boolean => pageOf(kind)?.drill === true && isMet(p, kind);
export const noteOf = (p: Known, kind: FoeKind): FoeNote => p.foes[kind] ?? { slain: 0, learned: false };
/** Pour écrire : crée la page au premier passage. */
export const pen = (p: Known, kind: FoeKind): FoeNote => (p.foes[kind] ??= { slain: 0, learned: false });
/** Une sauvegarde d'avant le carnet : les nuits tenues disent qui l'on a déjà vu. */
export function foesOf(nightsWon: number): Profile['foes'] {
  const out: Profile['foes'] = {};
  for (const p of FOE_BOOK) if (p.first <= nightsWon) out[p.kind] = { slain: 0, learned: false };
  return out;
}

/** Compte les réponses de suite. Une blessure, même garde levée du mauvais côté, repart de zéro. */
export class Drill {
  streak = 0; best = 0;
  /** Vrai une seule fois, quand l'objectif vient d'être atteint. */
  note(a: Answer): boolean {
    if (a === 'touche' || a === 'travers') { this.streak = 0; return false; }
    this.streak++;
    const won = this.streak === DRILL_GOAL && this.best < DRILL_GOAL;
    this.best = Math.max(this.best, this.streak);
    return won;
  }
}
