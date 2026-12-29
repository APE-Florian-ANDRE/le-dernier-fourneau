/** Lettres cachetées : six, une seule fois chacune, l'une après l'autre. La porter fermée, ou l'ouvrir et prendre ce qu'elle cachait. Texte et données. */
import { OUT } from '../world/village/revival';
import type { FolkId, Matters } from '../core/types';

export interface Letter {
  who: FolkId; /** Ce qui se lit sans l'ouvrir. */ to: string; text: string; /** Remise intacte. */ sealed: string; /** Remise ouverte. */ broken: string;
}
export const LETTERS: readonly Letter[] = [
  { who: 'lise', to: 'Dessus, un seul nom : Lise.', text: '« Lise, j’ai quitté le deuxième poste. J’ai fait le lit, pour que vous ne vous inquiétiez pas. Je descends par le fond, avec ceux que personne n’a comptés. Ce qui restait au poste est sous la pierre plate. Ne barrez mon nom qu’au printemps. »',
    sealed: 'C’est l’écriture du deuxième poste. Il me demande d’attendre le printemps pour barrer son nom. J’attendrai. Prenez ceci, c’était sa solde, il y tient.', broken: 'Le cachet est rompu. Vous avez donc lu avant moi. Je note que la lettre est arrivée. Je ne note pas dans quel état.' },
  { who: 'maud', to: 'Dessus, un seul nom : Maud.', text: '« Maud, je n’ai pas déserté la forge. J’ai suivi le fer, pour voir ce qu’ils en faisaient au fond. Ils le battent à froid, la nuit, et personne ne leur dit d’arrêter. Ma part est sous la pierre qui tient cette lettre. Gardez ma place au soufflet. »',
    sealed: 'Il n’avait pas déserté. Tout ce temps à le traiter de lâche devant ses outils. Tenez, ce sont ses gages. Je les avais mis de côté, au cas où.', broken: 'Vous l’avez ouverte. Bon. Alors vous savez que j’avais tort, et vous le saviez avant moi. Laissez-la sur l’enclume.' },
  { who: 'tobin', to: 'Dessus, un seul nom, en grosses lettres : Tobin.', text: '« Tobin, la relève ne sonne plus, alors j’écris. Je compte mes coups pour ne pas avoir peur, comme je t’ai montré. Si je mets du temps, ce n’est pas que j’ai oublié le chemin. Ce qu’il y a sous la pierre est pour qui t’apporte ceci. Garde le ruban. »',
    sealed: 'C’est papa ! Il écrit comme il parle, sans respirer. Il dit qu’il n’a pas oublié le chemin. Tiens, maman m’a dit qu’une lettre, ça se paie à qui la porte.', broken: 'Elle était déjà ouverte ? C’est la neige, alors. La neige, ça ouvre tout. Tu me la lis quand même ?' },
  { who: 'anselin', to: 'Dessus, trois mots : au père Anselin.', text: '« Mon père, vous m’avez vendu une médaille contre la peur. Elle ne marche pas. J’ai eu peur tout du long, et je suis monté quand même. Donnez-la à ma sœur, elle y croit encore. Ce que je vous dois est sous la grosse pierre. »',
    sealed: 'Il a eu peur, et il est monté quand même. C’est donc qu’elle marchait. Il me dit où trouver ce qu’il me devait. Je vous le compte d’ici, et nous sommes quittes, lui et moi.', broken: 'La cire est cassée. Ce sont des choses qui arrivent, surtout aux lettres où l’on parle d’argent. N’en disons rien à sa sœur.' },
  { who: 'bremond', to: 'Dessus, un seul nom : Brémond.', text: '« Brémond, tu disais toujours : trois coups, et on remonte. J’ai frappé trois coups. On n’est pas remontés. Ne viens pas voir, tu as passé l’âge. Le reste de ma paie est sous la pierre. Bois-la. »',
    sealed: 'Lisez-la-moi, je n’y vois plus. Il a frappé, alors. J’avais bien entendu trois coups, et je n’en ai rien dit à personne. Sa paie est pour vous. Moi, je ne bois plus.', broken: 'Le cachet est cassé, je le sens sous le pouce. Vous auriez pu me le dire. Lisez, maintenant. Plus lentement que la première fois.' },
  { who: 'odile', to: 'Dessus, un seul nom : Odile.', text: '« Odile, gardez-moi une miche, je redescends dimanche. Voilà trois dimanches que je l’écris, et je n’ai plus de papier. Si l’on vous porte cette lettre, coupez la miche pour qui la porte. J’ai laissé mes outils sous la pierre. »',
    sealed: 'Trois dimanches. Et moi qui en gardais une chaque semaine, sans savoir pour qui. Tenez, l’argent était pour ses outils. Il voudrait qu’il serve.', broken: 'Elle est ouverte. Vous aviez faim de nouvelles, vous aussi. Je ne peux pas vous le reprocher. Je l’aurais voulue fermée, c’est tout.' },
];
/** `fermee`, `ouverte` : dans la poche. `remise`, `lue` : donnée intacte, ou ouverte. */
export type Post = 'fermee' | 'ouverte' | 'remise' | 'lue';
export type Mail = Partial<Record<FolkId, Post>>;
/** Ce que verse le destinataire d'une lettre intacte, et ce que cachait la pierre. */
export const POSTAGE = 28, UNDER: Matters = { fer: 2, cuir: 2, resine: 2 };
export const letterFor = (who: FolkId): Letter | undefined => LETTERS.find((l) => l.who === who);
export const inPocket = (m: Mail | undefined, who: FolkId): boolean => m?.[who] === 'fermee' || m?.[who] === 'ouverte';
/** Celle du tour : un tour sur deux, jamais tant qu'une autre attend fermée, jamais pour quelqu'un que l'on ne voit pas encore. */
export function letterOf(m: Mail | undefined, turn: number, won: number): Letter | null {
  if (won < 1 || turn % 2 === 0 || (m && Object.values(m).includes('fermee'))) return null;
  return LETTERS.find((l) => !m?.[l.who] && !((l.who === 'odile' || l.who === 'bremond') && won < OUT[l.who])) ?? null;
}
