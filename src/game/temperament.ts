/** Le tempérament : les gestes qu'un héros a pris dessinent une manière d'être. Quand elle domine, on l'assume ou on la prend à rebours, une fois pour toutes ; si les gestes changent, elle s'endort. Texte et données ; `player/temperament.ts` la joue. */
import type { HeroId, Profile, TemperId, TemperRule } from '../core/types';
import { wornAccent } from './accent';
import { wornAppui } from './appui';
import { wornWait } from './attente';
import { wornFlow } from './elan';
import { wornEnd } from './fin';
import { wornStrike } from './frappe';
import { wornPli } from './pli';
import { wornSerie } from './serie';
import { wornBrink } from './sursaut';

export interface TemperWay { rule: TemperRule; name: string; text: string; cost: string }
export interface Temper { name: string; /** Ce que disent les gestes, en une phrase. */ from: string; /** L'assumer, puis le prendre à rebours. */ ways: readonly [TemperWay, TemperWay] }
export const TEMPERS: Readonly<Record<TemperId, Temper>> = {
  ardent: { name: 'fougueux', from: 'Vos gestes vont au-devant du coup.', ways: [
    { rule: 'rendu', name: 'Coup pour coup', text: 'Frappez aussitôt après avoir été touché : vos coups vous rendent une partie de la vie perdue.', cost: 'La garde encaisse un cinquième de moins.' },
    { rule: 'retenu', name: 'Le bras retenu', text: 'Après quelques instants sans frapper, votre prochain coup a la force d’une riposte.', cost: 'Un coup porté juste après un autre prend un tiers de souffle en plus.' },
  ] },
  tenace: { name: 'tenace', from: 'Vos gestes tiennent leur place.', ways: [
    { rule: 'racine', name: 'Pris dans la pierre', text: 'Sans bouger, les coups vous font moins mal, et ceux que vous gardez prennent moitié moins de souffle.', cost: 'L’esquive prend un tiers de souffle en plus.' },
    { rule: 'delie', name: 'La pierre qui roule', text: 'Juste après un coup gardé, une esquive ne coûte rien et ouvre une riposte.', cost: 'Tenir la garde use presque deux fois plus de souffle.' },
  ] },
  vif: { name: 'vif', from: 'Vos gestes vous emmènent ailleurs.', ways: [
    { rule: 'ailleurs', name: 'Déjà ailleurs', text: 'Juste après une esquive, vos coups pèsent un quart de plus.', cost: 'Si vous restez sur place, ils pèsent moins.' },
    { rule: 'pose', name: 'Le pied posé', text: 'Une garde levée juste après une esquive pare bien plus facilement.', cost: 'Une esquive faite juste après une autre prend moitié plus de souffle.' },
  ] },
};
export const TEMPER_IDS = Object.keys(TEMPERS) as TemperId[];
/** Gestes d'un même côté pour qu'il s'offre, et pour qu'il reste éveillé. */
export const TEMPER_RULE = { from: 4, awake: 3 } as const;
export const TEMPER = {
  title: 'Votre tempérament', once: 'Vous ne choisirez qu’une fois. Il s’endort si trop de vos gestes changent.', sure: 'On n’y revient pas. Ainsi ?', ways: ['L’assumer', 'Le prendre à rebours'],
  near: 'Un tempérament se dessine', more: 'Encore un geste pris dans ce sens, et il faudra choisir.', asleep: 'Il dort : trop peu de vos gestes vont encore dans ce sens.',
} as const;

/** De quel côté penche chaque geste pris. */
const PLI = { parade: 'tenace', bourrade: 'tenace', esquive: 'vif', visage: 'ardent', coup: 'ardent' } as const, APPUI = { avant: 'ardent', cote: 'vif', arriere: 'vif' } as const, ACCENT = { foule: 'tenace', peine: 'vif', entree: 'ardent' } as const,
  ELAN = { sang: 'tenace', attente: 'vif', sommet: 'ardent' } as const, FRAPPE = { cote: 'ardent', haut: 'tenace', estoc: 'vif', plein: 'tenace', vif: 'vif' } as const, FIN = { foule: 'ardent', ecart: 'vif', peine: 'tenace', suite: 'ardent' } as const,
  SERIE = { va: 'ardent', croix: 'tenace', pointe: 'tenace', retrait: 'vif', relais: 'vif', dague: 'ardent' } as const, SURSAUT = { tete: 'ardent', mur: 'tenace', large: 'vif' } as const, ATTENTE = { feu: 'tenace', porte: 'ardent', appel: 'ardent' } as const;
const of = <K extends string>(t: Readonly<Record<K, TemperId>>, k: K | null): TemperId | null => (k ? t[k] : null);
/** Combien de gestes pris vont de chaque côté. */
export function signs(p: Profile, h: HeroId): Record<TemperId, number> {
  const n: Record<TemperId, number> = { ardent: 0, tenace: 0, vif: 0 };
  for (const t of [of(PLI, wornPli(p, h)), of(APPUI, wornAppui(p, h)), of(ACCENT, wornAccent(p, h)), of(ELAN, wornFlow(p, h)), of(FRAPPE, wornStrike(p, h)), of(FIN, wornEnd(p, h)), of(SERIE, wornSerie(p, h)), of(SURSAUT, wornBrink(p, h)), of(ATTENTE, wornWait(p, h))]) if (t) n[t]++;
  return n;
}
/** Celui qui domine d'au moins un geste, s'il en a `min`. */
const lead = (p: Profile, h: HeroId, min: number): TemperId | null => { const n = signs(p, h), top = TEMPER_IDS.reduce((a, t) => (n[t] > n[a] ? t : a)); return n[top] >= min && TEMPER_IDS.every((t) => t === top || n[t] < n[top]) ? top : null; };
export const temperOf = (p: Profile, h: HeroId): { id: TemperId; way: TemperWay; awake: boolean } | null => { const k = p.tempers[h]; return k ? { id: k.id, way: TEMPERS[k.id].ways[k.side], awake: signs(p, h)[k.id] >= TEMPER_RULE.awake } : null; };
export const wornTemper = (p: Profile, h: HeroId): TemperRule | null => { const t = temperOf(p, h); return t?.awake ? t.way.rule : null; };
export const temperDue = (p: Profile, h: HeroId): TemperId | null => (p.tempers[h] ? null : lead(p, h, TEMPER_RULE.from));
/** Il ne manque qu'un geste. */
export const temperNear = (p: Profile, h: HeroId): TemperId | null => (p.tempers[h] || temperDue(p, h) ? null : lead(p, h, TEMPER_RULE.from - 1));
export const takeTemper = (p: Profile, h: HeroId, side: 0 | 1): boolean => { const id = temperDue(p, h); if (!id) return false; p.tempers[h] = { id, side }; return true; };
export function cleanTempers(v: unknown, heroes: readonly HeroId[]): Profile['tempers'] {
  const out: Profile['tempers'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const k = (v as Record<string, unknown>)[h]; if (typeof k !== 'object' || k === null) continue; const { id, side } = k as Record<string, unknown>, t = TEMPER_IDS.find((x) => x === id); if (t && (side === 0 || side === 1)) out[h] = { id: t, side }; }
  return out;
}
