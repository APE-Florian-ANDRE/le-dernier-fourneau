/** Réglages des Sourds : tout ce qui se règle à la main est ici. */
import type { BellRule, AttackKind, FoeClip, FoeKind, ModelId } from '../core/types';

export type Shape = 'melee' | 'slam' | 'ring' | 'leap' | 'bolt' | 'bell' | 'pour' | 'draw';

export interface AttackSpec {
  name: string; shape: Shape; clip: FoeClip; kind: AttackKind;
  /** Durée d'annonce : le coup tombe exactement à la fin. */
  windup: number;
  recover: number;
  /** Distance au héros permettant de déclencher le coup. */
  min: number; range: number;
  /** Portée réelle au moment de l'impact (rayon pour slam, ring et bell, longueur pour leap). */
  reach: number;
  /** Cosinus du demi-angle touché devant le Sourd. */
  arc: number;
  damage: number;
  /** Poids de tirage : haut, bas, côté de l'arme, revers. */
  dirs: readonly [number, number, number, number];
  /** Pas en avant au moment du coup (m/s). */
  lunge: number;
  /** Instant de l'impact dans le clip (0-1). */
  impactAt: number;
  unblockable?: boolean;
  /** Flaques de fonte laissées au sol. */
  melt?: number;
}

/** Coup léger de face, dans le dos, vers sa gauche, vers sa droite, lourd de face ; `spin` : quart de tour de la chute à droite. */
export interface Falls { front: FoeClip; back: FoeClip; left: FoeClip; right: FoeClip; heavy: FoeClip; spin: number }

export interface FoeSpec {
  model: ModelId; name: string;
  hp: number; radius: number; height: number; mass: number;
  walk: number; run: number; turn: number;
  /** Distance de menace quand le Sourd n'a pas de jeton d'attaque. */
  ring: number;
  /** Repos entre deux attaques : minimum, maximum (s). */
  rest: readonly [number, number];
  /** Dégâts d'un coup unique qui interrompent un armement. Infinity : seule la parade l'arrête. */
  poise: number;
  /** Multiplie la durée des chancellements. */
  staggerK: number;
  /** Multiplie la durée de la peur. 0 : insensible. */
  fearK: number;
  /** Vitesses au sol pour lesquelles Walk, Run, Back et Side_L / Side_R ont été animés. */
  clipWalk: number; clipRun: number; clipBack: number; clipSide: number;
  /** Chute selon le coup fatal. */
  falls: Falls;
  attacks: Record<string, AttackSpec>;
}

const COS60 = 0.5;
const melee = (a: Partial<AttackSpec> & Pick<AttackSpec, 'name' | 'windup' | 'recover' | 'range' | 'reach' | 'damage'>): AttackSpec => ({
  shape: 'melee', clip: 'Attack_A', kind: 'light', min: 0, arc: COS60, dirs: [2, 1, 4, 2], lunge: 2.2, impactAt: 0.5, ...a,
});

const MAN: Falls = { front: 'Death', back: 'Death_C', left: 'Death_B', right: 'Death', heavy: 'Death_C', spin: 0.9 };

