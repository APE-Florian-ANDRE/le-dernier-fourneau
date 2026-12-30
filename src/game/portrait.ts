/** Le portrait d'un héros : quinze choses qui peuvent le changer, celles qu'il porte déjà, et ce qui fait venir les autres. Texte et données ; l'écran le montre, l'image le garde. */
import type { HeroId, Profile } from '../core/types';
import { accentCard, wornAccent } from './accent';
import { FLOWS, wornFlow } from './elan';
import { ENDS, wornEnd } from './fin';
import { STRIKES, wornStrike } from './frappe';
import { SERIES, wornSerie } from './serie';
import { BRINKS, wornBrink } from './sursaut';
import { WAITS, wornWait } from './attente';
import { CONVICTIONS, wornConviction } from './conviction';
import { GAZES, wornGaze } from './regard';
import { MEALS, wornMeal } from './repas';
import { BREATHS, wornBreath } from './souffle';
import { ALLOY_TEXT, alloyCard, wornAlloy } from './alliage';
import { BORN, wornBorn } from './inne';
import { knotCard, wornKnot } from './noeud';
import { renonceOf, RENONCES } from './renonce';
import { COUNTER_TEXT, COUNTER_WAYS, foeName, readCounter, wornCounter } from './contre';
import { VOW_TEXT, VOWS, wornFruit, wornVow } from './voeu';
import { temperOf, TEMPERS } from './temperament';
import { APPUIS, wornAppui } from './appui';
import { APT_FROM, ATTR_IDS, ATTRS, rankOf } from './corps';
import { ARTS, wornArts } from './arts';
import { scarOf } from './cicatrices';
import { BOONS } from './errands';
import { pageOf } from './foebook';
import { graveOf, HOWS } from './gravure';
import { lessonOf } from './lecons';
import { cleanHands, EMBER, keptNoire, NOIRES } from './noires';
import { learntPass } from './passes';
import { SIGNALS, wornOrder } from './ordre';
import { PLIS, wornPli } from './pli';
import { WEAPON_NAME } from './cards';
import { formOf } from './refonte';
import { botteOf } from './revanche';
import { tourOf, WHATS, WHENS } from './tour';
import { rootOf, TRAITS, wornTrait } from './traits';
import { FORKS, wornFork } from './fourches';
import { VOIES, wornVoie } from './voies';

