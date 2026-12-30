/** Acier, éclats, poussière, neige, ondes de choc et grands moments. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import type { Dir, Surface } from '../core/types';
import { clamp } from '../core/math';
import type { FxKit } from './kit';
import { M } from './recipes';

const p = new THREE.Vector3(), n = new THREE.Vector3();
/** Point de contact d'une garde, à l'écran : (droite, haut). */
const GUARD: Record<Dir, readonly [number, number]> = { left: [-0.24, -0.08], right: [0.24, -0.08], up: [0, 0.16], down: [0, -0.3] };

export class Impacts {
  /** Onde du marteau : retardée jusqu'à la frappe. */
  private anvilIn = -1;
  constructor(private readonly kit: FxKit) {}

  sparks(at: THREE.Vector3, nx: number, ny: number, nz: number, count: number, speed: number, size = 1): void {
    const k = this.kit;
    for (let i = k.n(count); i > 0; i--) {
      const s = speed * (0.25 + k.r() * k.r() * 1.1), w = 0.85;
      k.matter.emit(M.spark, at.x, at.y, at.z, (nx + k.r(-w, w)) * s, (ny + k.r(-w, w)) * s + 0.8, (nz + k.r(-w, w)) * s, size * k.r(0.6, 1.3), k.r(0.4, 1.3));
    }
  }
  private chips(kind: typeof M.chip, at: THREE.Vector3, count: number, up: number): void {
    const k = this.kit;
    for (let i = k.n(count); i > 0; i--) k.matter.emit(kind, at.x, at.y, at.z, k.r(-1.6, 1.6), k.r(0.6, 1) * up, k.r(-1.6, 1.6), k.r(0.5, 1.4), k.r(0.6, 1.1));
  }

  guard(e: GameEvents['player:hurt']): void {
    const k = this.kit, parry = e.result === 'parried', [gx, gy] = GUARD[e.dir];
    n.set(e.from.x - k.eye.x, 0, e.from.z - k.eye.z);
    if (n.lengthSq() < 1e-4) n.copy(k.forward);
    n.normalize();
    p.copy(k.eye).addScaledVector(k.forward, 0.5).addScaledVector(n, 0.32).addScaledVector(k.right, gx).addScaledVector(k.up, gy);
    if (parry) {
      this.sparks(p, n.x * 0.5, 0.45, n.z * 0.5, 46, 6.5);
      k.matter.emit(M.flash, p.x, p.y, p.z, 0, 0, 0, 1.1, 1.5);
      k.matter.emit(M.flash, p.x, p.y, p.z, 0, 0, 0, 0.5, 2.2);
      k.flash(p, 0xffc27a, 16, 0.2);
    } else {
      const s = clamp(0.5 + e.amount / 30, 0.5, 1.2);
      this.sparks(p, n.x * 0.3, 0.2, n.z * 0.3, 16 * s, 4);
      this.chips(M.splinter, p, 4 * s, 1.4);
      k.matter.emit(M.flash, p.x, p.y, p.z, 0, 0, 0, 0.55 * s);
      k.flash(p, 0xffa050, 7 * s, 0.12);
    }
  }

  /** La glace vole en éclats, sans une étincelle. */
  ice(at: THREE.Vector3, open: boolean): void {
    const k = this.kit; this.puff(at, 'snow', open ? 6 : 3, 0.9);
    for (let i = k.n(open ? 40 : 18); i > 0; i--) k.matter.emit(M.flake, at.x + k.r(-0.5, 0.5), at.y, at.z + k.r(-0.5, 0.5), k.r(-1.8, 1.8), k.r(1.2, 3.6), k.r(-1.8, 1.8), k.r(0.8, 1.8), k.r(0.6, 1.1));
  }
  clang(e: GameEvents['world:clang']): void {
    const k = this.kit, q = e.point;
    n.set(k.eye.x - q.x, 0.6, k.eye.z - q.z).normalize();
    switch (e.surface) {
      case 'metal': this.sparks(q, n.x, 0.5, n.z, 26, 5); k.matter.emit(M.flash, q.x, q.y, q.z, 0, 0, 0, 0.7); k.flash(q, 0xffb060, 8, 0.13); break;
      case 'stone': this.sparks(q, n.x, 0.45, n.z, 12, 4); this.chips(M.chip, q, 7, 2.4); this.puff(q, 'stone', 3, 0.8); k.matter.emit(M.flash, q.x, q.y, q.z, 0, 0, 0, 0.45); break;
      case 'wood': this.chips(M.splinter, q, 12, 2.6); this.puff(q, 'wood', 2, 0.6); break;
      default: this.puff(q, e.surface, 4, 1);
    }
  }

