/** Ambiances continues : vent, grondement de la forge, foyer, soufflets et marteau lointain. */
import { damp } from '../core/math';
import type { Level } from '../core/types';
import { WEATHER, type WeatherId } from '../core/weather';
import type { Bank, SoundName } from './bank';
import { glide, type Mixer } from './mix/mixer';
import type { Voices } from './mix/voices';
import { PlaceSounds } from './place';

interface Layer { src: AudioBufferSourceNode; tone: BiquadFilterNode; gain: GainNode }
/** Niveaux par lieu. */
const HEIGHTS = { wind: 0.5, windTone: 620, whistle: 0.1, rumble: 0.55, fire: 0.16 };
const PLACE = {
  forge: HEIGHTS, neige: HEIGHTS, sape: HEIGHTS, fonte: HEIGHTS, cloche: HEIGHTS,
  chemin: { wind: 0.34, windTone: 520, whistle: 0.06, rumble: 0.12, fire: 0 },
  village: { wind: 0.17, windTone: 420, whistle: 0.02, rumble: 0, fire: 0.05 },
  arene: { wind: 0.2, windTone: 380, whistle: 0.03, rumble: 0.9, fire: 0.13 },
  none: { wind: 0.2, windTone: 380, whistle: 0.02, rumble: 0.12, fire: 0 },
};

/** Le marteau vient d'un peu plus loin que l'enclume, et il faut quelqu'un à côté pour frapper. */
const FAR = 1.35, BESIDE = 5;
/** Heures où l'on forge au village. */
const WORK = [7, 19] as const;
/** Le foyer de la place s'entend jusqu'à cette distance. */
const HEARTH = 13;

export class Ambience {
  private wind: Layer | null = null; private whistle: Layer | null = null; private rumble: Layer | null = null; private fire: Layer | null = null;
  private gust = 0.4; private gustTo = 0.5; private gustIn = 0; private tick = 0; private bellows = 3; private hammer = 5; private strokes = 0;
  private forge = { x: 0, y: 2, z: -22 }; private anvil = { x: 30, y: 1, z: -12 }; private level: Level | null = null;

