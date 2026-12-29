/** L'heure qui passe à Val-Tison. */
export const HOURS = {
  /** Heures de jeu par seconde : une journée entière dure quatorze minutes. */ pace: 24 / (14 * 60),
  /** Assis sur un banc, on regarde la journée filer. */ seated: 10, /** On attend le soir : dix secondes pour tout un jour. */ waiting: 45,
  /** Première arrivée. */ first: 9,
  /** Nuit tenue : on redescend au matin. Nuit perdue ou quittée : il fait encore noir. */ won: 7, lost: 4.6,
  /** Lumière fixe quand le joueur ne veut pas voir passer le temps. */ still: 9.5,
};
export const wrap = (h: number): number => ((h % 24) + 24) % 24;
export const later = (h: number, dt: number, seated: boolean): number => wrap(h + dt * HOURS.pace * (seated ? HOURS.seated : 1));
