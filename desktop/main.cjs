/** Enveloppe de bureau : sert le jeu construit depuis app/, sans serveur ni accès au disque pour la page. */
const { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { preparer, essayer } = require('./essai.cjs');

const RACINE = path.join(__dirname, 'app');
const ORIGINE = 'jeu://fourneau';
// Origine stable : la sauvegarde y reste attachée d'une version à l'autre.
protocol.registerSchemesAsPrivileged([{ scheme: 'jeu', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');

preparer();
let fenetre = null, lancement = null;
const montrer = () => {
  if (!fenetre || fenetre.isDestroyed() || fenetre.isVisible()) return;
  fenetre.show(); fenetre.focus();
  if (lancement && !lancement.isDestroyed()) lancement.close();
  lancement = null;
};

function servir() {
  protocol.handle('jeu', async (requete) => {
    const url = new URL(requete.url);
    let relatif;
    try { relatif = decodeURIComponent(url.pathname); } catch { return new Response('Adresse illisible', { status: 400 }); }
    const fichier = path.normalize(path.join(RACINE, relatif === '/' ? 'index.html' : relatif));
    if (url.host !== 'fourneau' || !fichier.startsWith(RACINE + path.sep)) return new Response('Refusé', { status: 403 });
    try { return await net.fetch(pathToFileURL(fichier).toString()); } catch { return new Response('Introuvable', { status: 404 }); }
  });
}

function ouvrir() {
  lancement = new BrowserWindow({ width: 560, height: 340, frame: false, resizable: false, center: true, backgroundColor: '#14110f', show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  lancement.once('ready-to-show', () => lancement?.show());
  void lancement.loadFile(path.join(__dirname, 'lancement.html'));

  fenetre = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1024, minHeight: 640, show: false, backgroundColor: '#14110f', title: 'Le Dernier Fourneau',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  const page = fenetre.webContents;
  page.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  page.on('will-navigate', (e, url) => { if (!url.startsWith(`${ORIGINE}/`)) e.preventDefault(); });
  // Le jeu prévient qu'il est prêt ; à défaut, la fenêtre s'ouvre quand même.
  page.once('did-finish-load', () => setTimeout(montrer, 4000));
  page.on('did-fail-load', montrer);
  fenetre.on('closed', () => { fenetre = null; });
  void fenetre.loadURL(`${ORIGINE}/`);
  void essayer(page);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fenetre) { if (fenetre.isMinimized()) fenetre.restore(); fenetre.focus(); } });
  ipcMain.on('quitter', () => app.quit());
  ipcMain.on('pret', montrer);
  ipcMain.on('plein-ecran', () => fenetre?.setFullScreen(!fenetre.isFullScreen()));
  app.whenReady().then(() => {
    servir();
    // Accordés à la page : capture de la souris, plein écran, et copie du code de salon (écriture seule du presse-papiers).
    const permis = new Set(['pointerLock', 'fullscreen', 'clipboard-sanitized-write']);
    session.defaultSession.setPermissionRequestHandler((_w, quoi, rendre) => rendre(permis.has(quoi)));
    session.defaultSession.setPermissionCheckHandler((_w, quoi) => permis.has(quoi));
    // Sur Mac, garde Cmd+Q ; aucun raccourci de rechargement ne doit couper une nuit.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { label: 'Fenêtre', submenu: [{ role: 'togglefullscreen', label: 'Plein écran' }, { role: 'minimize', label: 'Réduire' }] }]) : null);
    ouvrir();
    app.on('activate', () => { if (!fenetre) ouvrir(); });
  });
  app.on('window-all-closed', () => app.quit());
}
