/** Carte son factice : même graphe que le navigateur, horloge avancée à la main, tout est noté. */
export class Param {
  readonly calls: { f: string; v: number; at: number }[] = [];
  value = 0;
  private note(f: string, v: number, at: number): this { if (![v, at].every(Number.isFinite)) throw new Error(`${f} : valeur non finie`); this.calls.push({ f, v, at }); return this; }
  setValueAtTime(v: number, at: number): this { return this.note('set', v, at); }
  linearRampToValueAtTime(v: number, at: number): this { return this.note('ramp', v, at); }
  setTargetAtTime(v: number, at: number): this { return this.note('target', v, at); }
  cancelScheduledValues(at: number): this { return this.note('cancel', 0, at); }
  /** Dernière valeur demandée. */
  get last(): number { return this.calls.filter((c) => c.f !== 'cancel').at(-1)?.v ?? this.value; }
}
export class Buffer {
  readonly length: number; readonly sampleRate: number; private readonly data: Float32Array[];
  constructor(o: { length: number; numberOfChannels: number; sampleRate: number }) { this.length = o.length; this.sampleRate = o.sampleRate; this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length)); }
  get duration(): number { return this.length / this.sampleRate; }
  getChannelData(c: number): Float32Array { return this.data[c]!; }
}
export class Node {
  out: Node[] = []; type = ''; loop = false; loopStart = 0; loopEnd = 0; buffer: Buffer | null = null; curve: unknown = null; oversample = '';
  panningModel = ''; distanceModel = ''; refDistance = 0; rolloffFactor = 0; maxDistance = 0; onended: (() => void) | null = null;
  started: number | null = null; stopped: number | null = null;
  readonly gain = new Param(); readonly frequency = new Param(); readonly Q = new Param(); readonly pan = new Param(); readonly playbackRate = new Param();
  readonly threshold = new Param(); readonly knee = new Param(); readonly ratio = new Param(); readonly attack = new Param(); readonly release = new Param();
  readonly positionX = new Param(); readonly positionY = new Param(); readonly positionZ = new Param();
  constructor(readonly kind: string) {}
  connect(n: Node): Node { this.out.push(n); return n; }
  disconnect(): void { this.out = []; }
  start(at = 0): void { this.started = at; }
  stop(at = 0): void { this.stopped = at; }
}
export class Card {
  static all: Card[] = [];
  state = 'running'; currentTime = 0; readonly sampleRate = 8000; readonly destination = new Node('sortie'); readonly nodes: Node[] = [];
  readonly listener = Object.fromEntries(['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'].map((k) => [k, new Param()]));
  constructor() { Card.all.push(this); }
  private make(k: string): Node { const n = new Node(k); this.nodes.push(n); return n; }
  createGain(): Node { return this.make('gain'); }
  createBiquadFilter(): Node { return this.make('filtre'); }
  createBufferSource(): Node { return this.make('source'); }
  createPanner(): Node { return this.make('espace'); }
  createStereoPanner(): Node { return this.make('stereo'); }
  createWaveShaper(): Node { return this.make('forme'); }
  createDynamicsCompressor(): Node { return this.make('limiteur'); }
  createConvolver(): Node { return this.make('echo'); }
  resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); }
  suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); }
  /** Avance l'horloge et termine les sons arrivés au bout. */
  advance(dt: number): void {
    this.currentTime += dt;
    for (const n of this.nodes) if (n.kind === 'source' && n.started !== null && n.onended) {
      const end = n.stopped ?? (n.loop ? Infinity : n.started + (n.buffer?.duration ?? 0) / (n.playbackRate.value || 1));
      if (end <= this.currentTime) n.onended();
    }
  }
  get sources(): Node[] { return this.nodes.filter((n) => n.kind === 'source' && n.started !== null); }
}