export const SPECS: Record<FoeKind, FoeSpec> = {
  rodeur: {
    model: 'f_rodeur', name: 'Rôdeur', hp: 30, radius: 0.36, height: 1.75, mass: 0.8,
    walk: 1.9, run: 4.5, turn: 9, ring: 3.3, rest: [1.3, 2.6], poise: 1, staggerK: 1.15, fearK: 1.2, clipWalk: 1.5, clipRun: 4.2, clipBack: 1.3, clipSide: 1.2, falls: MAN,
    attacks: { lame: melee({ name: 'lame', windup: 0.55, recover: 0.6, range: 1.9, reach: 2.25, damage: 8, dirs: [1, 1, 5, 3], lunge: 3 }) },
  },
  piocheur: {
    model: 'f_piocheur', name: 'Piocheur', hp: 48, radius: 0.4, height: 1.85, mass: 1,
    walk: 1.5, run: 3.3, turn: 6, ring: 3.6, rest: [1.5, 3], poise: 11, staggerK: 1, fearK: 1, clipWalk: 1.4, clipRun: 3.6, clipBack: 1.1, clipSide: 0.95, falls: MAN,
    attacks: {
      pic: melee({ name: 'pic', windup: 0.7, recover: 0.75, range: 2.05, reach: 2.4, damage: 13, kind: 'heavy', dirs: [4, 1, 3, 2] }),
      // Second coup, seulement si le héros est resté à portée.
      reprise: melee({ name: 'reprise', windup: 0.5, recover: 0.95, range: 2.5, reach: 2.4, damage: 10, dirs: [1, 1, 4, 4] }),
    },
  },
  arbaletrier: {
    model: 'f_arbaletrier', name: 'Arbalétrier', hp: 34, radius: 0.36, height: 1.8, mass: 0.85,
    walk: 1.6, run: 3.4, turn: 6, ring: 13, rest: [2.4, 4], poise: 1, staggerK: 1.1, fearK: 1.2, clipWalk: 1.5, clipRun: 3.8, clipBack: 1.2, clipSide: 0.9, falls: MAN,
    attacks: {
      trait: melee({ name: 'trait', shape: 'bolt', clip: 'Attack_B', kind: 'arrow', windup: 0.9, recover: 0.8, min: 5, range: 18, reach: 30, damage: 12, dirs: [1, 0, 0, 0], lunge: 0 }),
      crosse: melee({ name: 'crosse', windup: 0.6, recover: 0.8, range: 1.7, reach: 1.95, damage: 6, dirs: [0, 1, 3, 3], lunge: 1.5 }),
    },
  },
  fouisseur: {
    model: 'f_fouisseur', name: 'Fouisseur', hp: 40, radius: 0.5, height: 0.95, mass: 0.95,
    walk: 2.6, run: 5.6, turn: 8, ring: 5.2, rest: [2, 3.4], poise: 9, staggerK: 1.2, fearK: 1.4, clipWalk: 1.8, clipRun: 5, clipBack: 1.5, clipSide: 1.4,
    falls: { front: 'Death', back: 'Death_C', left: 'Death_B', right: 'Death', heavy: 'Death_C', spin: 0 },
    attacks: {
      bond: melee({ name: 'bond', shape: 'leap', clip: 'Attack_B', kind: 'leap', windup: 0.8, recover: 1.05, min: 1.9, range: 4.3, reach: 4, damage: 14, dirs: [1, 0, 0, 0], lunge: 0 }),
      morsure: melee({ name: 'morsure', windup: 0.55, recover: 0.7, range: 1.8, reach: 2, damage: 8, dirs: [0, 1, 0, 0], lunge: 2 }),
    },
  },
  // Il ferme tant qu'on lui fait face (`shut` dans unit.ts) ; lent à tourner, pour que son dos se prenne.
  bouclier: {
    model: 'f_bouclier', name: 'Bouclier de fonte', hp: 66, radius: 0.45, height: 1.9, mass: 1.6,
    walk: 1.2, run: 2.5, turn: 1.9, ring: 3, rest: [1.6, 2.8], poise: 14, staggerK: 1.2, fearK: 0.8, clipWalk: 1.2, clipRun: 2.8, clipBack: 0.95, clipSide: 0.85, falls: MAN,
    attacks: {
      poussee: melee({ name: 'poussee', windup: 0.8, recover: 0.9, range: 2, reach: 2.35, damage: 11, kind: 'heavy', dirs: [0, 1, 0, 0], lunge: 3 }),
      // Il lève sa porte pour l'abattre : le ventre est nu tout du long.
      ecrasement: melee({ name: 'ecrasement', shape: 'slam', clip: 'Attack_B', kind: 'slam', windup: 1.2, recover: 1.4, range: 2.6, reach: 1.9, damage: 20, dirs: [1, 0, 0, 0], lunge: 0, unblockable: true }),
    },
  },
  // Il reste derrière les autres et ne frappe qu'au contact : c'est sa lampe qui compte (`LANTERN`).
  lanterne: {
    model: 'f_lanterne', name: 'Porte-lanterne', hp: 36, radius: 0.36, height: 1.85, mass: 0.85,
    walk: 1.6, run: 3.4, turn: 6, ring: 7.5, rest: [1.6, 2.8], poise: 1, staggerK: 1.15, fearK: 1.2, clipWalk: 1.4, clipRun: 3.6, clipBack: 1.1, clipSide: 0.95, falls: MAN,
    attacks: { perche: melee({ name: 'perche', windup: 0.75, recover: 1, range: 2.3, reach: 2.7, damage: 9, dirs: [0, 0, 1, 0], lunge: 1.5 }) },
  },
  enclume: {
    model: 'f_enclume', name: 'Porte-enclume', hp: 150, radius: 0.66, height: 2.4, mass: 3,
    walk: 1.4, run: 2.1, turn: 2.6, ring: 4.6, rest: [1.2, 2.2], poise: 34, staggerK: 0.7, fearK: 0.4, clipWalk: 1.3, clipRun: 2.2, clipBack: 1, clipSide: 0.85,
    falls: { front: 'Death', back: 'Death', left: 'Death_B', right: 'Death_C', heavy: 'Death_C', spin: 0.9 },
    attacks: {
      bloc: melee({ name: 'bloc', shape: 'slam', clip: 'Attack_B', kind: 'slam', windup: 1.1, recover: 1.5, range: 4, reach: 3.2, damage: 30, dirs: [1, 0, 0, 0], lunge: 0, unblockable: true }),
      chaine: melee({ name: 'chaine', windup: 0.95, recover: 1.15, range: 2.9, reach: 3.3, damage: 20, kind: 'heavy', dirs: [0, 0, 3, 2], lunge: 1 }),
    },
  },
  sonneur: {
    model: 'f_sonneur', name: 'Vorgar, le Sonneur', hp: 2800, radius: 1.05, height: 2.9, mass: 7,
    walk: 1.7, run: 3, turn: 3.6, ring: 3, rest: [0.7, 1.3], poise: Infinity, staggerK: 1, fearK: 0, clipWalk: 1.4, clipRun: 2.8, clipBack: 1.2, clipSide: 1.05,
    // Une seule mort, réglée sur BOSS.fallAt.
    falls: { front: 'Death', back: 'Death', left: 'Death', right: 'Death', heavy: 'Death', spin: 0 },
    attacks: {
      battant: melee({ name: 'battant', windup: 0.9, recover: 0.8, range: 3, reach: 3.5, damage: 20, kind: 'heavy', dirs: [3, 1, 3, 3], lunge: 2.4 }),
      cercle: melee({ name: 'cercle', shape: 'ring', clip: 'Attack_B', kind: 'spin', windup: 1.1, recover: 1.1, range: 3.8, reach: 4, damage: 28, dirs: [0, 0, 1, 0], lunge: 0, unblockable: true }),
      // Phase 2 : il fonce en ligne droite. Phase 3 : la masse retombe après le cercle.
      charge: melee({ name: 'charge', shape: 'leap', kind: 'leap', windup: 1, recover: 1.5, min: 4.2, range: 9.5, reach: 8, damage: 24, dirs: [0, 1, 0, 0], lunge: 0, unblockable: true }),
      masse: melee({ name: 'masse', shape: 'slam', clip: 'Attack_B', kind: 'slam', windup: 0.95, recover: 1.5, range: 9, reach: 2.7, damage: 26, dirs: [1, 0, 0, 0], lunge: 0, unblockable: true }),
      cloche: melee({ name: 'cloche', shape: 'bell', clip: 'Stagger', kind: 'area', windup: 2.6, recover: 1, range: 99, reach: 10, damage: 6, dirs: [1, 0, 0, 0], lunge: 0, impactAt: 0.9, unblockable: true }),
    },
  },
  // Elle se bat avec le sol : chaque versée laisse une flaque, et sa poche vide la ramène au feu (`SMELTER`).
  fondeuse: {
    model: 'f_fondeuse', name: 'Ysaure, la Fondeuse', hp: 1225, radius: 0.8, height: 2.5, mass: 5,
    walk: 1.6, run: 3.1, turn: 3.4, ring: 3, rest: [0.8, 1.5], poise: Infinity, staggerK: 1, fearK: 0, clipWalk: 1.4, clipRun: 3, clipBack: 1.15, clipSide: 1,
    falls: { front: 'Death', back: 'Death', left: 'Death', right: 'Death', heavy: 'Death', spin: 0 },
    attacks: {
      louche: melee({ name: 'louche', windup: 0.95, recover: 0.9, range: 2.9, reach: 3.4, damage: 17, kind: 'heavy', dirs: [0, 0, 1, 0], lunge: 1.8 }),
      versee: melee({ name: 'versee', shape: 'slam', clip: 'Attack_B', kind: 'slam', windup: 1.15, recover: 1.2, range: 5.5, reach: 2, damage: 20, dirs: [1, 0, 0, 0], lunge: 0, unblockable: true, melt: 1 }),
      // Phase 2 : un couloir de fonte, trois flaques en ligne.
      coulee: melee({ name: 'coulee', shape: 'pour', clip: 'Attack_B', kind: 'slam', windup: 1.3, recover: 1.5, min: 3.2, range: 9, reach: 8, damage: 22, dirs: [1, 0, 0, 0], lunge: 0, unblockable: true, melt: 3 }),
      puisee: melee({ name: 'puisee', shape: 'draw', clip: 'Draw', kind: 'area', windup: 2.8, recover: 0.6, range: 99, reach: 0, damage: 0, dirs: [1, 0, 0, 0], lunge: 0, impactAt: 0.9 }),
    },
  },
};

