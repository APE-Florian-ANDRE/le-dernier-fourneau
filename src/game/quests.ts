/** Suites de quêtes des personnages : données, avancement, récompenses. */
import type { EventBus } from '../core/events';
import type { FoeKind, NpcId, Profile, QuestView } from '../core/types';
import { VIGIL_SPEC } from '../foes/nights';
import { NIGHT_COUNT } from './balance';
import { GEAR, gearById, type Gear } from './economy';

/** Ce qu'une quête rendue rapporte ; appliqué par la progression. */
export interface QuestReward { gold?: number; shards?: number; gear?: string; chests?: number }
/** `hp01` : part de PV la plus BASSE de la nuit, 0 à 1 (NightLog.low), et non celle de l'aube. */
export interface QuestNight { won: boolean; /** Le héros est tombé au combat : ce n'est pas un départ. */ died: boolean; night: number; heat: number; kills: number; hp01: number }

type Deed = 'kill' | 'head' | 'parry' | 'perfect' | 'shove' | 'execute' | 'elite' | 'bell' | 'ladle' | 'combo' | 'vigil' | 'hold' | 'thief';
export interface Goal { on: Deed; n: number; /** Type à abattre. */ kind?: FoeKind; /** Palier d'élan à atteindre. */ tier?: number;
  /** « Tenir » : nuit précise, ferveur et part de PV minimales. */ night?: number; heat?: number; low?: number;
  /** À accomplir en une seule nuit. */ once?: boolean }
interface Quest { id: string; /** Nuits tenues nécessaires. */ need: number; title: string; text: string; goalText: string; goal: Goal; reward: QuestReward; thanks: string;
  /** Ce que dit le personnage quand la nuit en cause est déjà passée : texte de remplacement, dès `won` nuits tenues. */ late?: { won: number; text: string } }

export const QUEST_NPCS: readonly NpcId[] = ['maud', 'anselin', 'lise', 'tobin'];
/** Sous ce nombre de Sourds abattus, une nuit quittée n'a pas eu lieu. */
const REAL_NIGHT_KILLS = 10;

