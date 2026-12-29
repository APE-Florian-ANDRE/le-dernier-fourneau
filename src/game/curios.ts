/** Ce qui ne sert à rien. On le garde, on le montre au village, et une seule personne sait ce que cela vaut. Fonctions pures. */
import { stream } from '../core/math';
import type { CurioId, FolkId } from '../core/types';

export interface Curio { readonly id: CurioId; readonly name: string; /** Laisse deviner l'acheteur, sans le nommer. */ readonly text: string; readonly who: FolkId; /** Ce que dit la bonne personne. */ readonly want: string }
export const CURIOS: readonly Curio[] = [
  { id: 'boussole', name: 'Boussole noyée', who: 'bremond', text: 'Elle ne montre plus le nord : l’aiguille pique toujours vers le bas. Inutile en surface. Quelqu’un qui a passé sa vie dessous dirait peut-être autre chose.', want: 'Elle n’est pas cassée. Elle montre la veine. J’en ai porté une pareille pendant trente ans, avant de la perdre au fond.' },
  { id: 'cle', name: 'Clé sans serrure', who: 'lise', text: 'Aucune porte du village n’a une serrure de cette taille. Une étiquette y pend, avec une date et une signature. Cela ne sert à rien, sauf à qui tient les écritures.', want: 'La clé du premier registre. Le coffre a brûlé, mais la signature est celle de mon grand-père. Laissez-la-moi, je vous en prie.' },
  { id: 'cheval', name: 'Cheval à trois pattes', who: 'tobin', text: 'Un jouet taillé au couteau. Il ne tient pas debout, et n’a jamais servi à rien d’autre qu’à être aimé. Il faudrait quelqu’un de son âge.', want: 'Il lui manque une patte ! Alors il court plus vite, il en a moins à bouger. J’ai toutes mes économies, regarde, elles sont dans ma chaussette.' },
  { id: 'medaille', name: 'Médaille d’un roi inconnu', who: 'anselin', text: 'Le profil d’un roi dont personne n’a gardé le nom. Elle n’achète rien et n’ouvre rien. Un homme qui voyage saurait à qui la revendre.', want: 'Oh. Oh, je sais très bien qui c’est. Et je connais trois personnes qui se battraient pour l’avoir. Je vous en donne un prix honnête, ce qui me coûte.' },
  { id: 'poincon', name: 'Poinçons usés', who: 'maud', text: 'Trois poinçons dans un étui. Trop émoussés pour marquer quoi que ce soit. La marque, elle, se lit encore, à l’envers. Une forge devrait s’en souvenir.', want: 'C’est la marque de mon maître. Il disait les avoir perdus en montant. Je ne m’en servirai pas. Je veux juste les savoir au mur.' },
  { id: 'rouleau', name: 'Rouleau gravé', who: 'odile', text: 'Des épis et des losanges creusés dans le bois, avec de la farine encore au fond. Il n’assommerait même pas un Sourd. Il manque à une table, quelque part.', want: 'Les galettes de la Saint-Fourneau. On les marquait toutes avec ce rouleau. Je croyais ne plus jamais en faire.' },
];
export const curioById = (id: string): Curio | undefined => CURIOS.find((c) => c.id === id);
export const CURIO_MAX = 12;
/** Or : chez qui la reconnaît, et chez tous les autres. */
export const CURIO_PRICE = { right: 24, other: 4 } as const;
export const priceFor = (c: Curio, who: FolkId): number => (c.who === who ? CURIO_PRICE.right : CURIO_PRICE.other);
/** Les autres en offrent trois sous, chacun à sa façon. Aucun ne dit à qui s'adresser. */
export const CURIO_SHRUG: Readonly<Record<FolkId, string>> = {
  maud: 'Ça ne se fond pas, ça ne se forge pas. Je vous en débarrasse, si vous voulez.',
  anselin: 'Mon ami, je vends de tout, donc je sais ce qui ne se vend pas. Quelques pièces, par amitié.',
  lise: 'Je peux l’inscrire aux objets trouvés. Le registre donne quelques pièces, pas davantage.',
  tobin: 'Ça fait quoi ? Rien ? J’ai quatre sous. C’est tout ce que ça vaut, rien.',
  odile: 'Je n’en ai pas l’usage. Mais je ne laisse personne repartir les mains vides.',
  bremond: 'Je n’y vois plus assez pour ces choses-là. Tenez, prenez ça, et posez-la quelque part.',
};

type At = readonly [x: number, z: number];
/** Le premier départ en montre une au bord du sentier ; ensuite, il faut regarder. */
export const PLACES: readonly At[] = [[0, 19], [-30, -0.5], [42, -6.5], [10.5, -0.5], [-10.5, -0.5], [6, 23.5]];
/** Une par tour. Les six passent toutes avant qu'une revienne. */
export function curioOf(turn: number): { curio: Curio; at: At } {
  const left = [...CURIOS], rng = stream(Math.floor(turn / CURIOS.length), 73); let curio = left[0]!;
  for (let i = turn % CURIOS.length; i >= 0; i--) curio = left.splice(Math.min(left.length - 1, Math.floor(rng() * left.length)), 1)[0]!;
  return { curio, at: PLACES[turn === 0 ? 0 : Math.min(PLACES.length - 1, Math.floor(stream(turn, 74)() * PLACES.length))]! };
}
