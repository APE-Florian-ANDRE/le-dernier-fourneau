/** La veillée des noms : les cinq nuits tenues, le village raconte au feu ce que ce joueur-ci a fait, puis lui donne un nom entre deux. Pur : lit la mémoire, n'écrit rien. */
import type { FolkId, HeroId, TenantId } from '../core/types';
import type { Chosen } from './choices';
import { NAME_IDS, TRADE, type NameId } from './noms';
import type { PileId } from './restes';
import type { Tale } from './tale';

export const VEILLEE_FROM = 5;
/** Heures où tout le monde est assis au feu (world/village/routine.ts). */
export const EVENING = { from: 19.6, to: 5.4 } as const;
export const atFire = (hour: number): boolean => hour >= EVENING.from || hour < EVENING.to;
export interface Memory { tale: Tale; chosen: Chosen; hero: HeroId; /** Meilleure veille sans fin, en vagues. */ vigil: number }
export interface Voice { who: FolkId; text: string }

type Told = (m: Memory) => string | null | undefined;
const of = (i: number | undefined, ...lines: string[]): string | undefined => (i === undefined ? undefined : lines[i]);
const own = (h: HeroId, a: string, b: string): Told => ({ hero, tale }) => { const o = tale.propre?.[h]; return hero === h && o?.step === 'dit' ? (o.did === 1 ? b : a) : null; };
/** Celui qui a reçu la clé de la maison de l'entrée. */
const home = (who: TenantId, text: string): Told => ({ tale }) => (tale.logis?.who === who ? text : null);
const pile = (id: PileId, did: 0 | 1, text: string): Told => ({ tale }) => (tale.restes?.[id]?.did === did ? text : null);
const mail = (t: Tale): { whole: number; read: number } => { const s = Object.values(t.lettres ?? {}); return { whole: s.filter((k) => k === 'remise').length, read: s.filter((k) => k === 'lue' || k === 'ouverte').length }; };

