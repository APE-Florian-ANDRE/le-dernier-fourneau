/** Maîtrise : trois paliers par héros, deux gestes par palier, un seul porté. Aucun ne donne de chiffre : chacun change une façon de faire, et le fait payer. */
import type { ArtId, HeroId, Profile } from '../core/types';

export interface Art { id: ArtId; name: string; text: string; /** Ce qu'il en coûte. */ cost: string }
export interface Tier { name: string; arts: readonly [Art, Art] }
/** Vagues tenues avec un héros pour ouvrir chacun de ses paliers : la première nuit, puis la troisième, puis la cinquième. */
export const ART_WAVES = [5, 14, 26] as const;
/** Vagues créditées, par nuit tenue, à une partie d'avant la maîtrise. */
export const WAVES_PER_NIGHT = 6;

export const ARTS: Readonly<Record<HeroId, readonly [Tier, Tier, Tier]>> = {
  brenna: [
    { name: 'Le bouclier', arts: [
      { id: 'renvoi', name: 'Renvoi', text: 'Un carreau paré repart vers celui qui l’a tiré.', cost: 'Il faut parer, garder ne suffit pas.' },
      { id: 'percee', name: 'Percée', text: 'Bourrade en avançant : le bouclier vous emporte et heurte tout sur son passage.', cost: 'Vous finissez au milieu d’eux.' }] },
    { name: 'La lame', arts: [
      { id: 'ronde', name: 'Ronde', text: 'Une riposte portée de côté fait le tour complet, jusque dans votre dos.', cost: 'Seulement après une parade ou une esquive parfaite.' },
      { id: 'fente', name: 'Fente', text: 'L’estoc devient un grand pas : la pointe va chercher ceux qui se croient loin.', cost: 'L’estoc coûte plus de souffle.' }] },
    { name: 'Le cri', arts: [
      { id: 'defi', name: 'Cri de défi', text: 'Le cri fait chanceler tous les Sourds proches.', cost: 'Son élan dure moins longtemps.' },
      { id: 'serment', name: 'Serment', text: 'Chaque mise à mort prolonge le cri.', cost: 'Il commence plus court.' }] },
  ],
  oric: [
    { name: 'Le manche', arts: [
      { id: 'contrecoup', name: 'Contrecoup', text: 'Un coup gardé du bon côté ouvre une riposte, même sans parade.', cost: 'Elle se referme plus vite.' },
      { id: 'belier', name: 'Bélier', text: 'La bourrade ébranle même les porte-enclume.', cost: 'Deux fois plus de souffle, deux fois plus d’attente.' }] },
    { name: 'Le marteau', arts: [
      { id: 'fracas', name: 'Fracas', text: 'Un coup porté de haut en bas frappe aussi le sol et bouscule ceux qu’il a manqués.', cost: 'Ce coup prend plus de souffle.' },
      { id: 'crochet', name: 'Crochet', text: 'L’estoc accroche le Sourd et le ramène vers vous, chancelant.', cost: 'Il ne le repousse plus.' }] },
    { name: 'L’enclume', arts: [
      { id: 'faille', name: 'Faille', text: 'L’onde file droit devant, très loin.', cost: 'Elle ne protège plus vos côtés.' },
      { id: 'appel', name: 'Appel', text: 'L’onde ramène les Sourds à vos pieds.', cost: 'Elle ne les écarte plus.' }] },
  ],
  sifa: [
    { name: 'Les jambes', arts: [
      { id: 'bond', name: 'Bond', text: 'Bourrade sans avancer : vous sautez en arrière, hors de portée.', cost: 'Regardez derrière vous d’abord.' },
      { id: 'encoche', name: 'Encoche vive', text: 'Au sortir d’une esquive, l’arc se bande deux fois plus vite.', cost: 'L’esquive se paie toujours en souffle.' }] },
    { name: 'La flèche', arts: [
      { id: 'cloue', name: 'Trait clouant', text: 'Un trait à la tête fait chanceler.', cost: 'Sans effet sur les porte-enclume et sur le chef.' },
      { id: 'ricochet', name: 'Ricochet', text: 'Un trait plein arc rebondit vers un autre Sourd proche.', cost: 'Il ne traverse plus celui qu’il tue.' }] },
    { name: 'La volée', arts: [
      { id: 'faisceau', name: 'Faisceau', text: 'Les cinq flèches partent serrées, sur une seule cible.', cost: 'Le groupe autour n’est plus touché.' },
      { id: 'couronne', name: 'Couronne', text: 'Dix flèches partent tout autour de vous.', cost: 'Chacune frappe moins fort.' }] },
  ],
  ilse: [
    { name: 'La hampe', arts: [
      { id: 'moulinet', name: 'Moulinet', text: 'La bourrade tourne tout autour de vous et repousse aussi dans votre dos.', cost: 'Elle les repousse moins loin.' },
      { id: 'herisson', name: 'Hérisson', text: 'Un coup gardé du bon côté laisse la pointe en avant : qui frappe s’y blesse.', cost: 'Garder prend plus de souffle.' }] },
    { name: 'Le fer', arts: [
      { id: 'repli', name: 'Repli', text: 'Un estoc qui touche vous ramène d’un pas en arrière. Avancez pour rester sur place.', cost: 'Regardez derrière vous d’abord.' },
      { id: 'talon', name: 'Talon', text: 'Trop près pour la pointe, la hampe fait chanceler.', cost: 'De si près, elle ne blesse plus.' }] },
    { name: 'La chaîne', arts: [
      { id: 'rafle', name: 'Rafle', text: 'La chaîne balaie devant vous et ramène tout un groupe.', cost: 'Elle porte presque deux fois moins loin.' },
      { id: 'treuil', name: 'Treuil', text: 'La chaîne vous emporte jusqu’au Sourd qu’elle accroche.', cost: 'C’est vous qui allez à eux.' }] },
  ],
};

