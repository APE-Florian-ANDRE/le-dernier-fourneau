/** Banque de sons : rend chaque recette une fois, par petites tranches pour ne pas figer l'écran de chargement. */
import { mulberry32 } from '../core/math';
import { BELLS } from './sfx/bells';
import { BODY } from './sfx/body';
import { PIT } from './sfx/pit';
import type { Recipe } from './sfx/recipe';
import { STEEL } from './sfx/steel';
import { TONES } from './sfx/tones';
import { WILD } from './sfx/wild';

const ALL = { ...STEEL, ...BODY, ...BELLS, ...PIT, ...TONES, ...WILD };
export type SoundName = keyof typeof ALL;
const NAMES = Object.keys(ALL) as SoundName[];
const recipe = (n: SoundName): Recipe => ALL[n];
/** L'interface d'abord : ce sont les premiers sons entendus. */
const FIRST: readonly SoundName[] = ['ui_clic', 'ui_survol'];

export class Bank {
  private store = new Map<SoundName, (AudioBuffer | undefined)[]>();
  private last = new Map<SoundName, number>();
  private queue: [SoundName, number][] = [];
  private timer = 0;
  private rnd = mulberry32((Date.now() ^ 0x5f0c) >>> 0);

  constructor() {
    for (const n of [...FIRST, ...NAMES.filter((k) => !FIRST.includes(k))]) {
      this.store.set(n, []);
      for (let v = 0; v < recipe(n).n; v++) this.queue.push([n, v]);
    }
  }
  /** Lance le rendu en tâche de fond : environ une seconde au total. */
  warm(): void {
    if (this.timer) return;
    const step = () => {
      const t = performance.now();
      while (this.queue.length && performance.now() - t < 7) { const [n, v] = this.queue.shift()!; this.variant(n, v, true); }
      this.timer = this.queue.length ? window.setTimeout(step, 4) : 0;
    };
    this.timer = window.setTimeout(step, 0);
  }
  /** `render` : fabrique le tampon sur-le-champ s'il manque encore. */
  variant(n: SoundName, v: number, render = false): AudioBuffer | null {
    const list = this.store.get(n)!, have = list[v];
    if (have || !render) return have ?? null;
    const rc = recipe(n), sr = rc.sr ?? 44100, data = rc.make(sr, mulberry32((this.rnd() * 4294967296) >>> 0), v);
    const b = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: sr });
    b.getChannelData(0).set(data);
    list[v] = b;
    return b;
  }
  /** Variante au hasard, jamais deux fois la même de suite. */
  take(n: SoundName): AudioBuffer | null {
    const c = recipe(n).n, prev = this.last.get(n) ?? -1;
    let v = Math.floor(this.rnd() * c);
    if (v === prev && c > 1) v = (v + 1 + Math.floor(this.rnd() * (c - 1))) % c;
    this.last.set(n, v);
    return this.variant(n, v, true);
  }
  loop(n: SoundName): readonly [number, number] | null { return recipe(n).loop ?? null; }
}
