/** Ordonnanceur : prépare les notes un peu en avance sur l'horloge audio et change de climat sur la barre de mesure. */
import { clamp, damp, mulberry32 } from '../../core/math';
import type { Bank, SoundName } from '../bank';
import { glide, type Mixer } from '../mix/mixer';
import { BAR_NOTES, BOW_NOTES, CHANT_NOTE, hz } from '../sfx/tones';
import { isUrgent, MOODS, type Mood, type Playing } from './moods';
import { Score, type Note, type Part } from './score';

/** Anticipation et période de l'horloge, en secondes. */
const AHEAD = 0.32, PERIOD = 0.07;
const PARTS: readonly Part[] = ['pad', 'lead', 'bars', 'drums', 'chant'];
const SEND: Record<Part, number> = { pad: 0.35, lead: 0.5, bars: 0.6, drums: 0.22, chant: 0.8 };

const nearest = (list: readonly number[], midi: number): number => {
  let b = 0; for (let i = 1; i < list.length; i++) if (Math.abs(list[i]! - midi) < Math.abs(list[b]! - midi)) b = i; return b;
};

export class Conductor {
  private wanted: Mood = 'silence'; private now: Mood = 'silence';
  private bus = {} as Record<Part, GainNode>;
  private drone: { gain: GainNode; tone: BiquadFilterNode } | null = null;
  private score: Score; private rnd = mulberry32((Date.now() ^ 0x31f7) >>> 0);
  private barAt = 0; private barLen = 1; private step = 0; private notes: Note[] = []; private cursor = 0; private swept = false;
  private heat = 0; private heatTo = 0;

  constructor(private mix: Mixer, private bank: Bank) {
    this.score = new Score(this.rnd);
    const ac = mix.ac;
    for (const p of PARTS) {
      const g = ac.createGain(), s = ac.createGain();
      g.gain.value = 0; s.gain.value = SEND[p]; g.connect(mix.music); g.connect(s).connect(mix.musicSend); this.bus[p] = g;
    }
    window.setInterval(() => this.pump(), PERIOD * 1000);
  }
  /** Nuits tenues : ce que le village a retrouvé de sa musique. */
  private nights = 0;
  setMood(m: Mood, nights = this.nights): void { this.nights = nights; if (m !== this.wanted) { this.wanted = m; this.swept = false; } }
  /** Pression du combat, de 0 à 1. */
  setHeat(k: number, dt: number): void { this.heatTo = clamp(k, 0, 1); this.heat = damp(this.heat, this.heatTo, this.heatTo > this.heat ? 0.8 : 0.25, dt); }