export const QUESTS: Readonly<Record<NpcId, readonly Quest[]>> = {
  /* La trempe perdue : la note que sa mère n'a pas eu le temps de lui apprendre. */
  maud: [
    { id: 'maud_1', need: 0, title: 'Le son de l’acier', goal: { on: 'parry', n: 6 }, goalText: 'Parer 6 attaques.', reward: { gold: 25 },
      text: 'Ma mère trempait à l’oreille. Elle plongeait la lame quand le fer chantait juste, et elle est morte sans me dire quelle note. Là-haut, parez leurs coups. Écoutez ce que rend l’acier, et revenez me le dire.',
      thanks: 'Refaites-le, pour voir ? Non. Trop haut. Mais c’est la première fois qu’on me rapporte un son plutôt qu’une lame tordue.' },
    { id: 'maud_2', need: 1, title: 'Le défaut du masque', goal: { on: 'head', n: 5 }, goalText: 'Abattre 5 Sourds d’un coup au visage.', reward: { gold: 35, shards: 2 },
      text: 'Leurs masques sont en fonte de chez nous. Je veux savoir comment ça casse. Visez le visage, pas l’épaule, et gardez-moi les morceaux.',
      thanks: 'Gros grain, cœur gris. Refroidi trop vite, par quelqu’un qui avait peur. Ma mère m’aurait fait tout recommencer.' },
    { id: 'maud_3', need: 2, title: 'Tant que c’est rouge', goal: { on: 'combo', tier: 2, n: 3 }, goalText: 'Atteindre 3 fois le deuxième palier d’élan.', reward: { gold: 40, shards: 3 },
      text: 'Une trempe se perd quand la main hésite. On frappe tant que c’est rouge, on ne s’arrête pas pour admirer. Montrez-moi que vous savez enchaîner sans vous laisser toucher.',
      thanks: 'J’ai compté d’ici, au bruit. Vous n’avez pas ralenti. Elle, elle appelait ça tenir la phrase jusqu’au bout.' },
    { id: 'maud_4', need: 3, title: 'L’enclume de ma mère', goal: { on: 'kill', kind: 'enclume', n: 4 }, goalText: 'Abattre 4 Porte-enclumes.', reward: { shards: 3, chests: 1 },
      text: 'Ils ont pris les enclumes de la halle pour s’en faire des poings. Une était à ma mère. Il lui manque un coin : j’avais six ans, j’ai voulu l’aider. Faites tomber ceux qui les portent.',
      thanks: 'C’est elle. Voilà le coin. Je l’ai frappée une fois et j’ai eu la note, d’un coup. Je la connaissais. Tout le monde ici la connaît : c’est celle de la cloche, avant la fêlure.' },
    { id: 'maud_5', need: 4, title: 'La trempe perdue', goal: { on: 'bell', n: 1 }, goalText: 'Briser la cloche de Vorgar pendant qu’il sonne.', reward: { gold: 60, gear: 'trempe_perdue' },
      text: 'La cloche de la mine, c’est ma mère qui l’a coulée. Elle y a mis sa trempe, et on l’a fêlée à force de sonner. Quand Vorgar la lèvera, brisez-la. Il ne me faut qu’un morceau, gros comme le pouce.',
      late: { won: 5, text: 'La cloche de la mine, c’est ma mère qui l’a coulée, avec sa trempe dedans. Vous l’avez fait taire, et elle sonne encore. Il remonte, la nuit, avec sa cloche fêlée. Il m’en faut un morceau, gros comme le pouce. Brisez-la pendant qu’il sonne.' },
      thanks: 'Écoutez. Là, quand ça tombe dans le seau. C’était donc ça. Tenez, la première depuis vingt ans. Elle vous revient, et la prochaine, je saurai la faire.' },
    { id: 'maud_6', need: 5, title: 'Celle qui versait', goal: { on: 'ladle', n: 1 }, goalText: 'Renverser la poche d’Ysaure pendant qu’elle puise, au dernier feu d’une expédition.', reward: { gold: 60, shards: 3 },
      text: 'Une cloche, cela se fait à deux. Ma mère frappait, Ysaure versait. On dit qu’elle garde un feu, là-haut, au bout des expéditions, et qu’elle verse encore. Elle n’a jamais su s’arrêter au milieu d’une coulée. Arrêtez-la pendant qu’elle puise, et rapportez-moi sa poche.',
      thanks: 'Elle est lourde. Regardez le manche : deux creux, là où elle posait les mains. J’étais petite, je me tenais juste derrière. Elle me disait de ne pas respirer tant que la fonte coulait.' },
  ],
  /* Ceux qui ont laissé leurs affaires : rendre des noms à ce que contiennent les coffres. */
  anselin: [
    { id: 'anselin_1', need: 1, title: 'Les jetons de descente', goal: { on: 'kill', kind: 'rodeur', n: 20 }, goalText: 'Abattre 20 Rôdeurs.', reward: { gold: 25 },
      text: 'Sous chaque coffre, il y a un nom. J’en ai trop qui n’ont pas de coffre, et trop de coffres sans nom. Les Rôdeurs portent encore leur jeton de descente à la ceinture. Rapportez-les-moi.',
      thanks: 'Mathurin, Colas, les deux Perrin… Je passerai chez les familles ce soir. On pleure mieux quand on sait qui.' },
    { id: 'anselin_2', need: 1, title: 'Ceux de la corniche', goal: { on: 'kill', kind: 'arbaletrier', n: 6 }, goalText: 'Abattre 6 Arbalétriers.', reward: { chests: 1 },
      text: 'Trois chasseurs m’ont confié leur coffre avant d’aller aider au fond. Ils ne descendaient jamais, d’habitude. On me dit qu’il y a maintenant des tireurs sur la corniche.',
      thanks: 'Vous avez reconnu les arbalètes, n’est-ce pas ? Moi aussi, à votre visage. Leur coffre est à vous. Ils détestaient les choses qui ne servent pas.' },
    { id: 'anselin_3', need: 2, title: 'Abréger', goal: { on: 'execute', n: 5, once: true }, goalText: 'Porter 5 mises à mort en une nuit.', reward: { gold: 40, shards: 3 },
      text: 'On m’a demandé s’ils souffraient. J’ai répondu non, et je n’en savais rien. Quand l’un d’eux chancelle et ne peut plus lever le bras, ne le laissez pas attendre.',
      thanks: 'Je ne vous dirai pas que c’est bien. Je vous dis merci, ce n’est pas la même chose.' },
    { id: 'anselin_4', need: 3, title: 'Les masques sans nom', goal: { on: 'elite', n: 3 }, goalText: 'Vaincre 3 élites. Le Serment des masques, au registre, les attire.', reward: { gold: 40, shards: 4 },
      text: 'Certains portent un masque que je ne trouve dans aucun registre de la fonderie. Plus lourds, plus décidés. Ceux-là, personne ne me les réclame, et cela m’inquiète davantage.',
      thanks: 'Pas de jeton, dites-vous, mais une alliance. J’écrirai « inconnu » et je la garderai à part. Quelqu’un finira par venir la regarder.' },
    { id: 'anselin_5', need: 4, title: 'Le manteau des absents', goal: { on: 'hold', low: 0.5, n: 1 }, goalText: 'Tenir une nuit sans jamais passer sous la moitié de vos PV.', reward: { gold: 50, gear: 'manteau_absents' },
      text: 'Une femme m’a laissé un manteau. Elle montait chercher son mari et ne voulait pas l’abîmer. Elle m’a fait promettre de ne le donner qu’à une personne capable de revenir. Revenir vraiment, pas en morceaux.',
      thanks: 'Vous voilà, et presque sans une marque. J’ai attendu longtemps pour ouvrir ce coffre-là. Il est lourd aux épaules, au début. Ensuite, on dirait qu’on vous accompagne.' },
  ],
  /* Les postes de guet : quatre lanternes le long du col, éteintes une à une. */
  lise: [
    { id: 'lise_1', need: 0, title: 'Le poste du bas', goal: { on: 'perfect', n: 3 }, goalText: 'Réussir 3 esquives parfaites.', reward: { gold: 25 },
      text: 'J’avais quatre postes le long du col. Au premier, on apprenait une seule chose : ne pas bouger avant de voir le bras descendre. Trop tôt, il vous suit. Apprenez-le aussi, je dormirai mieux.',
      thanks: 'Au dernier instant, c’est cela. J’ai connu des guetteurs qui ont mis tout un hiver. J’en ai connu qui n’ont pas eu l’hiver.' },
    { id: 'lise_2', need: 1, title: 'Le poste de la corniche', goal: { on: 'hold', night: 2, n: 1 }, goalText: 'Tenir la nuit 2, « Neige rouge ».', reward: { gold: 40, shards: 2 },
      text: 'Le deuxième poste voyait toute la corniche. Sa lanterne s’est éteinte le soir où la neige a rougi. Tenez cette nuit-là jusqu’au jour, et j’enverrai quelqu’un rallumer.',
      late: { won: 2, text: 'Le deuxième poste voyait toute la corniche. Vous avez déjà tenu sous la neige rouge, mais personne n’a osé y monter après vous. Refaites cette nuit-là jusqu’au jour. Cette fois, quelqu’un attendra en bas avec l’huile et la mèche.' },
      thanks: 'La lanterne brûle depuis ce matin. Le poste était vide, le lit était fait. Je préfère ne pas savoir pourquoi cela me rassure.' },
    { id: 'lise_3', need: 2, title: 'Le poste muet', goal: { on: 'kill', kind: 'fouisseur', n: 8 }, goalText: 'Abattre 8 Fouisseurs.', reward: { gold: 40, shards: 3 },
      text: 'Le troisième poste n’a pas brûlé. Il est descendu d’un étage, d’un seul coup, avec ses murs. Tant que ces bêtes creusent, je n’y envoie personne.',
      thanks: 'Le sol n’a plus bougé. On a tendu une corde au-dessus du trou et accroché la lanterne au milieu. Ce n’est pas un poste, mais ça se voit de loin.' },
    { id: 'lise_4', need: 3, title: 'Un feu plus haut', goal: { on: 'hold', heat: 3, n: 1 }, goalText: 'Tenir une nuit avec au moins 3 points de ferveur. Les serments se prêtent au registre.', reward: { shards: 4, chests: 1 },
      text: 'Le quatrième poste est trop loin pour nos lanternes. Ma sœur y était. Un serment tenu fait monter la flamme de la Porte, on la voit jusqu’aux crêtes. Prêtez-en assez pour qu’elle nous trouve.',
      thanks: 'On m’a répondu. Trois éclats, une pause, un éclat. C’est notre signal, à toutes les deux. La neige a bouché le reste.' },
    { id: 'lise_5', need: 5, title: 'La suite du message', goal: { on: 'vigil', n: 6 }, goalText: 'Atteindre la sixième vague de la veille sans fin.', reward: { gold: 60, gear: 'longue_vue_lise' },
      text: 'Elle recommence chaque nuit, et chaque nuit le feu baisse avant la fin de sa phrase. Montez pour la veille. Tenez assez longtemps pour que je lise la suite.',
      thanks: 'J’ai tout. Elle disait : « Je vois votre feu. Gardez-le. » Les cordes partent demain, avec six personnes et du pain. Prenez ma longue-vue. Je n’ai plus besoin de chercher.' },
  ],
  /* Le père de Tobin, mineur : ce qu'un enfant attend, et ce qu'on lui rapporte. */
  tobin: [
    { id: 'tobin_1', need: 0, title: 'Avec l’épaule', goal: { on: 'shove', n: 8 }, goalText: 'Repousser 8 Sourds d’une bourrade, en frappant garde levée.', reward: { gold: 20 },
      text: 'Papa poussait les wagonnets. Il disait : quand ça te vient dessus, tu ne tapes pas, tu pousses avec l’épaule. Tu veux bien essayer sur eux ? Je voudrais savoir si c’est vrai.',
      thanks: 'Ça marche ! Je le savais. Tiens, ce sont mes économies. Papa dit qu’un conseil, ça se paie, mais là, c’est moi qui paie, parce que tu m’as écouté.' },
    { id: 'tobin_2', need: 1, title: 'Le ruban bleu', goal: { on: 'kill', kind: 'piocheur', n: 20 }, goalText: 'Abattre 20 Piocheurs.', reward: { gold: 30, shards: 2 },
      text: 'La pioche de papa a un ruban bleu, c’est maman qui l’a noué. Les Piocheurs, tu les vois de près, toi. Tu peux regarder les manches ? Rien ne t’oblige à me le dire tout de suite.',
      thanks: 'Pas de ruban bleu ? Sur aucune ? Alors il est encore quelque part. Ou il l’a rangé dans sa poche, pour ne pas le salir. Il ferait ça.' },
    { id: 'tobin_3', need: 2, title: 'Compter dans le noir', goal: { on: 'combo', tier: 3, n: 1 }, goalText: 'Atteindre le troisième palier d’élan.', reward: { gold: 40, shards: 3 },
      text: 'Quand sa lampe s’éteignait, papa comptait ses coups de pioche pour ne pas avoir peur. Il est allé jusqu’à vingt-six, une fois. Tu crois que tu peux aller aussi loin sans que rien ne t’arrête ?',
      thanks: 'Vingt-six ! Comme lui ! Cette nuit, j’ai compté aussi, sous la couverture. Je suis allé jusqu’à cent, mais je ne tapais sur rien.' },
    { id: 'tobin_4', need: 4, title: 'La relève', goal: { on: 'hold', night: 5, n: 1 }, goalText: 'Tenir la nuit 5, « Le Sonneur ».', reward: { gold: 50, gear: 'bille_du_pere' },
      text: 'C’est monsieur Vorgar qui sonnait la relève, pour que papa remonte. Maintenant il sonne tout le temps, alors personne ne sait quand c’est fini. Si tu l’arrêtes, ils sauront. Papa aussi.',
      late: { won: 5, text: 'Monsieur Vorgar est tombé, tout le monde l’a dit. Mais la nuit, je l’entends encore sonner. Je crois qu’il remonte parce qu’il ne sait pas que c’est fini. Si tu l’arrêtes encore une fois, jusqu’au matin, ils sauront tous. Papa aussi.' },
      thanks: 'C’était dans la neige, devant la galerie ? Il y avait un ruban bleu autour ? C’est la sixième bille. Il l’avait prise pour avoir une raison de me la rendre. Garde-la, toi. Tu reviens toujours.' },
  ],
};