  /** Bouffée de matière du sol. */
  puff(at: THREE.Vector3, s: Surface, count: number, power: number): void {
    const k = this.kit;
    if (s === 'metal') return;
    const snow = s === 'snow', spec = snow ? M.snow : M.dust;
    for (let i = k.n(count); i > 0; i--) k.matter.emit(spec, at.x + k.r(-0.1, 0.1), at.y + 0.06, at.z + k.r(-0.1, 0.1), k.r(-1, 1) * power, k.r(0.3, 1.2) * power, k.r(-1, 1) * power, k.r(0.5, 1) * (0.4 + power * 0.6), k.r(0.7, 1.2));
    if (snow) for (let i = k.n(count * 2); i > 0; i--) k.matter.emit(M.flake, at.x, at.y + 0.05, at.z, k.r(-1.6, 1.6) * power, k.r(0.8, 2.6) * power, k.r(-1.6, 1.6) * power, k.r(0.6, 1.4), k.r(0.6, 1.2));
  }

  /** Anneau de poussière ou de neige qui fuit le point d'impact, et onde au sol. */
  slam(at: THREE.Vector3, radius: number, wave = true): void {
    const k = this.kit, s = k.surface(at.x, at.z), snow = s === 'snow', y = at.y;
    if (wave) k.matter.emit(M.shock, at.x, y + 0.08, at.z, 0, 0, 0, radius * 2.1);
    for (let i = k.n(26), t = i; i > 0; i--) {
      const a = i / t * 6.283 + k.r(-0.12, 0.12), c = Math.cos(a), z = Math.sin(a), v = radius * k.r(1.6, 2.7), r = radius * 0.15;
      k.matter.emit(snow ? M.snow : M.dust, at.x + c * r, y + 0.12, at.z + z * r, c * v, k.r(0.2, 1), z * v, k.r(1, 1.9), k.r(0.8, 1.3));
    }
    p.set(at.x, y + 0.08, at.z);
    if (snow) for (let i = k.n(26); i > 0; i--) k.matter.emit(M.flake, p.x, p.y, p.z, k.r(-3.4, 3.4), k.r(1.5, 5), k.r(-3.4, 3.4), k.r(0.8, 1.8), k.r(0.9, 1.5));
    else { this.chips(M.chip, p, 16, 4.2); this.sparks(p, 0, 0.7, 0, s === 'dirt' ? 6 : 22, 5.5); }
    k.flash(p, 0xffa050, 9, 0.2);
  }

  landed(e: GameEvents['telegraph']): void {
    if (e.shape === 'circle' || e.shape === 'ring') this.slam(e.at, e.radius ?? 3);
    else if (e.shape === 'charge') this.puff(e.at, this.kit.surface(e.at.x, e.at.z), 7, 1.4);
  }

  horn(at: THREE.Vector3, radius: number): void {
    const k = this.kit;
    k.matter.emit(M.shockHorn, at.x, at.y + 0.1, at.z, 0, 0, 0, radius * 2.1);
    k.matter.emit(M.shockHorn, at.x, at.y + 0.5, at.z, 0, 0, 0, radius * 1.7, 1.15, 0.09, 0.6);
    for (let i = k.n(30), t = i; i > 0; i--) {
      const a = i / t * 6.283, c = Math.cos(a), s = Math.sin(a), v = radius * k.r(1.5, 2.4);
      // Départ à un mètre : le banc de brume ne bouche jamais la vue du héros.
      k.matter.emit(M.fog, at.x + c, at.y + k.r(0.15, 0.7), at.z + s, c * v, k.r(0, 0.5), s * v, k.r(0.5, 0.9), k.r(0.8, 1.3));
    }
  }

