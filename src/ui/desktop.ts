/** Pont vers l'application de bureau (desktop/preload.cjs) ; absent dans un navigateur. */
interface Desk { quitter(): void; pleinEcran(): void; pret(): void }
declare global { interface Window { bureau?: Desk } }

/** Prévient le bureau que le premier écran est affiché : sa fenêtre de lancement peut s'effacer. Une seule fois. */
let told = false;
export function ready(): void { if (!told) { told = true; window.bureau?.pret(); } }
/** Après deux images dessinées ; la minuterie couvre une fenêtre encore cachée, où aucune image ne passe. */
export function readySoon(): void {
  requestAnimationFrame(() => requestAnimationFrame(ready));
  setTimeout(ready, 400);
}
export const canFullscreen = (): boolean => !!window.bureau || document.fullscreenEnabled === true;
export function fullscreen(): void {
  if (window.bureau) window.bureau.pleinEcran();
  else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen().catch(() => undefined);
}