const gearName = (id: string): string => GEAR.find((g) => g.id === id)?.name ?? 'une pièce unique';
export const rewardText = (r: QuestReward): string => [
  r.gold ? `${r.gold} or` : '', r.shards ? `${r.shards} éclat${r.shards > 1 ? 's' : ''}` : '',
  r.chests ? (r.chests > 1 ? `${r.chests} coffres offerts` : 'un coffre offert') : '', r.gear ? gearName(r.gear) : '',
].filter(Boolean).join(', ');

/** La pièce unique qu'une quête remet, s'il y en a une. */
export const questGear = (id: string): Gear | undefined => {
  for (const npc of QUEST_NPCS) for (const q of QUESTS[npc]) if (q.id === id) return q.reward.gear ? gearById(q.reward.gear) : undefined;
  return undefined;
};

export const questTitle = (id: string): string => QUEST_NPCS.flatMap((n) => QUESTS[n]).find((q) => q.id === id)?.title ?? '';

type Mark = { step: number; count: number; accepted: boolean };
const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** Quête suivie pendant la nuit ; rien n'est écrit au profil avant `end`. */
interface Track { /** null : épreuve de voie ou quête surprise, tenue à part. */ npc: NpcId | null; q: Pick<Quest, 'id' | 'title' | 'goal'>; start: number; count: number }

