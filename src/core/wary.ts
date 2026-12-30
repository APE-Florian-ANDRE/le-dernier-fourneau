/** Ce que les Sourds ont appris du héros, quand un guetteur a pu le dire : ils se gardent d'un geste, et s'ouvrent aux autres. */
export type Shown = 'parade' | 'esquive' | 'bourrade' | 'lourd';
export const SHOWN: readonly Shown[] = ['parade', 'esquive', 'bourrade', 'lourd'];
/** Multiplicateurs : du geste attendu, puis des trois autres. Durée où l'on chancelle, souffle et temps de riposte rendus, dégâts. */
export const WARY: Readonly<Record<Shown, readonly [known: number, other: number]>> = { parade: [0.65, 1.15], esquive: [0.5, 1.25], bourrade: [0.65, 1.15], lourd: [0.85, 1.08] };
export const wary = (seen: Shown | undefined, g: Shown): number => (seen === undefined ? 1 : WARY[g][seen === g ? 0 : 1]);
