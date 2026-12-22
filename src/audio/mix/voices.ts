/** Voix d'effets : lecture, spatialisation, plafond avec priorité. Chaque voix débranche ses nœuds en finissant. */
import type * as THREE from 'three';
import { clamp, mulberry32 } from '../../core/math';
import type { Bank, SoundName } from '../bank';
import { levelOf, VOICES } from '../levels';
import type { Mixer } from './mixer';

export interface PlayOptions {
  gain?: number; rate?: number;
  /** Écart de hauteur aléatoire (± fraction). */
  spread?: number;
  /** Position dans le monde ; sans elle, le son est dans la tête du héros. */
  at?: { x: number; y: number; z: number };
  /** Distance où le niveau commence à baisser : grande pour ce qui doit porter loin. */
  reach?: number;
  pan?: number; panTo?: number; rateTo?: number;
  delay?: number; send?: number;
  /** 0 décor, 1 mineur, 2 normal, 3 important, 4 vital. */
  prio?: number;
  /** Coupe-haut en Hz. */
  cut?: number;
  /** Délai minimal entre deux lectures du même son, et nombre simultané. */
  gap?: number; max?: number;
  /** Boucle pendant ce nombre de secondes (Infinity : jusqu'à stop). */
  hold?: number; fadeIn?: number; fadeOut?: number;
  bus?: 'sfx' | 'ui' | 'ambience';
}
export interface Voice {
  name: SoundName; prio: number; end: number; level: number; done: boolean; hrtf: boolean; rate: number;
  src: AudioBufferSourceNode; gain: GainNode; tone: BiquadFilterNode; panner: PannerNode | null; nodes: AudioNode[];
}

export class Voices {
  readonly active: Voice[] = [];
  /** Oreille du joueur, tenue à jour par l'index. */
  readonly ear = { x: 0, y: 0, z: 0 };
  /** Vrai si un mur sépare l'oreille du point. */
  occluded: (p: { x: number; y: number; z: number }) => boolean = () => false;
  private lastAt = new Map<SoundName, number>();
  readonly rnd = mulberry32((Date.now() ^ 0x77e1) >>> 0);

  constructor(private mix: Mixer, private bank: Bank) {}
  chance(p: number): boolean { return this.rnd() < p; }
  range(a: number, b: number): number { return a + (b - a) * this.rnd(); }
  distance(p: { x: number; y: number; z: number }): number { return Math.hypot(p.x - this.ear.x, p.y - this.ear.y, p.z - this.ear.z); }

  play(name: SoundName, o: PlayOptions = {}): Voice | null {
    const ac = this.mix.ac;
    if (ac.state !== 'running') return null;
    const now = ac.currentTime, prio = o.prio ?? 2, t = now + (o.delay ?? 0);
    if (Math.abs(t - (this.lastAt.get(name) ?? -9)) < (o.gap ?? 0.03)) return null;
    const dist = o.at ? this.distance(o.at) : 0;
    if (dist > VOICES.cull && prio < 3) return null;
    if (o.max !== undefined && this.count(name) >= o.max) return null;
    const level = levelOf(name) * (o.gain ?? 1) * this.range(0.88, 1.06);
    if (!this.room(prio, level / (1 + dist * 0.3))) return null;
    const buffer = this.bank.take(name);
    if (!buffer) return null;
    this.lastAt.set(name, t);

    const src = ac.createBufferSource(), tone = ac.createBiquadFilter(), gain = ac.createGain();
    const spread = o.spread ?? 0.06, rate = (o.rate ?? 1) * (1 + (this.rnd() * 2 - 1) * spread);
    src.buffer = buffer; src.playbackRate.value = rate;
    const loop = o.hold !== undefined ? this.bank.loop(name) : null;
    let dur = buffer.duration / Math.min(rate, o.rateTo ? o.rateTo * rate : rate);
    if (loop) { src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[1]; dur = o.hold!; }
    if (o.rateTo) { src.playbackRate.setValueAtTime(rate, t); src.playbackRate.linearRampToValueAtTime(rate * o.rateTo, t + dur * 0.9); }

    // Air et murs mangent l'aigu ; une légère variation de timbre évite l'effet de répétition.
    const wall = o.at !== undefined && dist > 1.5 && this.occluded(o.at);
    tone.type = 'lowpass'; tone.Q.value = 0.5;
    tone.frequency.value = clamp((o.cut ?? 19000) * Math.exp(-dist / 26) * this.range(0.78, 1) * (wall ? 0.32 : 1), 220, 19000);
    const g = level * (wall ? 0.7 : 1);
    if (o.fadeIn) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(g, t + o.fadeIn); } else gain.gain.value = g;

