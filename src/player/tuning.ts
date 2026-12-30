/** Tous les réglages de sensation du héros, au même endroit. Mètres, secondes, radians. */
import type { HeroId } from '../core/types';

export const MOVE = {
  radius: 0.36, eyeHeight: 1.66,
  runFactor: 1.5, guardFactor: 0.58, swingFactor: 0.82, drawFactor: 0.6, backFactor: 0.8, exhaustedFactor: 0.8, softFactor: 0.42,
  accel: 11, brake: 9, airAccel: 2.2,
  jumpSpeed: 3.7, jumpCooldown: 0.35, gravity: 13, coyote: 0.1,
  dodgeSpeed: 8.6, dodgeTime: 0.3, dodgeInvulnerable: 0.28, dodgeCooldown: 0.42,
  strideWalk: 1.05, strideRun: 1.45,
  pitchLimit: 1.45, lookScale: 0.0022,
};
export const STAMINA = {
  dodge: 22, jump: 6, parry: 4, guardPerSecond: 3, regenDelay: 0.5, recoverAt: 25,
  /** Coût d'un blocage : base + part des dégâts encaissés. */
  blockBase: 4, blockPerDamage: 0.65,
};
export const GUARD = {
  /** Demi-angle couvert devant le héros. */
  halfAngle: 1.45,
  /** Une garde relâchée depuis moins longtemps ne peut pas parer : pas de martelage du bouton. */
  rearm: 0.25,
  wrongSide: 0.5, parryStagger: 1.25, riposteWindow: 1.3, riposteBonus: 1.5, mercy: 0.15,
};
/** Durée pendant laquelle un appui trop précoce reste valable. */
export const BUFFER = { attack: 0.4, guard: 0.3, dodge: 0.2, skill: 0.3, shove: 0.35 };
/** Élan : seuils des paliers 0 à 3, et ce qu'ils multiplient. */
export const COMBO = {
  /** Secondes sans toucher avant de tout perdre. */
  hold: 4, hit: 1, heavy: 2, parry: 2, dodge: 2,
  /** Répit entre deux vagues : l'usure attend, puis encore au plus ce délai après l'arrivée des Sourds. */
  grace: 6,
  steps: [0, 6, 14, 26], damage: [1, 1.04, 1.08, 1.12], regen: [1, 1.05, 1.1, 1.15],
};
/** Mise à mort : ce qu'elle rend. `overkill` : part des PV maximum infligée, pour passer toute armure.
 * `below` : part des PV sous laquelle un Sourd repéré chancelant au départ du geste reste à achever (même seuil que `finishable`). */
export const EXECUTE = { heal: 4, stamina: 15, overkill: 10, below: 0.35 };
/** Esquive parfaite : entamée moins de `window` secondes avant l'impact. */
export const PERFECT = { window: 0.16, slow: 0.45, slowTime: 0.22 };
export const SHOVE = {
  cost: 14, cooldown: 1.2, time: 0.3, contact: 0.07,
  /** Portée au-delà du corps visé, demi-angle de face. */
  reach: 1.6, halfAngle: 0.85, push: 6, stagger: 0.5, hitstop: 40,
  /** Poursuite : tant de secondes après avoir touché, l'appel du pied vers un Sourd qu'elle a fait chanceler porte plus loin. */
  chase: 0.7,
  /** Amortissement du recul d'un Sourd (par seconde), pour prévoir où il sera à l'impact. */
  drag: 6,
};
/** Appel du pied vers une cible au centre du regard, juste hors d'allonge : jusqu'où elle attire, et de combien. */
export const LUNGE = { beyond: 0.7, step: 0.5, slack: 0.04 };
/** Le même appel, vers un Sourd que la bourrade vient d'écarter. `speed` : vitesse jamais dépassée, sous celle de l'esquive.
 * `at` : part du passage de la lame à laquelle elle atteint le centre du regard. */
