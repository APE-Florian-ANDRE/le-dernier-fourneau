/** Le conseil : une quête unique où l'on peut perdre. Il ne reste qu'un tas de bois sec, et chacun pose un caillou. Les gens votent selon le tirage de la partie ; ceux que l'on a aidés peuvent changer d'avis. Règles et textes ; `flambee.ts` fait chauffer le feu d'en haut. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';
import { closeness, FOLK, type Service } from './lien';

/** 0 le feu d'en haut, 1 les maisons. */
export type Wood = 0 | 1;
/** `turn` : le retour où l'on a voté, ou celui où l'on a été prévenu. `tries` : ceux que l'on a voulu convaincre, `swayed` : ceux qui ont suivi. `vote` : son propre caillou, `out` : ce que disent les jattes, `forced` : on a passé outre. */
export interface Council { turn: number; tries?: FolkId[]; swayed?: FolkId[]; vote?: Wood; out?: Wood; forced?: true; said?: FolkId[] }
/** `from` : nuits tenues. `tries` : personnes que l'on a le temps de convaincre. `need` : services rendus pour qu'on vous suive. `respite`, `dear` : durée des répits, et part des prix, selon l'issue. `avis` : ce que coûte de passer outre. `count` : secondes laissées aux cailloux pour tomber. */
export const COUNCIL = { from: 3, tries: 2, need: 2, respite: [1.3, 0.8], dear: [0.1, -0.1], avis: 0.25, count: 3 } as const;

export const councilOpen = (c: Council | undefined, won: number): boolean => won >= COUNCIL.from && c?.out === undefined;
/** Où va le bois, une fois tout dit. */
export const woodOf = (c: Council | undefined): Wood | undefined => (c?.out === undefined ? undefined : c.forced ? c.vote : c.out);
/** L'avis de chacun avant qu'on lui parle : quatre ou cinq d'un côté, le reste de l'autre. */
export function leanings(lot: number): Record<FolkId, Wood> {
  const rng = stream(lot, 811), most: Wood = rng() < 0.5 ? 0 : 1, few: Wood = most ? 0 : 1; let odd = rng() < 0.65 ? 2 : 1; const out = {} as Record<FolkId, Wood>, left = [...FOLK];
  while (left.length) { const [who] = left.splice(Math.floor(rng() * left.length), 1); out[who!] = odd-- > 0 ? few : most; }
  return out;
}
export const leanOf = (c: Council | undefined, lot: number, who: FolkId): Wood => { const l = leanings(lot)[who]; return c?.swayed?.includes(who) ? (l ? 0 : 1) : l; };
/** Vous suivrait-on ? Il faut l'avoir aidé, et n'avoir pas refusé sa parole. */
export const follows = (s: Service, who: FolkId): boolean => closeness(s, who) >= COUNCIL.need && !s.lien?.non?.includes(who);
/** Cailloux de chaque jatte, le sien compris s'il est posé. */
export function pebbles(c: Council | undefined, lot: number): [number, number] {
  const n: [number, number] = [0, 0]; if (c?.vote === undefined) return n; n[c.vote]++; for (const who of FOLK) n[leanOf(c, lot, who)]++; return n;
}
export const wooded = (m: NightMods, w: Wood | undefined): NightMods => (w === undefined ? m : { ...m, respite: m.respite * COUNCIL.respite[w] });
/** Part ajoutée aux prix de la forge et des coffres. */
export const woodDear = (c: Council | undefined): number => { const w = woodOf(c); return w === undefined ? 0 : COUNCIL.dear[w]; };

