/** Textes et choix du HUD, sans DOM : testables tels quels. */
import type { EliteId, FoeKind, NpcId, QuestView } from '../../core/types';
import { VILLAGERS } from '../names';

/** Veille sans fin : le total vaut 0, seul le rang compte. */
export const waveLabel = (n: number, total: number): string => (total > 0 ? `Vague ${n} sur ${total}` : `Vague ${n}`);

export const ELITES: Record<EliteId, { trait: string; line: string }> = {
  cuirasse: { trait: 'cuirassé', line: 'Parez ses coups pour briser sa plaque, ou frappez-le dans le dos.' },
  enrage: { trait: 'enragé', line: 'Il frappe plus vite que les autres.' },
  ardent: { trait: 'ardent', line: 'Écartez-vous dès qu’il tombe.' },
  meneur: { trait: 'meneur', line: 'Il renforce ceux qui l’entourent. Lui d’abord.' },
};
export const KINDS: Record<FoeKind, string> = { rodeur: 'Rôdeur', piocheur: 'Piocheur', arbaletrier: 'Arbalétrier', fouisseur: 'Fouisseur', enclume: 'Porte-enclume', sonneur: 'Sonneur', bouclier: 'Bouclier de fonte', lanterne: 'Porte-lanterne', fondeuse: 'Fondeuse' };
/** Exercice : ce que valait la réponse. */
export const ANSWERS: Record<import('../../core/types').Answer, string> = { parade: 'Parade', garde: 'Bien gardé', esquive: 'Esquivé', ecart: 'Évité d’un pas', travers: 'Garde du mauvais côté', touche: 'Touché' };
export const eliteName = (kind: FoeKind, e: EliteId): string => `${KINDS[kind]} ${ELITES[e].trait}`;

export const MATTER = { fer: 'Ferraille', cuir: 'Cuir', resine: 'Résine' } as const;
export const NPCS: Record<NpcId, string> = { maud: 'Maud', anselin: 'Père Anselin', lise: 'Lise', tobin: 'Tobin' };

/** Au village, où aller : les quêtes à rendre d’abord, puis les demandes. Deux lignes au plus. */
export function errands(all: readonly QuestView[], max = 2): string[] {
  const out: string[] = [];
  for (const q of all) if (q.state === 'prete') {
    const v = VILLAGERS.find((x) => x.id === q.npc);
    // « à la forge, à l’est de la place » : le premier repère suffit.
    if (v) out.push(`À rendre : ${v.name}, ${v.where.split(',')[0]}`);
  }
  for (const q of all) if (q.state === 'offerte') out.push(`${q.npc === 'anselin' ? 'Le père Anselin' : NPCS[q.npc]} a quelque chose à vous demander`);
  return out.slice(0, max);
}
/** Suite de l’invite E devant un personnage qui attend quelque chose ; vide pour tout le reste. */
export function promptNote(id: string, all: readonly QuestView[]): string {
  let note = '';
  for (const q of all) if (q.npc === id) { if (q.state === 'prete') return ', quête à rendre'; if (q.state === 'offerte') note = ', une demande pour vous'; }
  return note;
}

/** Répit : la touche qui appelle la suite. Pendant la mise en place, elle ne rapporte rien. */
export const callLabel = (paid: boolean): string => (paid ? '{vague} : appeler la vague, +2 or' : '{vague} : appeler la vague');
/** En pleine vague : le groupe suivant arrive plus tôt, sans or. */
export const NEXT_LABEL = '{vague} : faire venir la suite';
/** Nuit tenue, et ceux qui restent s'en vont. */
export const BACK_LABEL = '{vague} : les rappeler';

/** Un long décompte ne se montre qu’à chaque quart ; un court, à chaque pas. */
export const milestone = (count: number, goal: number, ready: boolean): boolean =>
  ready || goal <= 8 || Math.floor((count * 4) / goal) > Math.floor(((count - 1) * 4) / goal);

/** Quêtes à montrer : celle qui vient d’avancer d’abord, deux au plus. */
export function tracked(all: readonly QuestView[], last: string | null, max = 2): QuestView[] {
  return all.filter((q) => q.state === 'active' || q.state === 'prete').sort((a, b) => Number(b.id === last) - Number(a.id === last)).slice(0, max);
}
