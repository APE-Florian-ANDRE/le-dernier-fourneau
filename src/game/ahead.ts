/** Télécharge d'avance, un fichier à la fois et sans rien décoder, ce que la nuit montrera : le navigateur le garde dans son cache.
 * Sans effet dans l'application de bureau, où tout est déjà sur le disque, ni si le joueur économise ses données. */
import type { ModelId } from '../core/types';

/** Le village d'abord : ses images et sa première minute passent avant. */
export const PATIENCE = 4000;
type Net = { saveData?: boolean; effectiveType?: string };

export function worthIt(): boolean {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
  const net = (navigator as Navigator & { connection?: Net }).connection;
  return !net?.saveData && !/2g/.test(net?.effectiveType ?? '');
}

export class Ahead {
  private readonly had = new Set<ModelId>();
  private stopper: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  start(ids: readonly ModelId[]): void {
    this.stop();
    if (worthIt()) this.timer = setTimeout(() => { this.timer = null; void this.run(ids); }, PATIENCE);
  }
  /** Le joueur part : le vrai chargement prend toute la place. */
  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null; this.stopper?.abort(); this.stopper = null;
  }
  private async run(ids: readonly ModelId[]): Promise<void> {
    const me = this.stopper = new AbortController();
    for (const id of ids) {
      if (this.had.has(id)) continue;
      // Réseau perdu ou départ : on s'arrête sans bruit, le chargement normal s'en occupera.
      try { const r = await fetch(`models/${id}.glb`, { signal: me.signal, priority: 'low' } as RequestInit); if (r.status === 404) continue; if (!r.ok) return; await r.arrayBuffer(); } catch { return; }
      if (me.signal.aborted) return;
      this.had.add(id);
    }
    if (this.stopper === me) this.stopper = null;
  }
}
