/** Sons du héros : armes, garde, souffle, pas. */
import type { Dir, HeroId } from '../../core/types';
import type { SoundName } from '../bank';
import type { Voice } from '../mix/voices';
import { playerOrNull, side, type Kit } from './kit';

interface Timbre { whoosh: SoundName; block: SoundName; voice: number; /** Retard du sifflement, en part de la durée du coup, pour que son sommet tombe au passage du tranchant. */ lead: number; swing: number }
const HERO: Record<HeroId, Timbre> = {
  brenna: { whoosh: 'whoosh_epee', block: 'bouclier', voice: 1.24, lead: 0.11, swing: 0.55 },
  oric: { whoosh: 'whoosh_marteau', block: 'manche', voice: 0.82, lead: 0.2, swing: 0.85 },
  sifa: { whoosh: 'whoosh_dague', block: 'acier', voice: 1.36, lead: 0.18, swing: 0.5 },
};
/** Chaque direction a son geste sonore : hauteur de départ, glissement, trajet dans l'espace. */
const GESTURE: Record<Dir, { rate: number; to: number; pan: number; panTo: number }> = {
  left: { rate: 1, to: 1.06, pan: 0.65, panTo: -0.65 },
  right: { rate: 1.04, to: 0.98, pan: -0.65, panTo: 0.65 },
  up: { rate: 0.94, to: 1.28, pan: 0.15, panTo: 0.05 },
  down: { rate: 1.16, to: 0.76, pan: 0.05, panTo: 0.1 },
};

export function heroCues(k: Kit): { update(dt: number): void; dispose(): void } {
  const { ctx, voices, mix, later } = k, { bus } = ctx, off: (() => void)[] = [];
  const hero = (): HeroId => { try { return ctx.stats().hero; } catch { return 'brenna'; } };
  const tone = () => HERO[hero()];
  let breath = 0, inhale = true, heart = 0, fovBefore = 0, drawing: Voice | null = null, taut = false;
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
  off.push(bus.on('player:exhausted', () => { say('expire', 1.6); inhale = true; breath = 0.55; }));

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
    voices.play(`pas_${e.surface}`, { gap: 0.12, gain: (e.run ? 1.35 : 1) * (hero() === 'oric' ? 1.2 : hero() === 'sifa' ? 0.75 : 1), rate: hero() === 'oric' ? 0.88 : 1, spread: 0.1, pan: (inhale ? 1 : -1) * 0.06, prio: 1, send: 0.22 });
  }));
  off.push(bus.on('player:skill', () => {
    const h = hero();
    if (h === 'brenna') { say('ralliement', 1.3); voices.play('corne', { rate: 1.5, gain: 0.45, delay: 0.06, prio: 3, send: 0.6 }); mix.duck(0.5, 0.6, 0.8); }
    else if (h === 'oric') { say('ralliement', 1); voices.play('whoosh_marteau', { rate: 0.8, rateTo: 0.7, gain: 1.3, delay: 0.12, prio: 3 }); }
    else voices.play('arc_bande', { rate: 1.35, gain: 1.2, prio: 3 });
  }));
  off.push(bus.on('projectile', (e) => { if (e.kind === 'arrow') loose(); }));

  return {
    update(dt) {
      const p = playerOrNull(ctx);
      if (!p || !p.alive) return;
      // Le contrat n'a pas d'événement « arc bandé » : le resserrement du champ de vision le trahit.
      const fov = ctx.camera.fov - ctx.settings.fov, slope = fov - fovBefore;
      fovBefore = fov;
      if (hero() !== 'sifa' || slope > 0.02) {
        taut = false;
        if (drawing) { voices.stop(drawing, 0.08); drawing = null; }
      } else if (!taut && fov < -0.3 && slope < -0.02) { taut = true; drawing = voices.play('arc_bande', { prio: 3, spread: 0.04, pan: 0.2, send: 0.05 }); }

      // Souffle court : cadence et force suivent l'épuisement.
      const low = p.exhausted ? 1 : p.stamina < 25 ? 0.55 : 0;
      breath -= dt;
      if (low > 0 && breath <= 0) {
        say(inhale ? 'inspire' : 'expire', low * (inhale ? 1 : 1.25)); inhale = !inhale;
        breath = (inhale ? 0.62 : 0.5) / (0.75 + low * 0.35);
      } else if (low === 0) breath = Math.max(breath, 0);
      let max = 100; try { max = ctx.stats().maxHp || 100; } catch { /* idem */ }
      const ratio = p.hp / max;
      heart -= dt;
      if (ratio < 0.3 && ratio > 0 && heart <= 0) { heart = 0.62 + ratio * 1.3; voices.play('coeur', { gain: 1.3 - ratio * 2, spread: 0.02, prio: 3, send: 0 }); }
    },
    dispose() { for (const f of off) f(); },
  };
}
