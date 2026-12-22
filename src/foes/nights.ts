/** Les cinq nuits de la Porte des Soufflets. delay : secondes après le début de la vague. */
import type { FoeKind, NightSpec, WaveSpec } from '../core/types';

const g = (kind: FoeKind, count: number, delay = 0): WaveSpec['groups'][number] => ({ kind, count, delay });

export const NIGHTS: NightSpec[] = [
  {
    index: 1, name: 'La Première Cloche', hardness: 0.85,
    intro: 'Elle a sonné sous la roche, une seule fois. Les équipes du fond ne sont pas remontées. Pas comme des hommes.',
    waves: [
      { title: 'Les premiers pas', line: 'Des lampes éteintes montent du col.', gates: ['col'], groups: [g('rodeur', 3), g('rodeur', 4, 12), g('rodeur', 4, 24)] },
      { title: 'Le pic et la lame', line: 'Regardez leurs bras : ils disent d’où vient le coup.', gates: ['col'], groups: [g('piocheur', 2), g('rodeur', 4, 7), g('piocheur', 3, 18), g('rodeur', 4, 30)] },
      { title: 'Par la galerie', line: 'On gratte derrière la halle.', gates: ['col', 'galerie'], groups: [g('rodeur', 4), g('piocheur', 4, 7), g('rodeur', 5, 20), g('piocheur', 3, 34)] },
      { title: 'La relève', line: 'Ceux-là portaient encore leur jeton de descente.', gates: ['galerie', 'col'], groups: [g('piocheur', 4), g('rodeur', 5, 8), g('piocheur', 4, 22), g('rodeur', 4, 34)] },
      { title: 'L’équipe du fond', line: 'Ils étaient dix-sept à descendre. Les voilà.', gates: ['col', 'galerie'], groups: [g('piocheur', 4), g('rodeur', 6, 6), g('piocheur', 5, 20), g('rodeur', 6, 32), g('piocheur', 4, 46)] },
    ],
  },
  {
    index: 2, name: 'Neige rouge', hardness: 0.95,
    intro: 'La neige a gardé la trace d’hier. Ce soir, certains se tiendront loin et viseront longtemps.',
    waves: [
      { title: 'Traces fraîches', line: 'Ils reviennent par le même chemin.', gates: ['col'], groups: [g('rodeur', 4), g('piocheur', 3, 6), g('rodeur', 5, 20)] },
      { title: 'Le trait rouge', line: 'Quand la ligne vous touche, ne restez pas dessus.', gates: ['corniche', 'col'], groups: [g('arbaletrier', 2), g('piocheur', 3, 5), g('rodeur', 4, 14), g('piocheur', 3, 28)] },
      { title: 'Tenir la terrasse', line: 'Ceux de la corniche couvrent ceux du col.', gates: ['corniche', 'col'], groups: [g('rodeur', 5), g('arbaletrier', 2, 5), g('piocheur', 4, 12), g('rodeur', 5, 26)] },
      { title: 'Le souffle court', line: 'Ramassez vos provisions pendant qu’ils se regroupent.', gates: ['col', 'galerie'], groups: [g('piocheur', 5), g('rodeur', 5, 10), g('piocheur', 4, 26)] },
      { title: 'Dos à la halle', line: 'La galerie s’ouvre derrière vous.', gates: ['galerie', 'col'], groups: [g('piocheur', 5), g('rodeur', 5, 8), g('arbaletrier', 2, 16), g('piocheur', 4, 30)] },
      { title: 'Neige rouge', line: 'Encore une charge, et le jour se lève.', gates: ['col', 'galerie', 'corniche'], groups: [g('rodeur', 6), g('piocheur', 5, 6), g('arbaletrier', 2, 16), g('rodeur', 6, 26), g('piocheur', 5, 40)] },
    ],
  },
  {
    index: 3, name: 'Ce qui creuse', hardness: 1.04,
    intro: 'Le sol tremble par petites secousses. Ils ont lâché leurs bêtes de sape, et elles n’ont pas mangé.',
    waves: [
      { title: 'Sous les dalles', line: 'Quelque chose tourne avant de sauter.', gates: ['galerie'], groups: [g('fouisseur', 1), g('rodeur', 4, 6), g('fouisseur', 2, 16), g('rodeur', 4, 26)] },
      { title: 'La meute aveugle', line: 'Elles vous entendent courir.', gates: ['galerie', 'col'], groups: [g('piocheur', 4), g('fouisseur', 2, 9), g('rodeur', 5, 20), g('piocheur', 4, 32)] },
      { title: 'Au-dessus, en dessous', line: 'Des carreaux d’en haut, des griffes d’en bas.', gates: ['corniche', 'galerie'], groups: [g('arbaletrier', 2), g('fouisseur', 3, 7), g('piocheur', 5, 18), g('rodeur', 4, 30)] },
      { title: 'Terre molle', line: 'Le sol se tait. Profitez-en.', gates: ['col', 'galerie'], groups: [g('rodeur', 6), g('piocheur', 4, 10), g('fouisseur', 2, 24), g('rodeur', 4, 34)] },
      { title: 'La sape', line: 'Ils ont creusé jusqu’à nous.', gates: ['col', 'galerie'], groups: [g('rodeur', 6), g('piocheur', 5, 8), g('fouisseur', 3, 20), g('arbaletrier', 2, 32)] },
      { title: 'Ce qui creuse', line: 'Tout le trou se vide d’un coup.', gates: ['col', 'galerie', 'corniche'], groups: [g('fouisseur', 3), g('piocheur', 6, 8), g('rodeur', 7, 20), g('arbaletrier', 2, 32), g('fouisseur', 4, 42)] },
    ],
  },
  {
    index: 4, name: 'Le poids de la fonte', hardness: 1.02,
    intro: 'Ils ont volé nos enclumes et trouvé des dos assez larges pour les porter jusqu’ici.',
    waves: [
      { title: 'Chaînes traînées', line: 'Écoutez : ça racle la pierre.', gates: ['col'], groups: [g('rodeur', 6), g('piocheur', 4, 6)] },
      { title: 'Le premier bloc', line: 'Sortez du cercle. Frappez pendant qu’il relève sa masse.', gates: ['col', 'galerie'], groups: [g('enclume', 1), g('rodeur', 5, 6), g('piocheur', 4, 14)] },
      { title: 'Couverts d’en haut', line: 'Le lourd avance, les tireurs attendent.', gates: ['corniche', 'col'], groups: [g('arbaletrier', 3), g('enclume', 1, 5), g('piocheur', 6, 10), g('rodeur', 4, 20)] },
      { title: 'La mâchoire', line: 'Deux portes, deux enclumes.', gates: ['col', 'galerie'], groups: [g('enclume', 2), g('fouisseur', 3, 12), g('rodeur', 6, 22)] },
      { title: 'Le sol se fend', line: 'Ne les laissez pas vous encercler.', gates: ['galerie', 'corniche', 'col'], groups: [g('fouisseur', 4), g('piocheur', 6, 8), g('arbaletrier', 2, 18), g('enclume', 1, 26)] },
      { title: 'Le poids de la fonte', line: 'Tout ce qu’ils ont pris, ils nous le rendent.', gates: ['col', 'galerie', 'corniche'], groups: [g('rodeur', 8), g('enclume', 2, 5), g('piocheur', 7, 10), g('fouisseur', 4, 20), g('enclume', 1, 28), g('arbaletrier', 3, 28)] },
    ],
  },
  {
    index: 5, name: 'Le Sonneur', hardness: 1.08, boss: 'sonneur',
    intro: 'La cloche ne sonne plus sous la montagne. Elle marche.',
    waves: [
      { title: 'L’avant-garde', line: 'Ils avancent au pas. On bat la mesure pour eux.', gates: ['col', 'galerie'], groups: [g('rodeur', 5), g('piocheur', 5, 8), g('rodeur', 5, 22)] },
      { title: 'Les tireurs du glas', line: 'La corniche est noire de monde.', gates: ['corniche', 'col'], groups: [g('arbaletrier', 2), g('rodeur', 6, 5), g('fouisseur', 2, 16), g('piocheur', 4, 28)] },
      { title: 'Le cortège', line: 'Les porteurs ouvrent la marche.', gates: ['col', 'galerie'], groups: [g('enclume', 1), g('piocheur', 5, 6), g('rodeur', 6, 16)] },
      { title: 'Tous les trous', line: 'La montagne n’a plus de porte fermée.', gates: ['galerie', 'corniche', 'col'], groups: [g('fouisseur', 3), g('piocheur', 5, 8), g('arbaletrier', 2, 18), g('rodeur', 6, 28)] },
      { title: 'Fonte et chair', line: 'Gardez du souffle. Il n’est pas encore là.', gates: ['col', 'galerie', 'corniche'], groups: [g('enclume', 1), g('rodeur', 8, 6), g('fouisseur', 4, 18), g('piocheur', 5, 28), g('enclume', 1, 38)] },
      { title: 'Le dernier silence', line: 'Après eux, il n’y a que lui.', gates: ['col', 'galerie', 'corniche'], groups: [g('piocheur', 7), g('rodeur', 8, 8), g('arbaletrier', 3, 18), g('enclume', 2, 28), g('fouisseur', 4, 38)] },
    ],
  },
];
