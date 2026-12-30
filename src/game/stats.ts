import { PACK } from './sac';
import { FIRESIDE } from './fireside';
import type { ArtId, HeroId, HeroStats, NightMods, NoireId, PliId, Profile, RunState, TraitId, VoieId } from '../core/types';
import { ARMOR_CAP, GIFT, HERO_BASE, HERO_WEAPON } from './balance';
import { giftLevel, weaponLevel } from './cards';
import { applyBlessing, setCount, sumBonus, SURGE } from './economy';
import { BOONS, type BoonId } from './errands';
import { HOWS } from './gravure';
import { NOIRES } from './noires';
import { ACCENTS } from './accent';
import { APPUIS } from './appui';
import { applyCorps, type Shift } from './corps';
import { PLIS } from './pli';
import { alloyApply } from './alliage';
import { VOWS } from './voeu';
import { WHATS } from './tour';
import { TRAITS } from './traits';
import { voieOf } from './voies';

/** Ce que les ensembles complets réveillent en plein combat : coups embrasés, vivacité, palier d'élan. */
export interface Surge { flame: boolean; swift: boolean; tier: number; /** Feu d'expédition : -1 mort, 1 tout près d'un feu vif. */ fire?: -1 | 0 | 1; /** Une besace scellée sur le dos. */ load?: boolean }
export interface StatsInput { hero: HeroId; run: RunState; upgrades: Record<string, number>; equipped: Profile['equipped']; gearLevels: Profile['gearLevels']; blessed: boolean; boons?: readonly BoonId[];
  /** Repas appris. */ repas?: HeroStats['repas'] | null; /** Contre porté. */ contre?: HeroStats['contre'] | null; /** Geste juré, et fruit porté. */ voeu?: HeroStats['voeu'] | null; fruit?: HeroStats['fruit'] | null; /** Règles de la nuit. */ mods?: Readonly<NightMods>; surge?: Readonly<Surge>; /** Gestes de maîtrise portés. */ arts?: readonly ArtId[]; /** Voie et trait portés. */ voie?: VoieId | null; /** Façon de la suivre. */ fork?: 0 | 1 | null; trait?: TraitId | null; /** Trait gardé pour toujours. */ kept?: TraitId | null; /** Pli du corps. */ pli?: PliId | null; /** Attributs changés, et les aptitudes qu'ils ouvrent. */ corps?: readonly Shift[]; apts?: HeroStats['apts']; /** Esquive apprise. */ accent?: HeroStats['accent'] | null; appui?: HeroStats['appui'] | null; /** Élan pris. */ elan?: HeroStats['elan'] | null; /** Frappe prise. */ frappe?: HeroStats['frappe'] | null; /** Coup de grâce pris. */ fin?: HeroStats['fin'] | null; /** Enchaînement pris. */ serie?: HeroStats['serie'] | null; /** Sursaut pris. */ sursaut?: HeroStats['sursaut'] | null; /** Attente prise. */ attente?: HeroStats['attente'] | null; /** Regard pris. */ regard?: HeroStats['regard'] | null; /** Deux habitudes alliées. */ alliage?: HeroStats['alliage'] | null; /** Second souffle appris. */ souffle?: HeroStats['souffle'] | null; /** Conviction suivie. */ conviction?: HeroStats['conviction'] | null; /** Tempérament éveillé. */ renonce?: HeroStats['renonce'] | null; /** Nœud qui joue. */ noeud?: HeroStats['noeud'] | null; temper?: HeroStats['temper'] | null; /** Cicatrice fermée. */ scar?: HeroStats['scar']; /** Tour de main. */ tour?: HeroStats['tour'] | null; /** Botte d'un champion. */ botte?: HeroStats['botte'] | null; /** Braise noire, de la nuit ou gardée. */ noire?: NoireId | null; /** Compétence d'un autre. */ skill?: HeroId | null; /** Arme gravée. */ grave?: HeroStats['grave'] | null }

