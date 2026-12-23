/** Reçu de veille : ce que valent les vagues déjà tenues, écrit à côté de la sauvegarde contre une fermeture brutale. */
import type { Store } from './profile';

export const RECEIPT_KEY = 'fourneau.v1.veille';
export interface Receipt { /** Une veille, un numéro. */ id: number; waves: number; gold: number }
const MAX_GOLD = 50_000, MAX_WAVES = 999;

const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
/** `paid` : numéro de la dernière veille soldée. Elle ne peut plus rien écrire, même si elle tourne encore dans un autre onglet. */
function read(store: Store | null): { paid: number; open: Receipt | null } {
  try {
    const v = JSON.parse(store?.getItem(RECEIPT_KEY) ?? 'null') as Record<string, unknown> | null;
    const id = whole(v?.id, Number.MAX_SAFE_INTEGER);
    return { paid: whole(v?.paid, Number.MAX_SAFE_INTEGER), open: id > 0 ? { id, waves: whole(v?.waves, MAX_WAVES), gold: whole(v?.gold, MAX_GOLD) } : null };
  } catch { return { paid: 0, open: null }; }
}
const write = (store: Store | null, v: object): boolean => { try { store?.setItem(RECEIPT_KEY, JSON.stringify(v)); return !!store; } catch { return false; } };

export function keepReceipt(store: Store | null, r: Receipt): void {
  const { paid } = read(store);
  if (r.id > paid) write(store, { ...r, paid });
}
/** Veille soldée par son bilan. */
export function dropReceipt(store: Store | null): void { const { open } = read(store); if (open) write(store, { paid: open.id }); }
/** Le reçu est rayé avant d'être rendu : au pire il se perd, jamais il ne se paie deux fois. */
export function claimReceipt(store: Store | null): Receipt | null {
  const { paid, open } = read(store);
  return open && open.id > paid && write(store, { paid: open.id }) ? open : null;
}