  /** Cor des profondeurs : la brume rentre vers le héros et s'arrête à un mètre et demi de lui. */
  inhale(at: THREE.Vector3, radius: number, time: number): void {
    const k = this.kit;
    for (let i = k.n(44), t = i; i > 0; i--) {
      const a = i / t * 6.283 + k.r(-0.1, 0.1), c = Math.cos(a), s = Math.sin(a), r = radius * k.r(0.6, 1), v = -(r - 1.5) / Math.max(0.2, time) * k.r(0.8, 1.2);
      k.matter.emit(M.fog, at.x + c * r, at.y + k.r(0.1, 0.5), at.z + s * r, c * v, k.r(0, 0.2), s * v, k.r(0.5, 0.9), k.r(0.6, 0.9), k.r(0, time * 0.5));
      if (i % 2) k.matter.emit(M.flake, at.x + c * r, at.y + 0.1, at.z + s * r, c * v, k.r(0.3, 1), s * v, k.r(0.7, 1.3), k.r(0.5, 0.8));
    }
  }
  /** Couronne d'étincelles au ras du sol. */
  ring(at: THREE.Vector3, radius: number): void {
    const k = this.kit;
    for (let i = k.n(28), t = i; i > 0; i--) {
      const a = i / t * 6.283, c = Math.cos(a), s = Math.sin(a), v = k.r(1, 2.4);
      k.matter.emit(M.spark, at.x + c * radius * 0.6, at.y + 0.12, at.z + s * radius * 0.6, c * v, k.r(0.8, 2.2), s * v, k.r(0.7, 1.2), k.r(0.6, 1.2));
    }
  }