  private smith: { x: number; y: number; z: number } | null = null; private hearth: { x: number; y: number; z: number } | null = null; private readonly place: PlaceSounds;
  constructor(private mix: Mixer, private bank: Bank, private voices: Voices) { this.place = new PlaceSounds(voices); }
  /** Une rafale que l'on voit s'entend au même moment. */
  blow(time: number): void { this.gustTo = 1; this.gustIn = time * 0.75; }
  private layer(n: SoundName, type: BiquadFilterType, f: number, q: number, rate = 1): Layer | null {
    const b = this.bank.variant(n, 0), z = this.bank.loop(n);
    if (!b || !z) return null;
    const ac = this.mix.ac, src = ac.createBufferSource(), tone = ac.createBiquadFilter(), gain = ac.createGain();
    src.buffer = b; src.loop = true; src.loopStart = z[0]; src.loopEnd = z[1]; src.playbackRate.value = rate;
    tone.type = type; tone.frequency.value = f; tone.Q.value = q; gain.gain.value = 0;
    src.connect(tone).connect(gain).connect(this.mix.ambience);
    src.start(ac.currentTime, z[0]);
    return { src, tone, gain };
  }
  private enter(level: Level): void {
    this.level = level; this.bellows = 2.5; this.hammer = 4;
    this.mix.enter(level.id); if (level.id === 'arene') { this.anvil.x = -46; this.anvil.y = 3; this.anvil.z = 30; }
    const g = level.gates.galerie?.[0];
    if (level.id === 'forge' && g) { this.forge.x = g.x; this.forge.y = g.y + 2; this.forge.z = g.z; }
    // Le marteau du village sonne derrière la forge, et seulement quand Maud y est.
    this.smith = level.interactables.find((i) => i.id === 'maud')?.position ?? null; const m = level.interactables.find((i) => i.id === 'enclume');
    this.hearth = level.interactables.find((i) => i.id === 'foyer')?.position ?? null;
    if (m) { this.anvil.x = m.position.x * FAR; this.anvil.y = m.position.y + 1; this.anvil.z = m.position.z * FAR; }
  }
  update(dt: number, level: Level | null, inside: number, dawn: boolean, hour: number, busy: boolean, weather: WeatherId): void {
    const air = WEATHER[level?.id === 'arene' ? 'calme' : weather];
    if (level && level !== this.level) this.enter(level);
    this.wind ??= this.layer('vent', 'lowpass', 500, 0.6);
    this.whistle ??= this.layer('vent', 'bandpass', 900, 14, 1.13);
    this.rumble ??= this.layer('grondement', 'lowpass', 240, 0.5);
    this.fire ??= this.layer('feu', 'lowpass', 5000, 0.5);
    // Rafales : cible nouvelle toutes les 2 à 7 secondes.
    this.gustIn -= dt;
    if (this.gustIn <= 0) { this.gustIn = this.voices.range(2, 7); this.gustTo = this.voices.chance(0.3) ? this.voices.range(0.7, 1) : this.voices.range(0.15, 0.6); }
    this.gust = damp(this.gust, this.gustTo, 0.7, dt);
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.12;
      const t = this.mix.ac.currentTime, p = PLACE[level?.id ?? 'none'], out = 1 - inside, g = this.gust, calm = dawn ? 0.5 : 1;
      if (this.wind) { glide(this.wind.gain.gain, p.wind * calm * air.wind * (0.35 + g) * (0.25 + 0.75 * out), t, 0.25); glide(this.wind.tone.frequency, p.windTone * air.tone * (0.5 + g * 1.6) * (0.35 + 0.65 * out), t, 0.25); }
      if (this.whistle) { glide(this.whistle.gain.gain, p.whistle * calm * air.whistle * g * g * 6 * out, t, 0.3); glide(this.whistle.tone.frequency, 520 + g * 620, t, 0.4); }
      if (this.rumble) glide(this.rumble.gain.gain, p.rumble * (0.3 + 0.7 * inside), t, 0.4);
      if (this.fire) glide(this.fire.gain.gain, p.fire * (level?.id === 'forge' ? inside : 1) + (this.hearth ? 0.3 * Math.max(0, 1 - this.voices.distance(this.hearth) / HEARTH) ** 2 : 0), t, 0.4);
    }
    if (!level) return;
    this.place.update(dt, level, hour, inside, busy, air);
    if (level.id === 'forge') {
      this.bellows -= dt;
      if (this.bellows <= 0) { this.bellows = this.voices.range(5.4, 6.4); this.voices.play('soufflet', { at: this.forge, bus: 'ambience', reach: 6, gain: 1.3, prio: 1, gap: 2, spread: 0.04, send: 0.8 }); }
    } else if (level.id === 'arene' || level.id === 'village' && (this.strokes > 0 || (hour >= WORK[0] && hour <= WORK[1] && (!this.smith || Math.hypot(this.smith.x - this.anvil.x / FAR, this.smith.z - this.anvil.z / FAR) < BESIDE)))) {
      this.hammer -= dt;
      if (this.hammer <= 0) {
        // Une série de coups réguliers, puis le forgeron remet la pièce au feu.
        if (this.strokes <= 0) this.strokes = Math.floor(this.voices.range(5, 12));
        this.voices.play('marteau_enclume', { at: this.anvil, bus: 'ambience', reach: 7, gain: this.voices.range(0.8, 1.2), prio: 1, spread: 0.015, cut: 5200, send: 0.7 });
        this.hammer = --this.strokes <= 0 ? this.voices.range(9, 20) : this.voices.chance(0.2) ? 0.36 : 0.72;
      }
    }
  }
}
