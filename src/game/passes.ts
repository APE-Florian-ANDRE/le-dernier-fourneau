/** La compétence d'un autre : un héros croisé sur le chemin apprend la sienne à celui que l'on mène. Une seule par héros, pour toujours ; s'en servir ferme le dernier palier. Texte et données ; `player/hero.ts` la joue. */
import type { HeroId, Profile } from '../core/types';
import { ART_WAVES, openTiers, passOf } from './arts';

export type Giver = Exclude<HeroId, 'sifa'>;
/** Vagues tenues avec celui qui montre. L'élève, lui, a ses trois paliers. */
export const PASS_WAVES: number = ART_WAVES[1];
interface Pass { name: string; text: string; /** Ce qu'elle a de plus dans d'autres mains. */ more?: string; from: string; done: string }
/** La Volée ne passe pas : il lui faut l'arc. */
export const PASSES: Readonly<Record<Giver, Pass>> = {
  brenna: { name: 'Cri de ralliement', text: 'Pendant 6 s, dégâts +30 % et endurance gratuite.', from: 'Compétence apprise de Brenna', done: 'Du ventre, pas de la gorge. Voilà. Celui-là, ils l’ont entendu jusqu’en bas.' },
  oric: { name: 'Coup d’enclume', text: 'Une onde de 5 m renverse tout ce qui se tient debout.', from: 'Compétence apprise d’Oric', done: 'Ce n’est pas le poids, c’est l’endroit. Vous avez senti le sol répondre ? Alors vous l’avez.' },
  ilse: { name: 'Halage', text: 'La chaîne ramène jusqu’à trois Sourds au bout du fer.', more: 'Sans la lance, la prise ouvre une riposte.', from: 'Compétence apprise d’Ilse', done: 'Gardez cette chaîne, j’en ai d’autres. Et ne la lancez jamais sans savoir où vous poserez les pieds.' },
};
export const GIVERS = Object.keys(PASSES) as Giver[];
export const PASS = {
  ask: 'Lui demander sa compétence', take: 'Apprendre celle-là', think: 'Y réfléchir encore',
  rule: ['Elle prendra la place de la vôtre, et votre dernier palier se fermera avec elle.', 'La vôtre se reprend dans la maîtrise. Mais on n’en apprend qu’une.'],
  title: 'La compétence d’un autre', news: 'Vous la portez déjà. Tout se change dans la maîtrise.', cost: 'Ferme le dernier palier, et le palier doublé.', use: 'S’en servir', leave: 'Reprendre la vôtre',
} as const;
type Book = Pick<Profile, 'held' | 'passes'>;
const gives = (h: HeroId): h is Giver => (GIVERS as readonly HeroId[]).includes(h);
export const learntPass = (p: Pick<Profile, 'passes'>, h: HeroId): (Pass & { by: Giver; on: boolean }) | null => { const m = p.passes[h]; return m && gives(m.by) ? { ...PASSES[m.by], by: m.by, on: m.on } : null; };
/** Ce que `who` peut montrer à `h`. Rien si l'un des deux est trop neuf, si `h` en sait déjà une, ou si `who` se sert de celle d'un autre. */
export function passFrom(p: Book, who: HeroId, h: HeroId): Giver | null { return who === h || !gives(who) || p.passes[h] || passOf(p, who) || openTiers({ ...p, arts: {} }, h) < 3 || (p.held[who] ?? 0) < PASS_WAVES ? null : who; }
export function takePass(p: Book, who: HeroId, h: HeroId): boolean { const by = passFrom(p, who, h); if (!by) return false; p.passes[h] = { by, on: true }; return true; }
/** S'en sert, ou reprend la sienne. Les choix du dernier palier sont gardés. */
export function flipPass(p: Pick<Profile, 'passes'>, h: HeroId): boolean { const m = p.passes[h]; if (!m) return false; m.on = !m.on; return true; }
export function cleanPasses(v: unknown, heroes: readonly HeroId[]): Profile['passes'] {
  const out: Profile['passes'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const m = (v as Record<string, unknown>)[h]; if (typeof m !== 'object' || m === null) continue; const { by, on } = m as { by?: unknown; on?: unknown }, who = GIVERS.find((g) => g === by && g !== h); if (who) out[h] = { by: who, on: on !== false }; }
  return out;
}
