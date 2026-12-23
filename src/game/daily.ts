/** Le défi du jour : une nuit et des serments tirés de la date, les mêmes pour tous. Pur ; seul `today` lit l'horloge. */
import { stream } from '../core/math';
import type { DailyPlan, DailyRecord, DailyView, NightOutcomeDaily, NightSpec, Oaths, OathId } from '../core/types';
import { heatOf, OATH_IDS, OATHS, oathViews } from './challenge';

/** `code` : son numéro pour `startNight`. `after` : nuits tenues avant qu'il s'ouvre ; la nuit 5 garde sa surprise. */
export const DAILY = { code: 7, after: 3, nights: 4, gold: 60, shards: 3 } as const;
const DAY = 86_400_000;
/** Jour universel : le défi change au même instant pour tout le monde. */
export const today = (now = Date.now()): number => Math.floor(now / DAY);
export const hoursLeft = (now = Date.now()): number => Math.max(1, Math.ceil((DAY - (now % DAY)) / 3_600_000));

function shuffle<T>(from: readonly T[], rng: () => number): T[] {
  const l = [...from];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return l;
}
/** Chaque nuit passe une fois tous les quatre jours. Plus elle est avancée, moins les serments pèsent : de 6 points de ferveur à 3. */
export function dailyPlan(day: number): DailyPlan {
  const block = Math.floor(day / DAILY.nights), night = shuffle([1, 2, 3, 4], stream(block, 11))[day - block * DAILY.nights]!;
  const rng = stream(day, 23), order: OathId[] = shuffle(OATH_IDS, rng).slice(0, 3), oaths: Oaths = {}, goal = 7 - night;
  // Trois serments au plus, chacun jusqu'au rang 2 : assez pour changer la nuit, sans la rendre injouable.
  for (const rank of [1, 2]) for (const id of order) if ((oaths[id] ?? 0) === rank - 1 && rank <= OATHS[id].max && heatOf(oaths) + OATHS[id].heat <= goal) oaths[id] = rank;
  return { day, night, oaths, seed: Math.floor(stream(day, 37)() * 2 ** 31) + 1 };
}
export const dailySpec = (nights: readonly NightSpec[], plan: DailyPlan): NightSpec => {
  const n = nights.find((k) => k.index === plan.night)!; return { ...n, name: `Défi du jour, ${n.name}`, daily: plan };
};

export const emptyRecord = (): DailyRecord => ({ day: 0, tries: 0, time: 0, waves: 0, paid: 0, held: 0 });
export function dailyView(r: DailyRecord, now = Date.now()): DailyView {
  const p = dailyPlan(today(now)), mine = r.day === p.day;
  return { night: p.night, oaths: oathViews(p.oaths).filter((o) => o.rank > 0), heat: heatOf(p.oaths), hours: hoursLeft(now), gold: DAILY.gold, shards: DAILY.shards,
    tries: mine ? r.tries : 0, time: mine ? r.time : 0, waves: mine ? r.waves : 0, paid: r.paid >= p.day };
}
/** Note un essai. Le gain tombe à la première réussite, une seule fois par jour, même si l'horloge recule. */
export function dailyEnd(r: DailyRecord, plan: DailyPlan, won: boolean, time: number, waves: number): NightOutcomeDaily & { record: boolean } {
  if (r.day !== plan.day) Object.assign(r, { day: plan.day, tries: 0, time: 0, waves: 0 });
  r.tries++; r.waves = Math.max(r.waves, waves);
  const record = won && (r.time === 0 || time < r.time), first = won && r.paid < plan.day;
  if (record) r.time = time;
  if (first) { r.paid = plan.day; r.held++; }
  return { tries: r.tries, waves, gold: first ? DAILY.gold : 0, shards: first ? DAILY.shards : 0, record };
}