  /** Gestes de maîtrise : toujours au ras du sol ou sur la cible, jamais devant les yeux. */
  art(e: GameEvents['player:art']): void {
    const s = this.kit.surface(e.at.x, e.at.z);
    if (e.id === 'fracas') this.slam(e.at, e.radius * 0.8, false);
    else if (e.id === 'defi' || e.id === 'rempart' || e.id === 'seisme') this.slam(e.at, e.radius);
    else if (e.id === 'ronde' || e.id === 'couronne' || e.id === 'moulinet' || e.id === 'faucheuse') this.ring(e.at, e.radius);
    else if (e.id === 'tour_ecart') { this.slam(e.at, e.radius, false); this.puff(e.at, s, 10, 1.4); }
    else if (e.id === 'appui_avant' || e.id === 'appui_cote' || e.id === 'appui_arriere') this.puff(e.at, s, 8, 1.2);
    else if (e.id === 'accent_foule') { this.slam(e.at, e.radius, false); this.puff(e.at, s, 10, 1.4); }
    else if (e.id === 'frappe_cote' || e.id === 'frappe_plein') this.motes(e.at, 8, 0.6);
    else if (e.id === 'frappe_haut' || e.id === 'frappe_estoc' || e.id === 'frappe_vif') this.motes(e.at, 6, 0.35, M.ember);
    else if (e.id === 'fin_foule') { this.slam(e.at, e.radius); this.motes(e.at, 12, 0.9, M.ember); }
    else if (e.id === 'fin_ecart' || e.id === 'fin_peine') this.motes(e.at, 12, 0.6);
    else if (e.id === 'renonce_esquive') this.puff(e.at, 'dirt', 7, 1.2);
    else if (e.id === 'renonce_tenu') { this.puff(e.at, 'stone', 5, 1); this.motes(e.at, 8, 0.6); }
    else if (e.id === 'noeud_tendu') this.motes(e.at, 6, 0.5);
    else if (e.id === 'noeud_joue') this.motes(e.at, 14, 0.7, M.ember);
    else if (e.id === 'renonce_charge') this.motes(e.at, 8, 0.6);
    else if (e.id === 'renonce_competence') { this.ring(e.at, 5); this.puff(e.at, 'dirt', 8, 1.4); }
    else if (e.id === 'temper_racine') this.puff(e.at, 'dirt', 2, 0.6);
    else if (e.id === 'temper_rendu' || e.id === 'temper_retenu' || e.id === 'temper_delie' || e.id === 'temper_pose') this.motes(e.at, 8, 0.6);
    else if (e.id === 'attente_feu') this.motes(e.at, 18, 0.8, M.ember);
    else if (e.id === 'attente_porte') this.motes(e.at, 8, 0.5);
    else if (e.id === 'attente_appel') this.motes(e.at, 14, 0.8);
    else if (e.id === 'souffle_pose' || e.id === 'souffle_champ') this.puff(e.at, s, 4, 0.7);
    else if (e.id === 'souffle_force') this.motes(e.at, 5, 0.4, M.ember);
    else if (e.id === 'alliage_souffle' || e.id === 'alliage_fil') this.motes(e.at, 12, 0.8, M.ember);
    else if (e.id === 'contre_garde' || e.id === 'contre_esquive' || e.id === 'contre_arret') this.motes(e.at, 9, 0.6, M.ember);
    else if (e.id === 'repas_faim' || e.id === 'repas_table') this.motes(e.at, 12, 0.7, M.leaf);
    else if (e.id === 'repas_pouce') this.motes(e.at, 10, 0.7);
    else if (e.id === 'voeu_rompu') this.puff(e.at, 'dirt', 6, 0.9);
    else if (e.id === 'voeu_garde') { this.puff(e.at, 'dirt', 7, 1.2); this.motes(e.at, 6, 0.6, M.ember); }
    else if (e.id === 'voeu_esquive' || e.id === 'voeu_competence') this.motes(e.at, 12, 0.8, M.ember);
    else if (e.id === 'alliage_poids') { this.puff(e.at, 'dirt', 7, 1.2); this.motes(e.at, 6, 0.6, M.ember); }
    else if (e.id === 'conviction_don' || e.id === 'conviction_prise') this.motes(e.at, 7, 0.5, M.ember);
    else if (e.id === 'conviction_merci') this.puff(e.at, 'dirt', 3, 0.6);
    else if (e.id === 'regard_seul') this.motes(e.at, 6, 0.35, M.ember);
    else if (e.id === 'regard_tour' || e.id === 'regard_blesse') this.puff(e.at, s, 7, 1);
    else if (e.id === 'sursaut_tete') this.motes(e.at, 16, 0.8, M.ember);
    else if (e.id === 'sursaut_mur') this.motes(e.at, 14, 0.7);
    else if (e.id === 'sursaut_large') this.puff(e.at, s, 16, 1.6);
    else if (e.id === 'serie_va') this.puff(e.at, s, 6, 1);
    else if (e.id === 'serie_retrait') this.motes(e.at, 6, 0.5);
    else if (e.id === 'serie_croix' || e.id === 'serie_pointe' || e.id === 'serie_relais' || e.id === 'serie_dague') this.motes(e.at, 8, 0.45, M.ember);
    else if (e.id === 'fin_suite') this.motes(e.at, 8, 0.45, M.ember);
    else if (e.id === 'elan_sommet') { this.slam(e.at, e.radius); this.motes(e.at, 18, 1.1, M.ember); }
    else if (e.id === 'elan_sang') this.motes(e.at, 8, 0.7, M.ember);
    else if (e.id === 'corps_bras') { this.slam(e.at, e.radius, false); this.puff(e.at, s, 10, 1.4); }
    else if (e.id === 'corps_coffre') this.motes(e.at, 14, 0.8, M.ember);
    else if (e.id === 'corps_souffle') this.motes(e.at, 12, 0.7);
    else if (e.id === 'corps_pied') this.puff(e.at, s, 8, 1.2);
    else if (e.id === 'accent_peine') this.motes(e.at, 14, 0.8, M.ember);
    else if (e.id === 'tour_ecorce') this.motes(e.at, 16, 0.9, M.ember);
    else if (e.id === 'tour_reprise') this.motes(e.at, 12, 0.7);
    else if (e.id === 'tour_elan') this.puff(e.at, s, 10, 1.4);
    else if (e.id === 'trempe_braise' || e.id === 'tour_braises') { this.kit.matter.emit(M.shockFire, e.at.x, e.at.y + 0.08, e.at.z, 0, 0, 0, e.radius, 0.9); this.sparks(e.at, 0, 0.8, 0, 16, 4); }
    else if (e.id === 'grave_effroi') this.sparks(e.at, 0, 1.1, 0, 12, 3);
    else if (e.id === 'grave_moisson') this.motes(e.at, 10, 0.7);
    else if (e.id === 'grave_deroute') { this.ring(e.at, e.radius); this.puff(e.at, s, 8, 1.2); }
    else if (e.id === 'trempe_huile') this.motes(e.at, 9, 0.6);
    else if (e.id === 'serment') this.motes(e.at, 12, 0.8);
    else if (e.id === 'percee' || e.id === 'bond' || e.id === 'belier' || e.id === 'repli' || e.id === 'fer_de_lance' || e.id === 'enclume') this.puff(e.at, s, 10, 1.4);
    else this.sparks(e.at, 0, 0.6, 0, 8, 3);
  }
  /** La chaîne se tend : la prise décolle du sol. */
  chain(e: GameEvents['player:chain']): void { this.puff(e.at, this.kit.surface(e.at.x, e.at.z), 9, 1.3); }
  skill(e: GameEvents['player:skill']): void {
    const k = this.kit, q = k.ctx.player().position, st = k.ctx.stats(), hero = st.skill ?? st.hero;
    if (hero === 'oric') { this.anvilIn = 0.42; return; }
    if (hero === 'brenna') {
      k.matter.emit(M.shockFire, q.x, q.y + 0.1, q.z, 0, 0, 0, 7);
      this.motes(q, 26, Math.min(2, e.duration * 0.3));
    }
  }
  private motes(q: THREE.Vector3, count: number, life: number, spec = M.mote): void {
    const k = this.kit;
    for (let i = k.n(count); i > 0; i--) {
      const a = k.r(0, 6.283), r = k.r(0.8, 1.7);
      k.matter.emit(spec, q.x + Math.cos(a) * r, q.y + k.r(0.05, 0.9), q.z + Math.sin(a) * r, -Math.sin(a) * 0.9, k.r(0.5, 1.8), Math.cos(a) * 0.9, k.r(0.6, 1.4), life * k.r(0.6, 1));
    }
  }
  levelUp(): void { const q = this.kit.ctx.player().position; this.kit.matter.emit(M.shockFire, q.x, q.y + 0.08, q.z, 0, 0, 0, 4, 1.3); this.motes(q, 34, 1.2); }
  /** Butin de la route : une poignée de neige, un éclat d'or, davantage pour une belle trouvaille. */
  /** Des pattes dans la neige. */ scratch(at: { x: number; y: number; z: number }): void { p.set(at.x, at.y, at.z); this.puff(p, this.kit.surface(p.x, p.z), 4, 1); }
  take(at: THREE.Vector3, rare: boolean): void {
    const k = this.kit; this.puff(at, k.surface(at.x, at.z), rare ? 9 : 5, 0.9); this.motes(at, rare ? 26 : 10, rare ? 0.9 : 0.6);
    if (rare) k.matter.emit(M.shockFire, at.x, at.y + 0.06, at.z, 0, 0, 0, 1.5, 0.9);
  }
  /** Reflets qui montent d'un objet à ramasser : on le voit de loin sans qu'une flèche le montre. */
  glint(at: THREE.Vector3): void { const k = this.kit; k.matter.emit(M.mote, at.x + k.r(-0.2, 0.2), at.y + k.r(0.1, 0.4), at.z + k.r(-0.2, 0.2), k.r(-0.06, 0.06), k.r(0.25, 0.6), k.r(-0.06, 0.06), k.r(0.9, 1.8), k.r(0.9, 1.6)); }
  /** Souffle chaud d'une porte ouverte sur la coulée : des braises montent le long des marches. */
  draught(at: THREE.Vector3, count: number): void {
    const k = this.kit; for (let i = k.n(count); i > 0; i--) k.matter.emit(M.ember, at.x + k.r(-0.5, 0.5), at.y + k.r(0.05, 0.5), at.z + k.r(-0.5, 0.5), k.r(-0.15, 0.15), k.r(0.5, 1.5), k.r(-0.15, 0.15), k.r(0.6, 1.1), k.r(1.2, 2.2));
  }
  /** Trois coups sur l'enclume de Maud : gerbes d'étincelles et braises. */
  forge(at: THREE.Vector3, rare: boolean): void {
    for (let i = 0; i < 3; i++) this.sparks(at, (i - 1) * 0.5, 0.8, 0.3, rare ? 40 : 22, 4.5 + i);
    this.motes(at, rare ? 30 : 14, 0.5, M.ember); this.kit.flash(at, 0xffa050, rare ? 20 : 12, 0.35);
  }
  pickup(e: GameEvents['pickup']): void { this.motes(e.at, 7, 0.55, e.what === 'food' ? M.leaf : M.mote); }

