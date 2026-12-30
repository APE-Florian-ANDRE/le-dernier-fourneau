/** Sons du héros : armes, garde, souffle, pas. */
import type { Dir, HeroId, Surface } from '../../core/types';
import type { SoundName } from '../bank';
import type { Voice } from '../mix/voices';
import { playerOrNull, side, type Kit } from './kit';

interface Timbre { whoosh: SoundName; block: SoundName; voice: number; /** Retard du sifflement, en part de la durée du coup, pour que son sommet tombe au passage du tranchant. */ lead: number; swing: number }
const HERO: Record<HeroId, Timbre> = {
  brenna: { whoosh: 'whoosh_epee', block: 'bouclier', voice: 1.24, lead: 0.11, swing: 0.55 },
  oric: { whoosh: 'whoosh_marteau', block: 'manche', voice: 0.82, lead: 0.2, swing: 0.85 },
  sifa: { whoosh: 'whoosh_dague', block: 'acier', voice: 1.36, lead: 0.18, swing: 0.5 },
  ilse: { whoosh: 'whoosh_lance', block: 'manche', voice: 1.12, lead: 0.2, swing: 0.68 },
};
/** Chaque direction a son geste sonore : hauteur de départ, glissement, trajet dans l'espace. */
const GESTURE: Record<Dir, { rate: number; to: number; pan: number; panTo: number }> = {
  left: { rate: 1, to: 1.06, pan: 0.65, panTo: -0.65 },
  right: { rate: 1.04, to: 0.98, pan: -0.65, panTo: 0.65 },
  up: { rate: 0.94, to: 1.28, pan: 0.15, panTo: 0.05 },
  down: { rate: 1.16, to: 0.76, pan: 0.05, panTo: 0.1 },
};

/** Part d'écho d'un pas : la pierre et le fer renvoient, la neige boit le son. */
export const ECHO: Readonly<Record<Surface, number>> = { stone: 0.34, metal: 0.4, wood: 0.26, dirt: 0.16, snow: 0.08 };