/** Bouclier de fonte : durée minimale d'une ouverture (s), et part du recul qu'il subit derrière sa porte. */
export const DOOR = { open: 1.7, firm: 0.45 };

/** Porte-lanterne : portée de sa lampe (m), allure des Sourds qu'elle éclaire, et temps d'obscurité après une bourrade ou une parade (s).
 * La durée des annonces ne change pas : tout coup reste lisible. */
export const LANTERN = { reach: 8, pace: 1.3, out: 7 };
/** Veille : allure de celui dont la porte était noire. */
export const DETOUR = 1.5;

/** Pillard : portes traversées avant de sortir, vie, allure (part de la course), distance où il s'écarte et de combien, secondes au plus. */
export const PREY = { legs: 2, hp: 1.6, pace: 1.14, shy: 5, veer: 0.7, span: 50 };

/** L'homme sans masque : allure de son pas et vitesse du clip (tools/blender/models/n_mathurin.py), mètres entre lui et le feu, secondes au moins à s'y chauffer. */
/** Mètres entre le feu et celui qui vient regarder. */
export const PUPIL_AT = 8;
export const GUEST = { model: 'n_mathurin', walk: 1.5, clip: 1.15, near: 2.3, warm: 5, span: 240 } as const;

/** Le porteur de l'arme du héros : vie selon le rang, au moins sur la base de `least`, pour qu'un Rôdeur vaille un duel ; mètres entre lui et le feu. */
export const CLAIM = { hp: { 1: 1.5, 2: 2.1, 3: 2.8 }, least: 60, near: 5 } as const;