  private pump(): void {
    const ac = this.mix.ac, t = ac.currentTime;
    if (ac.state !== 'running') return;
    this.startDrone();
    if (this.now === 'silence') {
      if (this.wanted === 'silence') return;
      this.enter(t + 0.12);
    }
    // Après un blocage long, on reprend proprement au lieu de rattraper les notes perdues.
    if (this.barAt + this.barLen < t - 0.25) this.barAt = t + 0.05 - this.barLen;
    // Montée de fer raclé qui aboutit pile sur la mesure du nouveau climat.
    const end = this.barAt + this.barLen;
    if (!this.swept && this.wanted !== this.now && isUrgent(this.wanted) && end - t > 0.35) { this.swept = true; this.sweep(t + 0.03, end); }
    for (;;) {
      while (this.cursor < this.notes.length) {
        const n = this.notes[this.cursor]!, at = this.barAt + n.step * this.step;
        if (at > t + AHEAD) return;
        this.cursor++;
        if (at > t - 0.03) this.sound(n, Math.max(t, at));
      }
      const next = this.barAt + this.barLen;
      if (next > t + AHEAD) return;
      if (this.wanted !== this.now) {
        if (this.wanted === 'silence') { this.now = 'silence'; this.notes = []; this.cursor = 0; this.levels(next, 0.5); return; }
        this.enter(next);
      } else this.write(next);
    }
  }
  private enter(at: number): void {
    const from = this.now;
    this.now = this.wanted; this.score.reset();
    if (isUrgent(this.now)) this.heat = Math.max(this.heat, 0.4);
    this.write(at);
    this.levels(at, from === 'silence' ? 0.5 : isUrgent(this.now) ? 0.06 : 0.9);
  }
  private write(at: number): void {
    const mood = this.now as Playing, spec = MOODS[mood];
    this.step = 60 / spec.bpm / 4; this.barAt = at; this.barLen = this.step * spec.steps;
    this.notes = this.score.next(mood, this.heat, this.nights).sort((a, b) => a.step - b.step);
    this.cursor = 0;
  }
  private levels(at: number, tau: number): void {
    const s = this.now === 'silence' ? null : MOODS[this.now];
    // Une consigne encore à venir (silence demandé puis annulé) ne doit pas écraser celle-ci.
    for (const p of PARTS) { this.bus[p].gain.cancelScheduledValues(at); glide(this.bus[p].gain, s ? s[p] : 0, at, tau); }
    if (this.drone) { this.drone.gain.gain.cancelScheduledValues(at); glide(this.drone.gain.gain, s ? s.drone : 0, at, Math.max(0.3, tau)); glide(this.drone.tone.frequency, s ? s.dark : 300, at, 0.8); }
  }
  /** Le bourdon ne s'arrête jamais : seul son niveau change. */
  private startDrone(): void {
    if (this.drone) return;
    const b = this.bank.variant('bourdon', 0), z = this.bank.loop('bourdon');
    if (!b || !z) return;
    const ac = this.mix.ac, src = ac.createBufferSource(), tone = ac.createBiquadFilter(), gain = ac.createGain();
    src.buffer = b; src.loop = true; src.loopStart = z[0]; src.loopEnd = z[1];
    tone.type = 'lowpass'; tone.frequency.value = 400; gain.gain.value = 0;
    src.connect(tone).connect(gain).connect(this.mix.music); src.start(0, z[0]);
    this.drone = { gain, tone };
    if (this.now !== 'silence') { glide(gain.gain, MOODS[this.now].drone, ac.currentTime, 1.2); glide(tone.frequency, MOODS[this.now].dark, ac.currentTime, 1); }
  }
  private sweep(from: number, to: number): void {
    const b = this.bank.variant('raclement', 0);
    if (!b) return;
    const len = Math.min(b.duration, to - from), ac = this.mix.ac, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = b; g.gain.setValueAtTime(0, to - len); g.gain.linearRampToValueAtTime(0.4, to - len * 0.3);
    src.connect(g).connect(this.mix.music); src.start(to - len, b.duration - len);
    src.onended = () => { src.disconnect(); g.disconnect(); };
  }
  private sound(n: Note, at: number): void {
    let name: SoundName, v = 0, rate = 1, base = 0;
    if (n.part === 'drums') name = n.drum!;
    else if (n.part === 'bars') { name = 'lame'; v = nearest(BAR_NOTES, n.midi); base = BAR_NOTES[v]!; }
    else if (n.part === 'chant') { name = 'chant'; base = CHANT_NOTE; }
    else { name = 'archet'; v = nearest(BOW_NOTES, n.midi); base = BOW_NOTES[v]!; }
    const b = n.part === 'drums' ? this.bank.take(name) : this.bank.variant(name, v);
    if (!b) return;
    rate = base ? hz(n.midi) / hz(base) : 0.97 + this.rnd() * 0.06;
    const ac = this.mix.ac, src = ac.createBufferSource(), g = ac.createGain(), pan = ac.createStereoPanner(), tone = ac.createBiquadFilter();
    const human = at + (n.part === 'drums' ? this.rnd() * 0.006 : this.rnd() * 0.014), dur = n.dur * this.step, loop = this.bank.loop(name);
    src.buffer = b; src.playbackRate.value = rate; pan.pan.value = n.pan;
    // L'archet appuyé brille davantage : la nuance change le timbre, pas seulement le niveau.
    tone.type = 'lowpass'; tone.frequency.value = n.part === 'drums' ? 16000 : 900 + n.vel * n.vel * 7000;
    src.connect(tone).connect(g).connect(pan).connect(this.bus[n.part]);
    if (loop) {
      const long = dur > 0.5, up = n.part === 'chant' ? 0.35 : long ? Math.min(0.35, dur * 0.25) : 0.012, down = long ? 0.45 : 0.09;
      src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[1];
      g.gain.setValueAtTime(0, human); g.gain.linearRampToValueAtTime(n.vel, human + up);
      if (long) g.gain.linearRampToValueAtTime(n.vel * 0.8, human + Math.max(up + 0.01, dur));
      else g.gain.setValueAtTime(n.vel, human + Math.max(up, dur * 0.7));
      g.gain.setTargetAtTime(0, human + Math.max(up + 0.01, dur), down / 3);
      src.start(human); src.stop(human + Math.max(up, dur) + down * 2);
    } else { g.gain.value = n.vel; src.start(human); }
    src.onended = () => { src.disconnect(); tone.disconnect(); g.disconnect(); pan.disconnect(); };
  }
}