/** Dans l'ordre où l'on parle. Chacun dit la première chose qu'il a vue ; à défaut, la dernière de sa liste, vraie pour tous. */
const WITNESS: readonly (readonly [FolkId, readonly Told[], string])[] = [
  ['anselin', [
    own('brenna', 'Trois lattes sous un manteau. Je les ai entendues claquer à chaque marche du portail. J’ai prié pour trois, cet hiver, sans demander pourquoi.', 'Une planche de douze noms est rentrée au village sous un bras. Les neuf qui restaient ont dormi chez eux. Je l’ai vu, et je l’écris.'),
    home('thecle', 'La maison de l’entrée a deux lanternes, et Thècle dedans. J’avais rayé cette porte du registre. J’ai récrit par-dessus, d’une encre plus noire.'),
    pile('masques', 0, 'On m’a parlé de trois masques sous les sapins, et de mains gelées à force de creuser. D’ordinaire, c’est moi que l’on appelle pour cela.'),
    ({ chosen }) => of(chosen.anselin_4, 'Il y a trois masques au portail, et l’on se découvre en passant. Avant vous, on crachait.', 'Il y a un cairn sous les sapins, avec sa lampe, et quelqu’un le déneige avant moi le matin. Je fais semblant de ne pas savoir qui.'),
  ], 'Je tiens le compte des coffres, pas celui des gens. Le vôtre, je l’ai tenu quand même : autant de retours que de départs. Je n’avais jamais vu ces deux colonnes tomber juste.'],
  ['lise', [
    own('sifa', 'Au col, il y a trois pierres et une flèche que personne ne touche. J’ai dit aux jeunes : ça, c’est quelqu’un qui attend.', 'Un fil bleu est redescendu du col, noué à une flèche. Ma sœur en a un pareil. Depuis, je regarde plus loin que d’habitude.'),
    home('aubin', 'Aubin a posé son bâton derrière une porte. Il dort la nuit, maintenant. Moi, je refais sa ronde dans ma tête, et je n’y trouve plus rien à craindre.'),
    ({ tale }) => of(tale.aubin?.did, 'Aubin garde la descente sur ses deux jambes. Il a encore votre cuir au mollet. Il dit que c’est pour le froid.', 'Aubin a gardé un peu de la résine que vous lui aviez laissée. Il ne la brûle pas. Il attend quelqu’un à qui la donner.', 'Aubin n’est pas redescendu. J’ai suivi sa trace jusqu’au deuxième cairn, puis la neige l’avait prise. Je note, c’est mon métier. Je ne demande rien.'),
    pile('pioches', 0, 'Il y a trois pioches debout sur la route. Je les ai marquées sur ma carte, avec un signe que je n’avais encore jamais tracé. Il veut dire : ils sont passés, et ils allaient bien.'),
    ({ chosen }) => of(chosen.glas, 'Je dors à côté du maillet. La grande cloche pend sur la place, et c’est nous qui la faisons sonner. Je le redis tout bas, le soir : c’est nous.', 'Nous avons rendu la grande cloche au fond. J’ai tenu la dernière corde. Quand elle a touché l’eau, elle a sonné une fois, et personne n’a bougé.'),
    ({ chosen }) => of(chosen.lise_2, 'Le feu de guet brûle au-dessus du portail. J’ai vu des lumières y répondre, de l’autre côté de la vallée. Deux, puis cinq.', 'Les lanternes du chemin sont pleines. J’ai compté hier ceux qui rentraient à la nuit. Avant, il n’y avait rien à compter.'),
    ({ tale: { sac: p } }) => (!p ? null : p.did === 'rendu' ? 'J’ai mis une aube au registre pour le veilleur à la besace. La vôtre, et la sienne à côté. Sa lampe se voit depuis le col.' : p.did === 'ouvert' ? 'J’ai recollé un cachet de cire, un soir. Il manque un morceau, et c’est le nom. Je l’ai rangé dans le registre quand même.' : null),
    ({ tale: { gel: f } }) => (!f || f.did === 'midi' ? null : f.did === 'casse' ? 'Un matin, trois coups à la margelle, et l’eau est revenue. J’en ai encore le bruit dans les dents.' : f.did === 'fonte' ? 'Un matin, on a porté du feu dans un puits. J’ai relu la ligne deux fois avant de la laisser.' : 'Un matin, le puits est resté fermé, et l’on a bu de la neige. Dessous, quelqu’un s’est lassé avant nous.'),
    ({ tale: { clarine: f } }) => (!f ? null : f.did === 'entiere' ? 'Une nuit, une cloche a sonné là-haut, qui n’était pas la nôtre. Au matin, elle l’était.' : f.did === 'fendue' ? 'Une nuit, une cloche a sonné là-haut, de plus en plus faux. Puis un bruit de vaisselle.' : 'Une nuit, une cloche est passée là-haut, d’un bout à l’autre. J’ai écrit l’heure des deux bouts.'),
    ({ tale: { ecoute: f } }) => (!f ? null : f.did === 'frappe' ? 'Une nuit, plus un bruit là-haut. J’ai levé la plume. Puis le fer a repris, d’un seul côté.' : f.did === 'ecoute' ? 'Une nuit, plus un bruit là-haut. Ni eux, ni vous. J’ai écrit l’heure, et rien en face.' : 'Une nuit, plus un bruit là-haut, le temps d’une prière. Puis tout a repris, comme si de rien n’était.'),
    ({ tale: { tourmente: f } }) => (!f ? null : f.did === 'abri' ? 'Le jour de la grande neige, j’ai compté deux absents, puis deux retours. J’avais déjà taillé la plume.' : f.did === 'marche' ? 'Le jour de la grande neige, on entendait frapper depuis le portail. Quelqu’un guidait quelqu’un. J’ai laissé la page ouverte jusqu’au soir.' : 'Le jour de la grande neige, on entendait frapper depuis le portail. Cela a duré. Puis cela n’a plus duré.'),
    ({ tale: { suivi: f } }) => (!f ? null : f.did === 'mene' ? 'Un matin, quelqu’un est venu jusqu’au portail sans entrer. Il a laissé son visage au pied des pierres. Je l’ai inscrit, faute de nom.' : f.did === 'assis' ? 'Il y a quelqu’un d’assis dans la neige, au bord du chemin. Il ne monte plus et il ne descend pas. J’ai ouvert une ligne pour lui.' : 'Un matin, quelqu’un marchait derrière vous, et il a couru. Je n’ai su que ses pas. Ils étaient plus petits que je ne croyais.'),
    ({ tale: { eleve: p } }) => (!p ? null : p.did === 'chasse' ? 'Une nuit, il y en avait un qui ne se battait pas. Je l’ai vu courir. Je ne sais pas dans quelle colonne le mettre.' : 'Une nuit, il y en avait un qui ne se battait pas. Il levait le bras quand vous leviez le bras. J’ai cru que je voyais double.'),
    ({ tale: { captif: c } }) => (!c ? null : c.did === 'sauve' ? 'Une nuit, d’ici, j’ai vu un homme courir vers le feu de veille, et les Sourds rester derrière. J’ai compté une ombre de plus au matin, et j’en ai été contente.' : c.did === 'blesse' ? 'Une nuit, on a rendu Hughes à la rebouteuse avec une entaille propre. Les Sourds ne font pas d’entailles propres. J’ai écrit « blessé », rien de plus.' : 'Une nuit, Hughes est passé sous la montagne et il en est revenu. Ses pas étaient dans la neige, seuls, sans bottes. Je les ai comptés deux fois.'),
    ({ tale: { feu: g } }) => (!g ? null : g.did === 'refait' ? 'Une nuit, d’ici, on n’a plus vu le feu de veille. J’ai compté tout haut, pour ne pas penser. Puis il est revenu, plus haut, et j’ai perdu mon compte.' : 'Une nuit, d’ici, on n’a plus vu le feu de veille. J’ai compté jusqu’à l’aube. Puis on a marché dans la neige, et je n’avais rien à rayer.'),
  ], 'J’ai cinq aubes au registre, à la suite, sans une rature. Il n’y avait pas la place d’écrire comment. J’ai débordé dans la marge.'],
  ['odile', [
    home('mathurin', 'Il a une clé, celui aux mains vides. Le premier matin, il est resté devant mon four sans oser entrer. Le deuxième, il a balayé ma neige.'),
    ({ tale: { doux: d } }) => (d?.chutes === 2 ? 'Mathurin est resté là-haut. Il n’avait toujours rien dans les mains. J’ai laissé une place au bout du banc, et un pain dessus.' : d?.tenues ? 'Celui aux mains vides est monté tenir le feu avec vous. Il est passé hier devant mon four. Il m’a montré ses mains, et il souriait.' : null),
    ({ tale: { doux: d } }) => (!d ? null : d.step === 'abattu' ? 'On m’a parlé d’un homme aux mains vides, devant votre feu. Je lui avais gardé un pain. Je l’ai émietté pour les corbeaux.' : d.step === 'epargne' ? 'Il y a un homme qui s’est chauffé à votre feu, et vous l’avez laissé faire. On en parle au four. On en parle bas, et l’on en parle bien.' : of(d.did, 'Celui de la dernière lanterne ne vient pas jusqu’au four. Je pose son pain à mi-chemin. Le lendemain, il y a un caillou rond à la place. J’en ai sept.', 'Celui qui garde le chemin mange debout, tourné vers les sapins. Je lui ai demandé qui il attendait. Il a montré tout le monde.', 'Il est redescendu avec deux pains. Un pour lui. Je ne lui ai pas demandé pour qui était l’autre.')),
    ({ chosen }) => of(chosen.odile_1, 'La maie est vide tous les soirs, et personne ne s’est battu pour la dernière tranche. Cet hiver encore, on fermait sa porte pour manger.', 'La maie du portail est vide tous les matins. Le linge est plié. Ceux du fond plient le linge, maintenant.'),
  ], 'Je rouvre à six heures, et il y a la queue. C’est tout ce que j’ai à dire, et je le dis la gorge serrée.'],
  ['maud', [
    own('oric', 'Il y a là-haut un fer avec un petit marteau dans un cercle, planté au bord du chemin. Quand on signe son travail, on le signe aussi quand il a mal tourné.', 'Vous m’avez apporté un fer de pioche, et vous l’avez refondu sans un mot. J’ai tenu le soufflet. Cela, je ne l’avais fait que pour ma mère.'),
    ({ tale, hero }) => { const end = tale.dette?.[hero]?.end; return end && (end === 'reprise' ? 'On vous avait pris une arme, là-haut. Elle est revenue ébréchée, avec la marque d’une autre main sur la poignée. Je n’ai pas poncé la marque.' : 'Il y a une arme de ma forge qui se promène sous la montagne, sur un dos qui n’est pas le vôtre. Vous auriez pu la reprendre. J’ai fini par en être fière.'); },
    pile('pioches', 1, 'J’ai trois pioches dans vos rivets. Le fer ne dit pas d’où il vient. Moi, je le sais, et je frappe un peu moins fort.'),
    ({ chosen }) => of(chosen.maud_6, 'La poche d’Ysaure verse droit. Elle n’avait jamais versé que pour en faire monter d’autres. Je lui apprends autre chose.', 'La poche d’Ysaure tient la braise de tout le village. Les petits y font griller des pommes. Elle doit être furieuse, là-haut.'),
    ({ chosen }) => of(chosen.maud_4, 'L’enclume de ma mère a repris le travail. Elle me corrige encore, à la note qu’elle rend.', 'Ils frappent tous l’enclume de ma mère en passant. À toute heure. Je me plains beaucoup, et je dors très bien.'),
  ], 'Vous me rendez le fer plus abîmé que je ne vous le donne. C’est bon signe. Celui qui revient intact, c’est qu’on ne l’a pas sorti.'],
  ['bremond', [
    own('ilse', 'Il y a un croc, là-haut, tourné vers le torrent. J’ai tiré des hommes de l’eau, dans le temps. On ne reprend pas ce qui a servi à ça. Vous le saviez.', 'Une corde renouée, cela fait un bruit à part, un petit claquement au nœud. Je l’entends quand vous rentrez. C’est à ça que je sais que tout le monde peut dormir.'),
    ({ tale: { marcheur: d } }) => (!d?.did ? null : d.did === 'reveil' ? 'Une nuit, j’ai entendu des pas de dormeur vers le portail, et puis les vôtres. J’ai mieux dormi après.' : d.did === 'repondu' ? 'Une nuit, on a frappé au portail, et on a répondu. Je connais ces coups-là. Dans la mine, cela veut dire : nous sommes encore là.' : 'Une nuit, on a frappé au portail, et puis deux personnes sont revenues par le chemin. L’autre côté a frappé encore longtemps.'),
    ({ tale: { genou: k } }) => (!k ? null : k.did === 'abattu' ? 'La nuit du Sonneur, j’ai entendu un genou sur la pierre, puis un seul coup. Je ne sais pas si c’était le bon. C’était le dernier.' : k.did === 'parti' ? 'La nuit du Sonneur, j’ai entendu des pas lourds redescendre, sans se presser. Depuis, quand le sol tremble, je pense à lui, et je ne ferme plus ma porte à clé.' : 'La nuit du Sonneur, la cloche a donné trois coups, lents. Tous ceux d’en bas connaissent ce signal. C’est la fin du poste, et l’on rentre chez soi.'),
    pile('masques', 1, 'Trois masques regardent le chemin, et le chemin s’est tu. J’écoutais des pas, le soir. Je ne sais pas encore si le silence me plaît.'),
    ({ tale }) => of(tale.masque, 'Un masque a cassé, sur les hauteurs. Je l’ai entendu dans la pierre. D’habitude, après la fonte, il y a la cloche. Cette fois, il n’y a rien eu.', 'Il y a un masque tourné vers nous, sur les hauteurs. Je n’y vois plus. Mais on me l’a dit, et depuis je m’assois de ce côté.', 'Il y a de la fonte sous votre manteau. Elle sonne à chaque pas. Je ne sais pas pourquoi vous la gardez. Je sais que l’on ne garde pas une chose pareille pour rien.'),
  ], 'Moi, je n’ai rien vu, je n’y vois plus. Mais je frappe trois coups au sol, le soir, et rien ne répond. C’est la plus belle chose que l’on m’ait racontée.'],
  ['tobin', [
    ({ tale }) => { const m = mail(tale); return m.read > m.whole ? 'Toi, les lettres, tu les ouvres. Tu dis que c’est la neige. J’ai essayé avec de la neige : ça ne marche pas.' : m.whole > 0 ? 'Toi, les lettres, tu les portes sans les ouvrir. Moi, j’aurais regardé. Juste un coin.' : null; },
    ({ chosen }) => of(chosen.tobin_2, 'Mon ruban est encore en haut du mât. Il a tenu tout l’hiver. Toi aussi.', 'Le wagonnet de papa a sa place, là, tu vois ? Je laisse la couverture dedans. Tu peux t’asseoir, si tu veux. Toi, tu as le droit.'),
  ], 'Moi, je suis resté au portail chaque fois que tu montais. Et chaque fois, j’ai gardé ta place près du feu, avec mon pied, comme ça.'],
];
/** Six voix, toujours : une par habitant. */
export const voicesOf = (m: Memory): Voice[] => WITNESS.map(([who, list, last]) => { for (const f of list) { const text = f(m); if (text) return { who, text }; } return { who, text: last }; });