  /** Arme unique : la colonne se dresse devant le héros, pas sur lui, pour qu'il la voie. */
  unique(): void {
    const k = this.kit, q = k.ctx.player().position, l = Math.hypot(k.forward.x, k.forward.z) || 1;
    p.set(q.x + k.forward.x / l * 4, 0, q.z + k.forward.z / l * 4); p.y = k.ground(p.x, p.z);
    k.matter.emit(M.column, p.x, p.y, p.z, 0, 0, 0);
    k.matter.emit(M.column, p.x, p.y, p.z, 0, 0, 0, 0.45, 1.25);
    for (let i = 0; i < 3; i++) k.matter.emit(M.shockFire, p.x, p.y + 0.08, p.z, 0, 0, 0, 4 + i * 3, 1.7, i * 0.22);
    for (let i = k.n(90); i > 0; i--) {
      const a = k.r(0, 6.283), r = k.r(0.1, 1.1);
      k.matter.emit(M.ember, p.x + Math.cos(a) * r, p.y + k.r(0, 0.6), p.z + Math.sin(a) * r, Math.cos(a) * k.r(0, 1.2), k.r(1, 5.5), Math.sin(a) * k.r(0, 1.2), k.r(0.7, 1.7), k.r(0.8, 1.6), k.r(0, 1.3));
    }
    this.motes(q, 24, 1.6); p.y += 1.6; k.flash(p, 0xffb050, 40, 1.6);
  }