/** Recalcule tout dans `out`, objet stable que le joueur peut garder en référence. */
export function computeStats(out: HeroStats, i: StatsInput): HeroStats {
  Object.assign(out, HERO_BASE[i.hero]);
  if (i.arts?.length) out.arts = i.arts; else delete out.arts; if (i.voie) out.voie = i.voie; else delete out.voie; if (i.voie && typeof i.fork === 'number') out.fork = i.fork; else delete out.fork; if (i.pli) out.pli = i.pli; else delete out.pli; if (i.appui) out.appui = i.appui; else delete out.appui; if (i.accent) out.accent = i.accent; else delete out.accent; if (i.elan) out.elan = i.elan; else delete out.elan; if (i.frappe) out.frappe = i.frappe; else delete out.frappe; if (i.fin) out.fin = i.fin; else delete out.fin; if (i.serie) out.serie = i.serie; else delete out.serie; if (i.sursaut) out.sursaut = i.sursaut; else delete out.sursaut; if (i.attente) out.attente = i.attente; else delete out.attente; if (i.regard) out.regard = i.regard; else delete out.regard; if (i.alliage) out.alliage = i.alliage; else delete out.alliage; if (i.repas) out.repas = i.repas; else delete out.repas; if (i.contre) out.contre = i.contre; else delete out.contre; if (i.voeu) out.voeu = i.voeu; else delete out.voeu; if (i.fruit) out.fruit = i.fruit; else delete out.fruit; if (i.souffle) out.souffle = i.souffle; else delete out.souffle; if (i.conviction) out.conviction = i.conviction; else delete out.conviction; if (i.temper) out.temper = i.temper; else delete out.temper; if (i.renonce) out.renonce = i.renonce; else delete out.renonce; if (i.noeud) out.noeud = i.noeud; else delete out.noeud; if (i.scar) out.scar = i.scar; else delete out.scar; if (i.apts?.length) out.apts = i.apts; else delete out.apts; if (i.tour) out.tour = i.tour; else delete out.tour; if (i.botte) out.botte = i.botte; else delete out.botte; if (i.skill) { out.skill = i.skill; out.skillCooldown = HERO_BASE[i.skill].skillCooldown; } else delete out.skill; if (i.grave) out.grave = i.grave; else delete out.grave; delete out.arm; delete out.trempe;
  if (i.equipped.mains) out.hands = i.equipped.mains; else delete out.hands;
  if (i.kept) out.kept = i.kept; else delete out.kept; if (i.noire) out.noire = i.noire; else delete out.noire;
  const b = sumBonus(i.upgrades, i.equipped, i.gearLevels);
  const g = (id: Parameters<typeof giftLevel>[1]) => giftLevel(i.run, id);
  const s = i.surge, on = (id: Parameters<typeof setCount>[1]) => setCount(i.equipped, id) >= 3;
  const swift = s?.swift === true && on('guetteur');
  const w = Math.max(0, weaponLevel(i.run, 'arme_heros') - 1);
  out.maxHp += b.hp + GIFT.coeurHp * g('coeur');
  out.maxStamina += b.stamina + GIFT.souffleStamina * g('souffle');
  out.staminaRegen *= 1 + b.regen + GIFT.souffleRegen * g('souffle');
  if (s?.fire) out.staminaRegen *= s.fire < 0 ? FIRESIDE.cold : FIRESIDE.warm; if (s?.load) out.staminaRegen *= PACK.breath;
  out.armor = Math.min(ARMOR_CAP, out.armor + b.armor + GIFT.cuirArmor * g('cuir_bouilli') + (s && s.tier > 0 && on('sourd') ? SURGE.tierArmor * s.tier : 0));
  out.speed *= 1 + b.speed + GIFT.pasSpeed * g('pas_leger') + (swift ? SURGE.swiftSpeed : 0);
  out.runCost *= (1 - GIFT.pasRunCost * g('pas_leger')) * (1 - b.run);
  out.damage *= (1 + b.damage + GIFT.poingDamage * g('poing')) * (1 + HERO_WEAPON.damage * w);
  out.reach *= 1 + b.reach + GIFT.allongeReach * g('allonge') + HERO_WEAPON.reach * w;
  out.swingTime *= (1 - HERO_WEAPON.haste * w) * (1 - b.haste) * (swift ? 1 - SURGE.swiftHaste : 1);
  out.parryWindow += b.parry;
  out.guardEfficiency *= 1 + b.guard;
  out.skillCooldown *= 1 - b.skill;
  out.flaming = i.run.weapons.some((k) => k.unique === 'lame_mere_fonte') || (s?.flame === true && on('fondeur'));
  if (i.corps) applyCorps(out, i.corps); if (i.voie) voieOf(i.voie).apply(out); if (i.kept) TRAITS[i.kept].apply(out); if (i.trait) TRAITS[i.trait].apply(out); if (i.pli) PLIS[i.pli].apply(out); if (i.appui) APPUIS[i.appui].apply(out); if (i.alliage) alloyApply(out, i.alliage); if (i.fruit) VOWS[i.fruit].apply(out); if (i.accent) out.skillCooldown *= ACCENTS[i.skill ?? i.hero][i.accent].wait ?? 1; if (i.tour) WHATS[i.tour.what].apply(out); if (i.botte) WHATS[i.botte.what].apply(out); if (i.noire) NOIRES[i.noire].apply(out); if (i.grave) HOWS[i.grave.how].apply(out); out.armor = Math.min(ARMOR_CAP, out.armor);
  if (i.blessed) applyBlessing(out);
  delete out.trempe2; for (const b of i.boons ?? []) { const had: HeroStats['trempe'] = out.trempe; BOONS[b].apply(out); if (had && out.trempe !== had) out.trempe2 = had; }
  // Les niveaux donnent des demi-points : les jauges restent entières.
  out.maxHp = Math.round(out.maxHp * (i.mods?.heroHp ?? 1)); out.maxStamina = Math.round(out.maxStamina * (i.mods?.stamina ?? 1));
  return out;
}

/** Multiplicateurs appliqués aux armes automatiques. */
export function arsenalPower(i: StatsInput): { damage: number; area: number } {
  const b = sumBonus(i.upgrades, i.equipped, i.gearLevels);
  return { damage: 1 + b.damage + GIFT.poingDamage * giftLevel(i.run, 'poing'), area: 1 + GIFT.allongeArea * giftLevel(i.run, 'allonge') };
}
