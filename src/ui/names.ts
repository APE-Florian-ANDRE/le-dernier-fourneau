/** Textes d'interface tirés de docs/DESIGN.md. */
import type { FoeKind, GateId, GearSlot, GiftId, HeroId, HeroStats, NpcId, UniqueId, WeaponId } from '../core/types';

export interface HeroText { id: HeroId; name: string; role: string; weapon: string; hp: number; skill: string; skillText: string; passive: string; note: string }
export const HEROES: HeroText[] = [
  {
    id: 'brenna', name: 'Brenna Valdrec', role: 'Capitaine de la garde des feux', weapon: 'Épée longue et bouclier', hp: 110,
    skill: 'Cri de ralliement', skillText: 'Pendant 6 s, dégâts +30 % et endurance gratuite.',
    passive: 'Sa fenêtre de parade est plus large.', note: 'Tient la ligne et punit les coups mal placés. Le meilleur choix pour débuter.',
  },
  {
    id: 'oric', name: 'Oric Tannefer', role: 'Maître de forge', weapon: 'Marteau à deux mains', hp: 135,
    skill: "Coup d'enclume", skillText: 'Une onde de 5 m renverse tout ce qui se tient debout.',
    passive: 'Sa garde encaisse 25 % de mieux.', note: 'Lent, solide, brutal. Chaque coup compte, chaque raté aussi.',
  },
  {
    id: 'sifa', name: 'Sifa Corneval', role: 'Éclaireuse du col', weapon: 'Arc, dague en estoc', hp: 90,
    skill: 'Volée', skillText: 'Cinq flèches partent en éventail.',
    passive: 'Courir lui coûte moitié moins.', note: 'Fragile et mobile. Garde ses distances, finit à la dague.',
  },
];
export const heroOf = (id: HeroId): HeroText => HEROES.find((x) => x.id === id) ?? HEROES[0]!;

export interface NightText { n: number; name: string; waves: string; text: string; foe: string }
export const NIGHT_TEXTS: NightText[] = [
  { n: 1, name: 'La Première Cloche', waves: '5 vagues', text: 'Ils montent pour la première fois.', foe: 'Rôdeurs et piocheurs' },
  { n: 2, name: 'Neige rouge', waves: '6 vagues', text: 'Des traits partent du col.', foe: 'Les arbalétriers arrivent' },
  { n: 3, name: 'Ce qui creuse', waves: '6 vagues', text: 'Le sol de la galerie bouge.', foe: 'Les fouisseurs arrivent' },
  { n: 4, name: 'Le poids de la fonte', waves: '6 vagues', text: 'On entend traîner des chaînes.', foe: 'Les porte-enclume arrivent' },
  { n: 5, name: 'Le Sonneur', waves: '6 vagues et un chef', text: 'La cloche marche à leur tête.', foe: 'Vorgar, le Sonneur' },
];
export const VIGIL: NightText = { n: 6, name: 'La veille sans fin', waves: 'Vagues sans fin', text: 'Personne n’a dit quand cela s’arrête.', foe: 'Vorgar toutes les dix vagues' };
export const nightName = (n: number): string => (n === VIGIL.n ? VIGIL.name : NIGHT_TEXTS[n - 1]?.name ?? '');

export const SLOTS: { id: GearSlot; name: string }[] = [
  { id: 'arme', name: 'Arme' }, { id: 'torse', name: 'Torse' }, { id: 'mains', name: 'Mains' },
  { id: 'ceinture', name: 'Ceinture' }, { id: 'pieds', name: 'Pieds' }, { id: 'talisman', name: 'Talisman' },
];
export const slotName = (s: GearSlot): string => SLOTS.find((x) => x.id === s)?.name ?? '';

/** Où trouver chacun, à Val-Tison. */
export const VILLAGERS: { id: NpcId; name: string; role: string; where: string }[] = [
  { id: 'maud', name: 'Maud', role: 'armurière', where: 'à la forge, à l’est de la place' },
  { id: 'anselin', name: 'Père Anselin', role: 'coffrier', where: 'près du chariot, à l’ouest de la place' },
  { id: 'lise', name: 'Lise', role: 'guetteuse', where: 'au tableau, sur le chemin du portail' },
  { id: 'tobin', name: 'Tobin', role: 'enfant du village', where: 'près du foyer, au milieu de la place' },
];

export const WEAPONS: Record<WeaponId, string> = {
  arme_heros: 'Arme en main', javelots: 'Javelots', braseros: 'Braseros', cor_de_brume: 'Cor de brume', chaines: 'Chaînes ardentes', carreaux: 'Tireurs du rempart',
};
export const GIFTS: Record<GiftId, string> = {
  souffle: 'Souffle de forge', cuir_bouilli: 'Cuir bouilli', coeur: 'Cœur de braise', pas_leger: 'Pas léger', poing: 'Poing ferré', allonge: 'Allonge',
};
export const UNIQUES: Record<UniqueId, string> = {
  lame_mere_fonte: 'Lame de la Mère-Fonte', coulee_vive: 'Coulée vive', pluie_de_pointes: 'Pluie de pointes',
};
export const GATES: Record<GateId, string> = { col: 'Le col', galerie: 'La galerie', corniche: 'La corniche' };
export const FOES: Record<FoeKind, string> = {
  rodeur: 'un rôdeur', piocheur: 'un piocheur', arbaletrier: 'un arbalétrier', fouisseur: 'un fouisseur', enclume: 'un porte-enclume', sonneur: 'Vorgar, le Sonneur',
};
export const skillName = (s: HeroStats): string => heroOf(s.hero).skill;

export interface Command { keys: string[]; what: string }
/** `swap` : boutons de souris inversés. */
export function commands(swap: boolean): Command[] {
  const hit = swap ? 'Clic droit' : 'Clic gauche', guard = swap ? 'Clic gauche' : 'Clic droit';
  return [
    { keys: ['Z', 'Q', 'S', 'D'], what: 'Se déplacer (W, A, S, D sur un clavier QWERTY)' },
    { keys: ['Maj'], what: 'Courir' },
    { keys: [hit], what: 'Frapper, dans le sens du mouvement de souris' },
    { keys: [`${hit} maintenu`], what: "Enchaîner les coups ; bander l'arc avec Sifa" },
    { keys: ['F', 'Clic molette'], what: 'Estoc' },
    { keys: [`${guard} maintenu`], what: 'Garder, du côté visé par la souris' },
    { keys: [guard, hit], what: 'Bourrade : repousser, garde levée' },
    { keys: ['Espace'], what: 'Esquiver la nuit, sauter au village' },
    { keys: ['C'], what: 'Sauter pendant la nuit' },
    { keys: ['E'], what: 'Compétence la nuit, interagir au village' },
    { keys: ['G'], what: 'Appeler la vague suivante pendant un répit' },
    { keys: ['J'], what: 'Journal des quêtes, au village' },
    { keys: ['Échap'], what: 'Pause' },
    { keys: ['1', '2', '3'], what: 'Prendre une carte' },
    { keys: ['R', 'B'], what: 'Relancer ou bannir des cartes' },
  ];
}
