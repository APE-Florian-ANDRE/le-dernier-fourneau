/** La braise noire : une carte de trop, certaines nuits, qui donne beaucoup et prend quelque chose jusqu'à l'aube. À la troisième, elle ne s'éteint plus : le héros la garde pour toujours, ou la rend au feu. Texte et données. */
import type { Card, HeroId, HeroStats, NoireId, Profile, TaleLine } from '../core/types';

export interface Noire { name: string; text: string; cost: string; /** Un seul héros la trouve ; absent : tous. */ hero?: HeroId; apply(s: HeroStats): void }
export const NOIRES: Readonly<Record<NoireId, Noire>> = {
  faim: { name: 'Faim de fonte', text: 'Dégâts de l’arme +25 %.', cost: 'PV maximum réduits de 25 %.', apply: (s) => { s.damage *= 1.25; s.maxHp *= 0.75; } },
  hate: { name: 'Hâte noire', text: 'Coups 15 % plus vifs.', cost: 'Endurance réduite de 15 %.', apply: (s) => { s.swingTime *= 0.85; s.maxStamina *= 0.85; } },
  croute: { name: 'Croûte de laitier', text: 'Dégâts subis réduits de 12 points de pourcentage.', cost: 'Déplacement 10 % plus lent.', apply: (s) => { s.armor += 0.12; s.speed *= 0.9; } },
  fievre: { name: 'Fièvre blanche', text: 'Votre compétence revient 45 % plus tôt.', cost: 'Le souffle revient 12 % moins vite.', apply: (s) => { s.skillCooldown *= 0.55; s.staminaRegen *= 0.88; } },
  cendre: { name: 'Garde de cendre', hero: 'brenna', text: 'La garde encaisse 40 % de plus.', cost: 'Dégâts de l’arme réduits de 7 %.', apply: (s) => { s.guardEfficiency *= 1.4; s.damage *= 0.93; } },
  plomb: { name: 'Main de plomb', hero: 'oric', text: 'Dégâts de l’arme +40 %.', cost: 'Coups 18 % plus lents.', apply: (s) => { s.damage *= 1.4; s.swingTime *= 1.18; } },
  corde: { name: 'Corde de suie', hero: 'sifa', text: 'Traits 20 % plus rapprochés.', cost: 'PV maximum réduits de 20 %.', apply: (s) => { s.swingTime *= 0.8; s.maxHp *= 0.8; } },
  hampe: { name: 'Hampe de suie', hero: 'ilse', text: 'Allonge +18 %.', cost: 'Dégâts subis accrus de 8 points de pourcentage.', apply: (s) => { s.reach *= 1.18; s.armor -= 0.08; } },
};
export const NOIRE_IDS = Object.keys(NOIRES) as NoireId[];
/** Fois où il l'a prise avant qu'elle ne s'éteigne plus. */
export const NOIRE_NEED = 3;
/** Nuits tenues avant la première ; niveau où elle peut se glisser dans la main, et part des nuits où elle vient. */
export const NOIRE = { from: 1, level: 4, spread: 4, share: 0.6 } as const;
/** Une fois rendue au feu : relances et bannissements de plus, chaque nuit. */
export const CLEAN = 1;
export const EMBER = {
  title: 'La braise noire', hint: 'Une braise noire s’est glissée parmi les autres.', news: 'Une braise noire ne s’est pas éteinte avec la nuit. Portez-la au foyer.', out: 'Elle s’est éteinte avec la nuit.', lit: 'Elle ne s’est pas éteinte. Portez-la au foyer, au village.',
  ask: ['Trois fois vous l’avez prise. Ce matin, elle est encore tiède dans votre poche.', 'La garder, et elle sera là chaque nuit, avec ce qu’elle donne et ce qu’elle prend. La rendre au feu, et il n’en viendra plus : vos mains seront plus libres.'],
  keep: 'La garder sur moi', give: 'La rendre au feu', later: 'Plus tard', done: 'C’est fait',
  kept: 'Elle se cale contre la paume, comme si elle y avait toujours été.', given: 'Le foyer l’avale sans un bruit. Vos mains restent chaudes un moment.',
  clean: 'Mains libres', cleanText: 'Une relance et un bannissement de plus, chaque nuit.', cleanCost: 'Aucune braise noire ne viendra plus.',
} as const;
type Book = Pick<Profile, 'noires'>;
export const keptNoire = (p: Book, h: HeroId): NoireId | null => { const m = p.noires[h]; return m?.kept ? m.last : null; };
export const cleanHands = (p: Book, h: HeroId): boolean => p.noires[h]?.kept === false;
/** Elle ne s'éteint plus : au foyer de trancher. */
export const noireDue = (p: Book, h: HeroId): NoireId | null => { const m = p.noires[h]; return m && m.kept === undefined && m.n >= NOIRE_NEED ? m.last : null; };
/** Ce qui vient cette nuit, et à quel niveau ; null : rien. */
export function omen(p: Book, h: HeroId, rng: () => number): { id: NoireId; level: number } | null {
  const m = p.noires[h], a = rng(), b = rng(), c = rng(); if (m?.kept !== undefined || (m?.n ?? 0) >= NOIRE_NEED || a >= NOIRE.share) return null;
  // La sienne vient plus souvent que les autres, jamais deux fois la même de suite.
  const own = NOIRE_IDS.find((id) => NOIRES[id].hero === h)!, list = [own, own, ...NOIRE_IDS.filter((id) => !NOIRES[id].hero)].filter((id) => id !== m?.last);
  return { id: list[Math.floor(b * list.length)]!, level: NOIRE.level + Math.floor(c * NOIRE.spread) };
}
export const noireCard = (id: NoireId): Card => ({ kind: 'noire', id, name: NOIRES[id].name, text: NOIRES[id].text, cost: NOIRES[id].cost, level: 1, lastSlot: false });
/** La nuit finie, elle compte. Vrai si elle ne s'est pas éteinte. */
export function burnt(p: Book, h: HeroId, id: NoireId): boolean { p.noires[h] = { n: (p.noires[h]?.n ?? 0) + 1, last: id }; return noireDue(p, h) !== null; }
export function settle(p: Book, h: HeroId, keep: boolean): boolean { const m = p.noires[h]; if (!m || !noireDue(p, h)) return false; m.kept = keep; return true; }
export const noireLine = (p: Book, h: HeroId): TaleLine | null => (noireDue(p, h) ? { title: EMBER.title, text: EMBER.news, state: 'encours' } : null);
export function cleanNoires(v: unknown, heroes: readonly HeroId[]): Profile['noires'] {
  const out: Profile['noires'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const m = (v as Record<string, unknown>)[h]; if (typeof m !== 'object' || m === null) continue; const { n, last, kept } = m as { n?: unknown; last?: unknown; kept?: unknown }, id = NOIRE_IDS.find((k) => k === last);
    if (!id || (NOIRES[id].hero ?? h) !== h || typeof n !== 'number' || !Number.isInteger(n) || n < 1) continue;
    out[h] = { n: Math.min(n, NOIRE_NEED), last: id, ...(typeof kept === 'boolean' && n >= NOIRE_NEED ? { kept } : {}) };
  }
  return out;
}
