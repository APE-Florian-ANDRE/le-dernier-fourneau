/** Seul pont entre la page et l'ordinateur : trois commandes, aucune donnée. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bureau', {
  quitter: () => ipcRenderer.send('quitter'),
  pleinEcran: () => ipcRenderer.send('plein-ecran'),
  /** Le jeu sait s'afficher : la fenêtre de lancement peut s'effacer. */
  pret: () => ipcRenderer.send('pret'),
});
