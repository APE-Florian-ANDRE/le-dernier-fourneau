/** Reçoit les images du tournage et les passe à ffmpeg, puis reçoit la bande son. Usage : node tools/teaser/serveur.mjs <dossier> */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const { WebSocketServer } = createRequire(new URL('../../server/package.json', import.meta.url))('ws');
const out = resolve(process.argv[2] ?? 'teaser'); mkdirSync(out, { recursive: true });
// Seulement cette machine, seulement la page du serveur de développement.
const wss = new WebSocketServer({ host: '127.0.0.1', port: 5312, maxPayload: 256e6, verifyClient: ({ origin }) => /^http:\/\/localhost:\d+$/.test(origin ?? '') });
wss.on('connection', (ws) => {
  let ff = null, name = 'essai';
  ws.on('close', () => { try { ff?.stdin.end?.(); } catch { /* déjà fermé */ } });
  ws.on('message', (data, binary) => {
    if (binary) { if (ff && !ff.stdin.write(data)) ff.stdin.once('drain', () => ws.send('suite')); else ws.send('suite'); return; }
    const m = JSON.parse(String(data));
    if (m.do === 'film') {
      name = m.name.replace(/[^\w-]/g, '');
      ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(m.fps), '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', m.final ? 'slow' : 'veryfast', '-crf', m.final ? '15' : '22', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', join(out, `${name}-image.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
      ff.on('close', (c) => { console.log('image', name, c); ws.send('image'); }); ws.send('suite');
    } else if (m.do === 'coupe') ff?.stdin.end();
    else if (m.do === 'son') { ff = { stdin: { write: (d) => { writeFileSync(join(out, `${name}-son.f32`), d); return true; } } }; ws.send('suite'); }
    else if (m.do === 'notes') { writeFileSync(join(out, `${name}-notes.json`), JSON.stringify(m.notes, null, 1)); ws.send('suite'); }
  });
});
console.log('prêt', out);