    src.connect(tone).connect(gain);
    const nodes: AudioNode[] = [src, tone, gain], bus = this.mix[o.bus ?? 'sfx'];
    let panner: PannerNode | null = null, hrtf = false;
    if (o.at) {
      panner = ac.createPanner();
      hrtf = prio >= 2 && dist < 22 && this.hrtfCount() < VOICES.hrtf;
      panner.panningModel = hrtf ? 'HRTF' : 'equalpower';
      panner.distanceModel = 'inverse'; panner.refDistance = o.reach ?? VOICES.refDistance; panner.rolloffFactor = VOICES.rolloff; panner.maxDistance = VOICES.maxDistance;
      panner.positionX.value = o.at.x; panner.positionY.value = o.at.y; panner.positionZ.value = o.at.z;
      gain.connect(panner).connect(bus); nodes.push(panner);
    } else if (o.pan || o.panTo) {
      const p = ac.createStereoPanner(); p.pan.setValueAtTime(o.pan ?? 0, t);
      if (o.panTo !== undefined) p.pan.linearRampToValueAtTime(o.panTo, t + dur * 0.85);
      gain.connect(p).connect(bus); nodes.push(p);
    } else gain.connect(bus);
    // Le départ de réverbération baisse moins vite que le son direct : la distance s'entend.
    const send = (o.send ?? (o.at ? 0.45 : 0.18)) / (1 + dist / 14);
    if (send > 0.01 && o.bus !== 'ui') { const s = ac.createGain(); s.gain.value = send; gain.connect(s).connect(this.mix.send); nodes.push(s); }

    const v: Voice = { name, prio, end: t + dur, level: level / (1 + dist * 0.3), done: false, hrtf, rate, src, gain, tone, panner, nodes };
    src.onended = () => this.release(v);
    src.start(t);
    if (loop && Number.isFinite(dur)) {
      const f = o.fadeOut ?? 0.3;
      gain.gain.setValueAtTime(g, t + Math.max(o.fadeIn ?? 0, dur - f)); gain.gain.linearRampToValueAtTime(0, t + dur); src.stop(t + dur + 0.02);
    }
    this.active.push(v);
    return v;
  }
  stop(v: Voice, fade = 0.03): void {
    if (v.done) return;
    v.done = true;
    const t = this.mix.ac.currentTime;
    v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, fade / 3);
    v.src.stop(t + fade * 1.6);
    this.forget(v);
  }
  stopAll(fade = 0.1): void { for (const v of [...this.active]) this.stop(v, fade); }

  private count(n: SoundName): number { let c = 0; for (const v of this.active) if (v.name === n) c++; return c; }
  private hrtfCount(): number { let c = 0; for (const v of this.active) if (v.hrtf) c++; return c; }
  /** Libère une place : la voix la moins prioritaire, puis la plus faible, cède. */
  private room(prio: number, level: number): boolean {
    if (this.active.length < VOICES.cap) return true;
    let worst: Voice | null = null;
    for (const v of this.active) if (!worst || v.prio < worst.prio || (v.prio === worst.prio && v.level < worst.level)) worst = v;
    if (!worst || worst.prio > prio || (worst.prio === prio && worst.level > level)) return false;
    this.stop(worst, 0.02);
    return true;
  }
  private forget(v: Voice): void { const i = this.active.indexOf(v); if (i >= 0) { this.active[i] = this.active[this.active.length - 1]!; this.active.pop(); } }
  private release(v: Voice): void {
    v.done = true; this.forget(v); v.src.onended = null;
    for (const n of v.nodes) n.disconnect();
  }
}
export type Point = Pick<THREE.Vector3, 'x' | 'y' | 'z'>;
