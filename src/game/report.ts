/** Observe la nuit pour en tirer un conseil utile après une défaite. */
import { fill } from '../core/controls';
import type { EventBus } from '../core/events';
import type { FoeKind, NightNotes, RunState, FlowWay, SkillUse, StepWay, StrikeWay, EndWay, SerieWay, BrinkWay, WaitWay, GazeWay, BreathWay, MealWay, CounterId } from '../core/types';
import { faceKill } from '../core/visage';

export interface NightLog {
  taken: number; blocked: number; wrongSide: number; parried: number; dodged: number;
  exhausted: number; refused: number; killer: FoeKind | null; skills: number;
  /** Part de vie la plus basse atteinte. */ low: number;
  /** Vagues tenues, plus long élan, mises à mort. */ waves: number; combo: number; executions: number;
  /** Parades de suite sans blessure : en cours, et au mieux. */ parries: number; bestParries: number;
  /** Abattus au visage, et repoussés d'une bourrade. */ faces: number; shoved: number;
  /** Esquives, par sens. */ steps: Record<StepWay, number>; /** Compétences lancées, selon le moment. */ uses: Record<SkillUse, number>; /** Fins d'élan, selon ce qui l'arrête ; et sommets atteints. */ flows: Record<FlowWay, number>; /** Coups portés, par façon. */ blows: Record<StrikeWay, number>; /** Sourds achevés, par situation. */ ends: Record<EndWay, number>; /** Coups enchaînés, par paire. */ pairs: Record<SerieWay, number>; /** Réactions, presque à terre. */ brinks: Record<BrinkWay, number>; /** Où les vagues l'ont trouvé. */ waits: Record<WaitWay, number>; /** Qui il a choisi de frapper. */ gazes: Record<GazeWay, number>; /** À bout de souffle, ce qu'il a fait. */ winds: Record<BreathWay, number>; /** Provisions prises, selon la situation. */ meals: Record<MealWay, number>; /** Le vœu a été rompu. */ vow: boolean; /** Réponses à chaque espèce. */ answers: Partial<Record<CounterId, number>>; /** Esquives parfaites. */ perfect: number; /** PV perdus par espèce ; `null` : origine inconnue. */ wounds: Map<FoeKind | null, number>;
}
export const emptyLog = (): NightLog => ({ taken: 0, blocked: 0, wrongSide: 0, parried: 0, dodged: 0, exhausted: 0, refused: 0, killer: null, skills: 0, low: 1, waves: 0, combo: 0, executions: 0, parries: 0, bestParries: 0, faces: 0, shoved: 0, steps: { avant: 0, cote: 0, arriere: 0 }, uses: { foule: 0, peine: 0, entree: 0 }, flows: { sang: 0, attente: 0, sommet: 0 }, blows: { cote: 0, haut: 0, estoc: 0, plein: 0, vif: 0 }, ends: { foule: 0, ecart: 0, peine: 0, suite: 0 }, pairs: { va: 0, croix: 0, pointe: 0, retrait: 0, relais: 0, dague: 0 }, brinks: { tete: 0, mur: 0, large: 0 }, waits: { feu: 0, porte: 0, appel: 0 }, gazes: { seul: 0, tour: 0, blesse: 0 }, winds: { pose: 0, champ: 0, force: 0 }, meals: { faim: 0, pouce: 0, table: 0 }, vow: false, answers: {}, perfect: 0, wounds: new Map() });

/** Carnet du bilan ; rien si la nuit s'est passée sans un coup échangé. */
export function nightNotes(l: NightLog): NightNotes | undefined {
  const wounds = [...l.wounds].map(([kind, lost]) => ({ kind, lost: Math.round(lost) })).filter((w) => w.lost > 0).sort((a, b) => b.lost - a.lost);
  const { blocked, wrongSide, parried, dodged, perfect } = l;
  return wounds.length || blocked || wrongSide || parried || dodged ? { wounds, blocked, wrongSide, parried, dodged, perfect } : undefined;
}

