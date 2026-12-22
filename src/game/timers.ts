/** Rendez-vous différés, avancés par la boucle : ils s'arrêtent avec le jeu et s'annulent d'un coup. Pur. */
export class Timers {
  private list: { left: number; fn: () => void }[] = [];
  after(seconds: number, fn: () => void): void { this.list.push({ left: seconds, fn }); }
  update(dt: number): void {
    if (!this.list.length) return;
    let due: (() => void)[] | null = null;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const t = this.list[i];
      if (t && (t.left -= dt) <= 0) { (due ??= []).unshift(t.fn); this.list.splice(i, 1); }
    }
    if (due) for (const f of due) f();
  }
  clear(): void { this.list.length = 0; }
}
