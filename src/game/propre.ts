/** Quêtes propres : une par héros, une seule fois. Un signe laissé sur le chemin, une nuit à tenir d'une certaine façon, puis un choix qui change le héros. Texte et données. */
import type { FolkId, HeroId, TraitId } from '../core/types';
import type { Goal } from './quests';

export interface Own {
  title: string; /** Devant le signe, la première fois. */ find: string; /** Ce que l'on répond pour s'y engager. */ yes: string; brief: string; goalText: string; goal: Goal;
  /** Au retour, une fois la nuit faite. */ back: string;
  /** La seconde réponse emporte l'objet si `gone` le dit ; sinon il reste en place. */ answers: readonly [Answer, Answer];
  /** Qui en dit un mot, au village. */ who: FolkId;
}
interface Answer { say: string; reply: string; trait: TraitId; gone: boolean; /** Ce que l'on relit devant l'objet resté là. */ seen: string; /** Pour le journal. */ told: string; word: string }

export const OWN: Readonly<Record<HeroId, Own>> = {
  brenna: {
    title: 'Le rôle de la garde', who: 'anselin',
    find: 'Le rôle de votre garde. Vous l’aviez planté là vous-même, au premier froid : douze lattes, douze noms. Il en manque trois. Vous savez lesquels, c’est vous qui les aviez envoyés devant.',
    yes: 'Tenir leur place, une nuit', brief: 'Trois boucliers de moins dans la ligne. Une nuit entière, vous arrêterez ce qu’ils auraient arrêté. Ensuite, vous reviendrez ici.',
    goalText: 'Parer 10 attaques en une seule nuit, avec Brenna.', goal: { on: 'parry', n: 10, once: true },
    back: 'Vous avez tenu pour trois. En grattant la neige au pied de la planche, vous trouvez leurs lattes. Elles ne sont pas tombées : on les a décrochées, et rangées côte à côte.',
    answers: [
      { say: 'Garder les trois lattes, laisser les places vides', reply: 'Vous les glissez contre vous. Sur la planche, trois places vides, et cela se voit de loin. C’est bien ce que vous voulez.', trait: 'trois_lattes', gone: false, seen: 'Neuf lattes, trois places vides. Personne n’a osé y clouer un autre nom.', told: 'Vous portez les noms des trois que vous aviez envoyés devant.', word: 'Trois lattes, dites-vous ? Gardez-les. J’ai les jetons, vous avez les noms. Un jour, nous les mettrons ensemble.' },
      { say: 'Décrocher la planche, et relever toute la garde', reply: 'Elle tient sous le bras, toute une garde. Plus personne ne montera parce qu’un nom l’y oblige.', trait: 'garde_relevee', gone: true, seen: '', told: 'Vous avez décroché la planche, et rendu chacun aux siens.', word: 'On m’a dit que vous aviez relevé la garde. Deux sont venus s’asseoir ici ce matin. Ils ne savaient plus quoi faire de leurs mains.' },
    ],
  },
  oric: {
    title: 'La marque du marteau', who: 'maud',
    find: 'Un fer de pioche, planté de travers. Au flanc, votre marque : un petit marteau dans un cercle. Vous en aviez forgé tout un hiver pour la mine. Ce sont ceux-là qu’ils lèvent sur vous.',
    yes: 'Reprendre ce qui vient de vos mains', brief: 'Vous ne reprendrez pas toutes les pioches. Assez, en une nuit, pour savoir ce que vaut votre travail. Ensuite, vous reviendrez ici.',
    goalText: 'Abattre 15 Piocheurs en une seule nuit, avec Oric.', goal: { on: 'kill', kind: 'piocheur', n: 15, once: true },
    back: 'Le fer n’a pas bougé. Vous en avez assez vu tomber pour le savoir : pas une de vos pioches n’a cassé. Vous ne savez pas quoi faire de cette fierté-là.',
    answers: [
      { say: 'Le laisser, la marque bien en vue', reply: 'Qui passera saura d’où vient ce fer. Vous ne vous cacherez pas derrière la mine.', trait: 'marque_tenue', gone: false, seen: 'Le petit marteau prend la lumière. Le givre s’arrête au bord du cercle.', told: 'Vous avez laissé votre marque à la vue de tous.', word: 'Vous avez laissé votre marque en vue, là-haut. Mon maître aurait fait pareil. Il aurait mal dormi, lui aussi.' },
      { say: 'L’emporter, et le refondre', reply: 'Il pèse ce qu’il pesait. Il deviendra autre chose, et cette fois vous demanderez à qui il servira.', trait: 'fer_refondu', gone: true, seen: '', told: 'Vous avez emporté le fer, pour en faire autre chose qu’une pioche.', word: 'Votre fer est passé au feu, je l’ai entendu d’ici. Il a chanté plus clair après qu’avant. Cela n’arrive pas souvent.' },
    ],
  },
  sifa: {
    title: 'Trois pierres, une flèche', who: 'lise',
    find: 'Trois pierres, une flèche : chez les éclaireurs, cela veut dire « attendez-moi ». C’est votre flèche. Vous l’aviez laissée le soir où le col s’est fermé. Depuis, quelqu’un y a noué un fil bleu.',
    yes: 'Répondre au signe', brief: 'Du feu de veille, on voit loin, et l’on vous voit de loin. Des traits bien placés, toute une nuit, et l’autre saura que vous êtes là. Ensuite, vous reviendrez ici.',
    goalText: 'Abattre 6 Sourds d’un coup au visage en une seule nuit, avec Sifa.', goal: { on: 'head', n: 6, once: true },
    back: 'Le nœud n’est plus le même. On l’a défait, puis refait, plus serré. Quelqu’un est repassé par ici, a vu vos traits, et n’a pas pu attendre.',
    answers: [
      { say: 'Laisser la flèche, et attendre encore', reply: 'Vous redressez une pierre qui avait glissé. La flèche tient. Vous aussi.', trait: 'signe_tenu', gone: false, seen: 'La flèche tient. Le fil bleu a pris le vent du nord.', told: 'Vous avez laissé la flèche : quelqu’un sait que vous attendez.', word: 'Un fil bleu, vous êtes sûre ? Ma sœur en porte un au poignet. Elle est donc passée par là. Merci de ne pas y avoir touché.' },
      { say: 'Reprendre la flèche, et partir devant', reply: 'Le fil bleu reste noué à l’empenne. Celui qui l’a posé comprendra : on ne l’attend plus, on vient.', trait: 'fleche_reprise', gone: true, seen: '', told: 'Vous avez repris la flèche : quelqu’un sait que vous venez.', word: 'Vous avez repris la flèche ? Alors elle saura que vous êtes en route. Ce fil bleu, c’est celui de ma sœur. Elle serre toujours trop.' },
    ],
  },
  ilse: {
    title: 'La corde coupée', who: 'bremond',
    find: 'Votre croc de halage, et un bout de corde. La coupure est nette : une lame, pas la glace. Ce soir-là, vous tiriez, et quelqu’un, dans l’eau, a tranché pour ne pas vous entraîner. Ce croc était resté au fond. Il n’est pas remonté seul.',
    yes: 'Ne plus laisser personne au bout', brief: 'Il y en a, là-haut, qui ne tiennent plus debout et qui avancent encore. Une nuit entière, vous irez jusqu’au bout pour eux. Ensuite, vous reviendrez ici.',
    goalText: 'Porter 5 mises à mort en une seule nuit, avec Ilse.', goal: { on: 'execute', n: 5, once: true },
    back: 'Le croc vous attendait. Vos mains se souviennent du poids, ce soir-là, et du moment où il n’y en a plus eu. Vous savez maintenant que ce n’est pas vous qui avez lâché.',
    answers: [
      { say: 'Laisser le croc à qui l’a remonté', reply: 'Vous le tournez vers le torrent, la corde bien lovée. Celui qui l’a porté jusqu’ici saura le retrouver.', trait: 'croc_laisse', gone: false, seen: 'Le croc est froid, la corde est sèche. On ne l’a pas encore repris.', told: 'Vous avez laissé le croc à la personne qui l’avait remonté.', word: 'Le croc est resté là-haut ? Quelqu’un viendra le chercher. Il y a des gens qui remontent, vous savez. J’en suis.' },
      { say: 'Renouer la corde, et reprendre le croc', reply: 'Un nœud de halage, deux tours et une clé. Il se voit, il gratte la paume, et il tient.', trait: 'corde_renouee', gone: true, seen: '', told: 'Vous avez renoué la corde, et repris votre croc.', word: 'Vous avez repris votre croc. Je l’entends à votre pas, il y a du fer qui balance. C’est bien. Une corde, cela se renoue.' },
    ],
  },
};
/** Où en est un héros : `promis` engagé, `tenu` la nuit est faite, puis la réponse donnée. */
export interface OwnTale { step: 'promis' | 'tenu' | 'dit'; did?: 0 | 1; /** Le village en a parlé. */ said?: true }
export type Owns = Partial<Record<HeroId, OwnTale>>;
/** Repère de l'objectif, parmi ceux de la nuit. */
export const OWN_GOAL = 'propre';
/** Nuits tenues avant que le signe se montre. */
export const OWN_FROM = 1;
