/** Découpage du teaser. Durées en mesures de la musique de chaque climat. `cam` : [position, regard, position finale, regard final]. */
const VIL = 60 / 63 * 3, COM = 60 / 112 * 4, BOS = 60 / 126 * 3.5, DAW = 60 / 72 * 3;
/** Un habitant ou le chien, à hauteur de poitrine. */
const who = (id) => (ctx) => ctx.level().interactables.find((i) => i.id === id).position;
/** Ce dont un autre découpage a besoin : durées d'une mesure et sujets à suivre. */
export const OUTILS = { VIL, COM, BOS, DAW, who };
// Découpage v2. La musique ne change de climat qu'à la fin de sa mesure et l'écrit 0,3 s d'avance :
// on la demande donc une seconde AVANT la coupe, dans le plan précédent. Du silence, elle part 0,13 s après la demande.
export const PLANS = [...((main) => {
  const S = Math.PI;
  // Le robot fait des pas de côté selon son horloge : ici, il reste face à son adversaire.
  const droit = () => { for (const code of ['KeyA', 'KeyD']) window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true, cancelable: true })); };
  return [
    // Accroche : on est dans la peau de Brenna, parade et mise à mort.
    { id: 'brenna-colosse', d: COM + 0.13, place: 'nuit', night: 4, hero: 'brenna', at: [0, 11.6, 3.14], watch: 0.45, mood: [[0, 'combat'], [1.2, 'village']], bot: true, fresh: true, pre: 0.05, seed: 9,
    foes: [['enclume', 0, 15.4]],
    until: (ctx) => { droit(); const p = ctx.player(), f = ctx.foes().list[0]; p.stamina = 28; p.skill.cooldown = 5; f.hp = Math.min(f.hp, f.maxHp * 0.32); f.rest = 0; f.next = f.spec.attacks.chaine; return f.state === 'windup'; },
    start: (ctx) => { ctx.__p1 = false; },
    each: (ctx) => { droit(); const p = ctx.player(), f = ctx.foes().list[0]; p.skill.cooldown = 5; if (!ctx.__p1) { p.stamina = 28; if (f?.state === 'stagger') { ctx.__p1 = true; p.stamina = 100; } } } },
    // Ce qu’il y a à garder, puis ceux qui en vivent.
    { id: 'mt_vasque', d: 1.5 * VIL, place: 'nuit', night: 4, hero: 'brenna', at: [14, 11.5, 3.14], watch: 0.15, sky: 'clair', mood: 'village', pre: 3, fov: 54, cam: [[5.4, 0.9, -3.9], [-2.2, 4.8, 7], [4.8, 0.9, -3.1], [-2.2, 4.8, 7]], fresh: true, in: 0.5, text: [{ lines: ['Depuis neuf siècles, la montagne garde un feu.'], from: 0.6 }] },
    { id: 'v-midi', d: VIL, place: 'village', hour: 11.85, sky: 'clair', mood: 'village', early: (g) => g.progress.setHour(12.01), pre: 5, fov: 24, follow: who('maud'), cam: [[-5, 1.4, 6.5], [0, 1.05, 0], [-4.8, 1.4, 6.7]] },
    { id: 'v-chien', d: VIL, place: 'village', hour: 15.85, sky: 'clair', mood: 'village', early: (g) => g.progress.setHour(16.01), pre: 11.3, fov: 23, follow: who('tobin'), cam: [[3.2, 1, 7.4], [-0.55, 0.7, 0], [3.4, 1, 7.4]] },
    { id: 'v-lanternes', d: 1.5 * VIL, place: 'village', hour: 20, sky: 'neige', mood: [[0, 'village'], [1.5 * VIL - 1, 'silence']], pre: 6, fov: 34, cam: [[2.2, 1.7, -21], [-1, 2.2, 0], [1.6, 1.7, -20.4], [-1, 2.2, 0]], text: [{ lines: ['En bas, on vit de sa chaleur.'], from: 0.7 }] },
    // La cloche d’en bas, le silence, un masque, puis la marche ; la musique part une mesure avant le premier coup.
    { id: 'mt_porte', d: 4, place: 'nuit', night: 4, hero: 'brenna', at: [14, 11.5, 3.14], watch: 0.2, sky: 'brume', mood: 'silence', pre: 6, fov: 46, cam: [[0, 3.4, 32], [0, 4.7, 10], [0, 3.3, 30.4], [0, 4.6, 10]], in: 0.5, text: [{ lines: ['Chaque nuit, ils remontent l’éteindre.'], from: 0.9 }], start: (ctx) => ctx.bus.emit('wave:warn', { gates: ['col'], from: [ctx.camera.position.clone().set(0, 1, 32)], time: 4 }) },
    { id: 'masque', d: 2.6, place: 'nuit', night: 4, hero: 'brenna', at: [4, 8, 0], watch: 0.1, sky: 'clair', mood: 'silence', pre: 0.1, fov: 26, cam: [[-4.55, 1.5, 16.1], [-5.1, 1.55, 17.8], [-4.6, 1.5, 16.2], [-5.1, 1.55, 17.8]],
    foes: [['rodeur', -5.2, 17.8]],
    until: (ctx) => { const f = ctx.foes().list[0]; f.thinkIn = 9; f.faceHero = false; f.wish.set(0, 0, 0); f.wishSpeed = 0; f.heading = 1.6; return f.t > 1; },
    each: (ctx, _g, t) => { const f = ctx.foes().list[0], k = Math.min(1, Math.max(0, (t - 0.1) / 1.3)); f.thinkIn = 9; f.heading = 1.6 + 1.18 * k * k * (3 - 2 * k); } },
    { id: 'colonne', d: 3.4, place: 'nuit', night: 4, hero: 'brenna', at: [3, 8, 0], watch: 0.1, sky: 'clair', mood: [[0, 'silence'], [3.4 - COM - 0.13, 'combat']], pre: 0.1, fov: 34, cam: [[1.3, 0.75, -8.5], [0, 1.7, -22], [1.0, 0.75, -9], [0, 1.7, -22]],
    foes: [['piocheur', 0, -19.5], ['rodeur', -1.8, -20.6], ['enclume', 2, -21.4], ['piocheur', -3.4, -21.8], ['arbaletrier', -0.4, -22.4], ['rodeur', 3.9, -22.8], ['piocheur', -2, -23.8], ['piocheur', 1.4, -24.2]],
    until: (ctx) => { let ok = true; for (const f of ctx.foes().list) { f.thinkIn = 9; f.faceHero = false; f.wish.set(0, 0, 1); f.wishSpeed = 1.4; ok = f.t > 1.4; } return ok; },
    each: (ctx) => { for (const f of ctx.foes().list) { f.thinkIn = 9; f.wish.set(0, 0, 1); } } },
    // Les quatre héros.
    { id: 'brenna-melee', d: COM, calm: 3, each: droit, place: 'nuit', night: 4, hero: 'brenna', at: [0, 11.8, 0], watch: 0.6, mood: 'combat', bot: true, fresh: true, pre: 0.6, seed: 3,
    foes: [['rodeur', 0, 7.6], ['piocheur', -1.6, 7], ['rodeur', 1.6, 7.1], ['rodeur', -0.8, 6.5], ['rodeur', 0.8, 6.4], ['piocheur', 2.5, 6.4]],
    until: (ctx) => { ctx.player().skill.cooldown = 5; return ctx.foes().list.some((f) => f.position.distanceTo(ctx.player().position) < 2.7); }, text: [{ name: true, lines: ['Brenna Valdrec', 'Épée et bouclier'], from: 0.05, to: 9 }] },
    { id: 'oric-enclume', d: COM, calm: 1.6, place: 'nuit', night: 4, hero: 'oric', at: [0, 11.8, 0], watch: 0.45, mood: 'combat', bot: true, fresh: true, pre: 0.05, seed: 7,
    foes: [['piocheur', 0, 7.6], ['rodeur', -1.5, 7.4], ['piocheur', 1.6, 7.3], ['rodeur', 2.9, 7.8], ['piocheur', -2.8, 7.6], ['rodeur', 0.8, 6.4], ['rodeur', -0.9, 6.2]],
    until: (ctx) => { const p = ctx.player(); p.stamina = 28; p.skill.cooldown = 5; return ctx.foes().list.filter((f) => f.position.distanceTo(p.position) < 3.9).length >= 4; },
    start: (ctx) => { ctx.__s = false; ctx.player().input.trail.direction = () => 'left'; },
    each: (ctx, _g, t) => { droit(); const p = ctx.player(); if (t < 1.15) p.stamina = 28; else if (t < 1.18) p.stamina = 100; if (!ctx.__s) { p.skill.cooldown = t < 0.12 ? 5 : 0; ctx.__s = t >= 0.12; } if (t > 1.7) delete p.input.trail.direction; }, text: [{ name: true, lines: ['Oric Tannefer', 'Marteau de forge'], from: 0.05, to: 9 }] },
    { id: 'oric-colosse', d: COM, place: 'nuit', night: 4, hero: 'oric', at: [0, 11.6, 0], watch: 0.5, mood: 'combat', bot: true, fresh: true, pre: 0.05, seed: 13,
    foes: [['enclume', 0, 7.4]],
    until: (ctx) => { const p = ctx.player(), f = ctx.foes().list[0]; p.stamina = 28; p.skill.cooldown = 9; f.hp = f.maxHp * 0.45; f.rest = 1; return f.position.distanceTo(p.position) < 3.3; },
    start: (ctx) => { ctx.__s = false; ctx.player().input.trail.direction = () => 'left'; },
    each: (ctx, _g, t) => { const p = ctx.player(); if (t < 0.6) p.stamina = 28; else if (t < 0.63) p.stamina = 100; if (!ctx.__s) { p.skill.cooldown = t < 0.12 ? 5 : 0; ctx.__s = t >= 0.12; } if (t > 1.7) delete p.input.trail.direction; }, text: [{ name: true, lines: ['Oric Tannefer', 'Marteau de forge'], from: -1, to: 0.8 }] },
    { id: 'sifa_trait', d: COM, place: 'nuit', night: 4, hero: 'sifa', at: [1.5, 14.5, S], watch: 0.45, mood: 'combat', pre: 0.05, calm: 9, foes: [['piocheur', 0.8, 20], ['rodeur', -1.2, 23.2], ['piocheur', 0, 25.2], ['rodeur', -1.4, 30]], ...main({ hero: 'sifa', go: 0.6, d: COM }), text: [{ name: true, lines: ['Sifa Corneval', 'Arc du col'], from: 0.05, to: 9 }] },
    { id: 'sifa_volee_neige', d: COM, place: 'nuit', night: 4, hero: 'sifa', at: [0, 20.5, S], watch: 0.45, mood: 'combat', pre: 0.05, calm: 9, fresh: true, foes: [...[-2, -1, 0, 1, 2].map((k) => ['rodeur', Math.sin(k * 0.105) * (k % 2 ? 6.3 : 5.1), 20.5 + Math.cos(k * 0.105) * (k % 2 ? 6.3 : 5.1)]), ['piocheur', 1.2, 30]], ...main({ hero: 'sifa', go: 0.3, skill: 0.12, d: COM }), text: [{ name: true, lines: ['Sifa Corneval', 'Arc du col'], from: -1, to: 0.8 }] },
    { id: 'ilse_lance', d: COM, place: 'nuit', night: 4, hero: 'ilse', at: [0, 15, S], watch: 0.45, mood: 'combat', pre: 0.05, calm: 3.5, fresh: true, foes: [['rodeur', 0, 21], ['piocheur', -1.4, 22.5], ['rodeur', 1.6, 23], ['piocheur', 0.4, 25], ['rodeur', -1, 26]], ...main({ hero: 'ilse', go: 0.9, skill: 99, d: COM }), text: [{ name: true, lines: ['Ilse Morvane', 'Lance et chaîne'], from: 0.05, to: 9 }] },
    { id: 'ilse_halage_neige', d: COM, place: 'nuit', night: 4, hero: 'ilse', at: [0, 17, S], watch: 0.45, mood: 'combat', pre: 0.05, calm: 9, fresh: true, foes: [['rodeur', 0, 21.8], ['rodeur', 0, 23.1], ['rodeur', 0, 24.4], ['piocheur', 0.8, 29]], ...main({ hero: 'ilse', go: 0.1, skill: 0.02, d: COM }), text: [{ name: true, lines: ['Ilse Morvane', 'Lance et chaîne'], from: -1, to: 0.8 }] },
    // La Fosse.
    { id: 'f-metal', d: 0.5 * COM, place: 'fosse', rival: 'hersande', hero: 'brenna', mood: 'combat', fresh: true, pre: 2, fov: 36, cam: [[4.2, 1.5, -6], [8.2, 1.75, -10], [4.5, 1.5, -5.8], [8.2, 1.75, -10]], text: [{ lines: ['Un contre un, dans la Fosse.'], from: 0.05, to: 9 }] },
    { id: 'f-salut', d: COM, place: 'fosse', rival: 'hersande', hero: 'brenna', mood: 'combat', fresh: true, pre: 1, fov: 34, until: (_c, g) => g.duel?.opponent?.pose.anim === 'salute', cam: [[-2.3, 1.2, -1.5], [0.35, 1.2, -5.5], [-2, 1.2, -1.7], [0.35, 1.2, -5.5]], text: [{ lines: ['Un contre un, dans la Fosse.'], from: -1, to: 1.9 }] },
    { id: 'f-parade', d: 0.5 * COM, place: 'fosse', rival: 'hersande', hero: 'brenna', mood: 'combat', bot: true, fresh: true, pre: 4, until: (c, g) => { if (!g.fosseOreille) { g.fosseOreille = true; c.bus.on('player:hurt', (e) => { g.fossePare = e.result === 'parried'; }); } const o = g.duel?.opponent, now = g.fossePare; g.fossePare = false; return !!(now && o?.open && o.position.distanceTo(c.player().position) < 2.7); } },
    { id: 'f-mahaut', d: COM, calm: 2.5, each: droit, place: 'fosse', rival: 'mahaut', hero: 'oric', seed: 11, mood: 'combat', bot: true, fresh: true, pre: 4, until: (c, g) => droit() || g.duel?.opponent?.open && g.duel.machine.fighter.hp < 150 && g.duel.opponent.position.distanceTo(c.player().position) < 2.8 },
    { id: 'f-final', d: COM, place: 'fosse', rival: 'gaspard', hero: 'brenna', mood: [[0, 'combat'], [COM - 1, 'boss']], bot: true, fresh: true, pre: 10, until: (c, g) => { if (!g.fosseGlas) { g.fosseGlas = true; c.bus.on('foe:death', () => { g.fosseMort = true; }); } const now = g.fosseMort; g.fosseMort = false; return !!now; } },
    // Vorgar.
    { id: 'eclipse', d: 3 * BOS, place: 'nuit', night: 5, hero: 'oric', at: [0, -16, 3.14], watch: 0.3, sky: 'clair', mood: 'boss', pre: 0.1, fov: 36, cam: [[-0.35, 0.8, -10.6], [0, 2.65, 0], [-0.35, 0.8, -10.4], [0, 2.65, 0]],
    foes: [['sonneur', 0, -0.6]],
    until: (ctx) => { const f = ctx.foes().list[0]; f.thinkIn = 9; f.faceHero = false; f.wish.set(0, 0, -1); f.wishSpeed = 0.75; return f.t > 1; },
    each: (ctx) => { const f = ctx.foes().list[0]; f.thinkIn = 9; f.wish.set(0, 0, -1); }, text: [{ name: true, lines: ['Vorgar', 'Le Sonneur'], from: 0.6, to: 4.4 }] },
    { id: 'duel', d: 2 * BOS, calm: 2.5, each: droit, place: 'nuit', night: 5, hero: 'oric', at: [0, 11.5, 3.14], watch: 0.7, sky: 'vent', mood: 'boss', bot: true, pre: 6, until: () => { droit(); return true; }, fresh: true, foes: [['sonneur', 0, 20]] },
    { id: 'lune', d: BOS, place: 'nuit', night: 5, hero: 'oric', at: [1.75, 11.7, 3.14], watch: 0.1, sky: 'clair', mood: [[0, 'boss'], [BOS - 1, 'silence']], pre: 0.1, fov: 46, cam: [[1.42, 0.45, 11.4], [0, 2.5, 14], [1.4, 0.45, 11.45], [0, 2.5, 14]],
    foes: [['sonneur', 0, 14]],
    until: (ctx) => { const f = ctx.foes().list[0]; f.thinkIn = 9; f.rest = 0; f.ringIn = 9; f.wish.set(0, 0, 0); f.wishSpeed = 0; return f.t > 1.5; },
    each: (ctx, _g, t) => { const f = ctx.foes().list[0]; if (f.state === 'move') { f.rest = 0; f.thinkIn = t < 0.7 ? 9 : 0; } else f.attackDir = 'left'; } },
    // L’aube, puis le titre.
    { id: 'mt_palit', d: 1.5 * DAW, place: 'nuit', night: 4, hero: 'brenna', at: [14, 11.5, 3.14], watch: 0.35, sky: 'clair', mood: [[0, 'silence'], [0.5 * DAW - 0.13, 'dawn']], pre: 2, fov: 48, cam: [[-24, 6.5, 19], [6, 5.4, 3.7], [-23, 6.5, 18.5], [7, 5.4, 3.2]], start: (ctx) => ctx.level().setDawn(0), each: (ctx, _g, t) => ctx.level().setDawn(t / 3.6), in: 0.6, text: [{ lines: ['Tenez jusqu’à l’aube.'], from: 1 }] },
    { id: 'mt_aube', d: DAW, place: 'nuit', night: 4, hero: 'brenna', at: [0, 11.5, 3.14], watch: 1, sky: 'clair', mood: 'dawn', pre: 2, fov: 44, cam: [[-11.8, 1.8, 2], [0, 4.2, 4.4], [-11, 1.8, 2.2], [0, 4.2, 4.4]], start: (ctx) => ctx.level().setDawn(1) },
    { id: 'titre', d: 2.5 * DAW, place: 'village', hour: 21, mood: 'dawn', pre: 2, in: 0.8, out: 0.9, dim: 0.72, fov: 40, cam: [[0, 1.5, 6.5], [0, 1.5, 0], [0, 1.5, 6.1], [0, 1.5, 0]], logo: ['Sur Mac et Windows. En développement.'] },
  ];
})(({ hero, go, skill = 99, d }) => {
  /* Joueur écrit d'avance : mêmes touches et même souris que le robot du jeu, mais un tir ou un coup bien placé. */
  let T = 0, held = false, since = 0, vx = 0, vy = 0, cast = false, prey = null, n = 0;
  const mouse = (on) => { if (held !== on) { held = on; since = 0; window.dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { button: 0, cancelable: true })); } };
  const key = (code) => { for (const k of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(k, { code, bubbles: true, cancelable: true })); };
  const play = (ctx) => {
    const dt = 1 / 60, p = ctx.player(), sifa = hero === 'sifa'; T += dt; since += dt; p.hp = ctx.stats().maxHp;
    const dist = (f) => Math.hypot(f.position.x - p.position.x, f.position.z - p.position.z), turn = (f) => { const a = Math.atan2(-(f.position.x - p.position.x), -(f.position.z - p.position.z)) - p.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
    const live = ctx.foes().list.filter((f) => f.alive && Math.abs(turn(f)) < 1.5);
    // On garde sa cible tant qu'elle tient debout.
    if (!prey?.alive || (!held && sifa)) prey = live.sort((a, b) => dist(a) - dist(b))[0] ?? null;
    if (!sifa && skill < 90) { const close = live.filter((f) => dist(f) < 3.4); if (close.length > 1) prey = close.sort((a, b) => Math.abs(turn(a)) - Math.abs(turn(b)))[0]; }
    let ex = 0, ey = -p.pitch;
    const wait = skill < 90 && T < skill + (sifa ? 0.35 : 0.84);
    if (wait) { const h = live[0]; if (!sifa && live.length) ex = live.slice(0, 3).reduce((a, f) => a + turn(f), 0) / Math.min(3, live.length); if (h) ey = Math.atan2(h.position.y + h.height * (sifa ? 0.91 : 0.65) - p.eye.y + (sifa ? 0.15 : 0), dist(h)) - p.pitch; }
    else if (prey) { const d = dist(prey); ex = turn(prey); ey = Math.atan2(prey.position.y + prey.height * (sifa ? 0.9 : 0.7) - p.eye.y + (sifa ? d * d * 0.0018 : 0), Math.max(0.8, d)) - p.pitch; }
    // Regard à ressort amorti : départ et arrivée sans à-coup.
    const w = sifa ? 10 : skill < 90 ? 11 : 13; vx += (ex * w * w - 2 * w * vx) * dt; vy += (ey * w * w - 2 * w * vy) * dt; p.yaw += vx * dt; p.pitch += vy * dt;
    if (!cast && T >= skill) { cast = true; key('KeyE'); }
    if (T < go || wait) return;
    if (sifa) { if (!held) { if (prey && since > 0.3) mouse(true); } else if (since > 0.76 && prey && Math.abs(ex) < 0.025 && Math.abs(ey) < 0.02) mouse(false); }
    else if (prey && dist(prey) < 3.5 && since > 0.42 && p.stamina > 15) {
      const near = live.filter((f) => dist(f) < 3.4).length;
      if (near > 1) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: n++ % 2 ? -14 : 14, movementY: 0 })); mouse(true); mouse(false); } else { key('KeyF'); since = 0; }
    }
  };
  const start = skill < 90 ? Math.max(0, skill - 0.15) : go + 0.35;
  return { until: (ctx) => { play(ctx); return T >= start; }, each: (ctx, _g, t) => { play(ctx); if (t > d - 0.04) mouse(false); } };
})];
