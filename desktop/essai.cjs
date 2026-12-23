/** Essai sans joueur, pour la construction automatique : ouvre le jeu, va jusqu'au village, photographie chaque étape et note les erreurs.
 * Actif seulement si FOURNEAU_ESSAI donne un dossier. La sauvegarde du joueur n'est ni lue ni touchée. */
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const dossier = process.env.FOURNEAU_ESSAI ? path.resolve(process.env.FOURNEAU_ESSAI) : '';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** À appeler avant l'ouverture de la moindre fenêtre. */
function preparer() {
  if (!dossier) return;
  fs.mkdirSync(dossier, { recursive: true });
  app.setPath('userData', path.join(dossier, 'profil'));
}

async function essayer(page) {
  if (!dossier) return;
  const bilan = { ok: false, systeme: `${process.platform} ${process.arch}`, carte: '', ecrans: [], erreurs: [] };
  const finir = (ok, pourquoi) => {
    if (pourquoi) bilan.erreurs.push(pourquoi);
    bilan.ok = ok && bilan.erreurs.length === 0;
    fs.writeFileSync(path.join(dossier, 'bilan.json'), JSON.stringify(bilan, null, 2));
    app.exit(bilan.ok ? 0 : 1);
  };
  page.on('console-message', (e) => { if (e.level === 'error') bilan.erreurs.push(e.message); });
  page.on('render-process-gone', (_e, d) => finir(false, `Page arrêtée : ${d.reason}`));
  const garde = setTimeout(() => finir(false, `Arrêté avant le village, après : ${bilan.ecrans.join(', ') || 'rien'}`), 240000);
  const lire = (code) => page.executeJavaScript(code, true);
  const ecran = () => lire("document.querySelector('[data-screen]')?.dataset.screen ?? ''");
  const appuyer = (keyCode) => { for (const type of ['keyDown', 'keyUp']) page.sendInputEvent({ type, keyCode }); };
  const photo = async (nom) => { fs.writeFileSync(path.join(dossier, `${nom}.png`), (await page.capturePage()).toPNG()); bilan.ecrans.push(nom); };
  try {
    while (page.isLoading()) await attendre(200);
    bilan.carte = await lire("(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return g ? String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'WebGL 2') : 'aucune'; })()");
    const vus = new Set();
    for (;;) {
      const e = await ecran();
      if (e && !vus.has(e)) { vus.add(e); await attendre(2500); await photo(e); }
      if (e === 'dialog' || e === 'play') break;
      // L'écran de lancement attend une touche ; les suivants, un clic sur le choix en cours.
      if (e === 'launch') appuyer('Enter');
      else await lire("(() => { const e = document.activeElement; (e instanceof HTMLButtonElement ? e : document.querySelector('.host button'))?.click(); })()");
      await attendre(1500);
    }
    clearTimeout(garde);
    finir(true);
  } catch (e) { clearTimeout(garde); finir(false, String(e)); }
}
module.exports = { preparer, essayer };