  step(e: GameEvents['player:step']): void {
    const k = this.kit;
    if (!e.run && e.surface !== 'snow') return;
    p.copy(k.ctx.player().position); this.puff(p, e.surface, e.run ? 2 : 1, e.run ? 0.55 : 0.3);
  }
  dodge(): void { p.copy(this.kit.ctx.player().position); this.puff(p, this.kit.surface(p.x, p.z), 6, 1.1); }

  /** Esquive parfaite : un anneau pâle au sol et le givre qu'il soulève, rien à hauteur d'yeux. */
  perfect(at: THREE.Vector3): void {
    const k = this.kit, y = k.ground(at.x, at.z);
    k.matter.emit(M.shockHorn, at.x, y + 0.08, at.z, 0, 0, 0, 3.4, 0.8);
    for (let i = k.n(16), t = i; i > 0; i--) {
      const a = i / t * 6.283, c = Math.cos(a), s = Math.sin(a);
      k.matter.emit(M.flake, at.x + c * 0.6, y + 0.1, at.z + s * 0.6, c * k.r(1.6, 3), k.r(0.8, 2), s * k.r(1.6, 3), k.r(0.8, 1.4), k.r(0.6, 1));
    }
  }
  /** Bourrade : poussière chassée devant le héros, éclats seulement si elle a porté. */
  shove(hits: number): void {
    const k = this.kit, q = k.ctx.player().position, l = Math.hypot(k.forward.x, k.forward.z) || 1, fx = k.forward.x / l, fz = k.forward.z / l;
    n.set(q.x + fx * 0.8, 0, q.z + fz * 0.8); n.y = k.ground(n.x, n.z);
    const snow = k.surface(n.x, n.z) === 'snow';
    for (let i = k.n(hits > 0 ? 9 : 4); i > 0; i--) {
      const v = k.r(1.5, 4), w = k.r(-1.1, 1.1);
      k.matter.emit(snow ? M.snow : M.dust, n.x, n.y + 0.1, n.z, fx * v - fz * w, k.r(0.2, 0.9), fz * v + fx * w, k.r(0.6, 1.1), k.r(0.6, 1));
    }
    if (hits <= 0) return;
    p.set(q.x + fx * 1.1, k.eye.y - 0.45, q.z + fz * 1.1);
    this.sparks(p, fx * 0.7, 0.2, fz * 0.7, 10, 3.4); this.chips(M.splinter, p, 3, 1.2);
  }

  update(dt: number): void {
    if (this.anvilIn < 0) return;
    this.anvilIn -= dt;
    if (this.anvilIn >= 0) return;
    const k = this.kit, q = k.ctx.player().position, l = Math.hypot(k.forward.x, k.forward.z) || 1;
    p.set(q.x + k.forward.x / l * 0.9, q.y, q.z + k.forward.z / l * 0.9); p.y = k.ground(p.x, p.z);
    n.copy(p); // L'anneau de l'onde est dessiné par le joueur, au rythme exact des dégâts.
    const arts = k.ctx.stats().arts;
    if (arts?.includes('faille')) { for (let i = 0; i < 6; i++) { p.set(n.x + k.forward.x / l * i * 2, 0, n.z + k.forward.z / l * i * 2); p.y = k.ground(p.x, p.z); this.puff(p, k.surface(p.x, p.z), 8, 1.8); } }
    else this.slam(n, 5, false);
    p.set(n.x, n.y + 0.1, n.z); this.sparks(p, 0, 0.8, 0, 40, 8);
  }
  clear(): void { this.anvilIn = -1; }
}
