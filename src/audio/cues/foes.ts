/** Sons des Sourds : voix sous le masque, armes, pas, contacts, mort. */
import { isChief } from '../../core/chief';
import type { GameEvents } from '../../core/events';
import type { Foe, FoeKind, HeroId, Surface } from '../../core/types';
import type { SoundName } from '../bank';
import { playerOrNull, type Kit } from './kit';

interface Body { voice: number; gain: number; step: SoundName; stride: number; stepGain: number; whoosh: SoundName; whooshRate: number }
const BODY: Record<FoeKind, Body> = {
  rodeur: { voice: 1.18, gain: 0.85, step: 'pas_dirt', stride: 1.15, stepGain: 1.7, whoosh: 'whoosh_epee', whooshRate: 1.12 },
  piocheur: { voice: 1, gain: 1, step: 'pas_dirt', stride: 1.05, stepGain: 2.2, whoosh: 'whoosh_marteau', whooshRate: 1.35 },
  arbaletrier: { voice: 1.08, gain: 0.8, step: 'pas_dirt', stride: 1.1, stepGain: 1.7, whoosh: 'whoosh_epee', whooshRate: 1 },
  fouisseur: { voice: 1, gain: 1, step: 'griffes', stride: 0.8, stepGain: 1, whoosh: 'whoosh_epee', whooshRate: 0.85 },
  enclume: { voice: 0.72, gain: 1.2, step: 'pas_lourd', stride: 1.25, stepGain: 0.8, whoosh: 'whoosh_marteau', whooshRate: 0.75 },
  lanterne: { voice: 1.12, gain: 0.85, step: 'pas_dirt', stride: 1.1, stepGain: 1.6, whoosh: 'whoosh_marteau', whooshRate: 1.2 },
  bouclier: { voice: 0.86, gain: 1.05, step: 'pas_lourd', stride: 1.1, stepGain: 0.55, whoosh: 'whoosh_marteau', whooshRate: 0.9 },
  // Une voix de femme sous la tôle : grave, mais loin au-dessus de celle de Vorgar.
  fondeuse: { voice: 0.92, gain: 1.3, step: 'pas_lourd', stride: 1.3, stepGain: 0.9, whoosh: 'whoosh_marteau', whooshRate: 0.85 },
  sonneur: { voice: 0.58, gain: 1.45, step: 'pas_lourd', stride: 1.4, stepGain: 1.25, whoosh: 'whoosh_marteau', whooshRate: 0.7 },
};
/** Hauteur de voix des duellistes. */
const THROAT: Record<HeroId, number> = { brenna: 1.22, oric: 0.84, sifa: 1.36, ilse: 1.12 };
interface Gait { x: number; z: number; run: number }

