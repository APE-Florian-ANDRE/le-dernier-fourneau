/** Une quête par hiver, et seulement dans celui-là : un objet au bord du chemin, une nuit à tenir d'une certaine façon, puis une réponse qui change la règle de l'hiver jusqu'au bout. Texte et données. */
import type { NightMods, TaleLine } from '../core/types';
import type { Goal } from './quests';
import type { SaisonId } from './saisons';

interface Fin { say: string; reply: string; /** L'objet s'en va. */ gone: boolean; /** Ce que l'on relit devant lui. */ seen: string; /** Pour le journal. */ told: string; /** La règle, telle qu'elle est désormais. */ now: string; apply?(m: NightMods): void }
export interface Conte { title: string; find: string; yes: string; brief: string; goalText: string; goal: Goal; back: string; answers: readonly [Fin, Fin] }
const cent = (n: number): number => Math.round(n * 100) / 100;

export const CONTES: Readonly<Record<SaisonId, Conte>> = {
  gel: {
    title: 'La source prise',
    find: 'Un seau, pris dans la glace jusqu’au bord. Il y avait une source, ici. Le gel l’a refermée si vite que la louche tient debout toute seule.',
    yes: 'Revenir quand ils traîneront', brief: 'Le même froid les tient aux chevilles. Une nuit entière, finissez ceux qui ne savent plus se relever. Ensuite, vous reviendrez ici.',
    goalText: 'Porter 4 mises à mort en une seule nuit.', goal: { on: 'execute', n: 4, once: true },
    back: 'Vous connaissez ce froid, à présent. Sous la glace, l’eau court encore. Elle peut descendre au village, ou se répandre sur le chemin.',
    answers: [
      { say: 'Casser la glace, rouvrir la source', reply: 'Trois coups, et elle repart. Demain, il y aura de quoi pétrir, en bas.', gone: true, seen: '', told: 'Vous avez rouvert la source. On pétrit de nouveau, à Val-Tison.', now: 'Les provisions reviennent, et les Sourds marchent toujours moins vite.', apply: (m) => { m.food = cent(m.food * 1.7); } },
      { say: 'La laisser courir sur le chemin', reply: 'Vous ouvrez une rigole du talon. Au matin, la pente sera de verre, et ils n’ont pas de crampons.', gone: false, seen: 'L’eau a pris en nappe jusqu’au milieu du chemin. Le seau n’en sortira plus.', told: 'Vous avez laissé la source courir sur le chemin, et le chemin a gelé.', now: 'Les provisions se font rares, et les Sourds avancent à petits pas.', apply: (m) => { m.foeSpeed = cent(m.foeSpeed * 0.95); } },
    ],
  },
  masques: {
    title: 'Le moule encore tiède',
    find: 'Un châssis, du sable noir, et un visage dedans. La fonte est encore tiède. Quelqu’un coule des masques ici, à deux pas des portes.',
    yes: 'Apprendre à qui ils vont', brief: 'Ces masques-là ne vont pas à n’importe qui. Abattez de ceux qui les portent, puis revenez ici.',
    goalText: 'Abattre 2 élites en une seule nuit.', goal: { on: 'elite', n: 2, once: true },
    back: 'C’est bien ce visage-là que vous avez vu tomber. Le sable est retassé, tout est prêt pour le suivant.',
    answers: [
      { say: 'Briser le moule', reply: 'Il se fend en deux, et le sable coule sur vos bottes. Il en viendra encore, mais on n’en fera plus.', gone: true, seen: '', told: 'Vous avez brisé le moule où l’on coulait leurs masques.', now: 'Les élites se font rares, l’or et la renommée restent.', apply: (m) => { m.eliteChance = cent(Math.max(0, m.eliteChance - 0.05)); } },
      { say: 'Le laisser servir', reply: 'Vous essuyez vos traces. Plus il en coulera, plus il y aura de fonte à reprendre.', gone: false, seen: 'Le sable est frais. Il a servi cette nuit.', told: 'Vous avez laissé le moule servir, et vous reprenez la fonte sur leurs visages.', now: 'Encore plus d’élites, encore plus d’or et de renommée pour vous.', apply: (m) => { m.eliteChance = cent(m.eliteChance + 0.03); m.gold = cent(m.gold * 1.15); m.xp = cent(m.xp * 1.08); } },
    ],
  },
  court: {
    title: 'Le tambour du chemin',
    find: 'Un tambour, planté sur trois piquets, la peau tendue à craquer. Les battes sont usées du même côté. C’est lui qui leur donne le pas.',
    yes: 'Tenir un pas plus vif', brief: 'Ils pressent la nuit au son de cette peau. Pressez-la plus qu’eux, puis revenez ici.',
    goalText: 'Atteindre 2 fois le deuxième palier d’élan en une seule nuit.', goal: { on: 'combo', tier: 2, n: 2, once: true },
    back: 'La peau vibre encore un peu sous la paume. Vous avez le pas dans les jambes, maintenant.',
    answers: [
      { say: 'Crever la peau', reply: 'Elle cède d’un coup, et le silence qui suit est plus long que d’habitude.', gone: true, seen: '', told: 'Vous avez crevé la peau du tambour. Ils ont perdu le pas.', now: 'Les Sourds viennent moins nombreux, et vous laissent presque souffler.', apply: (m) => { m.respite = cent(m.respite * 1.35); } },
      { say: 'Battre plus vite qu’eux', reply: 'Vous frappez, plus serré, encore plus serré. En bas, ceux qui traînaient renoncent à suivre.', gone: false, seen: 'Vous y laissez trois coups en passant. On ne sait plus qui mène.', told: 'Vous battez le pas à leur place, et beaucoup ne suivent plus.', now: 'Les Sourds viennent bien moins nombreux, et ne vous laissent pas souffler.', apply: (m) => { m.count = cent(m.count * 0.94); m.respite = cent(m.respite * 0.85); } },
    ],
  },
  blanc: {
    title: 'Le jalon du col',
    find: 'Une perche, quatre grelots, un pan de drap rouge raidi par le gel. C’est un jalon : par temps bouché, on marche de l’un à l’autre. Celui-ci n’est pas à sa place.',
    yes: 'Apprendre à voir dans le blanc', brief: 'Qui veut replacer un jalon doit d’abord savoir viser sans y voir. Au visage, une nuit durant. Ensuite, vous reviendrez ici.',
    goalText: 'Abattre 4 Sourds d’un coup au visage en une seule nuit.', goal: { on: 'head', n: 4, once: true },
    back: 'Les grelots n’ont pas cessé. Au bruit, vous sauriez dire d’où vient le vent, et ce qu’il apporte.',
    answers: [
      { say: 'Le monter au col', reply: 'Il faut une heure pour l’y planter droit. Quand vous redescendez, la brume s’accroche en haut, et n’en bouge plus.', gone: true, seen: '', told: 'Vous avez replanté le jalon au col. La brume y reste.', now: 'Il neige chaque nuit, et la brume ne descend plus.' },
      { say: 'Le garder ici, et le faire taire', reply: 'Vous bourrez les grelots de laine. Sans eux, la neige passe à côté, et la brume descend jusqu’aux portes.', gone: false, seen: 'Les grelots sont pleins de laine. Le drap rouge se devine à trois pas.', told: 'Vous avez fait taire le jalon, et la brume est descendue.', now: 'La brume tient chaque nuit, et la neige passe à côté.' },
    ],
  },
};
/** Où elle en est ; la même marche que la quête propre d'un héros. */
export interface ConteTale { step: 'promis' | 'tenu' | 'dit'; did?: 0 | 1 }
/** Repère de l'objectif, parmi ceux de la nuit. */
export const CONTE_GOAL = 'conte';
/** Nuits tenues avant que l'objet se montre. */
export const CONTE_FROM = 1;
export const finOf = (id: SaisonId | null, t: ConteTale | undefined): Fin | null => (id && t?.step === 'dit' ? CONTES[id].answers[t.did ?? 0] : null);
export function conteLine(id: SaisonId | null, t: ConteTale | undefined): TaleLine | null {
  if (!id || !t) return null; const d = CONTES[id], end = finOf(id, t);
  return end ? { title: d.title, text: end.told, state: 'unique' } : { title: d.title, text: t.step === 'promis' ? d.goalText : 'La nuit est faite. Retournez voir, sur le chemin.', state: 'encours' };
}
export function cleanConte(v: unknown): ConteTale | undefined {
  if (typeof v !== 'object' || v === null) return undefined; const { step, did } = v as { step?: unknown; did?: unknown };
  return step === 'promis' || step === 'tenu' ? { step } : step === 'dit' && (did === 0 || did === 1) ? { step, did } : undefined;
}