export function heroCues(k: Kit): { update(dt: number): void; dispose(): void } {
  const { ctx, voices, mix, later } = k, { bus } = ctx, off: (() => void)[] = [];
  const hero = (): HeroId => { try { return ctx.stats().hero; } catch { return 'brenna'; } };
  const tone = () => HERO[hero()];
  let left = false, strides = 0, heart = 0, drawing: Voice | null = null, taut = 0;
  const say = (n: SoundName, gain = 1, delay = 0) => voices.play(n, { rate: tone().voice, gain, delay, spread: 0.05, gap: 0.12, send: 0.12, prio: 3 });
  const loose = () => {
    if (drawing) { voices.stop(drawing, 0.03); drawing = null; }
    voices.play('arc_lache', { gap: 0.07, prio: 3, send: 0.2 });
  };

  off.push(bus.on('player:swing', (e) => {
    if (e.kind === 'arrow') { loose(); return; }
    const t = tone(), g = GESTURE[e.dir], thrust = e.kind === 'thrust';
    let time = t.swing; try { time = ctx.stats().swingTime || time; } catch { /* pas encore de héros */ }
    voices.play(t.whoosh, {
      rate: (thrust ? 1.32 : g.rate) * (1 + Math.min(3, e.chain) * 0.035), rateTo: thrust ? 1.2 : g.to,
      pan: thrust ? 0.12 : g.pan, panTo: thrust ? 0 : g.panTo, delay: time * t.lead * (thrust ? 0.7 : 1),
      gain: thrust ? 0.8 : 1, prio: 3, gap: 0.05, send: 0.1,
    });
    if (voices.chance(hero() === 'oric' ? 0.6 : e.chain > 0 ? 0.45 : 0.25)) say('effort', e.chain > 1 ? 1.2 : 0.9, time * 0.22);
  }));

  off.push(bus.on('player:guard', (e) => { if (e.up) voices.play('garde', { gap: 0.18, pan: e.dir === 'left' ? -0.3 : e.dir === 'right' ? 0.3 : 0 }); }));
  off.push(bus.on('player:refused', () => { voices.play('refus', { gap: 0.22, prio: 3, send: 0 }); }));
  off.push(bus.on('player:dodge', () => { voices.play('esquive', { prio: 3 }); if (voices.chance(0.4)) say('effort', 0.7); }));
  off.push(bus.on('player:perfect', () => { voices.play('instant', { prio: 4, gap: 0.2, spread: 0.02, send: 0.45 }); mix.duck(0.5, 0.25, 0.5); }));
  off.push(bus.on('player:shove', ({ hits }) => {
    voices.play('bourrade', { prio: 3, gain: hits > 0 ? 1.1 : 0.55, rate: hero() === 'oric' ? 0.85 : hero() === 'sifa' ? 1.12 : 1, send: 0.15 });
    if (hits > 0) voices.play(tone().block, { prio: 2, gain: 0.3, send: 0.2 });
    say('effort', 1.1, 0.02);
  }));
  off.push(bus.on('player:art', ({ id, at }) => {
    if (id === 'fracas' || id === 'seisme') voices.play('bourrade', { at, prio: 3, rate: 0.6, gain: 1.2, send: 0.35 });
    else if (id === 'ronde') voices.play('whoosh_marteau', { prio: 3, rate: 1.5, rateTo: 1.1, gain: 0.7 });
    else if (id === 'renvoi' || id === 'ricochet' || id === 'cloue' || id === 'tireuse' || id === 'volante' || id === 'haleuse') voices.play('instant', { at, prio: 2, gap: 0.08, rate: 1.4, gain: 0.45 });
    else if (id === 'rempart' || id === 'enclume') voices.play('bourrade', { at, prio: 3, rate: 0.8, gain: 0.9, send: 0.2 });
    else if (id === 'trempe_eau') voices.play('acier', { at, prio: 2, gap: 0.08, rate: 1.5, gain: 0.5 });
    else if (id === 'trempe_huile') voices.play('instant', { at, prio: 2, rate: 0.8, gain: 0.4 });
    else if (id === 'grave_effroi') voices.play('acier', { at, prio: 2, gap: 0.08, rate: 0.7, gain: 0.55, send: 0.3 });
    else if (id === 'grave_moisson') voices.play('instant', { prio: 2, gap: 0.1, rate: 0.9, gain: 0.35 });
    else if (id === 'grave_deroute') voices.play('bourrade', { at, prio: 3, rate: 0.65, gain: 1, send: 0.3 });
    else if (id === 'tour_ecart') voices.play('bourrade', { at, prio: 3, rate: 0.75, gain: 0.9, send: 0.25 });
    else if (id === 'appui_avant') voices.play('bourrade', { at, prio: 3, rate: 1.1, gain: 0.8 });
    else if (id === 'accent_foule') voices.play('bourrade', { at, prio: 3, rate: 0.7, gain: 1, send: 0.3 });
    else if (id === 'frappe_cote' || id === 'frappe_plein') voices.play('instant', { prio: 2, rate: 0.7, gain: 0.3, gap: 0.2 });
    else if (id === 'frappe_haut' || id === 'frappe_estoc' || id === 'frappe_vif') voices.play('garde', { at, prio: 2, rate: 1.25, gain: 0.45, gap: 0.12 });
    else if (id === 'fin_foule') voices.play('bourrade', { at, prio: 3, rate: 0.7, gain: 0.9, send: 0.3 });
    else if (id === 'fin_ecart' || id === 'fin_peine') voices.play('instant', { prio: 2, rate: 0.6, gain: 0.35, gap: 0.2 });
    else if (id === 'temper_rendu') voices.play('instant', { prio: 2, rate: 1.25, gain: 0.45, gap: 0.2 });
    else if (id === 'temper_retenu') voices.play('garde', { prio: 2, rate: 1.3, gain: 0.35, gap: 0.5 });
    else if (id === 'renonce_esquive') voices.play('pierre', { at, prio: 2, rate: 0.9, gain: 0.5, gap: 0.15 });
    else if (id === 'renonce_tenu') { voices.play('garde', { prio: 3, rate: 0.75, gain: 0.9, gap: 0.15 }); voices.play('instant', { prio: 2, rate: 0.85, gain: 0.5, gap: 0.2 }); }
    else if (id === 'noeud_tendu') voices.play('garde', { prio: 2, rate: 1.55, gain: 0.35, gap: 0.2 });
    else if (id === 'noeud_joue') { voices.play('acier', { at, prio: 3, rate: 1.25, gain: 0.6, gap: 0.15 }); voices.play('instant', { prio: 2, rate: 1.1, gain: 0.45, gap: 0.2 }); }
    else if (id === 'renonce_charge') voices.play('instant', { prio: 2, rate: 0.75, gain: 0.45, gap: 0.2 });
    else if (id === 'renonce_competence') voices.play('masse', { at, prio: 3, rate: 1.1, gain: 0.7, gap: 0.2, send: 0.4 });
    else if (id === 'temper_racine') voices.play('pierre', { at, prio: 2, rate: 0.7, gain: 0.5, gap: 0.15 });
    else if (id === 'temper_delie' || id === 'temper_pose') voices.play('instant', { prio: 2, rate: 0.9, gain: 0.45, gap: 0.2 });
    else if (id === 'attente_feu') voices.play('embrasement', { at, prio: 2, rate: 1.3, gain: 0.5, gap: 0.3 });
    else if (id === 'attente_porte') voices.play('garde', { at, prio: 2, rate: 0.85, gain: 0.6, gap: 0.12 });
    else if (id === 'attente_appel') voices.play('instant', { prio: 3, rate: 1.1, gain: 0.6, gap: 0.3 });
    else if (id === 'souffle_pose' || id === 'souffle_champ') voices.play('garde', { at, prio: 2, rate: 0.8, gain: 0.3, gap: 0.2 });
    else if (id === 'souffle_force') voices.play('bourrade', { at, prio: 2, rate: 0.7, gain: 0.4, gap: 0.12 });
    else if (id === 'alliage_souffle') voices.play('garde', { at, prio: 3, rate: 1.25, gain: 0.5, gap: 0.2 });
    else if (id === 'alliage_fil') voices.play('garde', { at, prio: 3, rate: 1.6, gain: 0.5, gap: 0.2 });
    else if (id === 'contre_garde') voices.play('garde', { at, prio: 3, rate: 1.2, gain: 0.5, gap: 0.2 });
    else if (id === 'contre_esquive') voices.play('garde', { at, prio: 3, rate: 1.7, gain: 0.4, gap: 0.2 });
    else if (id === 'contre_arret') voices.play('bourrade', { at, prio: 3, rate: 1.1, gain: 0.6, gap: 0.2 });
    else if (id === 'repas_faim' || id === 'repas_table') voices.play('garde', { at, prio: 2, rate: 0.7, gain: 0.35, gap: 0.2 });
    else if (id === 'repas_pouce') voices.play('garde', { at, prio: 2, rate: 1.5, gain: 0.35, gap: 0.2 });
    else if (id === 'voeu_rompu') voices.play('refus', { at, prio: 4, rate: 0.6, gain: 0.8, gap: 0.2 });
    else if (id === 'voeu_garde') voices.play('bourrade', { at, prio: 3, rate: 0.7, gain: 0.6, gap: 0.2 });
    else if (id === 'voeu_esquive' || id === 'voeu_competence') voices.play('garde', { at, prio: 3, rate: 1.4, gain: 0.5, gap: 0.2 });
    else if (id === 'alliage_poids') voices.play('bourrade', { at, prio: 3, rate: 0.6, gain: 0.55, gap: 0.2 });
    else if (id === 'conviction_don' || id === 'conviction_merci') voices.play('garde', { at, prio: 2, rate: 0.55, gain: 0.45, gap: 0.2 });
    else if (id === 'conviction_prise') voices.play('bourrade', { at, prio: 2, rate: 0.8, gain: 0.35, gap: 0.2 });
    else if (id === 'regard_seul') voices.play('garde', { at, prio: 2, rate: 0.7, gain: 0.5, gap: 0.12 });
    else if (id === 'regard_tour' || id === 'regard_blesse') voices.play('bourrade', { at, prio: 2, rate: 1.25, gain: 0.45, gap: 0.12 });
    else if (id === 'sursaut_tete') { voices.play('instant', { prio: 3, rate: 0.6, gain: 0.7, gap: 0.3 }); voices.play('garde', { at, prio: 2, rate: 1.2, gain: 0.5, gap: 0.12 }); }
    else if (id === 'sursaut_mur') { voices.play('instant', { prio: 3, rate: 0.5, gain: 0.7, gap: 0.3 }); voices.play('garde', { at, prio: 2, rate: 0.7, gain: 0.7, gap: 0.12 }); }
    else if (id === 'sursaut_large') { voices.play('instant', { prio: 3, rate: 0.75, gain: 0.7, gap: 0.3 }); voices.play('bourrade', { at, prio: 2, rate: 0.8, gain: 0.8, gap: 0.12 }); }
    else if (id === 'serie_va') voices.play('bourrade', { at, prio: 2, rate: 1.3, gain: 0.45, gap: 0.12 });
    else if (id === 'serie_retrait') voices.play('instant', { prio: 2, rate: 0.85, gain: 0.25, gap: 0.2 });
    else if (id === 'serie_croix' || id === 'serie_pointe' || id === 'serie_relais' || id === 'serie_dague') voices.play('garde', { at, prio: 2, rate: 1.55, gain: 0.45, gap: 0.12 });
    else if (id === 'fin_suite') voices.play('garde', { at, prio: 2, rate: 1.4, gain: 0.45, gap: 0.12 });
    else if (id === 'elan_sommet') voices.play('bourrade', { at, prio: 3, rate: 0.55, gain: 1.1, send: 0.35 });
    else if (id === 'elan_sang') voices.play('soufflet', { prio: 2, gap: 0.2, rate: 1.4, gain: 0.35 });
    else if (id === 'corps_bras') voices.play('bourrade', { at, prio: 3, rate: 0.7, gain: 0.9, send: 0.25 });
    else if (id === 'corps_coffre') voices.play('soufflet', { prio: 2, gap: 0.2, rate: 0.9, gain: 0.45 });
    else if (id === 'corps_souffle') say('inspire', 1.6);
    else if (id === 'corps_pied') voices.play('esquive', { prio: 2, rate: 1.1, gain: 0.5 });
    else if (id === 'accent_peine') voices.play('soufflet', { prio: 2, gap: 0.2, rate: 1.2, gain: 0.45 });
    else if (id === 'appui_cote' || id === 'appui_arriere') voices.play('esquive', { prio: 2, rate: 1.2, gain: 0.5 });
    else if (id === 'tour_ecorce') voices.play('garde', { prio: 3, rate: 0.75, gain: 0.8, send: 0.2 });
    else if (id === 'tour_reprise') voices.play('instant', { prio: 2, rate: 0.8, gain: 0.4 });
    else if (id === 'tour_elan') voices.play('esquive', { prio: 2, gain: 0.6 });
    else if (id === 'trempe_braise' || id === 'tour_braises') voices.play('soufflet', { at, prio: 3, rate: 1.4, gain: 0.8 });
    else if (id === 'moulinet' || id === 'faucheuse') voices.play('whoosh_lance', { prio: 3, rate: 0.9, rateTo: 1.15 });
    else if (id === 'herisson') voices.play('chair_pointe', { at, prio: 3, gap: 0.08, gain: 0.7 });
    else if (id === 'talon') voices.play('manche', { at, prio: 3, gap: 0.08, gain: 0.8 });
    else if (id === 'repli') voices.play('esquive', { prio: 2, gain: 0.6 });
    else if (id === 'percee' || id === 'bond' || id === 'fer_de_lance') voices.play('esquive', { prio: 3 });
  }));
  off.push(bus.on('player:chain', ({ at }) => { voices.play('chaine', { at, rate: 0.8, gain: 1.7, prio: 4, send: 0.3 }); voices.play('acier', { at, rate: 0.75, gain: 0.7, prio: 3 }); }));
  // Le choc fatal est déjà joué au contact ; on n'ajoute que ce qui distingue la mise à mort.
  off.push(bus.on('player:execute', ({ point }) => { voices.play('acheve', { at: point, prio: 4, delay: 0.03, send: 0.3 }); say('inspire', 1.5, 0.35); }));
  off.push(bus.on('player:combo', ({ tier, lost }) => {
    if (lost) voices.play('elan', { rate: 0.6, rateTo: 0.8, cut: 1100, gain: 0.7, prio: 2, gap: 0.3 });
    else if (tier > 0) voices.play('elan', { rate: [1, 1, 1.1225, 1.3348][tier] ?? 1, gain: 0.8 + tier * 0.12, spread: 0.01, prio: 3, gap: 0.15, send: 0.3 });
  }));
  // L'arme qu'on tire ou qu'on regarde de près ; salut, victoire et défaite ont déjà leur musique.
  off.push(bus.on('hero:emote', ({ what }) => {
    if (what === 'unsheathe') voices.play('garde', { rate: hero() === 'oric' ? 0.7 : 0.85, delay: 0.15, gain: 0.9, gap: 0.5 });
    else if (what === 'inspect') voices.play('sangle', { delay: 0.1, gain: 0.7, gap: 0.5 });
  }));
  off.push(bus.on('player:exhausted', () => { say('expire', 1.6); }));
  // Au repos on ne l'entend pas : seul l'effort se paie d'un souffle.
  off.push(bus.on('player:breath', ({ out, force }) => { if (force > 0.5) say(out ? 'expire' : 'inspire', force * (out ? 1.25 : 1)); }));

  off.push(bus.on('player:hurt', (e) => {
    const p = playerOrNull(ctx), pan = p ? side(p, e.from) * 0.7 : 0;
    if (e.result === 'parried') {
      voices.play('parade', { pan: pan * 0.5, prio: 4, spread: 0.035, send: 0.55 });
      mix.duck(0.3, 0.22, 0.7);
    } else if (e.result === 'blocked') {
      const heavy = Math.min(1.25, 0.85 + e.amount * 0.012);
      voices.play(tone().block, { pan: pan * 0.6, prio: 4, gain: heavy, rate: 1.06 - (heavy - 0.85) * 0.3, send: 0.35 });
      voices.play('acier', { pan, gain: 0.45, prio: 2, cut: 6500, send: 0.3 });
      if (e.amount > 0) { voices.play('chair_masse', { gain: 0.45, pan, prio: 3 }); say('effort', 1.3, 0.04); }
      mix.duck(0.6, 0.12, 0.4);
    } else if (e.result === 'dodged') voices.play('whoosh_epee', { pan: pan || 0.5, panTo: -pan || -0.5, gain: 1.25, rate: 0.9, prio: 3 });
    else if (e.result === 'hit') {
      voices.play(e.amount > 18 ? 'chair_masse' : 'chair_lame', { pan, prio: 4, gain: 1.1, rate: 0.92 });
      say('douleur', Math.min(1.3, 0.8 + e.amount / 50), 0.03);
      mix.duck(0.45, 0.2, 0.6);
    }
  }));
  off.push(bus.on('player:death', () => {
    later.clear(); say('agonie', 1.2); voices.play('corps_tombe', { delay: 0.75, prio: 4 });
    voices.play('cloche', { rate: 0.72, delay: 0.5, gain: 0.6, cut: 1400, prio: 4, send: 0.9 });
    mix.duck(0.15, 2.5, 3);
  }));

  off.push(bus.on('player:step', (e) => {
    left = !left; strides++;
    voices.play(`pas_${e.surface}`, { gap: 0.12, gain: (e.run ? 1.35 : e.soft ? 0.4 : 1) * (hero() === 'oric' ? 1.2 : hero() === 'sifa' ? 0.75 : 1), rate: (hero() === 'oric' ? 0.88 : 1) * (left ? 1.03 : 0.97), spread: 0.07, pan: left ? -0.09 : 0.09, prio: 1, send: ECHO[e.surface] });
    // À la course, les courroies battent une foulée sur deux.
    if (e.run && strides % 2 === 0) voices.play('sangle', { gap: 0.3, gain: 0.14, spread: 0.12, prio: 0, send: 0.1 });
  }));
  off.push(bus.on('player:skill', () => {
    const h = ctx.stats().skill ?? hero();
    if (h === 'brenna') { say('ralliement', 1.3); voices.play('corne', { rate: 1.5, gain: 0.45, delay: 0.06, prio: 3, send: 0.6 }); mix.duck(0.5, 0.6, 0.8); }
    else if (h === 'oric') { say('ralliement', 1); voices.play('whoosh_marteau', { rate: 0.8, rateTo: 0.7, gain: 1.3, delay: 0.12, prio: 3 }); }
    else if (h === 'ilse') { say('ralliement', 0.9); voices.play('whoosh_lance', { rate: 0.85, delay: 0.24, gain: 1.1, prio: 3 }); voices.play('chaine', { rate: 1.35, delay: 0.28, gain: 1.5, prio: 3, pan: -0.15 }); }
    // Volée de Sifa : ses flèches sonnent déjà au départ, la corde ne grince pas après elles.
  }));
  off.push(bus.on('player:draw', () => { taut = 0.05; drawing = voices.play('arc_bande', { prio: 3, spread: 0.04, pan: 0.2, send: 0.05 }); }));
  off.push(bus.on('projectile', (e) => { if (e.kind === 'arrow') loose(); }));

  return {
    update(dt) {
      const p = playerOrNull(ctx);
      if (!p || !p.alive) return;
      // Corde relâchée sans tir : garde, esquive, coup reçu.
      if (drawing && !(p.draw > 0) && (taut -= dt) <= 0) { voices.stop(drawing, 0.08); drawing = null; }

      let max = 100; try { max = ctx.stats().maxHp || 100; } catch { /* idem */ }
      const ratio = p.hp / max;
      heart -= dt;
      if (ratio < 0.3 && ratio > 0 && heart <= 0) { heart = 0.62 + ratio * 1.3; voices.play('coeur', { gain: 1.3 - ratio * 2, spread: 0.02, prio: 3, send: 0 }); }
    },
    dispose() { for (const f of off) f(); },
  };
}
