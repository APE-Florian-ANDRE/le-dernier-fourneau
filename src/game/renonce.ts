/** Le renoncement : un héros aguerri peut abandonner un geste de base. La touche reste, mais elle fait autre chose. Un seul renoncement ; on peut reprendre son geste une fois, et l'on ne renoncera plus à rien. Texte et règles de partie ; `player/renonce.ts` le joue. */
import type { HeroId, Profile, RenonceId } from '../core/types';

/** Vagues tenues avec ce héros. */
export const RENONCE_WAVES = 34;
export const RENONCES: Readonly<Record<RenonceId, { name: string; text: string; cost: string }>> = {
  garde: { name: 'Sans garde', text: 'Lever la garde ne dure plus qu’un instant, mais il pare tout coup venu de face, sans choisir son côté, et bien plus longtemps qu’avant.', cost: 'Passé cet instant, rien n’est gardé. Chaque levée prend du souffle.' },
  esquive: { name: 'Sans esquive', text: 'À la place, vous vous ancrez : un coup reçu à cet instant fait deux fois moins mal, ne vous repousse pas et ouvre une riposte.', cost: 'Plus rien ne vous fait passer à travers un coup.' },
  competence: { name: 'Sans compétence', text: 'Chaque riposte qui touche et chaque coup de grâce vous laissent une onde, trois au plus. La touche en libère une : elle blesse et ébranle les Sourds qui vous entourent, et vous rend votre souffle et un peu de vie.', cost: 'Votre compétence ne répond plus, et le temps ne rend rien : une onde se gagne.' },
};
export const RENONCE_IDS = Object.keys(RENONCES) as RenonceId[];
export const RENONCE = {
  title: 'Renoncement', offer: 'Renoncer à un geste', once: 'La touche fera autre chose, et ce qui dépendait de ce geste dormira avec lui. Vous pourrez le reprendre une fois, et ce sera tout.',
  think: 'Y réfléchir', leave: 'Pas maintenant', take: 'Y renoncer', sure: 'Pour de bon ?', back: 'Reprendre ce geste', last: 'Vous ne renoncerez plus à rien. Le reprendre ?',
} as const;

export const renonceOf = (p: Profile, h: HeroId): RenonceId | null => { const r = p.renonces[h]; return r && !r.back ? r.what : null; };
/** Assez aguerri, et n'a encore renoncé à rien. */
export const canRenounce = (p: Profile, h: HeroId): boolean => !p.renonces[h] && (p.held[h] ?? 0) >= RENONCE_WAVES;
export function renounce(p: Profile, h: HeroId, what: RenonceId | null): boolean {
  if (what) { if (!canRenounce(p, h)) return false; p.renonces[h] = { what }; return true; }
  const r = p.renonces[h]; if (!r || r.back) return false; r.back = true; return true;
}
export function cleanRenonces(v: unknown, heroes: readonly HeroId[]): Profile['renonces'] {
  const out: Profile['renonces'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const k = (v as Record<string, unknown>)[h]; if (typeof k !== 'object' || k === null) continue; const { what, back } = k as Record<string, unknown>, id = RENONCE_IDS.find((x) => x === what); if (id) out[h] = { what: id, ...(back === true ? { back: true as const } : {}) }; }
  return out;
}
