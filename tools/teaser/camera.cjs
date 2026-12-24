/** Caméra autonome : tourne un découpage sans occuper le navigateur.
 * electron tools/teaser/camera.cjs <découpage.js> <nom> [--final] [--plans a,b] [--pas n] [--port 5311]
 * Le découpage est un fichier `[ {plan}, ... ]` ; VIL, COM, BOS, DAW et who y sont disponibles. Donner `plans.js` tourne celui du dépôt. Deux tournages à la fois, les autres attendent. */
const { app, BrowserWindow, powerSaveBlocker } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const args = process.argv.slice(2).filter((a) => !a.endsWith('camera.cjs')), opt = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? null : args[i + 1]; };
const [file, name] = args, final = args.includes('--final'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const home = path.join(os.tmpdir(), 'teaser-cameras'); fs.mkdirSync(home, { recursive: true });
app.setPath('userData', path.join(home, `profil-${process.pid}`)); app.commandLine.appendSwitch('disable-renderer-backgrounding');
let slot = null; const free = () => { if (slot) { try { fs.unlinkSync(slot); } catch { /* déjà rendue */ } slot = null; } };
async function take() {
  for (;;) {
    for (const n of [1, 2]) {
      const f = path.join(home, `place-${n}`);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; return; } catch { try { process.kill(Number(fs.readFileSync(f, 'utf8')), 0); } catch (e) { if (e.code === 'ESRCH') try { fs.unlinkSync(f); } catch { /* prise par un autre */ } } }
    }
    await wait(1000);
  }
}
app.on('quit', free); app.dock?.hide();
app.whenReady().then(async () => {
  let code = 1;
  try {
    const plans = path.basename(file) === 'plans.js' ? "(await import('/tools/teaser/plans.js')).PLANS" : fs.readFileSync(file, 'utf8').trim().replace(/;$/, ''); await take(); powerSaveBlocker.start('prevent-app-suspension');
    const w = new BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: { backgroundThrottling: false, offscreen: false } }); w.webContents.setAudioMuted(true);
    w.webContents.on('console-message', (e) => { if (e.level === 'error') console.log('page :', String(e.message).slice(0, 300)); });
    const run = (js) => w.webContents.executeJavaScript(js, true);
    await w.loadURL(`http://localhost:${opt('port') ?? 5311}/`);
    for (let i = 0; !(await run('!!window.__jeu && __jeu.game.phase !== "loading"')); i++) { if (i > 240) throw new Error('le jeu ne démarre pas'); await wait(250); }
    await run('__jeu.game.idle().then(() => { __jeu.sansCapture(true); })'); await wait(2500);
    const only = opt('plans');
    await run(`import('/tools/teaser/film.js').then(async (f) => { const { VIL, COM, BOS, DAW, who } = f.OUTILS; const list = (${plans}); f.tourner({ nom: ${JSON.stringify(name)}, final: ${final}, ${opt('pas') ? `pas: ${Number(opt('pas'))}, ` : ''}decoupage: list, plans: ${only ? JSON.stringify(only.split(',')) : 'null'} }); return list.length; })`);
    // Après une mise en veille, le tournage peut rester figé : on rend la place plutôt que de bloquer les autres.
    let seen = -1, still = 0;
    for (;;) { const s = await run('[__teaser.etat, __teaser.image, __teaser.total]'); if (/fini|erreur/.test(s[0])) { console.log(s[0], `${s[1]}/${s[2]}`); code = s[0] === 'fini' ? 0 : 1; break; } if (s[1] === seen) { if (++still > 180) throw new Error(`figé à l'image ${seen}, ${s[0]}`); } else { seen = s[1]; still = 0; } await wait(500); }
  } catch (e) { console.log('échec :', e.message); }
  free(); app.exit(code);
});