export const VOTE = {
  title: 'Le conseil', news: 'Il ne reste qu’un tas de bois sec. Une table est dressée près du foyer : chacun y posera un caillou.', table: 'La table du conseil', listen: 'Parlez à chacun. Vous aurez le temps d’en convaincre deux : ceux que vous avez aidés vous suivront plus volontiers.',
  ask: 'Un seul tas de bois sec, et l’hiver n’est pas fini. La jatte noire pour le feu d’en haut, la claire pour les maisons. On compte dès que vous avez posé le vôtre.',
  rules: ['Au feu d’en haut : des répits plus longs, et le feu de veille rendra un peu de vie à qui s’en approche. Mais la forge et les coffres seront plus chers.', 'Dans les maisons : la forge et les coffres seront moins chers. Mais les répits seront plus courts.'],
  choices: ['Dans la jatte noire, pour le feu d’en haut', 'Dans la jatte claire, pour les maisons', 'Écouter les autres d’abord'],
  /** Par nombre de cailloux dans la noire. */ tally: ['Sept cailloux dans la claire. La noire est restée vide.', 'Un caillou dans la noire, six dans la claire.', 'Deux cailloux dans la noire, cinq dans la claire.', 'Trois cailloux dans la noire, quatre dans la claire.', 'Quatre cailloux dans la noire, trois dans la claire.', 'Cinq cailloux dans la noire, deux dans la claire.', 'Six cailloux dans la noire, un dans la claire.', 'Sept cailloux dans la noire. La claire est restée vide.'],
  goes: ['Le bois montera au feu de veille.', 'Le bois restera dans les maisons.'],
  lost: 'Ce n’est pas ce que vous vouliez.', bow: 'C’est dit', force: ['Monter le bois quand même', 'Garder le bois ici quand même'], price: 'Vous pouvez passer outre, personne ne vous en empêchera. Mais tous les avis vous paieront un quart de moins, pour toujours.',
  forced: 'On vous regarde faire', forcedLine: 'Personne ne dit rien. On regarde les jattes, puis vos mains.', done: 'Les cailloux y sont encore. On rangera la table demain.',
  about: 'Le bois, vous le mettriez où ?', aboutTobin: 'Le bois, tu le mettrais où ?', turn: 'Et si vous changiez de jatte ?', turnTobin: 'Et si tu changeais de jatte ?', tired: 'Deux personnes à convaincre, pas plus : la nuit tombe vite.', back: 'Je vois', thanks: 'Merci',
  told: ['Le bois est monté au feu de veille. Les répits sont plus longs, le feu rend un peu de vie, et la forge et les coffres coûtent plus cher.', 'Le bois est resté dans les maisons. La forge et les coffres coûtent moins cher, et les répits sont plus courts.'],
  against: 'Vous avez passé outre : les avis paient un quart de moins.', open: 'Un tas de bois, deux jattes. Chacun posera un caillou, et l’on attend le vôtre.',
  fire: 'Le bois de Val-Tison', fireLine: 'Pendant le répit, restez près du feu : il rend un peu de vie.',
} as const;
interface Voter { /** Pour le feu d'en haut, puis pour les maisons. */ lean: readonly [string, string]; yes: string; no: string; /** Déjà d'accord pour changer. */ with: string }
export const VOTERS: Readonly<Record<FolkId, Voter>> = {
  maud: { lean: ['Là-haut. Une lame se rattrape au répit, si on vous en laisse un.', 'Dans les maisons. J’ai les doigts gourds, et un marteau ne pardonne pas.'], yes: 'Vous ne m’avez jamais fait perdre mon temps. Mon caillou ira avec le vôtre.', no: 'Mon caillou est à moi. Revenez me le demander quand on se connaîtra.', with: 'Je vous l’ai dit, je change. Ne me le faites pas répéter.' },
  anselin: { lean: ['Là-haut. Un héros qui se repose est un héros qui rentre, et qui achète.', 'Dans les maisons. On marchande très mal quand on grelotte.'], yes: 'Vous m’avez rendu service sans compter. Pour une fois, je ferai pareil.', no: 'Changer d’avis, moi ? Cela se paie, d’habitude. Et je ne vous dois pas grand-chose.', with: 'Marché conclu, je change de jatte. Et je ne vous demande rien, notez-le.' },
  lise: { lean: ['Là-haut. J’ai rayé assez de noms. Un feu qui tient, c’est une ligne de moins.', 'Dans les maisons. J’ai noté les toux, cette nuit. La page est pleine.'], yes: 'Vos raisons sont bonnes, et je sais ce que je vous dois. Je corrige.', no: 'J’ai bien pesé la chose. Il faudrait que je vous doive plus que cela pour raturer.', with: 'C’est corrigé. J’ai même refait la page au propre.' },
  tobin: { lean: ['Là-haut ! Comme ça tu te reposes, et tu redescends.', 'Dans les maisons. Suie tremble la nuit. Et moi aussi, un peu.'], yes: 'Bon, d’accord. Mais c’est parce que c’est toi.', no: 'Non ! Tu ne joues presque jamais avec moi, et là tu veux mon caillou.', with: 'J’ai dit d’accord ! Croix de bois.' },
  odile: { lean: ['Là-haut. On ne se bat pas avec les mains froides.', 'Dans les maisons. Sans braise sous le four, pas de pain pour personne.'], yes: 'Vous m’avez aidée quand je n’avais rien. Mon caillou est à vous.', no: 'C’est gentil de demander. Mais c’est mon four, et mon caillou.', with: 'Mon caillou ira où vous voulez, je l’ai promis.' },
  bremond: { lean: ['Là-haut. J’y ai eu froid toute ma vie. Je ne le souhaite à personne.', 'Dans les maisons. Les vieux partent en hiver, et toujours sans bruit.'], yes: 'Vous savez écouter. À mon tour. Je changerai de jatte.', no: 'J’ai mis longtemps à me faire un avis. Il en faudrait davantage pour me l’ôter.', with: 'Je change, je l’ai dit. À mon âge, on ne change pas deux fois.' },
};
/** Ce qu'en disent Lise et Brémond, après : le bois en haut, dans les maisons, ou pris de force. */
const AFTER: Partial<Record<FolkId, readonly [string, string, string]>> = {
  lise: ['Le bois est monté. J’ai écrit qui portait quoi, et personne ne s’est plaint du froid. Pas à voix haute.', 'J’ai noté moins de toux, cette semaine. Et l’heure de chacun de vos retours.', 'J’ai gardé les cailloux. Je ne sais pas encore dans quelle colonne les mettre.'],
  bremond: ['Il paraît que le feu de veille tient mieux, maintenant. Mieux que nous autres.', 'Il fait bon chez moi. Je n’avais pas dit cela depuis longtemps.', 'De mon temps aussi, quelqu’un a passé outre. On s’en souvient encore, vous voyez.'],
};
export function councilWord(c: Council | undefined, who: FolkId): string | null {
  const l = AFTER[who], w = woodOf(c); if (!c || !l || w === undefined || c.said?.includes(who)) return null; (c.said ??= []).push(who); return l[c.forced ? 2 : w];
}
export function councilLine(c: Council | undefined): TaleLine | null {
  if (!c) return null; const w = woodOf(c); return w === undefined ? { title: VOTE.title, text: VOTE.open, state: 'encours' } : { title: VOTE.title, text: c.forced ? [VOTE.told[w], VOTE.against].join(' ') : VOTE.told[w], state: 'unique' };
}
export function cleanCouncil(v: unknown): Council | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, tries, swayed, vote, out, forced, said } = v as Record<string, unknown>;
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  const folk = (l: unknown): FolkId[] => (Array.isArray(l) ? FOLK.filter((id) => l.includes(id)) : []), c: Council = { turn }, wood = (x: unknown): x is Wood => x === 0 || x === 1;
  const t = folk(tries).slice(0, COUNCIL.tries), s = folk(swayed).filter((id) => t.includes(id)), d = folk(said); if (t.length) c.tries = t; if (s.length) c.swayed = s;
  if (wood(vote) && wood(out)) { c.vote = vote; c.out = out; if (forced === true && vote !== out) c.forced = true; if (d.length) c.said = d; }
  return c;
}