export class QuestBook {
  private readonly live: Track[] = [];
  private vigil = false;
  private readonly off: (() => void)[] = [];

  constructor(private readonly bus: EventBus, private readonly profile: Profile, private readonly inRun: () => boolean) {
    this.off.push(
      bus.on('foe:death', (e) => { this.add('kill', 1, e.foe.kind); if (e.foe.elite) this.add('elite', 1); if (e.foe.bearer) this.add('thief', 1); }),
      bus.on('foe:hit', (e) => {
        if (!e.killed || e.source !== 'hero' || e.foe.height <= 1.2) return;
        // Une flèche au visage suit le même seuil que l'arc ; une lame, tenue à hauteur d'yeux, doit viser un peu plus haut.
        const up = (e.point.y - e.foe.position.y) / e.foe.height;
        if (e.kind === 'arrow' ? up > 0.82 : (e.kind === 'light' || e.kind === 'heavy' || e.kind === 'thrust') && up > 0.88) this.add('head', 1);
      }),
      bus.on('player:hurt', (e) => { if (e.result === 'parried') this.add('parry', 1); }),
      bus.on('player:perfect', () => this.add('perfect', 1)),
      bus.on('player:shove', (e) => this.add('shove', e.hits)),
      bus.on('player:execute', () => this.add('execute', 1)),
      bus.on('player:combo', (e) => { if (!e.lost) this.add('combo', 1, undefined, e.tier); }),
      bus.on('boss:open', (e) => { if (e.why === 'bell' || e.why === 'ladle') this.add(e.why, 1); }),
      bus.on('night:start', (e) => { this.vigil = e.name === VIGIL_SPEC.name; }),
      bus.on('wave:start', (e) => { if (this.vigil) this.reach(e.index + 1); }),
    );
  }