/** Vagues tenues avec un héros avant de pouvoir porter les deux gestes d'un même palier. */
export const TWIN_WAVES = 60;
type Book = Pick<Profile, 'held' | 'arts'> & Partial<Pick<Profile, 'twin' | 'learned' | 'passes'>>;
/** Paliers ouverts pour ce héros, de 0 à 3. */
export const openTiers = (p: Book, h: HeroId): number => ART_WAVES.filter((n) => (p.held[h] ?? 0) >= n).length;
/** Geste appris d'un autre héros (`lecons.ts`) : il tient lieu de premier palier. */
export const learnt = (p: Partial<Pick<Profile, 'learned'>>, h: HeroId): ArtId | null => p.learned?.[h] ?? null;
/** Compétence d'un autre héros dont il se sert (`passes.ts`) : son dernier palier, qui changeait la sienne, est fermé. */
export const passOf = (p: Partial<Pick<Profile, 'passes'>>, h: HeroId): HeroId | null => { const m = p.passes?.[h]; return m?.on ? m.by : null; };
export const canTwin = (p: Book, h: HeroId): boolean => (p.held[h] ?? 0) >= TWIN_WAVES;
/** Palier porté en double, ou null. Le dernier est alors fermé : la grande compétence reste celle des débuts. */
export const twinOf = (p: Book, h: HeroId): 0 | 1 | null => (canTwin(p, h) && !passOf(p, h) && !(learnt(p, h) && p.twin?.[h] === 0) ? p.twin?.[h] ?? null : null);
/** Gestes qui agissent : un par palier ouvert, et du bon héros ; ou deux, un, et aucun. */
export function wornArts(p: Book, h: HeroId): ArtId[] {
  const mine = p.arts[h] ?? [], open = openTiers(p, h), twin = twinOf(p, h), got = learnt(p, h);
  return ARTS[h].flatMap((t, i) => {
    if (i === 0 && got) return [got];
    if (i >= open || (i === 2 && (twin !== null || passOf(p, h)))) return [];
    return i === twin ? t.arts.map((a) => a.id) : t.arts.filter((a) => mine.includes(a.id)).slice(0, 1).map((a) => a.id);
  });
}
/** Paliers ouverts où rien n'est encore choisi. */
export const unpicked = (p: Book, h: HeroId): number => { const worn = wornArts(p, h), twin = twinOf(p, h); return ARTS[h].filter((t, i) => i < openTiers(p, h) && !(i === 2 && (twin !== null || passOf(p, h))) && !(i === 0 && learnt(p, h)) && !t.arts.some((a) => worn.includes(a.id))).length; };
/** Porte un geste à la place de son voisin, ou le retire. Faux si le palier est fermé, doublé, ou le geste d'un autre. */
export function pickArt(p: Book, h: HeroId, id: ArtId): boolean {
  const i = ARTS[h].findIndex((t) => t.arts.some((a) => a.id === id)), twin = twinOf(p, h);
  if (i < 0 || i >= openTiers(p, h) || (i === 0 && learnt(p, h)) || (i === 2 && passOf(p, h)) || (twin !== null && (i === twin || i === 2))) return false;
  const pair = ARTS[h][i]!.arts.map((a) => a.id), had = p.arts[h] ?? [], rest = had.filter((a) => !pair.includes(a));
  p.arts[h] = wornArts(p, h).includes(id) ? rest : [...rest, id];
  return true;
}
/** Double ce palier, ou revient à un geste par palier. Les choix d'avant sont gardés. */
export function pickTwin(p: Pick<Profile, 'held' | 'arts' | 'twin'> & Partial<Pick<Profile, 'learned' | 'passes'>>, h: HeroId, tier: 0 | 1): boolean {
  if (!canTwin(p, h) || passOf(p, h) || (tier === 0 && learnt(p, h))) return false;
  if (p.twin[h] === tier) delete p.twin[h]; else p.twin[h] = tier;
  return true;
}
