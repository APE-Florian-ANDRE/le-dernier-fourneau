/** Tournage du teaser dans le vrai moteur, image par image : `(await import('/tools/teaser/film.js')).tourner({ ... })`.
 * L'horloge est feinte et la console du jeu joue dans un contexte audio hors ligne arrêté à chaque image : le son et l'image tombent ensemble. */
import * as THREE from 'three';
import { QUALITY } from '/src/world/quality.ts';
import { createLogo } from '/src/ui/logo.ts';
import { mulberry32 } from '/src/core/math.ts';
import { OUTILS, PLANS } from './plans.js';
export { OUTILS };

/** Chaque image avance en SUB pas ; les OPEN derniers se fondent en une image : le flou de mouvement d'un obturateur ouvert à moitié. */
const SUB = 4, OPEN = 3;
const FPS = 60, SR = 48000, V = (a) => new THREE.Vector3(...a), ease = (k) => k * k * (3 - 2 * k);
const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif', BONE = '#efe4cf';
const say = { etat: 'prêt', image: 0, total: 0, notes: [] };
window.__teaser = say;

function link() {
  return new Promise((ok, ko) => {
    const ws = new WebSocket('ws://localhost:5312'); let next = [];
    ws.onmessage = (e) => next.shift()?.(e.data); ws.onerror = () => ko(new Error('serveur du teaser absent'));
    const send = (d) => new Promise((r) => { next.push(r); ws.send(d); });
    ws.onopen = () => ok({ send, order: (o) => send(JSON.stringify(o)), cut: () => { const p = new Promise((r) => next.push(r)); ws.send(JSON.stringify({ do: 'coupe' })); return p; } });
  });
}

/* ---------- titres ---------- */
function words(g, w, h, t, d, text) {
  const { lines, from = 0.5, to = d - 0.4, y = 0.84, size = 0.055, name } = text, a = Math.min(1, Math.max(0, (t - from) / 0.5)) * Math.min(1, Math.max(0, (to - t) / 0.45)); if (a <= 0) return;
  g.save(); g.globalAlpha = ease(a); g.fillStyle = BONE; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = h * 0.022; g.textBaseline = 'middle';
  if (name) { g.textAlign = 'left'; const x = w * 0.06, b = h * 0.86; g.font = `700 ${h * 0.062}px ${FACE}`; g.letterSpacing = '0px'; g.fillText(lines[0], x, b); g.font = `500 ${h * 0.03}px ${FACE}`; g.fillText(lines[1], x, b + h * 0.053); }
  else { g.textAlign = 'center'; g.font = `600 ${h * size}px ${FACE}`; lines.forEach((l, i) => g.fillText(l, w / 2, h * y + (i - (lines.length - 1) / 2) * h * size * 1.25)); }
  g.restore();
}
function logo(g, w, h, t, d, foot) {
  const svg = createLogo(true), k = w * 0.5 / 576, out = Math.min(1, Math.max(0, (d - t) / 0.7));
  g.save(); g.globalAlpha = out; g.translate((w - 576 * k) / 2, h * 0.24); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
  const each = (sel, f) => { for (const p of svg.querySelectorAll(sel)) { const m = p.parentNode.getAttribute('transform') ?? '', n = `${m} ${p.getAttribute('transform') ?? ''}`; g.save(); for (const [, op, args] of n.matchAll(/(translate|scale)\(([^)]*)\)/g)) { const [a, b] = args.split(/[ ,]+/).map(Number); op === 'scale' ? g.scale(a, b ?? a) : g.translate(a, b ?? 0); } f(new Path2D(p.getAttribute('d')), p, /scale/.test(n) ? 0.4 : 1); g.restore(); } };
  each('.bed path', (p, _e, s) => { g.lineWidth = 13 * (s < 1 ? 1.25 : 1); g.strokeStyle = '#0d0908'; g.stroke(p); });
  each('.melt path', (p, e, s) => {
    const at = Math.min(1, Math.max(0, (t - 0.25 - Number(e.dataset.i) * 0.09) / 0.75)); if (at <= 0) return;
    const pipe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pipe.setAttribute('d', e.getAttribute('d')); const len = pipe.getTotalLength();
    g.setLineDash([len * ease(at) + 0.01, len * 2]); g.lineWidth = 8 * (s < 1 ? 1.25 : 1); g.strokeStyle = '#ff9a3c'; g.shadowColor = '#d9501a'; g.shadowBlur = h * 0.03; g.stroke(p); g.shadowBlur = 0; g.lineWidth *= 0.45; g.strokeStyle = '#ffe0a0'; g.stroke(p);
  });
  g.restore(); words(g, w, h, t, d, { lines: foot, from: 2, to: d - 0.5, y: 0.8, size: 0.04 });
}

