/** Textes et choix du HUD, sans DOM : testables tels quels. */
import type { EliteId, FoeKind, NpcId, QuestView } from '../../core/types';

/** Veille sans fin : le total vaut 0, seul le rang compte. */
export const waveLabel = (n: number, total: number): string => (total > 0 ? `Vague ${n} sur ${total}` : `Vague ${n}`);

export const ELITES: Record<EliteId, { trait: string; line: string }> = {
  cuirasse: { trait: 'cuirassé', line: 'Parez ses coups pour briser sa plaque, ou frappez-le dans le dos.' },
  enrage: { trait: 'enragé', line: 'Il frappe plus vite que les autres.' },
  ardent: { trait: 'ardent', line: 'Écartez-vous dès qu’il tombe.' },
  meneur: { trait: 'meneur', line: 'Il renforce ceux qui l’entourent. Lui d’abord.' },
};
const KINDS: Record<FoeKind, string> = { rodeur: 'Rôdeur', piocheur: 'Piocheur', arbaletrier: 'Arbalétrier', fouisseur: 'Fouisseur', enclume: 'Porte-enclume', sonneur: 'Sonneur' };
export const eliteName = (kind: FoeKind, e: EliteId): string => `${KINDS[kind]} ${ELITES[e].trait}`;

export const NPCS: Record<NpcId, string> = { maud: 'Maud', anselin: 'Père Anselin', lise: 'Lise', tobin: 'Tobin' };

/** Un long décompte ne se montre qu’à chaque quart ; un court, à chaque pas. */
export const milestone = (count: number, goal: number, ready: boolean): boolean =>
  ready || goal <= 8 || Math.floor((count * 4) / goal) > Math.floor(((count - 1) * 4) / goal);

/** Quêtes à montrer : celle qui vient d’avancer d’abord, deux au plus. */
export function tracked(all: readonly QuestView[], last: string | null, max = 2): QuestView[] {
  return all.filter((q) => q.state === 'active' || q.state === 'prete').sort((a, b) => Number(b.id === last) - Number(a.id === last)).slice(0, max);
}