/** Ce que chaque acte pèse dans chaque nom. */
function weights({ tale: t, chosen: c, hero, vigil }: Memory): Partial<Record<NameId, number>> {
  const w: Partial<Record<NameId, number>> = { [TRADE[hero]]: 0.5 }, add = (id: NameId, n: number, when: boolean): void => { if (when) w[id] = (w[id] ?? 0) + n; };
  const m = mail(t), o = t.propre?.[hero], did = o?.step === 'dit' ? o.did ?? 0 : null, d = t.doux, a = t.aubin?.did;
  add('ouverte', 2, a === 0); add('ouverte', 2, !!d && d.step !== 'abattu'); add('ouverte', 1, c.odile_1 === 1); add('ouverte', 1, c.odile_1 === 0);
  add('fonte', 2, a === 2); add('fonte', 2, d?.step === 'abattu'); add('fonte', 1, t.masque === 0);
  add('veille', 2, a === 1); add('veille', 1, c.lise_2 !== undefined); add('veille', 1, c.maud_6 === 1); add('veille', 1, t.masque === 1); add('veille', 1, vigil >= 10);
  add('noms', 2, t.masque === 2); add('noms', 1, c.anselin_4 !== undefined); add('noms', 1, m.whole >= 2); add('noms', 2, hero === 'brenna' && did === 0); add('noms', 1, c.tobin_2 !== undefined);
  add('cire', 2, m.read > m.whole); add('cire', 1, m.read >= 3);
  add('chante', 1, c.maud_4 !== undefined); add('chante', 1, c.maud_6 === 0); add('chante', 2, hero === 'oric' && did === 1);
  add('neige', 2, d?.did === 1); add('neige', 2, hero === 'sifa' && did === 1); add('neige', 1, c.lise_2 === 1);
  const owed = t.dette?.[hero]?.end, pics = t.restes?.pioches?.did, masks = t.restes?.masques?.did;
  add('ouverte', 1, !!t.logis); add('ouverte', 1, owed === 'quitte'); add('fonte', 1, owed === 'reprise'); add('fonte', 1, pics === 1); add('fonte', 1, masks === 1); add('noms', 1, masks === 0); add('veille', 1, pics === 0);
  add('ouverte', 1, t.marcheur?.did === 'repondu'); add('veille', 1, t.marcheur?.did === 'ramene');
  add('ouverte', 1, t.genou?.did === 'parti'); add('fonte', 1, t.genou?.did === 'abattu'); add('veille', 1, t.genou?.did === 'sonne');
  add(TRADE[hero], 2, did !== null && !(hero === 'brenna' && did === 0) && !(hero === 'oric' && did === 1) && !(hero === 'sifa' && did === 1));
  return w;
}
/** Deux noms, du plus mérité au moins. Celui du métier complète toujours. */
export function namesFor(m: Memory): readonly [NameId, NameId] {
  const w = weights(m), all = NAME_IDS.filter((id) => (w[id] ?? 0) > 0).sort((x, y) => w[y]! - w[x]! || NAME_IDS.indexOf(x) - NAME_IDS.indexOf(y));
  if (all.length < 2) all.push('veille');
  return [all[0]!, all[1]!];
}
