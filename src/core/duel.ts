/** CONTRATS DE L'ARÈNE ET DU RÉSEAU. Propriété de l'intégrateur. Aucune dépendance : le serveur lit aussi ce fichier. */
import type { AttackKind, Dir, GrudgeEnd, HeroId, HitResult, Look } from './types';

/** Version du protocole : deux joueurs de versions différentes ne se rencontrent pas. */
export const PROTOCOL = 2;
export const DUEL = {
  /** Manches gagnantes, durée d'une manche, compte à rebours, pause entre deux manches (secondes). */
  wins: 2, roundTime: 90, countdown: 3, pause: 4,
  /** États envoyés par seconde, et retard d'affichage de l'adversaire. */
  rate: 20, delay: 0.18,
  /** Silence après lequel l'adversaire est déclaré absent, et délai laissé pour revenir. */
  silence: 4, grace: 15,
} as const;

export type DuelAnim = 'idle' | 'move' | 'run' | 'windup' | 'swing' | 'recover' | 'thrust' | 'guard' | 'parry' | 'stagger' | 'dodge' | 'shove' | 'draw' | 'loose' | 'skill' | 'salute' | 'victory' | 'defeat' | 'dead';
/** Ce qu'un duelliste montre de lui à chaque envoi. Positions en mètres, angles en radians, t = horloge de l'envoyeur en secondes. */
export interface DuelPose { t: number; x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; hp: number; maxHp: number; stamina: number; anim: DuelAnim; dir: Dir; guard: boolean; draw: number }
/** Coup porté : l'attaquant annonce, le défenseur seul tranche (sa parade vue à l'écran fait foi). */
export interface DuelHit { n: number; amount: number; dir: Dir; kind: AttackKind; stagger?: number; crit?: boolean; from: [number, number, number]; push: [number, number, number] }
export interface DuelVerdict { n: number; result: HitResult; damage: number; hp: number }

/** Du joueur au serveur. */
export type ToServer =
  | { k: 'bonjour'; v: number; hero: HeroId; name: string; /** Parure portée ; facultative, les anciens jeux s'en passent. */ look?: Look; /** Jeton rendu par le serveur, pour revenir après une coupure. */ back?: string }
  | { k: 'creer' } | { k: 'rejoindre'; code: string } | { k: 'chercher' } | { k: 'quitter' }
  | { k: 'pret' } | { k: 'pose'; p: DuelPose } | { k: 'coup'; h: DuelHit } | { k: 'verdict'; r: DuelVerdict }
  | { k: 'tombe'; round: number } | { k: 'revanche' } | { k: 'ping'; t: number };
export type NetFault = 'version' | 'salon_inconnu' | 'salon_plein' | 'message' | 'trop_de_messages' | 'serveur_plein';
/** Du serveur au joueur. Le serveur tient le score, les manches et le temps ; il relaie poses, coups et verdicts. */
export type ToClient =
  | { k: 'bienvenue'; back: string } | { k: 'salon'; code: string } | { k: 'attente' }
  | { k: 'face'; side: 0 | 1; hero: HeroId; name: string; look?: Look }
  | { k: 'manche'; round: number; score: [number, number]; /** Secondes avant le départ. */ in: number }
  | { k: 'pose'; p: DuelPose } | { k: 'coup'; h: DuelHit } | { k: 'verdict'; r: DuelVerdict }
  | { k: 'fin_manche'; winner: 0 | 1 | null; score: [number, number]; why: 'ko' | 'temps' }
  | { k: 'fin'; winner: 0 | 1 | null; score: [number, number]; why: 'score' | 'abandon' | 'absence' }
  | { k: 'absent'; left: number } | { k: 'retour' } | { k: 'revanche'; mine: boolean }
  | { k: 'pong'; t: number } | { k: 'faute'; why: NetFault };

export type NetState = 'ferme' | 'connexion' | 'accueil' | 'salon' | 'recherche' | 'duel' | 'coupe';
/** Lien vers l'adversaire, identique que l'on joue en ligne ou contre l'ordinateur. */
export interface DuelLink {
  readonly state: NetState; /** Aller-retour en millisecondes. */ readonly ping: number;
  send(m: ToServer): void; on(fn: (m: ToClient) => void): () => void; onState(fn: (s: NetState) => void): () => void;
  update(dt: number): void; close(): void;
}

/** Ce que les écrans affichent et demandent. */
export type DuelMode = 'entrainement' | 'defi' | 'ligne' | 'tournoi';
/** Trempe de la Coupe : ce qu'elle donne et ce qu'elle prend. */
export interface TemperView { id: string; name: string; good: string; bad: string }
/** La Coupe après un combat. `offer` : trempes au choix avant le suivant. `next` : qui attend. `over` : fin du parcours. */
export interface CupView { bout: number; of: number; held: string[]; offer: TemperView[]; next: string | null; over: 'gagnee' | 'perdue' | null }
/** La Coupe vue du salon. */
export interface CupDoor { open: boolean; need: number; won: number; prize: string }
export interface RivalView { id: string; name: string; title: string; hero: HeroId; rank: number; /** Phrase d'entrée. */ line: string; beaten: boolean; open: boolean; reward: string }
export interface VersusData { mode: DuelMode; me: { hero: HeroId; name: string; look?: Look | null }; rival: { hero: HeroId; name: string; look?: Look | null; title: string; line: string }; /** Coupe : rang du combat. */ bout?: { n: number; of: number } }
export interface DuelReport { mode: DuelMode; won: boolean | null; score: [number, number]; why: 'score' | 'abandon' | 'absence' | 'coupure'; rival: string; time: number; parries: number; hits: number; /** Parure gagnée, en clair. */ look?: string; reward?: string; rematch: boolean; cup?: CupView; /** Revanche : ce que la mise est devenue. */ stake?: GrudgeEnd; /** La mise attend encore son issue. */ staked?: true; /** Le duel peut se revoir. */ film?: boolean }
/** Un coup du film. `mine` : porté par le joueur. `dir` et `guard` : du point de vue de qui le reçoit ; `guard` nul, garde baissée. */
export interface FilmBlow { t: number; mine: boolean; dir: Dir; kind: AttackKind; shove: boolean; result: HitResult; damage: number; guard: Dir | null; push: [number, number] }
/** `at` : rang de la manche. `life` : part de vie du joueur, puis de l'autre. */
export interface FilmState { at: number; t: number; span: number; playing: boolean; pace: number; blow: FilmBlow | null; life: [number, number] }
/** Revoir un duel, depuis son bilan. */
export interface ReplayActions {
  open(): void; close(): void; rounds(): { round: number; won: boolean | null; span: number; blows: readonly FilmBlow[] }[]; pick(i: number): void; state(): FilmState;
  play(on: boolean): void; /** Allure suivante. */ pace(): void; seek(t: number): void; /** Coup suivant ou précédent. */ jump(way: 1 | -1): void; /** Place suivante. */ seat(): void; drag(x: number, y: number): void;
}