/** Le dernier d'une vague, quand il reconnaît le nom du héros. `wait` : le temps de choisir. `grace` : un coup déjà parti ne l'atteint pas. `near`, `far` : ni sous la lame, ni hors de vue. `every` : vagues d'écart, de nuit et de veille. `held` : ceux qu'il retient, un pour `per`. */
export const YIELD = { wait: 8, grace: 1.2, span: 70, near: 4, far: 9, every: 2, vigilEvery: 4, held: 2, per: 4, kinds: ['piocheur', 'rodeur'] as readonly FoeKind[], ember: 0.12 } as const;

/** Secondes où un Fouisseur chancelle au sortir de terre, si le héros sait quand crier. */
export const HEARD = 1.6;
/** Le cercle. `least` : il en faut autant debout. `near`, `far` : ni sous la lame, ni hors de vue. `gap` : mètres entre les deux ; `hp` : vie de celui qui défie, en part d'un Piocheur. `settle`, `shift` : secondes au-delà desquelles chacun reste où il est, à la formation et pendant le combat. `wait`, `leave` : secondes et mètres avant qu'il renonce. `pardon` : secondes où un même geste ne compte qu'une fois. `stray` : si celui qui défie est à moins de tant de mètres du héros, c'est un coup perdu. `room`, `back` : ceux du cercle s'écartent d'un combat trop proche. `stun` : ils sont pris de court. */
export const RING = { least: 4, look: 0.3, kinds: ['piocheur', 'rodeur'] as readonly FoeKind[], near: 3, far: 16, gap: 6, radius: 7.5, hp: 3.2, run: 0.85, settle: 7, wait: 20, leave: 15, pardon: 0.9, stray: 3.5, room: 3.4, back: 2.2, shift: 3, stun: 1.8 } as const;
/** Qui salue : vie en plus, et repos avant de se battre une fois frappé. */
export const SALUTE = { hp: 1.5, rest: 0.3 } as const;

