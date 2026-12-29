/** Son du jeu : tout est synthétisé au démarrage, rien n'est téléchargé. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Audio, Ctx } from '../core/types';
import { Ambience } from './ambience';
import { Bank } from './bank';
import { duelCues } from './cues/duel';
import { foeCues } from './cues/foes';
import { heroCues } from './cues/hero';
import { Later, playerOrNull } from './cues/kit';
import { worldCues } from './cues/world';
import { Mixer } from './mix/mixer';
import { Voices } from './mix/voices';
import { Conductor } from './music/conductor';
import type { Mood } from './music/moods';
import { Enclosure, levelOrNull } from './space';

interface Rig { ac: AudioContext; mix: Mixer; voices: Voices; later: Later; ambience: Ambience; music: Conductor; cues: { update(dt: number): void }[] }
const ear = new THREE.Vector3(), front = new THREE.Vector3(), up = new THREE.Vector3(), probe = new THREE.Vector3();
const HEAT_RANGE = 16;

export function createAudio(ctx: Ctx): Audio {
  const usable = typeof window !== 'undefined' && typeof AudioContext !== 'undefined';
  const bank = new Bank(), enclosure = new Enclosure();
  let rig: Rig | null = null, mood: Mood = 'silence', nights = 0, sleep = 0, failed = false;
  if (usable) bank.warm();

  const build = (): Rig => {
    const ac = new AudioContext({ latencyHint: 'interactive' });
    const mix = new Mixer(ac, ctx), voices = new Voices(mix, bank), later = new Later(), kit = { ctx, voices, mix, later };
    voices.occluded = (p) => {
      const l = levelOrNull(ctx);
      return !!l && !l.lineOfSight(ear, probe.set(p.x, Math.max(p.y, l.heightAt(p.x, p.z) + 0.8), p.z));
    };
    const music = new Conductor(mix, bank);
    music.setMood(mood, nights);
    return { ac, mix, voices, later, ambience: new Ambience(mix, bank, voices), music, cues: [heroCues(kit), foeCues(kit), worldCues(kit), duelCues(kit)] };
  };
  const wake = () => {
    if (!rig || document.hidden) return;
    window.clearTimeout(sleep); sleep = 0;
    const { ac, mix } = rig;
    if (ac.state === 'running') mix.setOpen(true);
    else void ac.resume().then(() => { if (!document.hidden) mix.setOpen(true); }).catch(() => { /* le prochain geste réessaiera */ });
  };
  const hush = () => {
    if (!rig) return;
    const { ac, mix } = rig;
    mix.setOpen(false);
    // Le temps d'un fondu court, puis l'horloge audio s'arrête : musique et effets reprendront où ils en étaient.
    window.clearTimeout(sleep);
    sleep = window.setTimeout(() => { if (document.hidden) void ac.suspend(); }, 70);
  };
  if (usable) document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else wake(); });

  ctx.bus.on('settings:changed', () => rig?.mix.applySettings());
  ctx.bus.on('air:gust', (e) => rig?.ambience.blow(e.time));

  const listen = (r: Rig) => {
    const l = r.ac.listener, m = ctx.camera.matrixWorld.elements;
    ear.set(m[12]!, m[13]!, m[14]!); front.set(-m[8]!, -m[9]!, -m[10]!).normalize(); up.set(m[4]!, m[5]!, m[6]!).normalize();
    r.voices.ear.x = ear.x; r.voices.ear.y = ear.y; r.voices.ear.z = ear.z;
    if (l.positionX) {
      l.positionX.value = ear.x; l.positionY.value = ear.y; l.positionZ.value = ear.z;
      l.forwardX.value = front.x; l.forwardY.value = front.y; l.forwardZ.value = front.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else { l.setPosition(ear.x, ear.y, ear.z); l.setOrientation(front.x, front.y, front.z, up.x, up.y, up.z); }
  };
  /** Nombre et poids des Sourds proches, et santé du héros : la musique se serre avec le danger. */
  const heat = (): number => {
    const p = playerOrNull(ctx);
    if (!p) return 0;
    let h = 0;
    try {
      const list = ctx.foes().list;
      for (let i = 0; i < list.length; i++) {
        const f = list[i]!; if (!f.alive) continue;
        const d = Math.hypot(f.position.x - p.position.x, f.position.z - p.position.z);
        if (d < HEAT_RANGE) h += (1 - d / HEAT_RANGE) * (isChief(f.kind) ? 5 : f.kind === 'enclume' ? 2 : 1);
      }
      if (h > 0 && p.hp < ctx.stats().maxHp * 0.3) h += 1;
    } catch { return 0; }
    return Math.min(1, h / 4.5);
  };

  return {
    unlock() {
      if (!usable || failed) return;
      if (!rig) {
        try { rig = build(); } catch (e) { failed = true; console.warn('[audio] indisponible, le jeu continue sans son', e); return; }
      }
      wake();
    },
    setMood(m, n = nights) { mood = m; nights = n; rig?.music.setMood(m, n); },
    applySettings() { rig?.mix.applySettings(); },
    update(dt) {
      if (!rig || rig.ac.state !== 'running') return;
      const step = Math.min(dt, 0.1), level = levelOrNull(ctx);
      listen(rig);
      enclosure.update(ctx, level, ear, step);
      rig.mix.setEnclosure(enclosure.value, level?.id === 'village');
      rig.later.update(step);
      for (let i = 0; i < rig.cues.length; i++) rig.cues[i]!.update(step);
      rig.ambience.update(step, level, enclosure.value, mood === 'dawn', ctx.hour?.() ?? 10, mood === 'combat' || mood === 'boss', ctx.weather?.() ?? 'calme');
      rig.music.setHeat(heat(), step);
    },
  };
}