  /** Relevé d'un personnage, remis d'aplomb si la sauvegarde est abîmée. */
  private mark(npc: NpcId): Mark {
    const m = this.profile.quests?.[npc], step = whole(m?.step, QUESTS[npc].length), q = QUESTS[npc][step];
    const accepted = !!q && m?.accepted === true;
    return { step, count: accepted ? whole(m?.count, q.goal.n) : 0, accepted };
  }
  private write(npc: NpcId, m: Mark): void { (this.profile.quests ??= {})[npc] = m; }
  private find(id: string): { npc: NpcId; q: Quest; m: Mark } | null {
    for (const npc of QUEST_NPCS) { const m = this.mark(npc), q = QUESTS[npc][m.step]; if (q?.id === id) return { npc, q, m }; }
    return null;
  }

  /** Toutes les quêtes, dans l'ordre des suites. Scellée : `goalText` dit ce qui l'ouvre, `text` est vide. */
  views(): QuestView[] {
    const out: QuestView[] = [], run = this.inRun();
    for (const npc of QUEST_NPCS) {
      const list = QUESTS[npc], m = this.mark(npc), t = run ? this.live.find((l) => l.npc === npc) : undefined;
      list.forEach((q, i) => {
        const open = this.profile.nightsWon >= q.need, count = i < m.step ? q.goal.n : i === m.step && m.accepted ? (t?.count ?? m.count) : 0;
        const state = i < m.step ? 'faite' : i > m.step ? 'scellee' : m.accepted ? (count >= q.goal.n ? 'prete' : 'active') : open ? 'offerte' : 'scellee';
        const sealed = i > m.step ? `S’ouvre après « ${list[i - 1]!.title} ».` : `S’ouvre une fois la nuit ${q.need} tenue.`;
        // Une quête prête ou faite garde sa première version : le conseil de recommencer n'a plus lieu d'être.
        const said = q.late && this.profile.nightsWon >= q.late.won && (state === 'offerte' || state === 'active') ? q.late.text : q.text;
        out.push({ id: q.id, npc, title: q.title, text: state === 'scellee' ? '' : said, goalText: state === 'scellee' ? sealed : q.goalText,
          count, goal: q.goal.n, reward: rewardText(q.reward), state, step: i + 1, steps: list.length });
      });
    }
    return out;
  }