/** Mathurin près du héros. `time` : secondes où il en retient un ; `every` : répit entre deux prises ; `strength` : prises ratées avant de céder. `seek`, `near` : mètres, de lui et du héros. */
export const HOLD = { time: 2.8, every: 7, first: 6, strength: 3, seek: 9, near: 8, chase: 5, touch: 0.62, grip: 0.24, mass: 1, tall: 1.5, home: 6, follow: 3, radius: 0.36, room: 0.95, walk: 1.5, run: 3.4, limp: 0.9, clipRun: 2.6, dazed: 1.3, leave: 60 } as const;
/** La grande cloche, selon ce qu'on en a fait. Pendue : part de vie sous laquelle elle sonne, secondes où ils s'arrêtent. Rendue : un Sourd sur `per` ne monte pas, à la dernière vague, ou toutes les `vigilEvery` en veille. */
/** Vorgar à genoux. `wait` : le temps de choisir. `grace` : un coup déjà parti ne l'atteint pas. `toll` : il sonne. `fall` : sa chute reprend là, il est déjà à genoux. */
export const KNEEL = { wait: 16, grace: 1.6, span: 90, toll: 3.6, fall: 0.46 } as const;
/** Ce que son sort change ensuite. `pace` : écart entre deux entrées, en part ; `more` : un Sourd de plus pour tant ; `first` : part de la première vague qui ne monte pas ; `respite` : durée des répits, en part. */
export const BELL: Readonly<Record<BellRule, { pace: number; more: number; first: number; respite: number }>> = {
  abattu: { pace: 1.35, more: 7, first: 0, respite: 1 }, parti: { pace: 1, more: 0, first: 0.5, respite: 0.75 }, sonne: { pace: 0.8, more: 0, first: 0, respite: 1.35 },
};
/** Les coups au portail, si l'on a laissé répondre : un Sourd de moins pour tant. */
export const KNOCK = { less: 6 } as const;
export const GLAS = { low: 0.3, hold: 2.2, per: 4, vigilEvery: 5 } as const;
export const sinks = (wave: number, total: number, vigil: boolean): boolean => (vigil ? (wave + 1) % GLAS.vigilEvery === 0 : total > 1 && wave === total - 1);

