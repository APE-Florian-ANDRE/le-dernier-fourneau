/** Le feu prend : une quête surprise du village. Deux feux, un seul puits, et l'on ne peut pas être partout ; ou bien l'on y met les mains. Texte et données ; `incendie.ts` le fait brûler. */
import { stream } from '../core/math';
import type { FolkId, TaleLine } from '../core/types';

/** 0 éteint à l'eau, 1 étouffé à mains nues ; absent : brûlé. `sore` : les mains font encore mal. `said` : qui en a parlé. */
export interface Blaze { turn: number; chariot?: 0 | 1; tonneaux?: 0 | 1; sore?: true; said?: FolkId[] }
export type Hearth = 'chariot' | 'tonneaux';
export const HEARTHS: readonly [Hearth, Hearth] = ['chariot', 'tonneaux'];
/** Nuits tenues avant ce retour-là : une, deux ou trois, selon la partie. */
export const blazeFrom = (lot: number): number => 1 + Math.floor(stream(lot, 743)() * 3);
export const blazeDue = (b: Blaze | undefined, lot: number, won: number): boolean => !b && won >= blazeFrom(lot);
/** Réglé sur l'allure des héros : un feu se sauve en marchant, les deux à l'eau en courant sans une hésitation. `start` et `full` : un feu gagne, puis tout est perdu. `grow` : par seconde. `bucket` : ce qu'un seau lui ôte. */
export const BLAZE = { start: 0.4, full: 1, grow: 0.6 / 24, bucket: 0.5 } as const;
/** Remise sur les coffres, endurance de plus, vie de moins tant que les mains font mal. */
export const BLAZE_PAY = { chest: 0.1, stamina: 6, sore: 15 } as const;
interface Fire { name: string; ask: string; saved: readonly [string, string]; line: readonly [string, string]; lost: string; lostLine: string; told: readonly [string, string]; toldLost: string; who: FolkId; word: readonly [string, string, string] }
export const FIRE = {
  title: 'Le feu prend', news: 'La charrette du père Anselin brûle, et les deux tonneaux d’avoine aussi. Le seau est au puits.',
  full: 'Le seau est plein', fullLine: 'Il n’y en a qu’un. Choisissez où le vider.', less: 'Le feu recule', lessLine: 'Il en faudra encore.',
  rule: 'À mains nues : ce feu s’éteint tout de suite, mais une seule fois. Vous aurez moins de vie jusqu’au bout de la prochaine nuit, et vous en garderez un trait.', choices: ['À mains nues', 'Aller chercher l’eau'],
  fires: {
    chariot: {
      name: 'La charrette', ask: 'La bâche brûle par le bord. En la prenant à pleines mains, elle viendrait d’un coup.',
      saved: ['La charrette est sauvée', 'La bâche est arrachée'], line: ['Le père Anselin s’en souviendra : ses coffres vous coûteront moins cher.', 'Le bois n’a rien. Vos mains, si. Les coffres du père Anselin vous coûteront moins cher.'],
      lost: 'La charrette est perdue', lostLine: 'Il n’en reste que du bois noir.', told: ['Vous avez noyé le feu de la charrette. Les coffres du père Anselin vous coûtent moins cher.', 'Vous avez arraché la bâche en feu à mains nues. Les coffres du père Anselin vous coûtent moins cher.'], toldLost: 'La charrette du père Anselin a brûlé.',
      who: 'anselin', word: ['Vous avez choisi ma charrette. Elle a porté mon père, puis ses outils. Mes coffres vous coûteront moins cher, et je ne veux pas en parler.', 'Montrez vos mains. On n’arrache pas une bâche en feu pour une charrette. Mes coffres vous coûteront moins cher, vieux fou que je suis.', 'Elle a brûlé, oui. J’ai gardé un clou. On fait un inventaire avec ce qu’on a.'],
    },
    tonneaux: {
      name: 'Les tonneaux', ask: 'Les cercles sont déjà chauds. Avec de la neige à pleines brassées, on peut encore étouffer le feu.',
      saved: ['L’avoine est sauvée', 'Le feu est étouffé'], line: ['Vous en aurez une écuelle avant chaque nuit : votre endurance y gagne.', 'L’avoine n’a rien. Vos mains, si. Une écuelle avant chaque nuit : votre endurance y gagne.'],
      lost: 'L’avoine est perdue', lostLine: 'Les tonneaux sont noirs jusqu’au fond.', told: ['Vous avez noyé le feu des tonneaux. Une écuelle d’avoine vous attend avant chaque nuit.', 'Vous avez étouffé le feu des tonneaux à mains nues. Une écuelle d’avoine vous attend avant chaque nuit.'], toldLost: 'Les deux tonneaux d’avoine ont brûlé.',
      who: 'lise', word: ['J’ai rayé le mot « feu », et j’ai laissé le mot « avoine ». Il y en aura une écuelle pour vous avant chaque nuit.', 'J’ai écrit que l’avoine était sauvée. Je n’ai pas écrit comment, vos mains le disent assez. Il y en aura une écuelle pour vous avant chaque nuit.', 'Deux tonneaux d’avoine en moins. J’ai refait le compte trois fois. On mangera plus tard le matin, voilà tout.'],
    },
  } satisfies Record<Hearth, Fire>,
} as const;
export const blazeLine = (b: Blaze | undefined): TaleLine | null => (b ? { title: FIRE.title, text: HEARTHS.map((h) => { const did = b[h], f = FIRE.fires[h]; return did === undefined ? f.toldLost : f.told[did]; }).join(' '), state: 'unique' } : null);
/** Ce que chacun en dit, une fois. */
export function blazeWord(b: Blaze | undefined, who: FolkId): string | null {
  const h = HEARTHS.find((k) => FIRE.fires[k].who === who); if (!b || !h || b.said?.includes(who)) return null; (b.said ??= []).push(who); return FIRE.fires[h].word[b[h] ?? 2];
}
export function cleanBlaze(v: unknown): Blaze | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, chariot, tonneaux, sore, said } = v as Record<string, unknown>, did = (k: unknown): k is 0 | 1 => k === 0 || k === 1;
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  const who = Array.isArray(said) ? HEARTHS.map((h) => FIRE.fires[h].who).filter((w) => said.includes(w)) : [];
  return { turn, ...(did(chariot) ? { chariot } : {}), ...(did(tonneaux) ? { tonneaux } : {}), ...(sore === true ? { sore: true as const } : {}), ...(who.length ? { said: who } : {}) };
}
