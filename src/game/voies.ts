/** Voies : l'évolution d'une classe. Deux par héros. Chacune ajoute un geste (joué par `player/hero.ts`) et ne chiffre que son prix. Elle prolonge un penchant de la maîtrise, s'ouvre par une épreuve unique, et s'endort si l'on change de gestes. */
import type { HeroId, HeroStats, Profile, VoieId } from '../core/types';
import { ARTS, passOf, wornArts } from './arts';
import type { Goal } from './quests';

export interface Voie { id: VoieId; name: string; text: string; cost: string; /** L'épreuve, à réussir en une seule nuit. */ trial: string; goal: Goal; apply(s: HeroStats): void }
/** Vagues tenues avec un héros avant qu'une voie se propose, et gestes du même penchant qu'elle demande. */
export const VOIE_WAVES = 40, VOIE_ARTS = 2;
/** Dans l'ordre des gestes : la première prolonge les premiers de chaque paire, la seconde les autres. */
export const VOIES: Readonly<Record<HeroId, readonly [Voie, Voie]>> = {
  brenna: [
    { id: 'rempart', name: 'Rempart', text: 'Une parade ébranle aussi tous les Sourds qui vous serrent de près.', cost: 'Dégâts réduits de 7 %.', trial: 'Parer 8 attaques en une nuit.', goal: { on: 'parry', n: 8, once: true }, apply: (s) => { s.damage *= 0.93; } },
    { id: 'fer_de_lance', name: 'Fer de lance', text: 'Un coup de taille porté en pleine course vous lance en avant : le premier touché chancelle.', cost: 'La garde encaisse 15 % de moins.', trial: 'Atteindre 3 fois le deuxième palier d’élan en une nuit.', goal: { on: 'combo', tier: 2, n: 3, once: true }, apply: (s) => { s.guardEfficiency *= 0.85; } },
  ],
  oric: [
    { id: 'seisme', name: 'Séisme', text: 'Une mise à mort fait trembler le sol : les Sourds autour du corps chancellent.', cost: 'Endurance réduite de 4.', trial: 'Repousser 10 Sourds d’une bourrade en une nuit.', goal: { on: 'shove', n: 10, once: true }, apply: (s) => { s.maxStamina -= 4; } },
    { id: 'enclume', name: 'Enclume', text: 'Un coup gardé du bon côté ne vous recule plus : c’est lui qui recule.', cost: 'Marche et course 5 % plus lentes.', trial: 'Tenir une nuit sans passer sous la moitié de vos PV.', goal: { on: 'hold', low: 0.5, n: 1, once: true }, apply: (s) => { s.speed *= 0.95; } },
  ],
  sifa: [
    { id: 'tireuse', name: 'Franc-tir', text: 'Un trait au visage appelle le suivant : l’arc se bande deux fois plus vite.', cost: 'L’arc se bande 8 % plus lentement.', trial: 'Abattre 8 Sourds d’un trait au visage en une nuit.', goal: { on: 'head', n: 8, once: true }, apply: (s) => { s.swingTime *= 1.08; } },
    { id: 'volante', name: 'Pied volant', text: 'Une esquive parfaite décoche un trait vers celui qui vous visait.', cost: '8 PV de moins.', trial: 'Réussir 5 esquives parfaites en une nuit.', goal: { on: 'perfect', n: 5, once: true }, apply: (s) => { s.maxHp -= 8; } },
  ],
  ilse: [
    { id: 'faucheuse', name: 'Fauche', text: 'Après une mise à mort, le prochain coup de côté fauche tout autour de vous.', cost: 'Allonge réduite de 2 %.', trial: 'Porter 6 mises à mort en une nuit.', goal: { on: 'execute', n: 6, once: true }, apply: (s) => { s.reach *= 0.98; } },
    { id: 'haleuse', name: 'Halage', text: 'La chaîne qui se tend ouvre une riposte : frappez aussitôt.', cost: 'La garde encaisse 12 % de moins.', trial: 'Abattre 4 Arbalétriers en une nuit.', goal: { on: 'kill', kind: 'arbaletrier', n: 4, once: true }, apply: (s) => { s.guardEfficiency *= 0.88; } },
  ],
};
export const voieOf = (id: VoieId): Voie => Object.values(VOIES).flat().find((v) => v.id === id)!;
type Book = Pick<Profile, 'held' | 'arts' | 'voies'> & Partial<Pick<Profile, 'twin' | 'learned' | 'passes'>>;
/** Gestes portés de ce penchant, 0 à 3. */
export const leaning = (p: Book, h: HeroId, side: 0 | 1): number => { const worn = wornArts(p, h); return ARTS[h].filter((t) => worn.includes(t.arts[side].id)).length; };
/** `scellee` : trop tôt. `gestes` : il manque des gestes de ce penchant. `libre` : l'épreuve s'accepte. `epreuve` : en cours. `ouverte`, `portee`. `endormie` : portée, mais les gestes ont changé. */
export type VoieState = 'scellee' | 'gestes' | 'libre' | 'epreuve' | 'ouverte' | 'portee' | 'endormie';
export function voieState(p: Book, h: HeroId, side: 0 | 1): VoieState {
  const { id } = VOIES[h][side], v = p.voies[h], fit = leaning(p, h, side) >= VOIE_ARTS && !(id === 'haleuse' && passOf(p, h)); // sans sa chaîne, la voie d'Ilse dort
  if (v?.open.includes(id)) return v.worn === id ? (fit ? 'portee' : 'endormie') : fit ? 'ouverte' : 'gestes';
  if ((p.held[h] ?? 0) < VOIE_WAVES) return 'scellee';
  return !fit ? 'gestes' : v?.trial === id ? 'epreuve' : 'libre';
}
export const wornVoie = (p: Book, h: HeroId): VoieId | null => { for (const s of [0, 1] as const) if (voieState(p, h, s) === 'portee') return VOIES[h][s].id; return null; };
/** L'épreuve qui se joue cette nuit. */
export const trialOf = (p: Book, h: HeroId): Voie | null => { for (const s of [0, 1] as const) if (voieState(p, h, s) === 'epreuve') return VOIES[h][s]; return null; };
/** Accepte l'épreuve, porte la voie ou la quitte ; faux si rien ne peut changer. */
export function pickVoie(p: Book, h: HeroId, id: VoieId): boolean {
  const s = VOIES[h].findIndex((v) => v.id === id); if (s < 0) return false;
  const v = (p.voies[h] ??= { open: [] });
  switch (voieState(p, h, s as 0 | 1)) {
    case 'libre': v.trial = id; return true;
    case 'epreuve': delete v.trial; return true;
    case 'ouverte': v.worn = id; return true;
    case 'portee': case 'endormie': delete v.worn; return true;
    default: return false;
  }
}
/** Épreuve réussie : la voie est ouverte pour toujours, et portée aussitôt. */
export function openVoie(p: Book, h: HeroId, id: VoieId): void { const v = (p.voies[h] ??= { open: [] }); if (!v.open.includes(id)) v.open.push(id); v.worn = id; delete v.trial; }