/** Du plus précis au plus général : le premier motif avéré l'emporte. */
export function defeatHint(l: NightLog, run: RunState, night = 0): string {
  if (l.killer === 'arbaletrier') return fill('Un trait d’arbalète a eu raison de vous. Quand le trait rouge se fixe, un pas de côté ({esquive}) suffit ; puis courez sur le tireur, il recule mal.');
  if (l.killer === 'enclume') return 'Le bloc de fonte ne se pare pas : sortez du cercle rouge, puis frappez pendant que le Porte-enclume ramène sa chaîne.';
  if (l.killer === 'bouclier') return 'Devant sa porte de fonte, vos coups ne portent pas. Donnez une bourrade, garde levée, ou parez sa poussée : elle s’ouvre près de deux secondes.';
  if (l.killer === 'lanterne') return 'Le Porte-lanterne frappe peu mais presse les autres. Allez le chercher derrière eux : sa lampe éteinte, ils ralentissent.';
  if (l.killer === 'fouisseur') return 'Le Fouisseur bondit en ligne droite. Attendez le trait rouge, esquivez de côté, frappez-le à la réception.';
  if (l.killer === 'fondeuse') return 'Ysaure ferme le terrain. Attirez ses versées loin du feu, ne reculez jamais sans regarder derrière vous, et frappez-la quand elle se penche pour puiser.';
  if (l.killer === 'sonneur') return 'Vorgar annonce tout. Anneau : reculez de cinq pas. Couloir : écartez-vous. Bras levé : gardez du même côté. Quand il sonne, frappez-le pour briser sa cloche.';
  if (l.exhausted >= 3) return 'Vous avez fini à bout de souffle plusieurs fois. Relâchez l’attaque après deux ou trois coups : l’endurance remonte dès que l’arme et la garde se reposent.';
  if (l.wrongSide >= 4) return fill('Votre garde était levée du mauvais côté. Suivez le bras de l’ennemi et poussez {la souris|le stick droit} dans cette direction sans baisser la garde.');
  if (l.blocked + l.parried + l.dodged < 4) return fill('Vous avez presque tout encaissé. La garde arrête les coups du côté où va {la souris|le stick droit}, {esquive} esquive : une attaque évitée vaut mieux qu’un coup de plus.');
  if (night === 4) return 'Les Porte-enclumes attirent le regard, les Piocheurs font les blessures. Restez hors du cercle, abattez d’abord les Piocheurs, puis revenez au lourd pendant qu’il ramène sa chaîne.';
  if (l.parried === 0) return 'Levez la garde au dernier instant, juste avant l’impact : la parade fait chanceler l’ennemi et votre riposte frappe moitié plus fort.';
  if (run.weapons.length < 3) return 'Votre arsenal est resté mince. Deux ou trois armes automatiques tôt dans la nuit tiennent la foule à distance pendant que vous frappez.';
  if (l.skills === 0) return fill('Vous n’avez pas utilisé votre compétence. Touche {action}, dès que trois Sourds vous serrent : elle revient vite.');
  return 'Ne vous laissez pas encercler : reculez en arc de cercle pour garder les Sourds devant vous, et passez voir Maud avant de remonter.';
}

export class NightWatch {
  log = emptyLog();
  private off: (() => void)[] = [];
  /** Espèce de chaque Sourd apparu : un trait peut blesser après la mort de son tireur. */ private readonly kinds = new Map<number, FoeKind>();
  constructor(bus: EventBus) {
    this.off.push(
      bus.on('foe:spawn', (e) => { this.kinds.set(e.foe.id, e.foe.kind); }),
      bus.on('player:hurt', (e) => {
        const l = this.log, kind = this.kinds.get(e.source ?? -1) ?? null;
        if (e.amount > 0) l.wounds.set(kind, (l.wounds.get(kind) ?? 0) + e.amount);
        if (e.amount > 0) l.parries = 0;
        if (e.result === 'parried') { l.parried++; l.bestParries = Math.max(l.bestParries, ++l.parries); }
        else if (e.result === 'blocked') { if (e.amount > 0) l.wrongSide++; else l.blocked++; }
        l.taken += e.amount;
      }),
      // Une esquive compte au geste, pas à chaque coup qu'elle évite.
      bus.on('player:dodge', ({ way }) => { this.log.dodged++; this.log.steps[way]++; }),
      bus.on('player:perfect', () => { this.log.perfect++; }),
      bus.on('player:shove', (e) => { this.log.shoved += e.hits; }), bus.on('foe:hit', (e) => { if (faceKill(e)) this.log.faces++; }),
      bus.on('player:exhausted', () => { this.log.exhausted++; }),
      bus.on('player:refused', () => { this.log.refused++; }),
      bus.on('player:skill', ({ use }) => { this.log.skills++; if (use) this.log.uses[use]++; }),
      bus.on('wave:end', () => { this.log.waves++; }),
      bus.on('player:combo', (e) => { this.log.combo = Math.max(this.log.combo, e.count); if (e.why) this.log.flows[e.why]++; }),
      bus.on('player:swing', ({ way }) => { this.log.blows[way]++; }),
      bus.on('player:wait', ({ way }) => { this.log.waits[way]++; }),
      bus.on('player:counter', ({ id }) => { this.log.answers[id] = (this.log.answers[id] ?? 0) + 1; }),
      bus.on('player:vow', () => { this.log.vow = true; }),
      bus.on('player:ate', ({ way }) => { this.log.meals[way]++; }),
      bus.on('player:winded', ({ way }) => { this.log.winds[way]++; }),
      bus.on('player:gaze', ({ way }) => { this.log.gazes[way]++; }),
      bus.on('player:brink', ({ way }) => { this.log.brinks[way]++; }),
      bus.on('player:serie', ({ way }) => { this.log.pairs[way]++; }),
      bus.on('player:execute', ({ way }) => { this.log.executions++; if (way) this.log.ends[way]++; }),
      // Tomber, c'est passer sous tous les seuils, même si le feu relève le héros ensuite.
      bus.on('player:death', (e) => { this.log.killer = e.by; this.log.low = 0; }),
    );
  }
  reset(): void { this.log = emptyLog(); this.kinds.clear(); }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; }
}