export function foeCues(k: Kit): { update(dt: number): void; dispose(): void } {
  const { ctx, voices, mix, later } = k, { bus } = ctx, off: (() => void)[] = [];
  const gaits = new WeakMap<Foe, Gait>();
  const mouth = { x: 0, y: 0, z: 0 };
  /** Point réutilisé : la lecture copie aussitôt les coordonnées. */
  const at = (f: Foe, h: number) => { mouth.x = f.position.x; mouth.y = f.position.y + f.height * h; mouth.z = f.position.z; return mouth; };
  /** Arène : un humain, sans masque ni voix de Sourd. */
  const human = (f: Foe): HeroId | undefined => f.duelist;
  const cry = (f: Foe, n: SoundName, gain = 1, prio = 2, gap = 0.1) => {
    const who = human(f);
    if (who) { voices.play(n === 'sourd_mort' ? 'agonie' : 'douleur', { at: at(f, 0.9), rate: THROAT[who], prio: 3, gap: 0.12, spread: 0.05, send: 0.5 }); return; }
    const b = BODY[f.kind];
    // Hauteur propre à l'individu : chaque Sourd garde sa voix.
    const own = 1 + ((f.id * 37) % 17 - 8) / 90;
    voices.play(n, { at: at(f, 0.88), rate: b.voice * own, gain: b.gain * gain, prio, gap, max: 4, spread: 0.05, send: 0.5 });
  };
  const toll = (f: Foe, gain: number) => {
    voices.play('cloche', { at: at(f, 1), prio: 4, gap: 0.35, gain, reach: 7, spread: 0.02, send: 1 });
    mix.duck(0.25, 0.7, 1.4);
  };

  off.push(bus.on('foe:voice', ({ foe, what }) => {
    const beast = foe.kind === 'fouisseur';
    if (what === 'bell') toll(foe, 1.15);
    else if (what === 'alert') cry(foe, beast ? 'flaire' : 'sourd_alerte', 1, 2, 0.35);
    else if (what === 'attack') cry(foe, beast ? 'rugissement' : 'sourd_attaque', 1, isChief(foe.kind) ? 3 : 2);
    else cry(foe, beast ? 'bete_plainte' : 'sourd_douleur', 0.9, 2, 0.12);
  }));
  // Le sol cède sous la bête de sape : éboulis d'abord, terre molle ensuite.
  off.push(bus.on('foe:spawn', ({ foe }) => {
    if (foe.kind !== 'fouisseur') return;
    voices.play('chute_gravats', { at: foe.position, prio: 2, gain: 1.1, rate: 0.8, gap: 0.12, max: 3, send: 0.5 });
    voices.play('mou', { at: foe.position, delay: 0.16, prio: 2, rate: 0.7, gap: 0.12, max: 3 });
  }));
  off.push(bus.on('foe:spawn', ({ foe }) => { if (voices.chance(0.4)) later.add(voices.range(0.2, 1.1), foe.id, () => { if (foe.alive) cry(foe, foe.kind === 'fouisseur' ? 'flaire' : 'sourd_alerte', 1.1, 2, 0.6); }); }));

  off.push(bus.on('foe:windup', ({ foe, kind, time }) => {
    const b = BODY[foe.kind];
    if (kind === 'arrow') { voices.play('cliquet', { at: at(foe, 0.7), prio: 3, max: 3 }); return; }
    if (kind === 'area') return;
    if (foe.kind === 'enclume') voices.play('chaine', { at: at(foe, 0.6), prio: 3, rate: 0.75, gain: 1.5, max: 3 });
    if (kind === 'leap') { voices.play('griffes', { at: at(foe, 0.1), prio: 2 }); later.add(Math.max(0, time - 0.25), foe.id, () => { if (foe.alive) cry(foe, 'rugissement', 1.05, 3, 0.25); }); return; }
    // Le sifflement précède l'impact : c'est lui qui donne le tempo de la parade.
    const wide = kind === 'spin' || kind === 'slam';
    later.add(Math.max(0, time - (wide ? 0.3 : 0.17)), foe.id, () => {
      if (foe.alive) voices.play(human(foe) === 'oric' ? 'whoosh_marteau' : human(foe) === 'ilse' ? 'whoosh_lance' : b.whoosh, { at: at(foe, 0.7), rate: b.whooshRate * (wide ? 0.8 : 1), gain: wide ? 2 : 1.5, prio: 3, max: 5, send: 0.3 });
    });
  }));
  off.push(bus.on('telegraph:cancel', ({ ownerId }) => later.cancel(ownerId)));

  const struck = (e: GameEvents['foe:hit']): void => {
    const { foe, point, kind, source } = e, own = source === 'hero';
    if (!own) {
      if (kind === 'arrow') voices.play('chair_pointe', { at: point, gain: 0.7, gap: 0.05, max: 4 });
      else voices.play('mou', { at: point, gain: 0.6, prio: 1, gap: 0.09, max: 3 });
      if (e.killed) voices.play('chair_masse', { at: point, gain: 0.6, gap: 0.06, max: 3 });
      return;
    }
    const heavy = kind === 'heavy' || kind === 'slam', pointy = kind === 'thrust' || kind === 'arrow';
    voices.play(heavy ? 'chair_masse' : pointy ? 'chair_pointe' : 'chair_lame', { at: point, prio: 4, gain: e.crit ? 1.35 : 1.1, rate: foe.kind === 'enclume' || isChief(foe.kind) ? 0.86 : 1, send: 0.25, gap: 0.02, spread: 0.09 });
    // Le choc lui-même, sans position : plus grave et plus fort quand le coup est lourd ou fatal.
    voices.play('choc', { gain: (heavy ? 1.25 : pointy ? 0.65 : 0.9) * (e.killed ? 1.2 : 1), rate: heavy ? 0.82 : pointy ? 1.25 : 1, prio: 4, gap: 0.03, max: 2, send: 0.05 });
    // Le bois du fer dans la main : une couche proche et sèche, sans position.
    if (heavy) voices.play('manche', { gain: 0.35, prio: 2, send: 0.1 });
    if (foe.kind === 'sonneur') voices.play('cloche_choc', { at: at(foe, 0.95), gain: voices.range(0.6, 1), prio: 3, gap: 0.15, send: 0.7 });
    else if (human(foe)) { if (!e.killed) cry(foe, 'sourd_douleur'); }
    else if (foe.kind !== 'fouisseur' && (foe.kind === 'enclume' || e.dir === 'down' || voices.chance(0.3))) voices.play('fonte', { at: point, gain: foe.kind === 'enclume' ? 1.2 : 0.75, rate: foe.kind === 'enclume' ? 0.7 : 1, prio: 2 });
    if (e.crit) voices.play('acier', { at: point, gain: 0.55, rate: 1.15, prio: 3 });
    if (e.killed) { voices.play('fatal', { at: point, prio: 4, delay: 0.015, gain: 1.1, gap: 0.02 }); mix.duck(0.62, 0.12, 0.4); }
    else if (heavy) mix.duck(0.72, 0.08, 0.35);  };
  off.push(bus.on('foe:hit', struck), bus.on('replay:hit', (e) => struck({ ...e, source: 'hero' })));


  off.push(bus.on('foe:death', ({ foe }) => {
    later.cancel(foe.id);
    if (foe.kind === 'sonneur') {
      cry(foe, 'sourd_mort', 1.4, 4);
      voices.play('cloche', { at: at(foe, 1), rate: 0.8, rateTo: 0.86, reach: 9, gain: 1.4, prio: 4, delay: 0.5, gap: 0, send: 1 });
      mix.duck(0.05, 3.2, 3.5);
      return;
    }
    if (foe.kind === 'fondeuse') { cry(foe, 'sourd_mort', 1.4, 4); voices.play('expire', { at: at(foe, 0.6), rate: 0.7, gain: 1.4, prio: 4, delay: 0.4, gap: 0, send: 0.6 }); mix.duck(0.1, 2.6, 3); return; }
    cry(foe, foe.kind === 'fouisseur' ? 'bete_plainte' : 'sourd_mort', 1, 2, 0.07);
    voices.play('corps_tombe', { at: at(foe, 0.1), delay: voices.range(0.35, 0.5), rate: foe.kind === 'enclume' ? 0.72 : 1, gain: foe.kind === 'enclume' ? 1.5 : 1, max: 4 });
  }));

  let turn = 0;
  return {
    update() {
      const p = playerOrNull(ctx);
      if (!p) return;
      let list: readonly Foe[]; try { list = ctx.foes().list; } catch { return; }
      // Un tiers des Sourds par image suffit pour entendre leurs pas.
      turn = (turn + 1) % 3;
      for (let i = turn; i < list.length; i += 3) {
        const f = list[i]!;
        if (!f.alive) continue;
        let g = gaits.get(f);
        if (!g) { g = { x: f.position.x, z: f.position.z, run: 0 }; gaits.set(f, g); }
        const d = Math.hypot(f.position.x - g.x, f.position.z - g.z);
        g.x = f.position.x; g.z = f.position.z;
        if (d > 2) continue; // Téléporté vers une porte.
        g.run += d;
        const b = BODY[f.kind];
        if (g.run < b.stride) continue;
        g.run = 0;
        const reach = b.step === 'pas_lourd' ? 26 : 11;
        if (voices.distance(f.position) > reach) continue;
        // Une botte sonne selon le sol ; masses et griffes gardent leur bruit à elles.
        let ground: Surface = 'dirt'; if (b.step === 'pas_dirt') try { ground = ctx.level().surfaceAt(f.position.x, f.position.z); } catch { /* aucun lieu */ }
        voices.play(b.step === 'pas_dirt' ? `pas_${ground}` : b.step, { at: at(f, 0.03), gain: b.stepGain, prio: b.step === 'pas_lourd' ? 2 : 0, gap: 0.045, max: 4, spread: 0.12, rate: f.kind === 'sonneur' ? 0.8 : 1, send: 0.3 });
      }
    },
    dispose() { for (const f of off) f(); },
  };
}