  accept(id: string): boolean {
    const f = this.find(id);
    if (!f || this.inRun() || f.m.accepted || this.profile.nightsWon < f.q.need) return false;
    this.write(f.npc, { step: f.m.step, count: 0, accepted: true });
    this.bus.emit('quest:accepted', { id, title: f.q.title });
    return true;
  }
  /** Passe à l'étape suivante ; la progression applique `reward` puis sauvegarde. */
  claim(id: string): { thanks: string; reward: QuestReward } | null {
    const f = this.find(id);
    if (!f || this.inRun() || !f.m.accepted || f.m.count < f.q.goal.n) return null;
    this.write(f.npc, { step: f.m.step + 1, count: 0, accepted: false });
    this.bus.emit('quest:claimed', { id, title: f.q.title, reward: rewardText(f.q.reward) });
    return { thanks: f.q.thanks, reward: { ...f.q.reward } };
  }

  /** Début de nuit : oublie le relevé de la nuit précédente. */
  begin(): void {
    this.live.length = 0; this.vigil = false;
    for (const npc of QUEST_NPCS) {
      const m = this.mark(npc), q = QUESTS[npc][m.step];
      if (!q || !m.accepted) continue;
      const start = q.goal.once && m.count < q.goal.n ? 0 : m.count;
      this.live.push({ npc, q, start, count: start });
    }
  }
  /** Un objectif de plus pour cette nuit, hors des suites. */
  side(id: string, title: string, goal: Goal): void { this.live.push({ npc: null, q: { id, title, goal }, start: 0, count: 0 }); }
  /** L'abandonne ; vrai s'il n'était pas atteint. */
  drop(id: string): boolean { const i = this.live.findIndex((t) => t.q.id === id); if (i < 0) return false; const [t] = this.live.splice(i, 1); return t!.count < t!.q.goal.n; }
  /** Objectifs hors des suites atteints à la dernière fin de nuit. */ readonly reached: string[] = [];
  /** Fin de nuit : objectifs « tenir », puis ce qui a avancé cette nuit. */
  end(n: QuestNight): { title: string; count: number; goal: number; ready: boolean }[] {
    const out: { title: string; count: number; goal: number; ready: boolean }[] = []; this.reached.length = 0;
    // Entrer puis repartir aussitôt ne compte pas ; mourir n'est pas repartir.
    if (n.won || n.died || n.kills >= REAL_NIGHT_KILLS) for (const t of this.live) {
      const { goal } = t.q;
      if (goal.on === 'hold' && n.won && n.night <= NIGHT_COUNT && n.night === (goal.night ?? n.night) && n.heat >= (goal.heat ?? 0) && n.hp01 >= (goal.low ?? 0)) this.set(t, t.count + 1);
      const ready = t.count >= goal.n; if (!t.npc) { if (ready) this.reached.push(t.q.id); continue; }
      this.write(t.npc, { step: QUESTS[t.npc].findIndex((q) => q.id === t.q.id), count: goal.once && !ready ? 0 : t.count, accepted: true });
      if (t.count > t.start) out.push({ title: t.q.title, count: t.count, goal: goal.n, ready });
    }
    this.live.length = 0; this.vigil = false;
    return out;
  }

  private add(on: Deed, by: number, kind?: FoeKind, tier?: number): void {
    if (by <= 0 || !this.live.length || !this.inRun()) return;
    // Copie : une quête surprise tenue quitte la liste pendant qu'on la parcourt.
    for (const t of [...this.live]) {
      const g = t.q.goal;
      if (g.on === on && (!g.kind || g.kind === kind) && (!g.tier || g.tier === tier)) this.set(t, t.count + by);
    }
  }
  /** Veille : la plus haute vague atteinte fait foi, d'une nuit à l'autre. */
  private reach(wave: number): void {
    if (!this.inRun()) return;
    for (const t of this.live) if (t.q.goal.on === 'vigil') this.set(t, Math.max(t.count, wave));
  }
  private set(t: Track, count: number): void {
    const goal = t.q.goal.n, next = Math.min(goal, count);
    if (next === t.count) return;
    t.count = next;
    this.bus.emit('quest:progress', { id: t.q.id, title: t.q.title, count: next, goal, ready: next >= goal });
  }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; }
}