export const CHASE = { beyond: 1.2, step: 0.9, speed: 8.2, at: 0.6 };
/** Plus long arrêt sur image permis à un coup (ms). */
export const HITSTOP_MAX = 105;
export const AIM = {
  /** Fenêtre glissante des mouvements de souris, et part écoulée après le clic. */
  windowMs: 90, afterClick: 0.045, swingPixels: 7, guardPixels: 16,
};
export interface WeaponTuning {
  /** Durée de référence d'un coup, si les stats n'en donnent pas. */
  time: number; thrustTime: number; reach: number;
  windup: number; active: number;
  sideCost: number; verticalCost: number; thrustCost: number;
  /** Demi-angle balayé par un coup latéral, puis vertical. */
  sideArc: number; verticalArc: number;
  push: number; stagger: number; thrustFactor: number; verticalFactor: number;
  hitstop: number; shake: number; heavy: boolean;
  /** Morsure : au contact, la lame ne garde que `biteRate` de sa vitesse pendant `bite` secondes. */
  bite: number; biteRate: number;
  /** Lance : touché plus près que `within`, le Sourd ne prend que la hampe. Moins de mal, mais il recule davantage. */
  shaft?: { within: number; damage: number; push: number };
}
export const WEAPONS: Record<HeroId, WeaponTuning> = {
  brenna: { time: 0.55, thrustTime: 0.5, reach: 2.4, windup: 0.32, active: 0.3, sideCost: 8, verticalCost: 10, thrustCost: 7,
    sideArc: 1.2, verticalArc: 1.05, push: 2.4, stagger: 0, thrustFactor: 1.05, verticalFactor: 1.15, hitstop: 42, shake: 0.3, heavy: false, bite: 0.075, biteRate: 0.2 },
  oric: { time: 0.85, thrustTime: 0.7, reach: 2.5, windup: 0.4, active: 0.25, sideCost: 12, verticalCost: 14, thrustCost: 10,
    sideArc: 1.25, verticalArc: 1.1, push: 5, stagger: 0.45, thrustFactor: 0.7, verticalFactor: 1.2, hitstop: 72, shake: 0.55, heavy: true, bite: 0.12, biteRate: 0.08 },
  sifa: { time: 0.5, thrustTime: 0.42, reach: 2.0, windup: 0.3, active: 0.32, sideCost: 8, verticalCost: 8, thrustCost: 6,
    sideArc: 1.1, verticalArc: 1, push: 1.8, stagger: 0, thrustFactor: 1, verticalFactor: 1.1, hitstop: 34, shake: 0.22, heavy: false, bite: 0.05, biteRate: 0.28 },
  ilse: { time: 0.68, thrustTime: 0.58, reach: 3, windup: 0.34, active: 0.26, sideCost: 10, verticalCost: 11, thrustCost: 8,
    sideArc: 1.3, verticalArc: 1, push: 2.6, stagger: 0, thrustFactor: 1.3, verticalFactor: 1.1, hitstop: 46, shake: 0.3, heavy: false, bite: 0.085, biteRate: 0.18,
    shaft: { within: 1.2, damage: 0.5, push: 2 } },
};
/** Donner la direction d'un coup ou d'une garde passe par la souris : la vue ne suit alors qu'en partie. */
export const STEADY = { strike: 0.5, guard: 0.7, blend: 18 };
/** Toucher relance, rater se paie : facteur appliqué au temps de retour. */
export const RECOVERY = { hit: 0.78, miss: 1.2 };
/** Au-delà de cette carrure, une lame s'arrête net au lieu de traverser. */
export const HARD_TARGET = { height: 2.2, bite: 1.6 };
export const BOW = {
  drawTime: 0.72, minDraw: 0.28, recover: 0.26, cost: 8, speedMin: 20, speedMax: 46, gravity: 7.5,
  damageMin: 0.5, damageMax: 1.35, headBonus: 1.5, pool: 28, life: 7, push: 2.6,
  volleyCount: 5, volleyStep: 0.105, volleyDraw: 0.85,
  /** Allonge de base de Sifa (HERO_BASE) : tout bonus d'allonge accélère les traits dans la même proportion. */
  reach: 1.9,
  /** Sourds à achever qu'un trait peut retenir. */
  marks: 8,
};
export const SKILL = {
  rallyTime: 6, rallyDamage: 1.3,
  anvilWindup: 0.42, anvilRadius: 5, anvilSpeed: 15, anvilDamage: 1.25, anvilPush: 7, anvilStagger: 1.8,
  names: { brenna: 'Cri de ralliement', oric: 'Coup d’enclume', sifa: 'Volée', ilse: 'Halage' } satisfies Record<HeroId, string>,
};
/** Halage : la chaîne part, prend ceux qu'elle croise, et les ramène au bout du fer. */
export const HAUL = {
  windup: 0.3, speed: 34, range: 9, lane: 0.5, most: 3,
  /** Durée de la traction, distance où ils finissent, écart entre deux prises côte à côte. */
  pull: 0.34, near: 2.3, apart: 0.85,
  damage: 0.5, stagger: 1.5,
  /** Apprise d'Ilse, sans sa lance : la prise est plus rude, et reste plus longtemps à portée d'une arme courte. */ lent: { damage: 0.9, stagger: 2.4 },
  /** Rafle : demi-angle, portée, temps du passage, prises. Treuil : allure du héros, sous celle de l'esquive, et où il s'arrête. */
  sweep: { half: 0.8, range: 5.2, time: 0.24, most: 6 }, winch: { speed: 8.2, near: 2.1 },
  /** En duel : élan donné à celui qui est pris, et temps d'armement en plus d'un champion, pour qu'on ait celui de s'écarter. */ duel: 15, warn: 0.28,
};
/** Élans (`game/elan.ts` dit le prix) : part du temps avant de le perdre, et ce que fait l'élan versé. */
export const FLOW = { hold: { sang: 0.6, attente: 2, sommet: 1 }, sommet: { radius: 5, stagger: 1.2, push: 4 } } as const;
/** Frappes (`game/frappe.ts` dit le prix). `more` et `less` : dégâts dans le bon cas et dans l'autre. `extra` : souffle en plus, en part du coût. `far` : part de l'allonge d'où un estoc part de loin. `near` : mètres. */
export const FRAPPE = { cote: { many: 2, extra: 0.33 }, haut: { more: 1.35, less: 0.9 }, estoc: { far: 0.6, more: 1.3, less: 0.85 }, plein: { breath: 8, extra: 0.5 }, vif: { near: 7, more: 1.25, less: 0.8 } } as const;
/** Attentes (`game/attente.ts` dit le prix). `near` : mètres du feu, ou de la porte ; `time` : durée ; `burn` : secondes de feu par coup ; `breath` : ce qui reste du souffle qui revient ; `stagger` : chancellement du premier coup ; `hurt` : ce que pèsent les coups reçus. */
export const ATTENTE = { feu: { near: 5, time: 24, burn: 3, breath: 0.7 }, porte: { near: 11, time: 15, stagger: 0.9, hurt: 1.25 } } as const;
/** Sursauts (`game/sursaut.ts` dit le prix). `under` : part de vie sous laquelle on est presque à terre ; `watch` : secondes où compte la première réaction ; `time` : durée. `each`, `most` : part de vie rendue par coup, et en tout ; `guard`, `power` : ce qui reste de la garde et des coups ; `breath` : souffle gardé. */
/** Tempéraments. `rendu` : part de la vie perdue à reprendre, en tant de coups. `retenu` : secondes sans frapper, et délai où un coup suit l'autre. Voir `temperament.ts`. */
export const TEMPER = {
  slow: 0.6, rendu: { time: 3, share: 0.5, blows: 2, guard: 0.8 }, retenu: { calm: 3, rush: 1.1, cost: 1.33 },
  racine: { still: 0.7, hurt: 0.8, stamina: 0.5, dodge: 1.33 }, delie: { time: 1.2, upkeep: 1.8 }, ailleurs: { time: 1.5, more: 1.25, still: 1.5, less: 0.88 }, pose: { time: 0.9, parry: 1.8, again: 1.5, cost: 1.5 },
} as const;
/** Nœuds (`game/noeud.ts` en dit le texte). `time` : secondes où il reste tendu, `wait` : avant le suivant ; `toll` : part de souffle d'un coup qui aurait pu le défaire. Puis ce qu'y gagne chaque second geste. */
export const NOEUD = { time: 3.5, wait: 6, toll: 1.1, fracas: 1.6, crochet: 2.4, cloue: 1.1, ricochet: 1.4, repli: 18 } as const;
/** Contre (`game/contre.ts` dit d'où il vient). `garde` : chancellement d'une parade, et souffle rendu ; `arret` : secondes de chancellement, et avant de recommencer ; `others` : ce que valent les coups des autres espèces. */
export const CONTRE = { garde: { stagger: 1.7, breath: 18 }, arret: { stagger: 0.9, wait: 5 }, others: 1.06 } as const;
/** Vœu (`game/voeu.ts` dit les règles). selon ce que coûte le geste, `first`, `each`, `most` : ce que le vœu ajoute aux coups d'emblée, à chaque vague tenue, et au plus ; `heal` : part de vie que rend une vague tenue ; `broken` : rompu ; `long` : secondes sans le geste pour que le fruit soit mûr ; `garde`, `breath`, `edge` : ce que donnent la garde, l'esquive, la compétence. */
export const VOEU = { first: { garde: 0.08, esquive: 0, competence: 0.12 }, each: { garde: 0.04, esquive: 0.02, competence: 0.04 }, most: { garde: 0.2, esquive: 0.08, competence: 0.24 }, heal: { garde: 0.12, esquive: 0.04, competence: 0.15 }, broken: 0.94, long: 12, garde: { radius: 3.2, stagger: 0.8, push: 0 }, breath: 25, edge: { keep: 8, more: 1.8 } } as const;
/** Alliage (`game/alliage.ts` dit le prix). `metal` : de quoi est faite chaque habitude. `window` : secondes entre la première et la seconde ; `rest` : avant qu'il réponde encore ; `souffle` : ce qu'il rend ; `keep`, `more` : le coup suivant. */
export const ALLIAGE = { metal: { appui: 'souffle', souffle: 'souffle', frappe: 'fil', serie: 'fil', regard: 'fil', fin: 'poids', conviction: 'poids' }, window: 4, rest: 7, souffle: 30, fil: { keep: 5, more: 1.5 }, poids: { radius: 3.4, stagger: 0.9, push: 0 } } as const;
/** Second souffle (`game/souffle.ts` dit le prix). `watch` : mètres où un Sourd fait compter le geste ; `moved`, `gained` : mètres parcourus et gagnés sur eux ; `still` : allure où l'on est arrêté ; `more`, `less` : vitesse à laquelle le souffle revient ; `near` : un Sourd qui serre ; `pace` : allure à bout ; `tries` : refus avant que cela compte ; `toll`, `floor` : parts de vie ; `wait` : secondes entre deux coups. */
export const SOUFFLE = { watch: 12, pose: { moved: 1.2, still: 0.5, more: 1.9, less: 0.8 }, champ: { moved: 2, gained: 1, near: 3.5, more: 1.35, less: 0.75, pace: 1 }, force: { tries: 2, toll: 0.04, floor: 0.15, wait: 0.7, less: 0.8 } } as const;
/** Convictions (`game/conviction.ts` dit le prix). `near` : mètres du feu ; `back`, `toll` : parts de vie ; `floor` : on n'en donne pas en dessous. `below` : part de vie d'un Sourd presque à terre ; `wait` : secondes sans le frapper ; `radius`, `stagger` : ceux qui le voient partir. `time`, `after` : secondes ; `more`, `less` : poids des coups. */
export const CONVICTION = { don: { near: 11, back: 0.025, toll: 0.04, floor: 0.35 }, merci: { below: 0.4, wait: 1.6, radius: 5, stagger: 0.8 }, prise: { time: 4, more: 1.2, after: 9, less: 0.9 } } as const;
/** Regards (`game/regard.ts` dit le prix). `time` : secondes avant d'oublier le dernier frappé ; `choice` : un autre à cette distance, et il y avait le choix ; `from` : coups de suite ; `more`, `less` : ce que pèse le coup ; `below` : part de vie d'un blessé ; `beyond` : un plus vaillant était à peine plus loin, ou plus près ; `near` : ceux qui hésitent ; `wait` : attente entre deux. */
export const REGARD = { time: 5, choice: 6, seul: { from: 2, more: 1.25, less: 0.75 }, tour: { stagger: 0.9, less: 0.88, wait: 2.5 }, blesse: { below: 0.5, beyond: 0.3, near: 3.5, stagger: 0.7, less: 0.88, wait: 4 } } as const;
/** Renoncements (`game/renonce.ts` dit le prix). `garde` : part de l'instant de parade, secondes entre deux levées, souffle de chacune. `esquive` : secondes d'ancrage, puis d'attente, souffle, part du coup reçu, part de la vitesse gardée. `competence` : l'onde que gagnent une riposte ou un coup de grâce ; `share` en part d'un coup, combien on en a d'abord et au plus, secondes entre deux. */
export const RENONCE = { garde: { window: 2, rearm: 0.3, cost: 3 }, esquive: { time: 0.5, wait: 0.95, cost: 14, hurt: 0.5, slow: 0.25 }, competence: { radius: 5, stagger: 1.8, push: 5, share: 1, heal: 8, first: 1, most: 3, wait: 0.3 } } as const;
export const SURSAUT = { under: 0.33, watch: 4, tete: { time: 6, each: 0.03, most: 0.15, guard: 0.5 }, mur: { time: 5, wide: 1, power: 0.5 }, large: { time: 3, radius: 4, push: 6, stagger: 0.5, breath: 0.5 } } as const;
/** Enchaînements (`game/serie.ts` dit le prix). `blade`, `arrow` : secondes après un coup qui a touché où le suivant compte ; `wait` : entre deux ; `toll` et nombres seuls : part de souffle. */
export const SERIE = { blade: 1.5, arrow: 2.6, wait: 4, va: { push: 2.2, toll: 1.25 }, croix: { stagger: 1, toll: 1.5 }, pointe: 1.5, retrait: 1.5, relais: { stagger: 1, toll: 1.4 }, dague: 2 } as const;
/** Coups de grâce (`game/fin.ts` dit le prix). `near` : mètres où l'on compte les autres ; `many`, `alone` : il en faut tant, ou pas plus ; `low` : part de vie ; `within` : secondes entre deux. */
export const FIN = {
  near: 5, many: 2, alone: 0, low: 0.5, within: 6,
  foule: { radius: 4.5, stagger: 1.2, push: 2 }, ecart: 5, peine: 4, suite: 3,
} as const;
/** Accents de la compétence (`game/accent.ts` dit le prix). `near`, `many`, `low` : ce qui fait dire « entouré » et « blessé ». */
export const ACCENT = {
  near: 5.5, many: 3, low: 0.4,
  cri: { foule: { radius: 3.8, stagger: 0.5, push: 6, time: 0.67 }, peine: 0.14, entree: 0.6 },
  onde: { foule: { radius: 1.35, damage: 0.67 }, peine: { push: 0.3, breath: 10 }, entree: { radius: 0.8, damage: 1.45, stagger: 1.3 } },
  volee: { foule: { count: 1.4, share: 0.8 }, entree: { count: 0.6, share: 1.6 } },
  chaine: { foule: { damage: 0.5, stagger: 1.6 }, peine: 4, entree: { reach: 1.35, stagger: 0.8 } },
} as const;
/** Gestes de maîtrise. Aucun ne touche aux réglages ci-dessus : sans maîtrise, rien ne change. */
export const ART = {
  /** Part de la force du héros qu'emporte un carreau renvoyé. */
  renvoi: { damage: 1.2, power: 0.75 },
  /** Bourrade qui porte en avant (Brenna) ou en arrière (Sifa) : vitesse tenue pendant le geste, sous celle de l'esquive. */
  percee: 6.5, bond: 8,
  fente: { step: 11, cost: 4 },
  defi: { time: 4, radius: 7, stagger: 1.8 },
  serment: { time: 5, more: 1.5, most: 9 },
  contrecoup: 0.8,
  belier: { cost: 2, wait: 2, stagger: 0.8 },
  fracas: { cost: 6, ahead: 1.6 },
  crochet: { pull: 7, stagger: 0.5 },
  /** Secondes après une esquive, et part du temps de tension. */
  encoche: { time: 1, draw: 0.5 },
  cloue: 0.7,
  ricochet: { range: 8, damage: 0.6, power: 0.4 },
  faisceau: 0.018,
  couronne: { count: 10, damage: 0.7 },
  /** Bourrade tout autour : part de la poussée gardée. */ moulinet: 0.6,
  /** Part de la force rendue par la pointe, part de souffle en plus, et distance à laquelle elle atteint encore. */ herisson: { damage: 0.6, cost: 1.6, beyond: 0.9 },
  repli: 11, talon: 0.9,
};
/** Gestes des voies : le prix de chacune est dans `game/voies.ts`. */
/** Trempes de l'enclume, `game/errands.ts` en dit le prix. */
export const TREMPE = {
  /** Chancellement d'un Sourd encore intact. */ eau: 0.6,
  /** Souffle rendu par une parade. */ huile: 14,
  /** Secondes de feu autour d'une mise à mort. */ braise: { radius: 4.5, burn: 5 },
};
/** Souffle rendu par le geste dont le corps a pris le pli ; `heal` : ce qu'il reste des PV d'une mise à mort. Le prix des autres est dans `game/pli.ts`. */
export const PLI = { /** Le prix exact d'une parade. */ parade: STAMINA.parry, esquive: 10, visage: 8, bourrade: 9, coup: 12, heal: 0.5 };
/** Appuis, `game/appui.ts` en dit le prix. */
export const APPUI = {
  /** Part de souffle en plus à chaque esquive, portée, écart entre les corps où l'on bouscule. */ avant: { cost: 1.25, reach: 1.2, touch: 0.45, push: 5, stagger: 0.7 },
  /** Secondes après le départ de la première où la seconde est offerte ; elle part dès la fin du geste. */ cote: { within: 0.85, wait: 0.31 },
  arriere: { reach: 1.5 },
} as const;
/** Tour de main : ce que fait chaque effet, et le temps qu'il lui faut pour revenir selon le moment choisi. Plus le moment est rare ou voulu, plus il revient vite. */
export const TOUR = {
  rest: { parade: 7, esquive: 7, bourrade: 9, coup: 6, blessure: 11 },
  ecart: { radius: 4, push: 6, stagger: 0.5 }, braises: { radius: 4, burn: 4 },
  /** Marche et course, et pendant combien de temps. */ elan: { speed: 1.25, time: 4 },
  /** Secondes où le prochain coup ne fait rien. */ ecorce: 3.5,
  /** Secondes gagnées sur la compétence. */ reprise: 4,
} as const;
/** Aptitudes ouvertes par un attribut renforcé deux fois. `rest` : secondes avant qu'un second souffle revienne. `wide` : part arrêtée du mauvais côté. */
export const APT = { souffle: { back: 0.25, rest: 90 }, bras: { radius: 3, stagger: 0.7 }, pied: 5, wide: 0.85 } as const;
/** Arme gravée au nom d'une espèce. Le prix est dans `game/gravure.ts`. */
export const GRAVE = { effroi: 0.9, moisson: { breath: 12, heal: 2 }, deroute: { radius: 4, stagger: 0.8 } } as const;
export const VOIE = {
  rempart: { radius: 3.2, stagger: 0.8 },
  /** Élan donné au coup porté en courant, sous celui de la Fente. */ fer_de_lance: { step: 8, stagger: 0.7 },
  seisme: { radius: 4.2, stagger: 1 },
  enclume: { push: 6, stagger: 0.45 },
  /** Part du temps de tension. */ tireuse: 0.5,
  volante: { damage: 0.8, power: 0.75 },
  /** Secondes pour s'en servir. */ faucheuse: 4, haleuse: 1.5,
};
/** Les deux façons de suivre chaque voie, `game/fourches.ts` les raconte. Ce qui n'est pas dit reste celui de la voie. */
export const FOURCHE = {
  rempart: [{ radius: 5.5, stagger: 0.5 }, { radius: 2.2, stagger: 0.8, push: 6 }],
  fer_de_lance: { step: 5.5, breath: 12 },
  seisme: [{ radius: 6.5, stagger: 0.6 }, { radius: 3, stagger: 2 }],
  enclume: { push: 3, around: { radius: 2.4, stagger: 0.6 }, riposte: 1.2 },
  /** Part du temps de tension. */ tireuse: { twice: 0.65, held: 0.7, breath: 10 },
  /** Dégâts, force, et secondes entre deux traits lourds. */ volante: { twin: { damage: 0.55, power: 0.75 }, heavy: { damage: 1.6, power: 1 }, rest: 8 },
  /** Secondes pour s'en servir, et part de l'allonge. */ faucheuse: { long: 9, reach: 0.88, twice: 2.6 },
  haleuse: { long: 3, around: { radius: 3.4, stagger: 0.8 } },
} as const;
