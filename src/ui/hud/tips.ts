/** Conseils sur les gestes tardifs : chacun paraît une seule fois, quand l’occasion se présente. Sans DOM. */
import { hint } from '../../core/controls';
import { isChief } from '../../core/chief';
import type { Ctx } from '../../core/types';

export type TipId = 'achever' | 'bourrade' | 'instant' | 'elan';
interface Memory { getItem(k: string): string | null; setItem(k: string, v: string): void }
/** Rangé à part : la sauvegarde n’a pas de champ pour cela, et le perdre ne coûte qu’un rappel. */
export const TIPS_KEY = 'fourneau.gestes.v1';
const ORDER: readonly TipId[] = ['achever', 'bourrade', 'instant', 'elan'];
/** Durée à l’écran, temps de lecture qui vaut « vu », silence entre deux conseils, coche finale. */
const SHOWN = 9, READ = 3, GAP = 12, PRAISE = 0.9, POLL = 0.2;
const FINISH_RANGE = 5, SHOVE_RANGE = 2.4;

export class Tips {
  /** Conseil affiché, et geste réussi pendant qu’il l’était. */
  current: TipId | null = null; ok = false;
  private seen = new Set<TipId>();
  private age = 0; private quiet = 0; private poll = 0; private praise = 0;
  private blocks = 0; private dodges = 0; private tier = 0;

  constructor(private ctx: Ctx, private store: Memory | null) {
    this.load();
    const b = ctx.bus;
    b.on('player:execute', () => this.did('achever'));
    b.on('player:shove', () => this.did('bourrade'));
    b.on('player:perfect', () => this.did('instant'));
    b.on('player:combo', (e) => { this.tier = e.tier; });
    b.on('player:dodge', () => { this.dodges++; });
    b.on('player:hurt', (e) => { if (e.result === 'blocked') this.blocks++; });
  }
  /** Début de nuit ; `fresh` : nouvelle partie, tout est à réapprendre. */
  start(fresh: boolean): void {
    this.current = null; this.ok = false;
    this.quiet = 4; this.blocks = this.dodges = this.tier = this.poll = 0;
    if (fresh && this.seen.size) { this.seen.clear(); this.save(); }
  }
  text(id: TipId): string {
    switch (id) {
      case 'achever': return 'Un Sourd affaibli qui chancelle porte la marque « Achever ». Frappez-le : vous reprenez vie et souffle.';
      case 'bourrade': return `Garde levée, ${hint('frapper').replace('Clic', 'un clic')} donne une bourrade : les plus légers reculent et chancellent. Juste après une parade ou une esquive parfaite, le même geste riposte, même garde levée.`;
      case 'instant': return 'Esquivez au tout dernier instant : l’endurance revient et la riposte s’ouvre.';
      case 'elan': return 'Votre élan monte à chaque coup porté et renforce les suivants. Une blessure l’entame, quatre secondes sans frapper le brisent. Il attend pendant le répit.';
    }
  }
  /** `free` : aucune autre bulle du guide n’occupe la place. */
  update(dt: number, free: boolean): void {
    if (this.current) {
      this.age += dt;
      if (this.praise > 0) { this.praise -= dt; if (this.praise <= 0) this.end(); return; }
      if (this.age >= READ) this.mark(this.current);
      if (this.age >= SHOWN || !free) this.end();
      return;
    }
    this.quiet -= dt; this.poll -= dt;
    if (!free || this.quiet > 0 || this.poll > 0 || this.seen.size === ORDER.length) return;
    this.poll = POLL;
    for (const id of ORDER) if (!this.seen.has(id) && this.timely(id)) { this.current = id; this.ok = false; this.age = this.praise = 0; return; }
  }

  private timely(id: TipId): boolean {
    if (id === 'elan') return this.tier > 0;
    if (id === 'instant') return this.dodges >= 2;
    const p = this.ctx.player();
    if (id === 'bourrade' && (!p.guard.up || this.blocks < 2)) return false;
    const r = id === 'achever' ? FINISH_RANGE : SHOVE_RANGE;
    for (const f of this.ctx.foes().list) {
      if (!f.alive || f.mild || (id === 'achever' ? !f.finishable : f.kind === 'enclume' || isChief(f.kind))) continue;
      if (Math.hypot(f.position.x - p.position.x, f.position.z - p.position.z) < r) return true;
    }
    return false;
  }
  /** Le geste est connu : inutile de l’expliquer plus tard. */
  private did(id: TipId): void {
    this.mark(id);
    if (this.current === id && !this.ok) { this.ok = true; this.praise = PRAISE; }
  }
  private end(): void { this.current = null; this.ok = false; this.quiet = GAP; }
  private mark(id: TipId): void { if (this.seen.has(id)) return; this.seen.add(id); this.save(); }
  private load(): void {
    try {
      const v: unknown = JSON.parse(this.store?.getItem(TIPS_KEY) ?? '[]');
      if (Array.isArray(v)) for (const id of ORDER) if (v.includes(id)) this.seen.add(id);
    } catch { /* carnet illisible : on réexplique */ }
  }
  private save(): void { try { this.store?.setItem(TIPS_KEY, JSON.stringify([...this.seen])); } catch { /* stockage refusé */ } }
}
