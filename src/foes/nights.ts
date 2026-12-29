/** Les cinq nuits, chacune dans son arène. delay : secondes après le début de la vague. */
import { mulberry32 } from '../core/math';
import type { FoeKind, GateId, NightSpec, WaveSpec } from '../core/types';

const g = (kind: FoeKind, count: number, delay = 0): WaveSpec['groups'][number] => ({ kind, count, delay });

export const NIGHTS: NightSpec[] = [
  {
    index: 1, place: 'forge', name: 'La Première Cloche', hardness: 0.85,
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
    index: 2, place: 'neige', name: 'Neige rouge', hardness: 0.95,
    intro: 'La neige a gardé la trace d’hier. Ce soir, certains se tiendront loin et viseront longtemps.',
    waves: [
      { title: 'Traces fraîches', line: 'Ils reviennent par le même chemin.', gates: ['col'], groups: [g('rodeur', 4), g('piocheur', 3, 6), g('rodeur', 5, 20)] },
      { title: 'Le trait rouge', line: 'Quand la ligne vous touche, ne restez pas dessus.', gates: ['corniche', 'col'], groups: [g('arbaletrier', 2), g('piocheur', 3, 5), g('rodeur', 4, 14), g('piocheur', 3, 28)] },
      { title: 'Tenir la crête', line: 'Ceux de la banquette couvrent les autres.', gates: ['corniche', 'col'], groups: [g('rodeur', 5), g('arbaletrier', 2, 5), g('piocheur', 4, 12), g('rodeur', 5, 26)] },
      { title: 'Le souffle court', line: 'Ramassez vos provisions pendant qu’ils se regroupent.', gates: ['col', 'galerie'], groups: [g('piocheur', 5), g('rodeur', 5, 10), g('piocheur', 4, 26)] },
      { title: 'Dos au poste', line: 'La fente s’ouvre derrière vous.', gates: ['galerie', 'col'], groups: [g('piocheur', 5), g('rodeur', 5, 8), g('arbaletrier', 2, 16), g('piocheur', 4, 30)] },
      { title: 'Neige rouge', line: 'Encore une charge, et le jour se lève.', gates: ['col', 'galerie', 'corniche'], groups: [g('rodeur', 6), g('piocheur', 5, 6), g('arbaletrier', 2, 16), g('rodeur', 6, 26), g('piocheur', 5, 40)] },
    ],
  },
  {
    index: 3, place: 'sape', name: 'Ce qui creuse', hardness: 1.04,
    intro: 'Le sol tremble par petites secousses. Ils ont lâché leurs bêtes de sape, et elles n’ont pas mangé.',
    waves: [
      { title: 'Sous les dalles', line: 'Quelque chose tourne avant de sauter.', gates: ['galerie'], groups: [g('fouisseur', 1), g('rodeur', 4, 6), g('fouisseur', 2, 16), g('rodeur', 4, 26)] },
      { title: 'La meute aveugle', line: 'Elles sentent chacun de vos pas.', gates: ['galerie', 'col'], groups: [g('piocheur', 4), g('fouisseur', 2, 9), g('rodeur', 5, 20), g('piocheur', 4, 32)] },
      { title: 'Au-dessus, en dessous', line: 'Des carreaux d’en haut, des griffes d’en bas.', gates: ['corniche', 'galerie'], groups: [g('arbaletrier', 2), g('fouisseur', 3, 7), g('piocheur', 5, 18), g('rodeur', 4, 30)] },
      { title: 'Terre molle', line: 'Le sol se tait. Profitez-en.', gates: ['col', 'galerie'], groups: [g('rodeur', 6), g('piocheur', 4, 10), g('fouisseur', 2, 24), g('rodeur', 4, 34)] },
      { title: 'La sape', line: 'Ils ont creusé jusqu’à nous.', gates: ['col', 'galerie'], groups: [g('rodeur', 6), g('piocheur', 5, 8), g('fouisseur', 3, 20), g('arbaletrier', 2, 32)] },
      { title: 'Ce qui creuse', line: 'Tout le trou se vide d’un coup.', gates: ['col', 'galerie', 'corniche'], groups: [g('fouisseur', 3), g('piocheur', 6, 8), g('rodeur', 7, 20), g('arbaletrier', 2, 32), g('fouisseur', 4, 42)] },
    ],
  },
  {
    index: 4, place: 'fonte', name: 'Le poids de la fonte', hardness: 1.02,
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
    index: 5, place: 'cloche', name: 'Le Sonneur', hardness: 1.08, boss: 'sonneur',
    intro: 'La cloche ne sonne plus sous la montagne. Elle marche.',
    waves: [
      { title: 'L’avant-garde', line: 'Ils avancent au pas. On bat la mesure pour eux.', gates: ['col', 'galerie'], groups: [g('rodeur', 5), g('piocheur', 5, 8), g('rodeur', 5, 22)] },
      { title: 'Les tireurs du glas', line: 'La brèche est noire de monde.', gates: ['corniche', 'col'], groups: [g('arbaletrier', 2), g('rodeur', 6, 5), g('fouisseur', 2, 16), g('piocheur', 4, 28)] },
      { title: 'Le cortège', line: 'Les porteurs ouvrent la marche.', gates: ['col', 'galerie'], groups: [g('enclume', 1), g('piocheur', 5, 6), g('rodeur', 6, 16)] },
      { title: 'Tous les trous', line: 'La montagne n’a plus de porte fermée.', gates: ['galerie', 'corniche', 'col'], groups: [g('fouisseur', 3), g('piocheur', 5, 8), g('arbaletrier', 2, 18), g('rodeur', 6, 28)] },
      { title: 'Fonte et chair', line: 'Gardez du souffle. Il n’est pas encore là.', gates: ['col', 'galerie', 'corniche'], groups: [g('enclume', 1), g('rodeur', 8, 6), g('fouisseur', 4, 18), g('piocheur', 5, 28), g('enclume', 1, 38)] },
      { title: 'Le dernier silence', line: 'Après eux, il n’y a que lui.', gates: ['col', 'galerie', 'corniche'], groups: [g('piocheur', 7), g('rodeur', 8, 8), g('arbaletrier', 3, 18), g('enclume', 2, 28), g('fouisseur', 4, 38)] },
    ],
  },
];

