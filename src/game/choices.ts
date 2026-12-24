/** Ce qu'un personnage laisse trancher une fois sa quête rendue. Deux réponses, aucune récompense : le village en garde la trace (world/village/deeds.ts). */
import type { NpcId } from '../core/types';

export interface Answer { say: string; reply: string; /** Ce que l'on lit devant l'ouvrage ; vide s'il est hors de portée. */ name: string; seen: string }
export interface Choice { npc: NpcId; ask: string; answers: readonly [Answer, Answer] }
export const CHOICES = {
  maud_4: {
    npc: 'maud', ask: 'Reste à savoir où la poser. Ici, elle reprendrait le travail. Sur la place, n’importe qui pourrait la frapper, et se rappeler la note. Je n’arrive pas à choisir. Choisissez, vous.',
    answers: [
      { say: 'À la forge, qu’elle serve', reply: 'Alors elle servira. Je lui fais une place près du bac. À votre prochain retour, elle aura repris.', name: 'L’enclume de sa mère', seen: 'Il lui manque un coin. Le reste est poli par trente ans de manches.' },
      { say: 'Sur la place, pour tous', reply: 'Bon. Je la fais porter près du foyer, avec un marteau dessus. Ils vont me rendre folle, à la frapper. Merci.', name: 'L’enclume de sa mère', seen: 'Vous frappez. La note monte, claire, et deux volets s’ouvrent pour l’écouter.' },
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
