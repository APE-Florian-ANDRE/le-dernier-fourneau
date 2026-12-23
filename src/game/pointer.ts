/** Capture de la souris. Les navigateurs refusent de la rendre pendant ~1,3 s après Échap : on patiente puis on réessaie. */
const RELOCK_DELAY = 1350;
const MAX_REFUSALS = 3;

export class PointerLock {
  /** Jouer sans capture : outils de développement, ou navigateur qui la refuse toujours. */
  ignored = false;
  /** La manette est en main : le regard ne dépend plus de la souris. */
  pad = false;
  private wanted = false;
  private lostAt = -Infinity;
  private refusals = 0;
  private timer = 0;
  private pending = false;

  constructor(private readonly el: HTMLElement, private readonly onLost: () => void) {
    document.addEventListener('pointerlockchange', () => {
      this.pending = false;
      if (this.held) {
        this.refusals = 0;
        // Capture obtenue trop tard, alors qu'un menu s'est ouvert entre-temps.
        if (!this.wanted) document.exitPointerLock();
      } else if (this.wanted) {
        this.wanted = false; this.lostAt = performance.now(); this.onLost();
      }
    });
    document.addEventListener('pointerlockerror', () => this.refused());
  }

  get held(): boolean { return document.pointerLockElement === this.el; }
  get ready(): boolean { return this.ignored || this.pad || this.held; }

  /** À appeler depuis un geste du joueur. */
  request(): void {
    // Sans clic ni touche, le navigateur refuserait ; ces refus finiraient par couper la capture pour de bon.
    if (this.ignored || this.pad) return;
    this.wanted = true;
    if (this.held || this.pending) return;
    window.clearTimeout(this.timer);
    const wait = this.lostAt + RELOCK_DELAY - performance.now();
    if (wait > 0) this.timer = window.setTimeout(() => this.attempt(), wait);
    else this.attempt();
  }
  release(): void {
    this.wanted = false;
    window.clearTimeout(this.timer);
    if (this.held) document.exitPointerLock();
  }
  /** Clic explicite sur l'invite : au bout de quelques refus, on joue sans capture plutôt que de bloquer. */
  insist(): void {
    if (this.refusals >= MAX_REFUSALS) { this.ignored = true; console.warn('[souris] capture refusée, jeu sans capture'); return; }
    this.request();
  }

  private attempt(): void {
    if (!this.wanted || this.held || this.pending) return;
    if (typeof this.el.requestPointerLock !== 'function') { this.ignored = true; return; }
    this.pending = true;
    try {
      // Selon le navigateur, la réponse arrive par promesse ou seulement par événement.
      const r = this.el.requestPointerLock() as unknown;
      if (r instanceof Promise) r.catch(() => this.refused());
    } catch { this.refused(); }
  }
  private refused(): void {
    if (!this.pending) return;
    this.pending = false;
    this.refusals++;
  }
}
