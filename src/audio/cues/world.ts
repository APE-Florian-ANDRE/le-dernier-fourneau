/** Sons du monde : impacts, projectiles, arsenal, annonces, récompenses, interface. */
import type * as THREE from 'three';
import type { FolkId, Surface } from '../../core/types';
import type { SoundName } from '../bank';
import type { Voice } from '../mix/voices';
import type { Kit } from './kit';

const MATTER: Record<Surface, { n: SoundName; steel: number }> = {
  stone: { n: 'pierre', steel: 0.32 }, metal: { n: 'fonte', steel: 0.6 }, wood: { n: 'bois', steel: 0.1 }, snow: { n: 'mou', steel: 0 }, dirt: { n: 'mou', steel: 0.06 },
};
interface Flight { object: THREE.Object3D; alive: () => boolean; voice: Voice; dist: number }
const FLIGHTS = 6;

/** Hauteur de voix de chacun. */
const TIMBRE: Readonly<Record<FolkId, number>> = { maud: 1.3, anselin: 0.86, lise: 1.42, tobin: 1.72, odile: 1.22, bremond: 0.78 };
export function worldCues(k: Kit): { update(dt: number): void; dispose(): void } {
  const { ctx, voices, mix, later } = k, { bus } = ctx, off: (() => void)[] = [];
  const flights: Flight[] = [];
  /** Zones annoncées au sol : un choc qui tombe dedans est une masse, pas une pointe. */
  const slams: { x: number; z: number; t: number }[] = [];
  let clock = 0, anvil = -1;
  const flat = (n: SoundName, gain = 1, delay = 0, rate = 1) => voices.play(n, { gain, delay, rate, prio: 3, spread: 0.02, send: 0.3 });

  off.push(bus.on('telegraph', (e) => { if (e.shape === 'circle') { if (slams.length > 7) slams.shift(); slams.push({ x: e.at.x, z: e.at.z, t: clock + e.time + 0.4 }); } }));
  off.push(bus.on('player:skill', () => { anvil = clock + 0.9; }));
  off.push(bus.on('world:clang', ({ point, surface }) => {
    const i = slams.findIndex((s) => s.t >= clock && Math.hypot(s.x - point.x, s.z - point.z) < 0.8);
    let hero = false; try { const s = ctx.stats(); hero = anvil >= clock && (s.skill ?? s.hero) === 'oric'; } catch { /* aucun héros */ }
    if (i >= 0 || hero) {
      if (i >= 0) slams.splice(i, 1); else anvil = -1;
      voices.play('masse', { at: point, prio: 4, gain: hero ? 1.25 : 1.1, reach: 4.5, send: 0.7 });
      voices.play(surface === 'snow' || surface === 'dirt' ? 'mou' : 'chute_gravats', { at: point, delay: 0.12, prio: 2 });
      mix.duck(0.35, 0.35, 0.8);
      return;
    }
    const m = MATTER[surface], near = voices.distance(point) < 3.6;
    voices.play(m.n, { at: point, prio: near ? 3 : 1, gap: 0.05, max: 4, gain: near ? 1.1 : 0.9 });
    if (near && m.steel > 0) voices.play('acier', { at: point, gain: m.steel, prio: 2, gap: 0.06 });
  }));

  // La herse : la chaîne file, puis la fonte touche le sol, ou s'arrête en haut.
  off.push(bus.on('place:gate', ({ at, shut }) => {
    voices.play('chaine', { at, rate: shut ? 0.7 : 0.85, gain: 1.4, prio: 3, send: 0.6 });
    voices.play('fonte', { at, rate: shut ? 0.55 : 0.8, gain: shut ? 1.5 : 0.8, delay: shut ? 0.35 : 0.7, prio: 3, send: 0.7 });
  }));
  // La porte de la Fosse : le loquet, puis le bois lourd sur ses pentures.
  off.push(bus.on('pit:door', ({ at }) => {
    voices.play('fonte', { at, rate: 1.5, gain: 0.5, prio: 3, send: 0.5 }); voices.play('bois', { at, rate: 0.55, gain: 1.2, delay: 0.12, prio: 3, send: 0.6 });
  }));
  // Les pièces d'une arène : un son qui prévient, un son qui conclut, tous déjà connus.
  off.push(bus.on('place:act', ({ what, at, k }) => {
    if (what === 'mur') voices.play('mou', { at, rate: k ? 0.7 : 1, gain: k ? 1.5 : 1, prio: 3 });
    else if (what === 'plancher') voices.play(k ? 'chute_gravats' : 'bois', { at, rate: k ? 0.85 : 0.6, gain: 1.5, prio: 4, send: 0.6 });
    else if (what === 'bloc') { voices.play('chute_gravats', { at, rate: k ? 0.7 : 1.15, gain: k ? 1.7 : 1.1, prio: 4, gap: 0.05, send: 0.7 }); if (k) voices.play('mou', { at, rate: 0.6, gain: 1.3, prio: 3 }); }
    else if (what === 'lampe') voices.play(k ? 'instant' : 'soufflet', { at, rate: k ? 0.7 : 0.8, gain: 1.1, prio: 3, send: 0.4 });
    else if (what === 'cloche') voices.play('cloche_choc', { at, reach: 12, rate: 1.35, gain: k ? 1.5 : 0.6, prio: 4, gap: 0, send: 1 });
    else { voices.play('chaine', { at, rate: what === 'trappe' ? 1.1 : 0.7, gain: 1.2, prio: 3, send: 0.5 }); if (k) voices.play('fonte', { at, rate: what === 'trappe' ? 0.75 : 0.55, gain: 1.4, delay: 0.12, prio: 4, send: 0.7 }); }
  }));
  off.push(bus.on('road:matter', ({ got }) => { if (got.fer) flat('fonte', 0.4, 0, 1.25); if (got.cuir) flat('mou', 0.7); if (got.resine) flat('bois', 0.5, 0.05, 1.2); }));
  off.push(bus.on('road:curio', () => flat('butin_commun', 0.5, 0.05, 1.15)));
  off.push(bus.on('curio:sold', ({ right }) => flat(right ? 'butin_rare' : 'butin_commun', 0.7)));
  off.push(bus.on('road:piece', ({ rarity }) => flat(rarity === 'rare' ? 'butin_rare' : 'butin_commun', 0.8, 0.1)));
  off.push(bus.on('gear:craft', ({ rarity }) => { flat('fonte', 0.8); flat('fonte', 0.7, 0.28, 1.06); flat(rarity === 'rare' ? 'butin_rare' : 'butin_commun', 0.8, 0.6); }));
  // Sous la pierre, un choc sourd que l'on peut situer ; le sien est net.
  // Trois coups contre le pilier, puis la même chose, plus sourd, au fond de la galerie.
  off.push(bus.on('road:tap', ({ at }) => { for (let i = 0; i < 3; i++) voices.play('pierre', { at, reach: 16, rate: 0.8, gain: 1.5, prio: 4, delay: i * 0.5, gap: 0, max: 4, spread: 0, send: 0.35 }); }));
  // La glace : un coup sec, puis l'eau dessous.
  off.push(bus.on('village:ice', ({ at, warm, open }) => { if (warm) voices.play('chuintement', { at, gain: 1.5, reach: 8, prio: 3, gap: 0, send: 0.4 }); else voices.play('pierre', { at, reach: 9, rate: open ? 1.1 : 1.5, gain: 1.3, prio: 4, gap: 0, spread: 0.05, send: 0.4 }); if (open) voices.play('grelot', { at, reach: 7, rate: 0.8, gain: 0.6, prio: 2, gap: 0, delay: 0.12, send: 0.5 }); }));
  off.push(bus.on('village:knock', ({ at, own }) => { for (let i = 0; i < 3; i++) voices.play('pierre', { at, reach: own ? 6 : 9, rate: own ? 1 : 0.55, gain: own ? 0.9 : 1.5, prio: 4, delay: i * (own ? 0.42 : 0.6), gap: 0, max: 4, spread: 0, send: own ? 0.25 : 0.8 }); }));
  off.push(bus.on('road:knock', ({ at, own }) => { voices.play('pierre', { at, reach: own ? 6 : 9, rate: own ? 1.15 : 0.62, gain: own ? 1 : 1.5, prio: 4, gap: 0, max: 4, spread: 0, send: own ? 0.3 : 0.6 }); }));
  off.push(bus.on('road:nest', () => { flat('or', 0.9); flat('butin_commun', 0.6, 0.2); }));
  off.push(bus.on('road:loot', ({ shards }) => { flat('or', 0.9); if (shards) flat('butin_commun', 0.6, 0.2); }));
  // On change de lieu sous terre : les zones annoncées au sol appartenaient à l'autre.
  off.push(bus.on('place:cross', () => { slams.length = 0; }));
  off.push(bus.on('projectile', (e) => {
    const p = e.object.position;
    if (e.kind === 'bolt') voices.play('arbalete', { at: p, prio: 3, gap: 0.04, max: 4 });
    else if (e.kind === 'javelin') voices.play('whoosh_dague', { at: p, rate: 0.75, gain: 1.3, gap: 0.05, max: 3 });
    if (flights.length >= FLIGHTS) return;
    const v = voices.play('trait', { at: p, hold: Infinity, fadeIn: 0.03, prio: e.kind === 'bolt' ? 3 : 1, gap: 0.05, rate: e.kind === 'javelin' ? 0.62 : 1, send: 0.1 });
    if (v) flights.push({ object: e.object, alive: e.alive, voice: v, dist: voices.distance(p) });
  }));

  off.push(bus.on('arsenal:fire', (e) => {
    const { id, at, duration, mode } = e;
    if (id === 'braseros') {
      voices.play('embrasement', { at, gap: 0.12, max: 3 });
      voices.play('feu', { at, hold: Math.max(0.6, duration), fadeIn: 0.25, fadeOut: 0.6, prio: 1, gap: 0.1, max: 3 });
    } else if (mode === 'aspire') { voices.play('corne', { at, prio: 3, gain: 1, rate: 0.55, rateTo: 1.5, gap: 0.5, send: 1 }); mix.duck(0.5, 0.6, 0.5); }
    else if (id === 'cor_de_brume') { voices.play('corne', { at, prio: 3, gain: 1.5, gap: 0.5, send: 0.9 }); mix.duck(0.6, 0.8, 0.8); }
    else if (id === 'chaines') voices.play('chaine', mode ? { at, gap: 0.2, max: 2, rate: 1.2, gain: 1.5 } : { at, gap: 0.2, max: 2 });
    else if (id === 'carreaux' && mode) voices.play('arbalete', { at, rate: 0.7, gain: 1.4, gap: 0, prio: 3, send: 0.6 });
    else if (id === 'arme_heros') voices.play('embrasement', { at, gain: 0.6, rate: 1.3, gap: 0.2 });
  }));
  off.push(bus.on('pickup', ({ what }) => {
    if (what === 'xp') voices.play('braise', { gap: 0.07, spread: 0.02, prio: 1, max: 4, rate: [1, 1.1225, 1.3348, 1.4983][Math.floor(voices.range(0, 4))]! });
    else { flat('butin_commun', 0.7); flat('expire', 0.8, 0.1); }
  }));

  off.push(bus.on('night:start', () => { voices.play('cloche', { gain: 0.35, rate: 0.9, cut: 900, prio: 3, send: 1 }); }));
  off.push(bus.on('wave:warn', ({ from }) => {
    const p = from[0];
    // La cloche d'en bas répond toujours du côté d'où ils viennent.
    voices.play('cloche', { ...(p ? { at: p } : null), reach: 13, gain: 1, rate: 0.95, cut: 5000, prio: 4, send: 1 });
    if (from[1]) voices.play('corne', { at: from[1], reach: 12, gain: 1, rate: 0.72, delay: 0.9, prio: 3, send: 0.9 });
  }));
  // La montagne retient son souffle, la cloche tombe dans le silence, la vague le brise.
  off.push(bus.on('wave:hush', ({ time, boss }) => { mix.hush(boss ? 0 : 0.1, boss ? 0 : 0.3, time + 6); }));
  for (const e of ['wave:start', 'boss:start', 'night:start', 'night:dawn', 'player:death'] as const) off.push(bus.on(e, () => { mix.lift(); }));
  off.push(bus.on('wave:start', () => { flat('corne', 0.7, 0, 0.8); mix.duck(0.6, 0.5, 0.8); }));
  off.push(bus.on('wave:end', () => { flat('butin_commun', 0.7, 0.2, 0.75); }));
  off.push(bus.on('boss:start', ({ foe }) => {
    if (foe.kind === 'fondeuse') { voices.play('embrasement', { at: foe.position, reach: 10, gain: 1.4, rate: 0.7, prio: 4, gap: 0, send: 0.8 }); flat('masse', 0.7, 0.05, 0.7); mix.duck(0.15, 1.6, 2); return; }
    voices.play('cloche', { at: foe.position, reach: 10, gain: 1.3, rate: 0.84, prio: 4, gap: 0, send: 1 }); flat('masse', 0.7, 0.05, 0.7);
    mix.duck(0.15, 1.6, 2);
  }));
  off.push(bus.on('boss:phase', ({ foe, phase }) => {
    voices.play('rugissement', { at: foe.position, rate: 0.62, gain: 1.5, prio: 4, gap: 0, send: 0.7 });
    voices.play('embrasement', { at: foe.position, rate: phase > 1 ? 0.8 : 0.95, gain: 1.4, prio: 4, delay: 0.1 });
    mix.duck(0.3, 0.8, 1.2);
  }));
  off.push(bus.on('boss:open', ({ foe, why }) => {
    if (why === 'miss') { voices.play('chaine', { at: foe.position, rate: 0.7, gain: 1.4, prio: 3 }); return; }
    if (foe.kind === 'fondeuse') { voices.play('fonte', { at: foe.position, rate: 0.7, gain: 1.6, prio: 4, gap: 0, send: 0.6 }); if (why === 'ladle') { voices.play('embrasement', { at: foe.position, rate: 1.2, gain: 1, prio: 4, delay: 0.1 }); mix.duck(0.3, 0.5, 0.9); } return; }
    voices.play('cloche_choc', { at: foe.position, rate: why === 'bell' ? 0.7 : 0.9, gain: 1.4, prio: 4, gap: 0, send: 0.8 });
    if (why === 'bell') { voices.play('fonte', { at: foe.position, rate: 0.6, gain: 1.6, prio: 4 }); mix.duck(0.3, 0.5, 0.9); }
  }));
  // La fonte tombe en grésillant ; puisée, c'est le feu qui se plaint.
  off.push(bus.on('melt:pool', ({ at }) => { voices.play('embrasement', { at, rate: 1.25, gain: 0.9, prio: 3, gap: 0.08, max: 3, send: 0.4 }); voices.play('expire', { at, rate: 1.4, gain: 0.7, prio: 2, delay: 0.12, gap: 0.08, max: 3 }); }));
  // Un coup très loin dessous : on le sent plus qu'on ne l'entend.
  off.push(bus.on('night:hark', ({ at }) => { voices.play('cloche', { at, reach: 30, rate: 0.42, gain: 0.9, cut: 420, prio: 4, gap: 0, spread: 0.01, send: 1 }); voices.play('masse', { at, reach: 30, rate: 0.5, gain: 0.7, cut: 300, prio: 3, gap: 0, delay: 0.05, send: 1 }); }));
  off.push(bus.on('night:peal', ({ at, split }) => { voices.play('cloche', { at, reach: 16, rate: split ? 0.78 : 1.3, gain: 1.2, prio: 4, gap: 0, send: 0.8 }); if (split) voices.play('cloche_choc', { at, rate: 0.7, gain: 1.2, prio: 4, gap: 0, send: 0.6 }); }));
  off.push(bus.on('night:trip', ({ at }) => { voices.play('bourrade', { at, rate: 1.35, gain: 0.6, prio: 2, gap: 0.1 }); }));
  off.push(bus.on('night:lamp', ({ at }) => { voices.play('embrasement', { at, reach: 10, rate: 1.1, gain: 1.6, prio: 4, gap: 0, send: 0.6 }); voices.play('soufflet', { at, rate: 1.2, gain: 1.1, prio: 4, gap: 0, send: 0.5 }); }));
  off.push(bus.on('fire:drawn', ({ at }) => { voices.play('soufflet', { at, rate: 0.8, gain: 1.5, prio: 4, gap: 0, send: 0.5 }); }));
  // Le genou frappe la pierre et la cloche bourdonne ; appelé, il donne trois coups lents.
  off.push(bus.on('night:kneel', ({ foe, state }) => {
    if (state === 'offre') { voices.play('masse', { at: foe.position, rate: 0.7, gain: 1, prio: 4, delay: 0.55, gap: 0, send: 0.7 }); voices.play('cloche_choc', { at: foe.position, rate: 0.5, gain: 1.2, prio: 4, delay: 0.6, gap: 0, send: 1 }); mix.duck(0.12, 2.4, 3); }
    else if (state === 'appel') for (let i = 0; i < 3; i++) voices.play('cloche', { at: foe.position, reach: 14, rate: 0.8, gain: 1.3 - i * 0.25, prio: 4, delay: 0.15 + i * 1.1, gap: 0, send: 1 });
  }));
  off.push(bus.on('boss:fall', ({ foe }) => { voices.play('masse', { at: foe.position, rate: 0.85, gain: 1.1, prio: 4, gap: 0, send: 0.6 }); }));
  off.push(bus.on('night:dawn', () => { flat('niveau', 0.6, 0.6, 0.5); }));
  off.push(bus.on('fire:heat', ({ turn }) => { if (turn === 'mort') flat('expire', 1, 0, 0.7); else if (turn === 'repris') flat('braise', 1, 0, 0.8); }));
  off.push(bus.on('night:won', () => { flat('butin_precieux', 0.8, 0.1, 0.75); }));
  off.push(bus.on('level:up', () => { flat('niveau'); mix.duck(0.45, 0.9, 1); }));
  off.push(bus.on('unique:forged', () => { flat('unique'); mix.duck(0.12, 2.4, 2); }));

  off.push(bus.on('elite:spawn', ({ foe }) => { voices.play('cloche_choc', { at: foe.position, reach: 7, rate: 0.62, gain: 0.9, prio: 3, gap: 1.5, send: 0.8 }); }));
  off.push(bus.on('elite:burst', ({ at }) => {
    voices.play('embrasement', { at, rate: 0.8, gain: 1.5, prio: 4, reach: 4, send: 0.6 });
    voices.play('masse', { at, rate: 1.15, gain: 0.6, prio: 3, reach: 4 }); mix.duck(0.55, 0.25, 0.6);
  }));
  off.push(bus.on('quest:accepted', () => { flat('plume'); }));
  // Les Sourds tombent par grappes : un seul rappel discret toutes les quatre secondes.
  off.push(bus.on('quest:progress', ({ ready }) => { if (ready) { flat('plume', 0.8, 0, 1.1); flat('butin_rare', 0.6, 0.35); } else voices.play('plume', { gain: 0.4, rate: 1.25, gap: 4, prio: 1 }); }));
  off.push(bus.on('quest:surprise', ({ state }) => { if (state === 'offre') flat('plume', 0.7, 0, 0.9); else if (state === 'tenue') flat('butin_rare', 0.7, 0.1); }));
  off.push(bus.on('art:open', () => { flat('plume', 0.7); flat('butin_rare', 0.6, 0.3); }));
  off.push(bus.on('feat:news', ({ done }) => { flat('plume', done ? 0.8 : 0.4, 0, done ? 1.1 : 0.8); if (done) flat('butin_rare', 0.6, 0.35); }));
  off.push(bus.on('quest:claimed', () => { flat('butin_rare', 0.9); flat('or', 0.7, 0.5); }));
  off.push(bus.on('gear:equip', ({ on }) => { flat('sangle', on ? 1 : 0.75, 0, on ? 1 : 0.82); }));
  off.push(bus.on('gear:improve', ({ level }) => {
    const r = 1 + Math.min(5, level) * 0.04;
    flat('marteau_enclume', 1, 0, r); flat('marteau_enclume', 0.8, 0.26, r * 1.06); flat('butin_commun', 0.8, 0.5, r);
  }));

  const ui = (n: SoundName, gain = 1, rate = 1) => voices.play(n, { bus: 'ui', gain, rate, gap: 0.045, spread: 0.03, prio: 3 });
  off.push(bus.on('ui:click', () => { ui('ui_clic'); }));
  off.push(bus.on('ui:hover', () => { ui('ui_survol'); }));
  let crackle = 0;
  off.push(bus.on('village:fire', ({ at, heat, wet }) => {
    if (wet) { voices.play('chuintement', { at, gain: 1.5, reach: 8, prio: 3, gap: 0, send: 0.4 }); return; }
    // Le feu s'entend de loin : c'est lui qui dit où courir.
    if (heat > 0 && crackle++ % 3 === 0) voices.play('embrasement', { at, reach: 12, gain: 0.5 + heat * 0.6, rate: 0.75, gap: 0.3, max: 2, prio: 2, spread: 0.08 });
  }));
  off.push(bus.on('interact:near', (e) => { if (e) ui('ui_survol', 1.4, 0.8); }));
  off.push(bus.on('village:act', ({ what }) => {
    switch (what) {
      case 'well': flat('cliquet', 0.8, 0, 0.8); flat('cliquet', 0.7, 0.28, 0.9); flat('caisse', 0.5, 0.6, 0.7); flat('expire', 0.5, 1.5, 1.1); break;
      case 'hearth': flat('soufflet', 0.8); flat('embrasement', 0.35, 0.35, 1.2); break;
      case 'knock': for (let i = 0; i < 3; i++) flat('bois', 0.8, i * 0.2, 0.85); break;
      case 'marble': flat('grelot', 0.8, 0, 1.4); break;
      case 'board': flat('bois', 0.6, 0, 1.4); break;
      case 'pebble': flat('bois', 0.5, 0, 1.9); break;
      case 'sit': flat('bois', 0.35, 0.15, 0.6); break;
      case 'ring': flat('marteau_enclume', 0.9, 0.16, 1.2); flat('grelot', 0.45, 0.18, 0.5); break;
      case 'pat': flat('grelot', 0.4, 0.25, 0.8); flat('flaire', 0.6, 0.5, 1.5); break;
      case 'gift': flat('or', 0.8, 0.9); break;
    }
  }));
  // Bribes de voix sans paroles : on reconnaît chacun à son timbre, jamais à ses mots.
  off.push(bus.on('village:life', ({ what, who, at }) => {
    if (what === 'chien') { voices.play('chien', { at: { x: at.x, y: at.y + 0.6, z: at.z }, bus: 'ambience', reach: 7, prio: 1, max: 1, gap: 0.8, spread: 0.04, send: 0.4, gain: 1.3 }); return; }
    if (what === 'gratte') { voices.play('griffes', { at: { x: at.x, y: at.y + 0.1, z: at.z }, bus: 'ambience', reach: 5, prio: 0, max: 2, gap: 0.1, spread: 0.12, rate: 1.5 }); return; }
    voices.play(what, { at: { x: at.x, y: at.y + (what === 'envol' || what === 'corbeau' ? 0.4 : 1.5), z: at.z }, bus: 'ambience', reach: what === 'corbeau' ? 9 : what === 'envol' ? 6 : 4, prio: 0, max: 2, gap: 0.4, spread: 0.03, send: 0.5, rate: who ? TIMBRE[who] : 1 });
  }));
  off.push(bus.on('anvil:quench', ({ hot }) => { if (hot) flat('embrasement', 0.8, 0.1, 0.6); else flat('chuintement', 1.1, 0.1, 2.2); }));
  off.push(bus.on('anvil:strike', ({ good }) => { flat('marteau_enclume', good ? 1.1 : 0.7, 0.16, good ? 1 : 0.78); }));
  off.push(bus.on('interact:use', () => { ui('ui_clic', 1, 0.8); }));
  off.push(bus.on('gold:spent', () => { flat('or'); }));
  off.push(bus.on('chest:open', ({ rarity }) => {
    flat('coffre'); mix.duck(0.4, 1.4, 1.2);
    flat(/^pr[ée]cieux$/i.test(rarity) ? 'butin_precieux' : /^rare$/i.test(rarity) ? 'butin_rare' : 'butin_commun', 1, 0.62);
    flat('or', 0.7, 0.9);
  }));

  return {
    update(dt) {
      clock += dt;
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]!, v = f.voice;
        if (v.done || !f.alive()) { voices.stop(v, 0.05); flights[i] = flights[flights.length - 1]!; flights.pop(); continue; }
        const p = f.object.position, d = voices.distance(p), t = mix.ac.currentTime;
        if (v.panner) { v.panner.positionX.setTargetAtTime(p.x, t, 0.012); v.panner.positionY.setTargetAtTime(p.y, t, 0.012); v.panner.positionZ.setTargetAtTime(p.z, t, 0.012); }
        // Effet Doppler : le trait siffle plus haut en approchant, retombe en passant.
        if (dt > 0) v.src.playbackRate.setTargetAtTime(v.rate * Math.min(1.5, Math.max(0.68, 343 / (343 + (d - f.dist) / dt * 3))), t, 0.02);
        f.dist = d;
      }
    },
    dispose() { for (const f of off) f(); for (const f of flights) voices.stop(f.voice); flights.length = 0; later.clear(); },
  };
}
