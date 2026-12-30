/** Ce qu'un personnage laisse trancher une fois sa quête rendue, ou, pour Odile, dès qu'elle a rouvert son étal. Deux réponses, aucun gain chiffré : le village en garde la trace (world/village/deeds.ts). La poche d'Ysaure et la grande cloche, elles, changent aussi une règle : une trempe de plus, ou un feu qui repart ; un répit au bord de la chute, ou une dernière vague moins nombreuse (`glas.ts`). */
import type { FolkId } from '../core/types';

export interface Answer { say: string; reply: string; /** Ce que l'on lit devant l'ouvrage ; vide s'il est hors de portée. */ name: string; seen: string }
export interface Choice { npc: FolkId; ask: string; answers: readonly [Answer, Answer] }
export const CHOICES = {
  maud_4: {
    npc: 'maud', ask: 'Reste à savoir où la poser. Ici, elle reprendrait le travail. Sur la place, n’importe qui pourrait la frapper, et se rappeler la note. Je n’arrive pas à choisir. Choisissez, vous.',
    answers: [
      { say: 'À la forge, qu’elle serve', reply: 'Alors elle servira. Je lui fais une place près du bac. À votre prochain retour, elle aura repris.', name: 'L’enclume de sa mère', seen: 'Il lui manque un coin. Le reste est poli par trente ans de manches.' },
      { say: 'Sur la place, pour tous', reply: 'Bon. Je la fais porter près du foyer, avec un marteau dessus. Ils vont me rendre folle, à la frapper. Merci.', name: 'L’enclume de sa mère', seen: 'Vous frappez. La note monte, claire, et deux volets s’ouvrent pour l’écouter.' },
    ],
  },
  maud_6: {
    npc: 'maud', ask: 'Elle en trouvera une autre, la fonte ne manque pas là-haut. Mais celle-ci est à nous. Je peux la remettre au travail, et en verser un peu dans votre lame. Ou la poser sur la place, pleine de braise, pour qu’on en emporte quand on part loin. Que voulez-vous ?',
    answers: [
      { say: 'À la forge, qu’elle verse encore', reply: 'Alors je verserai. À l’enclume, vous aurez un choix de plus. Et ne respirez pas pendant que cela coule.', name: 'La poche d’Ysaure', seen: 'Le manche a deux creux. Maud y pose les mains sans y penser.' },
      { say: 'Sur la place, pleine de braise', reply: 'Bon. Prenez-en une pelletée avant chaque expédition. Si un feu vous meurt dans les mains, elle le fera repartir. Une fois, pas davantage.', name: 'La poche d’Ysaure', seen: 'Elle tient la braise depuis hier. Quelqu’un y remet une bûche, et personne ne dit qui.' },
    ],
  },
  anselin_4: {
    npc: 'anselin', ask: 'Il reste leurs masques. Trois, que personne ne réclame. Je peux les accrocher près du portail, à la vue de ceux qui montent. Ou les mettre en terre, avec des pierres dessus. Vous les avez vus de plus près que moi.',
    answers: [
      { say: 'Au portail, qu’on les voie', reply: 'J’y pendrai aussi les jetons. On passera devant chaque soir. C’est peut-être ce qu’il faut.', name: 'Les masques sans nom', seen: 'Trois masques, et des jetons qui tintent au vent. Quelqu’un a laissé du pain au pied.' },
      { say: 'En terre, qu’ils se reposent', reply: 'Sous les sapins, au bout du chemin. Je dirai quelques mots. Je ne mentirai pas, cette fois.', name: 'Les masques sans nom', seen: 'Des pierres sèches, une petite flamme à l’abri. La neige tient tout autour, jamais dessus.' },
    ],
  },
  lise_2: {
    npc: 'lise', ask: 'Il me reste de l’huile pour un seul ouvrage. Un feu de guet au-dessus du portail : on le verrait de toute la vallée, et de plus haut. Ou des lanternes le long du chemin, pour ceux qui n’osent plus marcher jusque-là. Que feriez-vous ?',
    answers: [
      { say: 'Le feu de guet, en haut', reply: 'Je monterai l’allumer moi-même. S’il reste quelqu’un là-haut, il saura où nous sommes.', name: '', seen: '' },
      { say: 'Les lanternes du chemin', reply: 'Alors le chemin sera clair. J’ai vu trop de gens s’arrêter là où finit la lumière.', name: 'Les lanternes du chemin', seen: 'L’huile est neuve, la mèche droite. Lise passe les vérifier chaque soir.' },
    ],
  },
  glas: {
    npc: 'lise', ask: 'Le soir où Vorgar s’est tu, la neige a glissé derrière le puits. Dessous, il y avait une cloche plus haute que Tobin, fendue. La sienne n’en était que l’écho. À dix, avec un traîneau, on peut la bouger une fois. On la pend ici, et quand vous serez près de tomber, je frappe : ils n’entendent qu’elle, ils s’arrêteront. Ou on la rend au fond, d’où elle vient. Ceux qui montent les derniers l’entendront, et quelques-uns feront demi-tour. Que voulez-vous ?',
    answers: [
      { say: 'Qu’on la pende ici', reply: 'Alors je garderai le maillet. Une fois par nuit, pas deux : fendue comme elle est, elle n’y tiendrait pas. À votre prochain retour, elle sera sur la place.', name: 'La grande cloche', seen: 'La fêlure monte jusqu’à l’épaule. Vous posez la main dessus, et elle bourdonne encore.' },
      { say: 'Rendez-la au fond', reply: 'On la descendra au bout des cordes, sans un mot. À la dernière vague, un sur quatre restera en bas avec elle. Vous aurez moins à craindre, et moins à prendre.', name: 'La grande cloche', seen: 'Le traîneau est revenu vide. Il reste un éclat de bronze sur les planches, et personne n’y touche.' },
    ],
  },
  odile_1: {
    npc: 'odile', ask: 'Mon four donne plus de pain que nous n’avons de bouches. C’est nouveau. Je peux garnir une maie près du foyer, que chacun se serve sans frapper aux portes. Ou la laisser au portail, la nuit, pour ceux du fond. Ils ont mangé de mon pain trente ans. On ne sait jamais ce qui leur reste.',
    answers: [
      { say: 'Près du foyer, pour le village', reply: 'Alors ce sera la table de tout le monde. Il faudra que je cuise plus tôt. Tant mieux, je ne dormais pas.', name: 'La fournée d’Odile', seen: 'Elle était pleine ce matin. Personne ne dit qui s’est servi, et personne ne le demande.' },
      { say: 'Au portail, pour ceux du fond', reply: 'On dira que je suis folle. Je couperai les tranches épaisses, ils ont les mains lourdes, à présent.', name: 'La fournée d’Odile', seen: 'Il y avait une miche de plus hier soir. Le linge a été replié avec soin.' },
    ],
  },
  tobin_2: {
    npc: 'tobin', ask: 'Dis, si papa redescend la nuit, il faut qu’il voie que je l’attends. J’ai le reste du ruban de maman. Ou alors je remets son vieux wagonnet en état, comme ça il aura sa place près du feu. Tu ferais quoi, toi ?',
    answers: [
      { say: 'Noue le ruban au mât', reply: 'Tout en haut ! Je vais demander à Hughes de me porter. Tu le verras dès que tu reviens.', name: 'Le ruban bleu', seen: 'Quatre nœuds, bien trop serrés. Il ne risque pas de partir.' },
      { say: 'Répare le wagonnet', reply: 'Je sais déjà par où commencer : la roue qui grince. Non, je la laisse grincer. Comme ça, il le reconnaîtra.', name: 'Le wagonnet du père de Tobin', seen: 'La caisse est frottée de neuf. Dedans, une couverture pliée et une lampe éteinte.' },
    ],
  },
} as const satisfies Record<string, Choice>;
export type ChoiceId = keyof typeof CHOICES;
export type Chosen = Partial<Record<ChoiceId, 0 | 1>>;
export const CHOICE_IDS = Object.keys(CHOICES) as ChoiceId[];
export const isChoice = (id: string): id is ChoiceId => Object.hasOwn(CHOICES, id);