export async function tourner({ nom = 'essai', final = false, plans = null, decoupage = PLANS, pas = final ? 1 : 6, w = 1920, h = 1080 } = {}) {
  const jeu = window.__jeu, { game } = jeu, { ctx } = game, proto = Object.getPrototypeOf(game), list = decoupage.filter((p) => !plans || plans.includes(p.id)), total = list.reduce((s, p) => s + p.d, 0);
  const frames = list.map((p) => Math.round(p.d * FPS)); say.total = frames.reduce((a, b) => a + b, 0); say.etat = 'préparation';
  const real = { now: performance.now.bind(performance), date: Date.now, rnd: Math.random };
  try {
    const net = await link();
    // Le jeu ne tourne plus de lui-même.
    game.advance = () => {}; game.pause = () => {}; const draw = game.gfx.render; game.gfx.render = (s, c, dt) => { if (dt === 0) draw(s, c, 0); };
    Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
    Object.assign(ctx.settings, { quality: 'high', volume: 0.95, music: 0.8, ambience: 0.9, hours: true, weather: true, shake: 0 }); // Taille fixe, quelle que soit la fenêtre.
    const box = game.gfx.renderer.domElement.parentElement; box.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; Object.defineProperty(window, 'devicePixelRatio', { get: () => 1, configurable: true });
    QUALITY.high.pixels = w * h; QUALITY.high.maxRatio = 1; game.gfx.applySettings();
    game.progress.addXp = () => {}; game.progress.save = () => {}; game.progress.profile.nightsWon = 5;
    // En jeu, l'arrêt sur image donne son poids au coup ; à l'écran, répété trois fois par seconde, il hache le film.
    const stopFor = game.warp.hitstop.bind(game.warp); game.warp.hitstop = (ms) => stopFor(Math.min(18, ms * 0.2));
    // Console hors ligne.
    let live = false; const oac = new OfflineAudioContext(2, Math.ceil((total + 0.2) * SR), SR), stop = OfflineAudioContext.prototype.suspend.bind(oac), go = OfflineAudioContext.prototype.resume.bind(oac);
    Object.defineProperty(oac, 'state', { get: () => (live ? 'running' : 'suspended') }); oac.resume = async () => {}; oac.suspend = async () => {};
    Date.now = () => 1.7e12; const AC = window.AudioContext; window.AudioContext = function () { return oac; };
    live = true; game.audio.unlock(); live = false; window.AudioContext = AC;
    let mood = 'silence', sky = 'clair'; game.wantedMood = () => mood; game.sky = () => sky;
    const note = (what, more = {}) => say.notes.push({ plan: cur?.id, t: +clock.toFixed(2), what, ...more });
    let cur = null, clock = 0, virtual = 0, last = null;
    for (const e of ['foe:death', 'player:execute', 'player:skill', 'player:hurt', 'player:perfect', 'boss:phase', 'boss:open', 'duel:go', 'duel:round', 'duel:end']) ctx.bus.on(e, (x) => note(e, { kind: x.foe?.kind, result: x.result }));
    const canvas = document.createElement('canvas'); canvas.width = final ? w : w / 2; canvas.height = final ? h : h / 2; const g = canvas.getContext('2d', { alpha: false });
    const step = (dt) => {
      virtual += dt * 1000; const p = ctx.player();
      if (game.mode) { game.mode.levelUps = 0; } if (cur.bot && p.alive) p.hp = ctx.stats().maxHp;
      proto.advance.call(game, dt, true);
    };
    const enter = async (p) => {
      performance.now = real.now; const hero = ctx.player(); delete hero.update; delete hero.receiveHit; jeu.bot(false);
      const key = `${p.place}/${p.hero ?? ''}/${p.night ?? ''}/${p.rival ?? ''}`; sky = p.sky ?? 'clair';
      if (key !== last || p.fresh) {
        if (p.hero) game.progress.setHero(p.hero);
        if (p.place === 'village') await game.toVillage(); else if (p.place === 'nuit') await game.startNight(p.night ?? 4, true); else await jeu.duel(p.rival, p.hero);
        await game.idle(); last = key;
      }
      if (game.ui.screen !== 'play') game.ui.show('play');
      virtual = 1e5; performance.now = () => virtual; Math.random = mulberry32(p.seed ?? 7); jeu.graine(p.seed ?? 7); clock = 0;
      const me = ctx.player(), pack = ctx.foes?.(); if (pack?.mixNow) pack.mixNow = () => true; // Les Sourds lointains, animés à chaque image.
      if (p.place === 'nuit') { game.director.update = () => {}; game.mode.foes.clear(); if (p.watch !== undefined) { game.mode.watch = p.watch; ctx.level().setWatch?.(p.watch); Object.defineProperty(game.director, 'progress', { get: () => p.watch, configurable: true }); } else delete game.director.progress; }
      if (p.hour !== undefined) game.progress.setHour(p.hour);
      if (p.at) me.teleport(V([p.at[0], 0, p.at[1]]).setY(ctx.level().heightAt(p.at[0], p.at[1])), p.at[2] ?? 0);
      for (const [kind, x, z] of p.foes ?? []) { const f = ctx.foes().spawn(kind, V([x, ctx.level().heightAt(x, z), z])); if (kind === 'sonneur') ctx.bus.emit('boss:start', { foe: f, name: 'Vorgar' }); }
      if (p.cam) { me.update = () => {}; me.receiveHit = () => 'ignored'; }
      game.time += 5; if (p.bot) jeu.bot(true);
      live = false; if (p.early) { step(1 / FPS); p.early(game); } const n = Math.round((p.pre ?? 1) * FPS); for (let i = 0; i < n; i++) { if (p.cam) aim(p, 0); clock = (i - n) / FPS; step(1 / FPS); if (i % 120 === 0) await new Promise((r) => setTimeout(r)); }
      // Le plan commence quand la scène est mûre, au plus tard après une minute de jeu.
      if (p.until) for (let i = 0; i < 60 * FPS && !p.until(ctx, game); i++) step(1 / FPS);
      base = p.follow ? p.follow(ctx, game).clone() : null; look = null; soft = soft2 = front = null; clock = 0; p.start?.(ctx, game);
    };
    let soft = null, soft2 = null, at1 = null, at2 = null, front = null, tail = [], hidden = [], base = null, look = null, seen = null;
    const aim = (p, u) => {
      const c = ctx.camera, k = u, mix = (a, b) => V(a).lerp(V(b ?? a), k); c.position.copy(mix(p.cam[0], p.cam[2]));
      // `follow` : la position est donnée par rapport au sujet au début du plan, le regard l'accompagne.
      if (p.follow) { const to = p.follow(ctx, game).clone().add(V(p.cam[1])); base ??= p.follow(ctx, game).clone(); if (!p.fixed) c.position.add(base); look = look ? look.lerp(to, 1 - 0.94 ** (1 / SUB)) : to; c.lookAt(look); } else c.lookAt(mix(p.cam[1], p.cam[3])); c.fov = p.fov ?? 42; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    };
    // Une image du plan `p` à l'instant `t`, posée sur la toile si `shown`.
    const expose = async (p, t, shown) => {
      const c = ctx.camera;
      for (let n = 0; n < SUB; n++) {
        const at = t + n / SUB / FPS; if (p.cam) aim(p, at / p.d); if (n === 0) p.each?.(ctx, game, t); step(1 / FPS / SUB);
        let back = null, home = null;
        if (p.cam) { aim(p, at / p.d); hidden = c.children.filter((o) => o.visible && !o.isLight); hidden.forEach((o) => (o.visible = false)); }
        else { // Regard et pas du robot adoucis deux fois, sans à-coup au départ ni à l'arrivée : rien ne doit secouer celui qui regarde.
          back = c.quaternion.clone(); home = c.position.clone(); const k = 1 - Math.exp(-2 * (p.calm ?? 6) / FPS / SUB), j = 1 - Math.exp(-24 / FPS / SUB);
          const goal = back.clone(); if (p.axe && soft) { front ??= soft.clone(); const off = front.angleTo(goal) * 57.3; if (off > p.axe) goal.copy(front).slerp(back, p.axe / off); } // Le regard reste dans un couloir de `axe` degrés autour du départ.
          if (!soft) { soft = back.clone(); soft2 = back.clone(); at1 = home.clone(); at2 = home.clone(); }
          soft.slerp(goal, k); soft2.slerp(soft, k); at1.lerp(home, j); at2.lerp(at1, j); c.quaternion.copy(soft2); c.position.copy(at2); c.updateMatrixWorld(true);
        }
        // Vitesse du regard, en degrés par seconde : à garder basse, elle donne la nausée.
        const turn = seen ? seen.angleTo(c.quaternion) * 57.3 * FPS * SUB : 0; seen = c.quaternion.clone(); const m = (say.regard ??= {})[p.id] ??= { max: 0, total: 0 }; m.max = Math.max(m.max, turn); m.total += turn / FPS / SUB;
        const layer = final ? n - (SUB - OPEN) : n - (SUB - 1);
        if (shown && layer >= 0) {
          draw(ctx.scene, c, 1 / FPS); const e = game.gfx.renderer.domElement; if (Math.abs(e.width - w) > 1 || Math.abs(e.height - h) > 1) throw new Error(`image de ${e.width} × ${e.height}`);
          g.globalAlpha = 1 / (layer + 1); g.drawImage(e, 0, 0, canvas.width, canvas.height); g.globalAlpha = 1;
        }
        if (p.cam) hidden.forEach((o) => (o.visible = true)); if (back) { c.quaternion.copy(back); c.position.copy(home); }
      }
    };
    let i = 0, inside = 0; const every = async () => {
      if (inside === 0) {
        // Fondu enchaîné : le plan précédent continue de vivre, sans le son, pendant que le suivant apparaît.
        const n = i > 0 ? Math.round((list[i].fondu ?? 0) * FPS) : 0;
        for (let f = 0; f < n; f++) { const shown = f % pas === 0; clock = (frames[i - 1] + f) / FPS; await expose(cur, clock, shown); if (shown) tail[f] = await createImageBitmap(canvas); }
        cur = list[i]; say.etat = `plan ${cur.id}`; await enter(cur); seen = null;
      }
      const p = cur, t = inside / FPS; clock = t; if (typeof p.mood === 'string') mood = p.mood; else if (p.mood) for (const [at, m] of p.mood) if (t >= at) mood = m;
      live = true; await expose(p, t, inside % pas === 0);
      if (inside % pas === 0) {
        const old = tail[inside]; if (old) { g.globalAlpha = 1 - ease(t / p.fondu); g.drawImage(old, 0, 0); g.globalAlpha = 1; old.close(); tail[inside] = null; }
        const black = Math.max(p.dim ?? 0, 1 - Math.min(1, p.in ? t / p.in : 1), 1 - Math.min(1, p.out ? (p.d - t) / p.out : 1)); if (black > 0) { g.globalAlpha = black; g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }
        for (const x of p.text ?? []) words(g, canvas.width, canvas.height, t, p.d, x); if (p.logo) logo(g, canvas.width, canvas.height, t, p.d, p.logo);
        const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', final ? 0.96 : 0.85)); await net.send(await blob.arrayBuffer());
      }
      say.image++; if (++inside >= frames[i]) { inside = 0; i++; }
    };
    await net.order({ do: 'film', name: nom, fps: FPS / pas, final });
    await new Promise((done, ko) => {
      const chain = (n) => stop(n / FPS).then(async () => {
        try { if (i < list.length) await every(); live = i < list.length; const more = n + 1 <= say.total - 1; if (more) chain(n + 1); await go(); } catch (e) { ko(e); }
      }, ko);
      chain(0); oac.startRendering().then((b) => { say.son = b; done(); }, ko);
    });
    say.etat = 'montage'; await net.cut();
    const b = say.son, mixd = new Float32Array(b.length * 2); let peak = 0; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let n = 0; n < d.length; n++) { mixd[n * 2 + c] = d[n]; peak = Math.max(peak, Math.abs(d[n])); } }
    for (const [plan, m] of Object.entries(say.regard)) say.notes.push({ plan, what: 'regard', max: Math.round(m.max), total: Math.round(m.total) });
    await net.order({ do: 'notes', notes: say.notes }); await net.order({ do: 'son' }); await net.send(mixd.buffer); say.crete = peak; say.etat = 'fini';
  } catch (e) { say.etat = `erreur : ${e?.stack ?? e}`; } finally { performance.now = real.now; Date.now = real.date; Math.random = real.rnd; }
  return say.etat;
}
