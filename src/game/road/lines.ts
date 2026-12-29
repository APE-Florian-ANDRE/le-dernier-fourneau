/** Ce que disent les passants, selon les nuits tenues et celle qui vient. Une liste se dit dans l'ordre ; la dernière phrase reste. */

/** `goal` : nuit vers laquelle on marche, 0 si l'on rentre. `won` : nuits tenues. */
export interface Moment { readonly goal: number; readonly won: number }
/** Nuit 1 à 5, puis tout ce qui vient après la cloche. */
const at = (list: readonly string[], n: number): string => list[Math.min(list.length, Math.max(1, n)) - 1]!;

const HUGHES_FIRST = ['La mule a senti la montagne. Elle est rentrée toute seule. Pas bête.', 'Ceux d’en haut n’entendent rien, mais le sol leur dit tout. Passez au large, ils vous laisseront.'];
const HUGHES_GOAL = [
  'La vieille forge, c’est la première galerie, au couchant. J’y ai livré du charbon trente ans. Ils ne me devaient rien.',
  'J’ai ramené la mule jusqu’au premier sapin. Elle m’a laissé la longe et son avis. Il en dort en contrebas : dix pas de moins, et ils se lèvent.',
  'J’ai retrouvé la trace de mes roues, là-haut. Une autre passait dessus. Elle ne roulait pas.',
  'On m’a pris deux enclumes sur la charrette, l’autre hiver. Si vous les croisez, elles sont à Maud.',
  'Au puits, je livrais la corde. Trois cloches, et jamais personne pour les graisser. Elles sonnaient quand même.',
  'La route est rouverte. Je devrais être parti. Je regarde encore un peu la montagne ne rien faire.',
];
/** Il apprend à lire la neige, avant que cela compte. */
const HUGHES_TRAIL = 'Des fois, des pas quittent le sentier. S’ils sont nets, un garde a caché quelque chose au bout. Si un pied traîne, quelqu’un attend à côté.';
export const HUGHES = {
  first: ({ goal, won }: Moment): string[] => (won === 0 ? [...HUGHES_FIRST, HUGHES_TRAIL, HUGHES_GOAL[0]!] : [at(HUGHES_GOAL, won >= 5 ? 6 : Math.max(2, goal))]),
  ask: 'Je peux dégager un côté avant votre prochain tour. Lequel ?', sides: ['Le couchant', 'Le levant'], reply: 'Bon. Ils iront traîner en face.',
  after: ['Le couchant, c’est dit. Au prochain tour, vous y marcherez tranquille.', 'Le levant, c’est dit. Au prochain tour, vous y marcherez tranquille.'],
  /** Sa parole est tenue en ce moment : il n'en donne pas une autre avant le prochain tour. */
  kept: ['Le couchant est à vous, comme promis. Pour l’autre côté, on en reparlera au prochain tour.', 'Le levant est à vous, comme promis. Pour l’autre côté, on en reparlera au prochain tour.'],
  back: ({ won }: Moment): string => (won >= 5 ? 'Plus rien ne sonne. Bon. Alors la route est à tout le monde.' : 'Vous revenez par où je ne passe plus. Bon. J’y repasserai.'),
} as const;

const THECLE_GOAL = [
  'Là-haut, la neige arrête quatre traits. J’ai compté aussi.', 'Cinq trous, deux trappes. Faites le compte avant elles.', 'Le bois craque avant de céder. Il est poli, lui.',
  'Trois cloches. Après, il n’y a plus que la sienne.', 'Cette veille-là n’a pas de dernier chiffre. Gardez assez de pas pour rentrer.',
];
export const THECLE = {
  first: ({ goal }: Moment): string[] => ['Lise compte les lanternes. Moi, je compte les pas entre deux.', at(THECLE_GOAL, goal - 1)],
  ask: 'Il me reste une mesure d’huile et un lumignon. Je le plante où ?', where: ['Devant les Sourds', 'Près de ce qui brille'],
  foes: ['Ils sont au couchant. La flamme est à vingt pas d’eux. Restez de ce côté-ci, ils ne sauront rien de vous.', 'Ils sont au levant. La flamme est à vingt pas d’eux. Restez de ce côté-ci, ils ne sauront rien de vous.'],
  nobody: 'Devant qui ? Vous avez fait le ménage. Je garde mon huile.',
  purse: ['Une bourse est tombée derrière les Sourds, au couchant. La flamme est à côté. Le reste vous regarde.', 'Une bourse est tombée derrière les Sourds, au levant. La flamme est à côté. Le reste vous regarde.'],
  tokens: [
    'Un jeton de descente pend au fond de la première baie, côté forge. La flamme est à côté.', 'Un jeton de descente pend au fond de la deuxième baie, côté neige. La flamme est à côté.', 'Un jeton de descente pend au fond de la baie du milieu. La flamme est à côté.',
    'Un jeton de descente pend au fond de la quatrième baie, côté fonderie. La flamme est à côté.', 'Un jeton de descente pend au fond de la dernière baie, tout au levant. La flamme est à côté.',
  ],
  nothing: 'Il ne brille plus rien, par ici. Vous avez de bons yeux. Je garde mon huile.',
  after: 'Le lumignon tient. Je recompte quand même.',
  back: ({ won }: Moment): string[] => (won >= 5 ? ['Je n’ai plus que mes pas à compter. C’est long, un chemin tranquille.'] : ['Le fanal a brûlé jusqu’au jour. C’est vous, ou c’est l’huile ? Disons l’huile.', 'Allez dormir. Je finis la rangée.']),
} as const;

const LISE_WON = [
  'Votre feu, je l’ai vu d’en bas. Je suis montée vérifier que ce n’était pas seulement mon envie de le voir.', 'J’ai regardé la crête toute la nuit. À l’aube, la neige n’était plus rouge. Seulement sale.',
  'Le sol s’est tu un peu avant le jour. J’ai écrit l’heure, puis votre nom à côté.', 'J’ai entendu la fonte tomber depuis le portail. J’ai compté jusqu’à ce que votre lanterne bouge.', 'J’ai attendu le coup suivant. Il n’y en a pas eu. Je ne sais pas encore comment on écrit cela.',
];
export const LISE = { back: ({ won }: Moment): string[] => [at(LISE_WON, won), 'Rentrez doucement. Par les éboulis, je serai à mon tableau avant vous.'] } as const;

const TOBIN_GOAL = [
  'Tu retournes à la forge ? Prends-moi un clou tordu. Les droits, Maud les compte.',
  'J’ai couru derrière toi ! Maud a dit : jusqu’à la lanterne, pas un pas de plus. Je suis juste dessous.', 'J’ai mis l’oreille par terre. Ça gratte, mais loin. Tu me diras si c’est des taupes ?',
  'Si quelque chose de lourd tombe, saute. C’est ce que je ferais. J’ai essayé avec un seau.', 'Quand la grosse cloche marche, mes dents tremblent. Fais-la taire, il m’en reste deux qui bougent.',
  'Tu y retournes ? Même quand c’est fini ? Papa aussi disait : une dernière fois.',
];
export const TOBIN = { first: ({ goal, won }: Moment): string[] => [at(TOBIN_GOAL, won >= 5 && goal > 1 ? 6 : goal), 'D’ici, je vois les Sourds du bas. Si on ne s’approche pas, ils dorment debout. Moi aussi, l’hiver.', 'Je rentre. Je te garde une place près du feu.'] } as const;
