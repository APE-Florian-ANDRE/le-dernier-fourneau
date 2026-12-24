/** Console : bus, réverbérations, atténuation de la musique, limiteur, volumes. */
import { clamp, mulberry32 } from '../../core/math';
import type { Ctx, LevelId } from '../../core/types';
import { MIX } from '../levels';
import { impulseBuffer } from './impulse';

const SMOOTH = 0.04;
/** Glisse vers une valeur sans claquement. */
export const glide = (p: AudioParam, v: number, at: number, tau = SMOOTH): void => { p.setTargetAtTime(v, at, tau); };

function softClip(): Float32Array<ArrayBuffer> {
  const c = new Float32Array(2049);
  for (let i = 0; i < c.length; i++) {
    const x = (i / 1024 - 1) * 1.5, a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.23 * Math.tanh((a - 0.75) / 0.23));
  }
  return c;
}

export class Mixer {
  readonly sfx: GainNode; readonly ui: GainNode; readonly ambience: GainNode; readonly music: GainNode;
  /** Départ de réverbération des effets, puis de la musique. */
  readonly send: GainNode; readonly musicSend: GainNode;
  private hall: GainNode; private open: GainNode; private openVerb: ConvolverNode;
  private hushMusic: GainNode; private hushAmbience: GainNode; private duckMusic: GainNode; private duckAmbience: GainNode; private musicVolume: GainNode; private master: GainNode; private gate: GainNode;
  private village: AudioBuffer; private outside: AudioBuffer;
  private duckUntil = 0; private duckDepth = 1; private inVillage = false; private inside = -1;
  private pit: AudioBuffer | null = null; private inPit = false;

  constructor(readonly ac: AudioContext, private ctx: Pick<Ctx, 'settings'>) {
    const gain = (v: number, to?: AudioNode) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const rnd = mulberry32(0x0f0e);
    this.gate = gain(1, ac.destination);
    this.master = gain(0, this.gate);
    const clip = ac.createWaveShaper(), pre = gain(1 / 1.5, clip);
    clip.curve = softClip(); clip.oversample = '2x'; clip.connect(this.master);
    const lim = ac.createDynamicsCompressor(), l = MIX.limiter;
    lim.threshold.value = l.threshold; lim.knee.value = 3; lim.ratio.value = l.ratio; lim.attack.value = l.attack; lim.release.value = l.release;
    lim.connect(pre);

    this.sfx = gain(0.8, lim);
    this.ui = gain(MIX.ui * 0.8, lim);
    this.duckAmbience = gain(1, lim);
    this.hushAmbience = gain(1, this.duckAmbience);
    this.ambience = gain(MIX.ambience, this.hushAmbience);
    this.musicVolume = gain(0, lim);
    this.duckMusic = gain(1, this.musicVolume);
    this.hushMusic = gain(1, this.duckMusic);
    this.music = gain(MIX.music, this.hushMusic);

    const hallIr = impulseBuffer('hall', ac.sampleRate, rnd);
    this.outside = impulseBuffer('outside', ac.sampleRate, rnd);
    this.village = impulseBuffer('village', ac.sampleRate, rnd);
    const verb = (b: AudioBuffer, to: AudioNode) => { const c = ac.createConvolver(); c.buffer = b; c.connect(to); return c; };
    // Coupe-bas à l'entrée : les chocs graves restent nets.
    const low = ac.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 130;
    this.send = gain(1, low);
    this.hall = gain(0, lim); this.open = gain(MIX.outside, lim);
    low.connect(verb(hallIr, this.hall));
    this.openVerb = verb(this.outside, this.open); low.connect(this.openVerb);
    const musicReturn = gain(MIX.musicVerb, this.hushMusic);
    this.musicSend = gain(1, verb(hallIr, musicReturn));
    this.applySettings();
  }
  applySettings(): void {
    const t = this.ac.currentTime, v = (x: number) => Math.pow(clamp(Number.isFinite(x) ? x : 1, 0, 1), MIX.curve);
    glide(this.master.gain, v(this.ctx.settings.volume), t);
    glide(this.ambience.gain, MIX.ambience * v(this.ctx.settings.ambience), t);
    glide(this.musicVolume.gain, v(this.ctx.settings.music), t);
  }
  /** L'arène a son propre écho, calculé la première fois qu'on y descend. */
  enter(place: LevelId): void {
    const on = place === 'arene'; if (on === this.inPit) return;
    this.inPit = on; if (on) this.pit ??= impulseBuffer('arene', this.ac.sampleRate, mulberry32(0x0a2e));
    this.openVerb.buffer = this.room();
  }
  private room(): AudioBuffer { return this.inPit && this.pit ? this.pit : this.inVillage ? this.village : this.outside; }
  /** 0 = plein air, 1 = sous la voûte. */
  setEnclosure(k: number, village: boolean): void {
    const t = this.ac.currentTime;
    if (village !== this.inVillage) {
      this.inVillage = village; this.inside = -1;
      this.openVerb.buffer = this.room();
    }
    if (Math.abs(k - this.inside) < 0.02) return;
    this.inside = k;
    glide(this.hall.gain, MIX.hall * k, t, 0.35);
    glide(this.open.gain, (village ? MIX.village : MIX.outside) * (1 - k * 0.85), t, 0.35);
  }
  /** Baisse musique et ambiance. `depth` : niveau restant (0-1) ; un creux plus profond en cours l'emporte. */
  duck(depth: number, hold: number, recover = 0.5): void {
    const t = this.ac.currentTime;
    if (t < this.duckUntil && depth >= this.duckDepth) return;
    this.duckUntil = t + hold; this.duckDepth = depth;
    for (const [p, d] of [[this.duckMusic.gain, depth], [this.duckAmbience.gain, 0.5 + depth * 0.5]] as const) {
      p.cancelScheduledValues(t); p.setTargetAtTime(d, t, 0.012); p.setTargetAtTime(1, t + hold, recover / 3);
    }
  }
  /** Le lieu et la musique s'éteignent, les effets restent. Rouvert de lui-même après `hold` secondes si rien ne vient. */
  hush(place: number, music: number, hold: number): void {
    const t = this.ac.currentTime;
    for (const [p, d] of [[this.hushAmbience.gain, place], [this.hushMusic.gain, music]] as const) { p.cancelScheduledValues(t); p.setTargetAtTime(d, t, 0.4); p.setTargetAtTime(1, t + hold, 0.8); }
  }
  /** Fin du silence. */
  lift(): void { const t = this.ac.currentTime; for (const p of [this.hushAmbience.gain, this.hushMusic.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(1, t, 0.12); } }
  /** Coupe ou rouvre la sortie (onglet masqué). */
  setOpen(on: boolean): void {
    const t = this.ac.currentTime, g = this.gate.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(on ? 1 : 0, t, on ? 0.08 : 0.012);
  }
}
