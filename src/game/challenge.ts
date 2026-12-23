/** Serments : le défi choisi au registre. Données et fonctions pures. */
import { NEUTRAL } from '../core/mods';
import type { NightMods, OathId, Oaths, OathView } from '../core/types';

/** Dernière nuit écrite, puis la veille sans fin. */
export const VIGIL = 6;
interface Oath { name: string; max: number; /** Ferveur par rang. */ heat: number; text(rank: number): string; apply(m: NightMods, rank: number): void }
/** Arrondi au centième : 1 + 0,07 × 3 ne doit pas traîner de décimales. */
const cent = (n: number): number => Math.round(n * 100) / 100;

export const OATHS: Readonly<Record<OathId, Oath>> = {
  fonte: { name: 'Serment de fonte', max: 3, heat: 1, text: (r) => `PV des Sourds +${8 * r} %.`, apply: (m, r) => { m.foeHp = cent(1 + 0.08 * r); } },
  tranchant: { name: 'Serment du tranchant', max: 3, heat: 1, text: (r) => `Dégâts des Sourds +${12 * r} %.`, apply: (m, r) => { m.foeDamage = cent(1 + 0.12 * r); } },
  hate: { name: 'Serment de hâte', max: 2, heat: 2, text: (r) => `Sourds ${5 * r} % plus vifs, annonces ${6 * r} % plus courtes.`, apply: (m, r) => { m.foeSpeed = cent(1 + 0.05 * r); m.windup = cent(1 - 0.06 * r); } },
  meute: { name: 'Serment de la meute', max: 2, heat: 2, text: (r) => `Groupes de Sourds +${12 * r} %${r > 1 ? ', et un attaquant de plus à la fois' : ''}.`, apply: (m, r) => { m.count = cent(1 + 0.12 * r); m.attackers = r > 1 ? 1 : 0; } },
  elites: { name: 'Serment des masques', max: 3, heat: 1, text: (r) => `${7 * r} % des Sourds sont des élites.`, apply: (m, r) => { m.eliteChance = cent(0.07 * r); } },
  disette: { name: 'Serment de disette', max: 2, heat: 1, text: (r) => (r > 1 ? 'Aucune provision, sauf celles qu’on arrache au chef.' : 'Provisions deux fois plus rares.'), apply: (m, r) => { m.food = r > 1 ? 0 : 0.5; } },
  fragile: { name: 'Serment de chair', max: 2, heat: 1, text: (r) => `Vos PV maximum réduits de ${8 * r} %, et tout soin de ${10 * r} %.`, apply: (m, r) => { m.heroHp = cent(1 - 0.08 * r); m.healing = cent(1 - 0.1 * r); } },
  relache: { name: 'Serment sans relâche', max: 2, heat: 1, text: (r) => `Répits raccourcis de ${28 * r} %, endurance maximum réduite de ${8 * r} %.`, apply: (m, r) => { m.respite = cent(1 - 0.28 * r); m.stamina = cent(1 - 0.08 * r); } },
};
export const OATH_IDS: readonly OathId[] = ['fonte', 'tranchant', 'hate', 'meute', 'elites', 'disette', 'fragile', 'relache'];
export const isOath = (v: unknown): v is OathId => OATH_IDS.includes(v as OathId);

/** Rang entier et borné ; tout ce qui n'est pas un nombre vaut 0. */
export const oathRank = (id: OathId, v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(OATHS[id].max, Math.max(0, Math.floor(v))) : 0);
export function cleanOaths(v: unknown): Oaths {
  const out: Oaths = {};
  if (typeof v !== 'object' || v === null) return out;
  for (const id of OATH_IDS) { const r = oathRank(id, (v as Record<string, unknown>)[id]); if (r > 0) out[id] = r; }
  return out;
}
export const heatOf = (o: Oaths): number => OATH_IDS.reduce((n, id) => n + OATHS[id].heat * oathRank(id, o[id]), 0);
export const MAX_HEAT = OATH_IDS.reduce((n, id) => n + OATHS[id].heat * OATHS[id].max, 0);

/** `heat` d'une vue : ferveur par rang. */
export const oathViews = (o: Oaths): OathView[] => OATH_IDS.map((id) => {
  const k = OATHS[id], rank = oathRank(id, o[id]);
  return { id, name: k.name, text: k.text(Math.max(1, rank)), rank, max: k.max, heat: k.heat };
});

export function computeMods(o: Oaths): NightMods {
  const m: NightMods = { ...NEUTRAL };
  for (const id of OATH_IDS) { const r = oathRank(id, o[id]); if (r > 0) OATHS[id].apply(m, r); }
  m.heat = heatOf(o);
  m.gold = cent(1 + 0.07 * m.heat); m.xp = cent(1 + 0.02 * m.heat);
  return m;
}

/* ---------- éclats ---------- */
/** Nuit tenue : 2 éclats, la ferveur à proportion de la nuit (entière à la cinquième), 3 par point gagné sur l'ancien record de cette nuit. */
export const nightShards = (heat: number, before: number, night = 5): number => 2 + Math.ceil((heat * night) / 5) + 3 * Math.max(0, heat - before);
/** Première vague de la veille qui rapporte : entrer pour ressortir ne donne rien. */
export const VIGIL_PAYS = 3;
const paid = (waves: number): number => Math.max(0, waves - VIGIL_PAYS + 1);
export const vigilShards = (waves: number): number => paid(waves);
export const vigilGold = (waves: number): number => 8 * paid(waves);