export interface Mark { what: string; /** Ce qu'il en a fait, une chose par entrée ; vide : pas encore. */ names: string[]; /** Ce qui la fait venir. */ how: string; /** Où elle se voit sur lui. */ seen?: string }
interface Part { seen?: string; what: string; how: string; read(p: Profile, h: HeroId): (string | null | undefined | false)[] }
const PARTS: readonly Part[] = [
  { what: 'Corps', how: 'Tenez des vagues avec ce héros : il renforcera un attribut, et en cédera un autre.', read: (p, h) => ATTR_IDS.filter((id) => rankOf(p, h, id) > 0).map((id) => (rankOf(p, h, id) >= APT_FROM ? ATTRS[id].apt.name : ATTRS[id].name)) },
  { what: 'Gestes', how: 'Tenez des vagues avec ce héros, puis choisissez dans la maîtrise.', read: (p, h) => { const worn = wornArts(p, h), l = lessonOf(p, h); return ARTS[h].flatMap((t) => t.arts).filter((a) => worn.includes(a.id) && a.id !== l?.id).map((a) => a.name); } },
  { what: 'Voie', seen: 'Un ruban de laine au poignet droit.', how: 'Des gestes du même côté y mènent, puis une épreuve d’une nuit.', read: (p, h) => { const id = wornVoie(p, h), f = wornFork(p, h); return [VOIES[h].find((v) => v.id === id)?.name, id && f !== null && FORKS[id][f].name]; } },
  { what: 'Pli', how: 'Le geste que vous faites le plus finit par vous marquer.', read: (p, h) => { const id = wornPli(p, h); return [id && PLIS[id].name]; } },
  { what: 'Appui', how: 'Vos esquives disent de quel côté vont vos pieds.', read: (p, h) => { const id = wornAppui(p, h); return [id && APPUIS[id].name]; } },
  { what: 'Accent', how: 'Le moment où vous lancez votre compétence finit par la changer.', read: (p, h) => { const id = wornAccent(p, h); return [id && accentCard(p, h, id).name]; } },
  { what: 'Élan', how: 'Ce qui arrête votre élan finit par le changer.', read: (p, h) => { const id = wornFlow(p, h); return [id && FLOWS[id].name]; } },
  { what: 'Frappe', how: 'Vos coups disent comment vous aimez frapper.', read: (p, h) => { const id = wornStrike(p, h); return [id && STRIKES[id].name]; } },
  { what: 'Coup de grâce', how: 'Achevez des Sourds : la situation où vous le faites finit par compter.', read: (p, h) => { const id = wornEnd(p, h); return [id && ENDS[id].name]; } },
  { what: 'Enchaînement', how: 'Deux coups que vous portez souvent l’un après l’autre finissent par se répondre.', read: (p, h) => { const id = wornSerie(p, h); return [id && SERIES[id].name]; } },
  { what: 'Attente', how: 'L’endroit où la vague vous trouve finit par compter.', read: (p, h) => { const id = wornWait(p, h); return [id && WAITS[id].name]; } },
  { what: 'Regard', how: 'Celui que vous choisissez de frapper finit par compter.', read: (p, h) => { const id = wornGaze(p, h); return [id && GAZES[id].name]; } },
  { what: 'Second souffle', how: 'Ce que vous faites une fois à bout finit par vous rendre le souffle autrement.', read: (p, h) => { const id = wornBreath(p, h); return [id && BREATHS[id].name]; } },
  { what: 'Repas', how: 'Le moment où vous mangez, au combat, finit par compter.', read: (p, h) => { const id = wornMeal(p, h); return [id && MEALS[id].name]; } },
  { what: 'Alliage', how: ALLOY_TEXT.how, read: (p, h) => { const a = wornAlloy(p, h); return [a && alloyCard(a).name]; } },
  { what: 'Conviction', how: 'Les fins de vos quêtes uniques penchent d’un côté, et vos coups finissent par le suivre.', read: (p, h) => { const id = wornConviction(p, h); return [id && CONVICTIONS[id].name]; } },
  { what: 'Nœud', how: 'Deux gestes que vous portez longtemps ensemble finissent par se répondre.', read: (p, h) => { const id = wornKnot(p, h); return [id && knotCard(id).name]; } },
  { what: 'Don de naissance', how: 'Le don que vous prenez le plus finit par partir avec vous.', read: (p, h) => { const id = wornBorn(p, h); return [id && BORN[id].name]; } },
  { what: 'Tempérament', how: 'Les gestes que vous prenez finissent par aller dans le même sens.', read: (p, h) => { const t = temperOf(p, h); return [t && `${TEMPERS[t.id].name} : ${t.way.name}`]; } },
  { what: 'Contre', how: COUNTER_TEXT.how, read: (p, h) => { const c = readCounter(wornCounter(p, h)); return [c && `${foeName(c.kind)} · ${COUNTER_WAYS[c.way].name}`]; } },
  { what: 'Vœu', how: VOW_TEXT.how, read: (p, h) => { const on = wornVow(p, h), f = wornFruit(p, h); return [on && VOWS[on].name, f && VOWS[f].fruit]; } },
  { what: 'Renoncement', how: 'Un héros qui a tenu bien des vagues peut abandonner un geste pour un autre.', read: (p, h) => { const id = renonceOf(p, h); return [id && RENONCES[id].name]; } },
  { what: 'Sursaut', how: 'Ce que vous faites quand un coup vous laisse presque à terre finit par vous relever.', read: (p, h) => { const id = wornBrink(p, h); return [id && BRINKS[id].name]; } },
  { what: 'Arme à l’ordre', how: 'L’arme de l’arsenal que vous nourrissez le plus finit par vous obéir.', read: (p, h) => { const o = wornOrder(p, h); return [o && WEAPON_NAME[o.id], o && SIGNALS[o.by].name]; } },
  { what: 'Traits', seen: 'Un bracelet tressé au poignet gauche, pour celui que vous gardez.', how: 'Ils se gagnent sur le chemin, selon ce que vous y faites.', read: (p, h) => [...new Set([rootOf(p, h), wornTrait(p, h)])].map((id) => id && TRAITS[id].name) },
  { what: 'Tour de main', how: 'Brémond en montre un à qui a tenu assez de vagues.', read: (p, h) => { const t = tourOf(p, h); return [t && `${WHENS[t.on].text} : ${WHATS[t.what].text}`]; } },
  { what: 'Botte', how: 'Un champion battu peut vouloir sa revanche, un geste contre un autre.', read: (p, h) => [botteOf(p, h)?.name] },
  { what: 'Leçon', how: 'Un autre de vos héros, croisé sur le chemin, peut l’enseigner.', read: (p, h) => [lessonOf(p, h)?.name] },
  { what: 'Compétence apprise', how: 'Un autre de vos héros peut vous montrer la sienne.', read: (p, h) => [learntPass(p, h)?.name] },
  { what: 'Arme refaite', how: 'Tenez des nuits avec les armes plantées au bord du chemin.', read: (p, h) => { const id = formOf(p, h); return [id && BOONS[id].name]; } },
  { what: 'Arme gravée', seen: 'Une virole d’acier, contre la poignée.', how: 'Maud lit sur le fil ceux que vous avez le plus abattus.', read: (p, h) => { const g = graveOf(p, h); return [g && `${HOWS[g.how].name} : ${pageOf(g.kind).name}`]; } },
  { what: 'Braise noire', seen: 'Un caillou encore rouge, au poignet droit.', how: 'Reprenez de ces cartes qui donnent beaucoup et prennent quelque chose.', read: (p, h) => { const id = keptNoire(p, h); return [id ? NOIRES[id].name : cleanHands(p, h) && EMBER.clean]; } },
  { what: 'Cicatrice', seen: 'Une bande de lin sur l’avant-bras gauche.', how: 'Perdre une nuit laisse une trace. La rebouteuse la ferme.', read: (p, h) => [scarOf(p, h)?.name] },
];
export const MARKS = PARTS.length;
export const marksOn = (p: Profile, h: HeroId): Mark[] => PARTS.map(({ what, how, read, seen }) => {
  const names = read(p, h).filter((n): n is string => !!n);
  // Un trait seulement porté ne se noue pas au poignet ; des mains libres n'y ont plus de braise.
  const shows = seen && names.length && (what !== 'Traits' || rootOf(p, h)) && (what !== 'Braise noire' || keptNoire(p, h));
  return { what, how, names, ...(shows ? { seen } : {}) };
});
export const PORTRAIT = {
  one: 'Une seule trace, pour l’instant.', open: 'Votre portrait', none: 'Cette page est encore blanche. Tout reste à choisir.', full: 'Il ne reste rien à écrire sur cette page.',
  more: 'Ce qui peut encore arriver', save: 'Garder l’image', ready: 'Image prête, au format PNG.', failed: 'L’image n’a pas pu être faite.', back: 'Revenir à votre aventure',
} as const;
