/** Interactions de Val-Tison : qui parle, et quel écran s'ouvre. */
import type { Ui } from '../core/types';
import { NIGHTS } from '../foes';
import type { GameProgress } from './progress';
import { anselinLine, liseLine, maudLine, NPC_NAME, tobinLine, WELCOME } from './villagers';

export class VillageTalk {
  private greeted = false;
  private visits = { anselin: 0, tobin: 0 };
  constructor(private readonly progress: GameProgress, private readonly ui: Ui, private readonly freeMouse: () => void) {}

  /** À l'arrivée : accueil de Lise la toute première fois, sinon Tobin accourt s'il a une nouvelle. */
  arrive(): void {
    if (!this.greeted && this.progress.profile.nightsWon === 0 && !this.progress.profile.seenGuide) {
      this.greeted = true;
      this.open('dialog', { speaker: NPC_NAME.lise, text: WELCOME });
      return;
    }
    this.greeted = true;
    if (this.progress.villageEvent()) this.event();
  }

  use(id: string): void {
    const { profile, village } = this.progress;
    switch (id) {
      case 'maud': this.open('shop', { note: maudLine(profile.nightsWon, village.discount) }); break;
      case 'anselin': this.open('chest', { note: anselinLine(village.freeChests, this.visits.anselin++) }); break;
      case 'lise':
        this.open('dialog', {
          speaker: NPC_NAME.lise, text: liseLine(profile.nightsWon), choices: ['Voir le registre des nuits', 'Plus tard'],
          onChoice: (i: number) => { if (i === 0) this.nights(); },
        });
        break;
      case 'tobin':
        if (this.progress.villageEvent()) this.event();
        else this.open('dialog', { speaker: NPC_NAME.tobin, text: tobinLine(this.visits.tobin++) });
        break;
      case 'portail': this.nights(); break;
    }
  }

  private event(): void {
    const e = this.progress.villageEvent();
    if (!e) return;
    this.open('dialog', {
      speaker: e.speaker, text: e.text, choices: e.choices,
      onChoice: (i: number) => { this.open('dialog', { speaker: e.speaker, text: this.progress.resolveEvent(i) }); },
    });
  }
  private nights(): void { this.open('nights', { nights: NIGHTS.map((n) => ({ index: n.index, name: n.name, intro: n.intro })) }); }
  private open(screen: 'dialog' | 'shop' | 'chest' | 'nights', data: unknown): void { this.freeMouse(); this.ui.show(screen, data); }
}