/** Règles communes au groupe. */
export const PACK = {
  /** Jetons d'attaque, chef compris. */
  attackers: 3,
  /** Nuit 1 : deux attaquants seulement. */
  attackersEasy: 2, easyBelow: 0.95,
  /** Écart minimal entre deux armements, pour que chaque coup reste lisible. */
  windupGap: 0.32,
  /** Pire délai avant qu'un Sourd avec jeton abandonne sa charge. */
  engageMax: 4,
  /** Un Sourd hors du champ de vision attend plus longtemps avant de frapper. */
  behindChance: 0.3,
  /** Chancellement après une parade réussie. */
  parryStagger: 1.5,
  /** Dégâts reçus par seconde de brûlure. */
  burnDps: 4,
  boltSpeed: 23,
  /** Immobile ou injoignable au-delà de ce délai : renvoyé à une porte. */
  stuckAfter: 6,
  corpseTime: 3.2, corpseMax: 14,
  /** Bond du Fouisseur, charge du chef : distance de contact, et distance à laquelle une esquive au dernier instant est reconnue. */
  leapHit: 0.95, leapGraze: 1.8, chargeGraze: 2.4,
};

export const BOSS = {
  calls: [0.66, 0.33] as const, called: 4,
  /** Dégâts à infliger pendant la sonnerie pour l'interrompre (multipliés par la dureté). */
  bellBreak: 90, bellBreakStagger: 3.2,
  /** Part des dégâts de l'arsenal comptée contre la cloche : c'est au héros de la briser. */
  bellArsenal: 0.3,
  /** Dégâts reçus multipliés pendant une ouverture. */
  openDamage: 1.35,
  /** Seuls la parade, la cloche brisée et le Coup d'enclume l'arrêtent ; ce dernier pas plus souvent que cela (s). */
  staggerEvery: 7,
  chargeEvery: [Infinity, 11, 9] as const, chargeTime: 0.62, chargeWidth: 2.3, chargeHit: 1.3,
  /** Mort : instant où le corps touche le sol, puis silence avant l'aube. */
  fallAt: 2.15, silence: 4.6, corpse: 14,
  /** Étourdissement si la sonnerie aboutit. */
  daze: 1.1,
  /** Intervalles par phase : coup circulaire, cloche (Infinity : jamais hors appel). */
  ringEvery: [14, 12, 10] as const, bellEvery: [Infinity, 32, 26] as const,
  /** Nombre de coups enchaînés et facteur d'armement par phase. */
  combo: [1, 2, 3] as const, tempo: [1, 0.9, 0.8] as const,
};

/** La Fondeuse. `metal` : versées par poche, selon la phase. `every`, `line` : secondes entre deux versées, entre deux couloirs. `hearth` : part du rayon du feu d'où elle puise ; `patience` : secondes avant de puiser là où elle est.
 * `spill` : dégâts qui renversent sa poche (multipliés par la dureté), `stagger` : son ouverture, `dregs` : ce qui lui reste alors. `takes` : part du feu emportée ; `scrape` : versées tirées d'un feu mort. */
export const SMELTER = {
  metal: [3, 4, 5] as const, every: [5, 4.2, 3.4] as const, line: [Infinity, 10, 7.5] as const,
  hearth: 0.86, patience: 12, spill: 85, stagger: 3.4, dregs: 1, takes: 0.35, scrape: 1, called: 3,
  /** `edge` : part du rayon qui brûle. `hot`, `cool`, `crust` : secondes brûlante, à figer, puis froide au sol. */
  pool: { r: 2.1, edge: 0.82, hot: 12, cool: 2.5, crust: 5, most: 14 },
  /** Celles d'une lame trempée à la fonte, plus petites, et l'attente entre deux. */
  mine: { r: 1.5, hot: 4, hero: 3, foes: 3, wait: 2.5 },
  /** Dégâts par morsure, et secondes entre deux. */
  bite: { hero: 5, foes: 6, every: 0.6 },
  /** Couloir : première flaque, écart entre deux, largeur, et secondes entre deux flaques. */
  row: { from: 2.4, step: 2.6, width: 3, lag: 0.12 },
} as const;
