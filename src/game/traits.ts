/** Traits : ce qu'une rencontre laisse au héros. Chacun vient d'un choix que l'on ne refait pas ; on n'en porte qu'un, et il a son prix. Un trait porté longtemps peut se garder pour toujours : il ne s'ôte plus, et laisse la place à un second. */
import type { HeroId, HeroStats, Profile, TraitId } from '../core/types';

export interface Trait { /** Celui d'un seul héros, laissé par sa quête propre. */ hero?: HeroId; name: string; /** D'où il vient. */ from: string; text: string; cost: string; apply(s: HeroStats): void }
export const TRAITS: Readonly<Record<TraitId, Trait>> = {
  pas_de_guet: { name: 'Pas de guet', from: 'Aubin vous a montré comment il pose le pied.', text: 'Marche et course 4 % plus vives.', cost: '6 PV de moins.', apply: (s) => { s.speed *= 1.04; s.maxHp -= 6; } },
  sang_froid: { name: 'Sang froid', from: 'Aubin a attendu une nuit entière, et vous a dit comment.', text: 'Fenêtre de parade allongée de 0,02 s.', cost: 'La course coûte 12 % de souffle en plus.', apply: (s) => { s.parryWindow += 0.02; s.runCost *= 1.12; } },
  dos_tourne: { name: 'Dos tourné', from: 'Vous avez pris le fer d’Aubin, et vous ne vous êtes pas retourné.', text: 'Dégâts +5 %.', cost: 'La garde encaisse 12 % de moins.', apply: (s) => { s.damage *= 1.05; s.guardEfficiency *= 0.88; } },
  fer_brise: { name: 'Fer brisé', from: 'Vous avez brisé le masque que l’un d’eux avait ôté.', text: 'Coups 5 % plus vifs.', cost: 'Endurance réduite de 6.', apply: (s) => { s.swingTime *= 0.95; s.maxStamina -= 6; } },
  face_vallee: { name: 'Face à la vallée', from: 'Vous avez tourné le masque vers les lumières d’en bas.', text: 'Le souffle revient 10 % plus vite.', cost: 'Dégâts réduits de 4 %.', apply: (s) => { s.staminaRegen *= 1.1; s.damage *= 0.96; } },
  masque_garde: { name: 'Masque gardé', from: 'Vous portez sous le manteau le masque de l’un d’eux.', text: 'Armure +4 %.', cost: 'Marche et course 4 % plus lentes.', apply: (s) => { s.armor += 0.04; s.speed *= 0.96; } },
  main_lourde: { name: 'Main lourde', from: 'Un homme se chauffait les mains à votre feu. Vous l’avez abattu.', text: 'Dégâts +5 %.', cost: 'Le souffle revient 8 % moins vite.', apply: (s) => { s.damage *= 1.05; s.staminaRegen *= 0.92; } },
  arme_reprise: { name: 'Arme reprise', from: 'Il vous avait pris votre arme. Vous l’avez reprise sur son dos.', text: 'Allonge +4 %.', cost: 'Endurance réduite de 6.', apply: (s) => { s.reach *= 1.04; s.maxStamina -= 6; } },
  arme_laissee: { name: 'Arme laissée', from: 'Il portait votre arme, et vous l’avez laissé repartir jusqu’au bout.', text: '8 PV de plus.', cost: 'Coups 4 % plus lents.', apply: (s) => { s.maxHp += 8; s.swingTime *= 1.04; } },
  trois_lattes: { hero: 'brenna', name: 'Trois lattes', from: 'Vous portez les noms des trois que vous aviez envoyés devant.', text: 'Endurance +10.', cost: 'Le cri de ralliement revient 8 % moins vite.', apply: (s) => { s.maxStamina += 10; s.skillCooldown *= 1.08; } },
  garde_relevee: { hero: 'brenna', name: 'Garde relevée', from: 'Vous avez rendu votre garde à ses maisons. Il ne reste que votre voix.', text: 'Le cri de ralliement revient 13 % plus vite.', cost: '8 PV de moins.', apply: (s) => { s.skillCooldown *= 0.87; s.maxHp -= 8; } },
  marque_tenue: { hero: 'oric', name: 'Marque tenue', from: 'Vous avez laissé votre marque à la vue de tous.', text: 'La garde encaisse 13 % de mieux.', cost: 'Marche et course 4 % plus lentes.', apply: (s) => { s.guardEfficiency *= 1.13; s.speed *= 0.96; } },
  fer_refondu: { hero: 'oric', name: 'Fer refondu', from: 'Vous avez refondu le fer d’une pioche qui portait votre marque.', text: 'Coups 7 % plus vifs.', cost: 'Dégâts réduits de 3 %.', apply: (s) => { s.swingTime *= 0.93; s.damage *= 0.97; } },
  signe_tenu: { hero: 'sifa', name: 'Signe tenu', from: 'Trois pierres, une flèche : quelqu’un sait que vous attendez.', text: 'Les traits partent 8 % plus vite et portent plus loin.', cost: 'Le souffle revient 7 % moins vite.', apply: (s) => { s.reach *= 1.08; s.staminaRegen *= 0.93; } },
  fleche_reprise: { hero: 'sifa', name: 'Flèche reprise', from: 'Vous avez repris la flèche : quelqu’un sait que vous venez.', text: 'La course coûte 14 % de souffle en moins.', cost: '5 PV de moins.', apply: (s) => { s.runCost *= 0.86; s.maxHp -= 5; } },
  croc_laisse: { hero: 'ilse', name: 'Croc laissé', from: 'Vous avez laissé le croc à la personne qui l’avait remonté.', text: 'Allonge +6 %.', cost: 'Le halage revient 8 % moins vite.', apply: (s) => { s.reach *= 1.06; s.skillCooldown *= 1.08; } },
  corde_renouee: { hero: 'ilse', name: 'Corde renouée', from: 'Vous avez renoué la corde que quelqu’un avait tranchée pour vous.', text: 'Le halage revient 13 % plus vite.', cost: 'Endurance réduite de 8.', apply: (s) => { s.skillCooldown *= 0.87; s.maxStamina -= 8; } },
  memes_pas: { name: 'Mêmes pas', from: 'Vous avez refait le même chemin, et cette fois vous saviez.', text: 'La garde encaisse 9 % de mieux.', cost: 'Coups 3 % plus lents.', apply: (s) => { s.guardEfficiency *= 1.09; s.swingTime *= 1.03; } },
  chemin_neuf: { name: 'Chemin neuf', from: 'Trois fois, vous avez répondu autrement que l’autre hiver.', text: 'Marche et course 3 % plus vives, et la course coûte 6 % de souffle en moins.', cost: 'La garde encaisse 9 % de moins.', apply: (s) => { s.speed *= 1.03; s.runCost *= 0.94; s.guardEfficiency *= 0.91; } },
  carnet_porte: { name: 'Carnet porté', from: 'Lise vous a confié les noms de ceux qui ne sont pas revenus.', text: 'La compétence revient 9 % plus vite.', cost: 'Marche et course 4 % plus lentes.', apply: (s) => { s.skillCooldown *= 0.91; s.speed *= 0.96; } },
  oreille_pretee: { name: 'Oreille prêtée', from: 'Vous avez écouté chanter le fer à la place de Maud.', text: 'Fenêtre de parade allongée de 0,01 s, et la garde encaisse 6 % de mieux.', cost: 'Dégâts réduits de 3 %.', apply: (s) => { s.parryWindow += 0.01; s.guardEfficiency *= 1.06; s.damage *= 0.97; } },
  mains_brulees: { name: 'Mains brûlées', from: 'Vous avez pris le feu à pleines mains, un jour où l’eau était trop loin.', text: 'Fenêtre de parade allongée de 0,015 s.', cost: 'La garde encaisse 8 % de moins.', apply: (s) => { s.parryWindow += 0.015; s.guardEfficiency *= 0.92; } },
  feu_verse: { name: 'Feu versé', from: 'Vous avez marché sans bruit jusqu’à des dormeurs, un pot de braises dans les mains.', text: 'Endurance +8.', cost: 'La compétence revient 5 % moins vite.', apply: (s) => { s.maxStamina += 8; s.skillCooldown *= 1.05; } },
  lecon_donnee: { name: 'Leçon donnée', from: 'Vous avez appris à Tobin à tomber, un soir, près du puits.', text: '5 PV de plus, et le souffle revient 4 % plus vite.', cost: 'Allonge réduite de 5 %.', apply: (s) => { s.maxHp += 5; s.staminaRegen *= 1.04; s.reach *= 0.95; } },
  tout_a_moi: { name: 'Tout à moi', from: 'Trois coups sur l’enclume, et ils sont tous venus à vous.', text: '6 PV de plus, et dégâts +3 %.', cost: 'Le souffle revient 8 % moins vite.', apply: (s) => { s.maxHp += 6; s.damage *= 1.03; s.staminaRegen *= 0.92; } },
  main_confiee: { name: 'Main confiée', from: 'Vous avez laissé la forge à Maud, et chacun a tenu de son côté.', text: 'La garde encaisse 8 % de mieux, et 4 PV de plus.', cost: 'Dégâts réduits de 3 %.', apply: (s) => { s.guardEfficiency *= 1.08; s.maxHp += 4; s.damage *= 0.97; } },
  deux_fronts: { name: 'Deux fronts', from: 'La forge et les coffres, et personne d’autre que vous entre les deux.', text: 'La course coûte 12 % de souffle en moins, et les coups sont 3 % plus vifs.', cost: '6 PV de moins.', apply: (s) => { s.runCost *= 0.88; s.swingTime *= 0.97; s.maxHp -= 6; } },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
/** Un trait né de la quête d'un héros ne va qu'à lui. */
export const suits = (t: TraitId, h: HeroId): boolean => (TRAITS[t].hero ?? h) === h;
type Book = Pick<Profile, 'traits' | 'bent' | 'roots'>;
/** Vagues tenues sans changer de trait avant de pouvoir le garder. */
export const ROOT = 20;
/** Le trait gardé pour toujours par ce héros. */
export const rootOf = (p: Book, h: HeroId): TraitId | null => p.roots[h]?.kept ?? null;
export const wornTrait = (p: Book, h: HeroId): TraitId | null => { const t = p.bent[h]; return t && p.traits.includes(t) && suits(t, h) ? t : null; };
/** Le porte, ou le retire s'il l'est déjà. */
export function pickTrait(p: Book, h: HeroId, id: TraitId): boolean {
  if (!p.traits.includes(id) || !suits(id, h) || rootOf(p, h) === id) return false;
  // Un trait repris repart de zéro : c'est la constance qui compte.
  if (!rootOf(p, h)) delete p.roots[h];
  if (p.bent[h] === id) delete p.bent[h]; else p.bent[h] = id;
  return true;
}
/** Vagues tenues avec le trait porté. */
export const wornFor = (p: Book, h: HeroId): number => (wornTrait(p, h) && !rootOf(p, h) ? p.roots[h]?.n ?? 0 : 0);
export const canKeep = (p: Book, h: HeroId): boolean => wornFor(p, h) >= ROOT;
/** Une vague de plus avec lui. Vrai quand il vient d'être possible de le garder. */
export function wear(p: Book, h: HeroId): boolean {
  if (!wornTrait(p, h) || rootOf(p, h) || canKeep(p, h)) return false;
  const r = (p.roots[h] ??= { n: 0 }); r.n++; return r.n === ROOT;
}
/** Le garde pour toujours : rien ne le défait. */
export function keepTrait(p: Book, h: HeroId): boolean {
  if (!canKeep(p, h)) return false;
  p.roots[h] = { n: ROOT, kept: wornTrait(p, h)! }; delete p.bent[h]; return true;
}
export function cleanRoots(p: Book, v: unknown, heroes: readonly HeroId[]): void {
  if (typeof v !== 'object' || v === null) return;
  for (const h of heroes) {
    const r = (v as Record<string, unknown>)[h]; if (typeof r !== 'object' || r === null) continue; const { n, kept } = r as { n?: unknown; kept?: unknown }, held = p.traits.find((t) => t === kept && suits(t, h));
    if (held) { p.roots[h] = { n: ROOT, kept: held }; if (p.bent[h] === held) delete p.bent[h]; }
    else if (typeof n === 'number' && Number.isInteger(n) && n > 0 && wornTrait(p, h)) p.roots[h] = { n: Math.min(ROOT, n) };
  }
}
