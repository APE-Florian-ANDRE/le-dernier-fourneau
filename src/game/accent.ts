/** L'accent : la compétence prend la façon de qui s'en sert. Le jeu retient à quel moment on la lance ; le plus fréquent offre un accent, que l'on prend ou non. Il suit la compétence portée, même apprise d'un autre. Texte et données ; `player/hero.ts` le joue. */
import type { HeroId, Profile, SkillUse } from '../core/types';
import { passOf } from './arts';
import { habit } from './habitude';

export interface AccentCard { name: string; text: string; cost: string; /** Attente de la compétence, en part. */ wait?: number }
export const USES: readonly SkillUse[] = ['foule', 'peine', 'entree'];
export const ACCENT_FROM: Readonly<Record<SkillUse, string>> = {
  foule: 'Vous vous servez de votre compétence quand on vous entoure.',
  peine: 'Vous vous servez de votre compétence quand le sang coule déjà.',
  entree: 'Vous vous servez de votre compétence d’entrée, sans attendre d’être en peine.',
};
export const ACCENTS: Readonly<Record<HeroId, Record<SkillUse, AccentCard>>> = {
  brenna: {
    foule: { name: 'Le cri qui écarte', text: 'Le cri repousse tous ceux qui vous serrent.', cost: 'Son effet dure un tiers de moins.' },
    peine: { name: 'Le cri qui relève', text: 'Le cri vous rend de la vie.', cost: 'Il ne rend plus vos coups plus lourds.' },
    entree: { name: 'Le cri bref', text: 'Le cri revient bien plus vite.', cost: 'Son effet dure moins longtemps.', wait: 0.62 },
  },
  oric: {
    foule: { name: 'L’onde large', text: 'L’onde porte plus loin.', cost: 'Elle blesse un tiers de moins.' },
    peine: { name: 'L’onde qui rend', text: 'Chaque Sourd que l’onde touche vous rend du souffle.', cost: 'Elle les déplace à peine.' },
    entree: { name: 'L’onde lourde', text: 'L’onde blesse davantage et étourdit plus longtemps.', cost: 'Elle porte un cinquième moins loin.' },
  },
  sifa: {
    foule: { name: 'La volée large', text: 'La volée compte plus de flèches.', cost: 'Chacune blesse un cinquième de moins.' },
    peine: { name: 'La volée qui rompt', text: 'La volée part, et vous d’un bond en arrière, hors d’atteinte.', cost: 'Elle revient un cinquième moins vite.', wait: 1.2 },
    entree: { name: 'La volée lourde', text: 'Chaque flèche de la volée frappe bien plus fort.', cost: 'Elle en compte moins.' },
  },
  ilse: {
    foule: { name: 'La chaîne qui sonne', text: 'Ceux que la chaîne prend restent étourdis plus longtemps.', cost: 'Elle blesse moitié moins.' },
    peine: { name: 'La chaîne qui nourrit', text: 'Chaque prise vous rend un peu de vie.', cost: 'Elle revient un cinquième moins vite.', wait: 1.2 },
    entree: { name: 'La longue chaîne', text: 'La chaîne prend de plus loin.', cost: 'Ses prises se reprennent plus vite.' },
  },
};
export const ACCENT_RULE = { keep: 45, from: 15, share: 0.45 } as const;
export const ACCENT_TEXT = {
  title: 'Accent', offer: 'Votre compétence prend un accent', take: 'Prendre cet accent', swap: 'Le prendre à la place', leave: 'Revenir à la compétence ordinaire',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'accents'>;
const kept = habit(USES, ACCENT_RULE);
export const wornAccent = (p: Book, h: HeroId): SkillUse | null => kept.worn(p.accents, h);
export const offeredAccent = (p: Book, h: HeroId): SkillUse | null => kept.offered(p.accents, h);
export const speak = (p: Book, h: HeroId, night: Readonly<Record<SkillUse, number>>): SkillUse | null => kept.add(p.accents, h, night);
export const setAccent = (p: Book, h: HeroId, w: SkillUse | null): boolean => kept.set(p.accents, h, w);
export const cleanAccents = (v: unknown, heroes: readonly HeroId[]): Profile['accents'] => kept.clean(v, heroes);
/** Ce que ce moment fait à la compétence que ce héros porte aujourd'hui. */
export const accentCard = (p: Pick<Profile, 'passes'>, h: HeroId, use: SkillUse): AccentCard => ACCENTS[passOf(p, h) ?? h][use];