/* ---------- veille sans fin ---------- */
type Mix = readonly (readonly [FoeKind, number, number])[];
interface Theme { gates: GateId[]; /** Sourd, part de la force de la vague, délai. */ mix: Mix; said: readonly (readonly [string, string])[] }
/** Poids d'un Sourd dans la force d'une vague, et nombre au plus par vague. */
const COST: Record<FoeKind, number> = { rodeur: 1, piocheur: 1.4, arbaletrier: 2.2, fouisseur: 1.9, enclume: 5, sonneur: 0, bouclier: 2.4, lanterne: 3, fondeuse: 0 };
const MOST: Record<FoeKind, number> = { rodeur: 18, piocheur: 15, arbaletrier: 5, fouisseur: 9, enclume: 4, sonneur: 1, bouclier: 5, lanterne: 2, fondeuse: 0 };
/** Du plus simple au plus rude : la première dizaine suit cet ordre, les suivantes le mêlent. */
const THEMES: readonly Theme[] = [
  { gates: ['col'], mix: [['rodeur', 0.6, 0], ['piocheur', 0.4, 8]], said: [['Les retardataires', 'Ceux-là n’ont pas su que c’était fini.'], ['Encore le col', 'La neige n’a pas eu le temps de recouvrir les autres.'], ['Pas de repos', 'Vos mains connaissent le geste. Laissez-les faire.']] },
  { gates: ['galerie', 'col'], mix: [['piocheur', 0.7, 0], ['rodeur', 0.3, 12]], said: [['L’équipe du matin', 'Ils remontent à l’heure où l’on descendait.'], ['Fer contre pierre', 'On entend les pics avant de les voir.'], ['Le poste double', 'Personne n’est venu les relever.']] },
  { gates: ['corniche', 'col'], mix: [['arbaletrier', 0.3, 0], ['rodeur', 0.4, 5], ['piocheur', 0.3, 16]], said: [['Yeux d’en haut', 'Bougez. Ils visent l’endroit où vous étiez.'], ['La corniche veille', 'Un carreau pour chaque lampe encore allumée.'], ['Cordes tendues', 'Comptez leurs tirs, puis montez.']] },
  { gates: ['galerie'], mix: [['fouisseur', 0.55, 0], ['rodeur', 0.45, 9]], said: [['Museaux ras', 'Elles suivent la chaleur du sang.'], ['La faim d’en bas', 'On ne les nourrit plus. Elles cherchent seules.'], ['Dalles soulevées', 'Regardez vos pieds, puis regardez derrière.']] },
  { gates: ['col'], mix: [['bouclier', 0.4, 0], ['rodeur', 0.35, 7], ['arbaletrier', 0.25, 15]], said: [['Portes closes', 'De face, rien ne passe. Une bourrade les ouvre.'], ['Les fours vides', 'Ils ont arraché les portes. Prenez-les de dos.'], ['Mur de fonte', 'Il lève sa porte pour l’abattre : c’est là qu’il est nu.']] },
  { gates: ['col', 'galerie'], mix: [['enclume', 0.35, 0], ['piocheur', 0.4, 6], ['rodeur', 0.25, 18]], said: [['Un pas, une chaîne', 'Le lourd ouvre, les autres suivent sa trace.'], ['Dos courbés', 'Ce qu’ils portent les tuera. Pas assez vite.'], ['La part du poids', 'Tournez autour. Il ne tourne pas, lui.']] },
  { gates: ['col', 'corniche', 'galerie'], mix: [['rodeur', 0.85, 0], ['lanterne', 0.15, 4]], said: [['La ruée', 'Une lampe les presse. Éteignez-la, ils ralentiront.'], ['Crochets', 'Dos au mur, et comptez-les tomber.'], ['Cent pas à la fois', 'Ils courent. Ils n’ont plus de quoi réfléchir.']] },
  { gates: ['corniche', 'galerie'], mix: [['arbaletrier', 0.3, 0], ['fouisseur', 0.4, 6], ['piocheur', 0.3, 18]], said: [['Entre deux périls', 'Le carreau vous fait bouger, la bête vous attend.'], ['Haut et bas', 'La terrasse n’a plus de coin sûr.'], ['Tenaille', 'Choisissez par où vous saignerez le moins.']] },
  { gates: ['col', 'galerie', 'corniche'], mix: [['enclume', 0.4, 0], ['arbaletrier', 0.2, 8], ['piocheur', 0.2, 14], ['fouisseur', 0.2, 24]], said: [['Tout le fond', 'La montagne se vide les poches.'], ['La grande remontée', 'Ils viennent ensemble, cette fois.'], ['Rien derrière eux', 'Plus une lampe en bas. Elles sont toutes ici.']] },
  // Hors de la première dizaine, qui n’a que neuf places.
  { gates: ['galerie', 'col'], mix: [['piocheur', 0.45, 0], ['fouisseur', 0.3, 10], ['rodeur', 0.25, 20]], said: [['Le filon', 'Ils frappent au même rythme. Brisez-le.'], ['Boue et limaille', 'Le sol colle. Gardez vos appuis.'], ['Ceux du puits neuf', 'On avait creusé trop loin. En voici la preuve.']] },
];
const RETURN: Theme = {
  gates: ['col', 'galerie'], mix: [['rodeur', 0.25, 0], ['piocheur', 0.25, 5], ['sonneur', 0, 9], ['rodeur', 0.2, 40]],
  said: [['La cloche fêlée', 'Vous l’avez vu tomber. Il marche quand même.'], ['Le même pas', 'Il revient par le même chemin, un peu plus lent, un peu plus lourd.'], ['Il sonne encore', 'Personne ne lui a dit que c’était terminé.']],
};
/** `wave` part de 0, comme `NightDirector.wave`. Toujours la même suite : seule sa longueur dépend de vous. */
function vigilWave(wave: number): WaveSpec {
  const w = Math.max(0, Math.floor(wave) || 0), ten = Math.floor(w / 10), k = w % 10;
  let t = RETURN;
  if (k < 9) {
    const order = THEMES.map((_, i) => i);
    if (ten > 0) { const rng = mulberry32(7919 * ten); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } }
    t = THEMES[order[k]];
  }
  const force = Math.min(46, 12 + 1.7 * w), groups: WaveSpec['groups'] = [];
  for (const [kind, part, delay] of t.mix) {
    const n = kind === 'sonneur' ? 1 : Math.min(MOST[kind], Math.max(1, Math.round(force * part / COST[kind])));
    // Un groupe trop gros arrive en deux temps.
    if (n > 7) groups.push(g(kind, Math.ceil(n / 2), delay), g(kind, Math.floor(n / 2), delay + 14)); else groups.push(g(kind, n, delay));
  }
  const [title, line] = t.said[ten % t.said.length];
  return { title, line, gates: [...t.gates], groups };
}

/** Veille sans fin : une page de plus au registre, ouverte après la nuit 5. */
export const VIGIL_SPEC: NightSpec = { index: 6, place: 'forge', name: 'La veille sans fin', hardness: 0.95, intro: 'La cloche s’est tue. La montagne, elle, n’a pas fini de se vider.', waves: [], next: vigilWave };
