/** Travail étalé sur plusieurs images : on construit un lieu pendant que le joueur marche, sans qu'une image s'allonge. */
export interface Pacer { /** Rend la main si la tranche de l'image est épuisée. */ rest(): Promise<void>; /** La tranche est finie, même si le temps n'en dit rien : la carte graphique, elle, a du travail. */ spend?(): void }
/** Ne s'arrête jamais : derrière un écran de chargement, autant finir vite. */
export const HURRY: Pacer = { rest: () => Promise.resolve() };

/** `beat` s'appelle une fois par image, quand le jeu a fini la sienne : le travail en attente reprend pour une tranche. */
export class FramePacer implements Pacer {
  private readonly wait: (() => void)[] = []; private until = 0; private rushed = false;
  constructor(private readonly slice = 4) {}
  rest(): Promise<void> {
    if (this.rushed || (this.wait.length === 0 && performance.now() < this.until)) return Promise.resolve();
    return new Promise((go) => { this.wait.push(go); });
  }
  spend(): void { this.until = 0; }
  /** Un seul travail repart par image : deux tranches dans la même se verraient. */
  beat(): void { this.until = performance.now() + this.slice; this.wait.shift()?.(); }
  /** Quelqu'un attend derrière un écran : plus aucune pause. */
  hurry(on: boolean): void { this.rushed = on; if (on) for (const go of this.wait.splice(0)) go(); }
}
