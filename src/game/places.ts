/** Lieux en mémoire : deux au plus, un seul affiché. On y va derrière un écran (`load`), ou en marchant (`approach`, puis `cross`). */
import { Ahead } from './ahead';
import { Antechamber, keepPrograms } from './antechamber';
import * as THREE from 'three';
import { armsOf } from '../core/looks';
import { dropSkeletons, type AssetLibrary } from '../core/assets';
import { FramePacer } from '../core/pace';
import { isNight } from '../core/route';
import type { Ctx, FoeKind, HeroId, Level, LevelId, Look, ModelId, NeighbourId, NightSpec } from '../core/types';
import { NIGHTS } from '../foes/nights';
import { createLevel } from '../world';
import { goodsOf } from '../world/village/logis';
import { councilModels } from '../world/village/conseil';
import { tracesModels } from '../world/village/indices';
import { OUT } from '../world/village/revival';
import { LOAF_MODEL, SLAG_MODEL } from './balance';

/** Le héros et ses armes, gardés d'un lieu à l'autre. */
const HERO: readonly ModelId[] = ['fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_fleche', 'w_dague', 'w_lance', 'w_grappin', 'w_maillon',
  'm_bande', 'm_ruban', 'm_bracelet', 'm_braise', 'm_virole'];
/** Sourds qui barrent la route : ils arrivent avec le chemin, pour être à leur place avant qu'on les voie, quel que soit le côté où l'on court. */
export const ROAD_FOES: readonly FoeKind[] = ['rodeur', 'piocheur'];
/** Décor de chaque lieu : chargé en y allant, libéré en le quittant. Un modèle oublié ici s'affiche en volume de remplacement. */
export const MODELS: Readonly<Record<LevelId, readonly ModelId[]>> = {
  village: ['n_maud', 'n_anselin', 'n_lise', 'n_tobin', 'n_bremond', 'n_odile', 'a_chien', 'a_corbeau', 'a_corbeau_vol', 'p_enclume', 'p_coffre', 'p_soufflet', 'p_tonneau', 'p_charrette', 'p_mannequin', 'p_ratelier', 'p_banniere', 'p_etal', 'p_brasero',
    'p_aieule', 'p_poche', 'p_memorial', 'p_cairn', 'p_lanterne', 'p_ruban', 'p_wagonnet', 'p_fournee', 'p_glas', 'p_traineau', 'p_seau_plein'],
  // Lise et Tobin sont les modèles du village : en marchant, ils passent d'un lieu à l'autre sans se recharger.
  chemin: ['n_hughes', 'n_thecle', 'n_lise', 'n_tobin', 'n_aubin', 'n_mathurin', 'n_blaise', 'p_bloc', 'p_masque', 'p_role', 'p_fer', 'p_fleche', 'p_croc', 'p_pioche', 'p_visage', 'p_lettre', 'p_lampe_mine', 'p_lampe_guet', 'p_pot_braises', 'p_feu_guet', 'p_bourse', 'p_ferraille', 'p_cuir', 'p_resine', 'p_sac', 'p_boussole', 'p_cle', 'p_cheval', 'p_medaille', 'p_poincon', 'p_rouleau', 'p_lanterne', 'p_charrette', 'p_tonneau', 'p_wagonnet', 'p_cairn', 'p_brasero', 'p_seau', 'p_moule', 'p_tambour', 'p_jalon', 'p_nid', 'a_corbeau', 'a_corbeau_vol', 'a_chien', ...ROAD_FOES.map((k): ModelId => `f_${k}`)],
  forge: ['p_enclume', 'p_brasero', 'p_soufflet', 'p_tonneau', 'p_charrette', 'p_chantier'],
  neige: ['p_chantier'], sape: ['p_trappe', 'p_chantier'], fonte: ['p_chantier'], cloche: ['p_cloche', 'p_chantier'],
  arene: ['d_brenna', 'd_oric', 'd_sifa', 'd_ilse', 'p_gradin', 'p_banniere', 'p_gong', 'p_brasero', 'n_maud', 'n_anselin', 'n_lise', 'n_tobin'],
};
/** Ce que toute nuit demande : attributs des élites, traits, prises, terriers. */
const KIT: readonly ModelId[] = ['e_plaque', 'e_fers', 'e_hotte', 'e_fanion', 'w_javelot', 'p_brasero', SLAG_MODEL, LOAF_MODEL, 'p_terrier', 'p_bloc', 'p_sac'];
const ALL: readonly FoeKind[] = ['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'sonneur', 'bouclier', 'lanterne'];
/** Sourds de cette nuit. Sans nuit précise, ou en veille : tous. */
export const kindsOf = (spec: NightSpec | null): readonly FoeKind[] => {
  if (!spec || spec.next) return ALL;
  const seen = new Set(spec.waves.flatMap((w) => w.groups.map((g) => g.kind))); if (spec.boss) seen.add(spec.boss);
  return ALL.filter((k) => seen.has(k));
};
export const troopOf = (spec: NightSpec | null): readonly ModelId[] => [...kindsOf(spec).map((k): ModelId => `f_${k}`), ...KIT];
/** La nuit d'une arène. La terrasse en a plusieurs, avec la veille et l'exercice : null, donc tous les Sourds. */
const nightOf = (id: LevelId): NightSpec | null => (id === 'forge' ? null : NIGHTS.find((n) => n.place === id) ?? null);
export const kindsAt = (id: LevelId): readonly FoeKind[] => (isNight(id) ? kindsOf(nightOf(id)) : []);
/** Tout ce qu'un lieu demande. */
export const modelsOf = (id: LevelId): readonly ModelId[] => (isNight(id) ? [...MODELS[id], ...troopOf(nightOf(id))] : MODELS[id]);
/** Ce qu'il faut charger maintenant : un voisin encore enfermé chez lui ne pèse rien. */
export const neededAt = (id: LevelId, won: number): readonly ModelId[] => (id === 'village' ? modelsOf(id).filter((m) => !(Object.keys(OUT) as NeighbourId[]).some((n) => m === `n_${n}` && won < OUT[n])) : modelsOf(id));

/** Ce que la première image doit déjà montrer. `dress` : le héros et son arme ; `draw` : une image complète, ombres et effets compris. */
export interface FirstLook { dress(): void; draw(): void; /** On arrive en marchant : les effets propres au lieu se posent. */ arrive(): void }

/** Montre tout, même hors champ ou caché, et rend de quoi tout remettre. Les lampes gardent leur état : en changer le nombre
 * demanderait d'autres programmes que ceux du jeu. */
export function reveal(scene: THREE.Object3D): () => void {
  const was: [THREE.Object3D, boolean, boolean][] = [], empty: THREE.InstancedMesh[] = [];
  const walk = (o: THREE.Object3D, shown: boolean): void => {
    was.push([o, o.visible, o.frustumCulled]); shown &&= o.visible;
    o.visible = (o as THREE.Light).isLight ? shown : true; o.frustumCulled = false;
    // Une série vide ne se dessine pas du tout : un exemplaire suffit à la préparer.
    const lot = o as THREE.InstancedMesh;
    if (lot.isInstancedMesh && lot.count === 0) { lot.count = 1; empty.push(lot); }
    for (const c of o.children) walk(c, shown);
  };
  walk(scene, true);
  return () => { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } for (const lot of empty) lot.count = 0; };
}

/** Ce que le jeu pose dans un lieu, en plus du décor : Sourds, duellistes. */
export interface Crew {
  /** Le code dont ce lieu a besoin. */ call(id: LevelId): Promise<unknown>;
  /** Modèles chargés : construit ce qui en dépend, et rend de quoi préparer le rendu. */ prepare(id: LevelId): THREE.Object3D | null;
  /** Ces modèles vont partir : rend tout ce qui y tient. */ release(id: LevelId): void;
}
/** Avancement d'un lieu que l'on prépare en marchant. */
export type Readiness = 'absent' | 'modeles' | 'decor' | 'rendu' | 'pret';
interface Room { readonly id: LevelId; /** Modèles de l'invité, en plus de ceux du lieu. */ readonly extra: readonly ModelId[]; state: Readiness; level: Level | null; crewed: boolean; /** Plus personne ne l'attend. */ gone: boolean; job: Promise<void> | null }

export class Places {
  private here: Room | null = null;
  /** Le voisin : prêt, en préparation, ou en attente de départ. */ private next: Room | null = null;
  private readonly ahead = new Ahead();
  readonly pacer = new FramePacer();
  private readonly hall: Antechamber;
  /** Le nombre de lampes ne change jamais, sinon toutes les matières se recompilent : celle-ci tient la place de celle des chaînes. */
  private readonly spare = new THREE.PointLight(0xff6a22, 0, 6, 2);
  constructor(private readonly ctx: Ctx, private readonly library: AssetLibrary, private readonly renderer: THREE.WebGLRenderer, private readonly first: FirstLook, private readonly crew: Crew, private readonly worn: () => { hero: HeroId; look: Look | null }) {
    this.hall = new Antechamber(ctx, renderer, this.pacer); this.spare.name = 'lampe_de_reste'; ctx.scene.add(this.spare);
  }

  /** Un chef qui n'est pas de ce lieu y attend : celui du dernier feu d'une expédition. */ guest: { id: LevelId; kind: FoeKind } | null = null;
  /** Modèles que cette partie emporte partout : la fonte de la lame. */ private get own(): readonly ModelId[] { return [...(this.ctx.chosen?.()['maud_6'] === 0 ? ['p_coulee' as const] : []), ...(this.ctx.guest?.() ? ['n_mathurin' as const] : [])]; }
  private extra(id: LevelId): readonly ModelId[] { if (id === 'village') { const who = this.ctx.tenant?.(); return [...(who ? goodsOf(who) : this.ctx.keyed?.() ? ['p_cle' as const] : []), ...(this.ctx.inquiry?.() ? tracesModels : []), ...(this.ctx.council?.() ? councilModels : []), ...(this.ctx.strayed?.() != null ? ['p_lampe_mine' as const] : []), ...(this.ctx.iced?.() ? ['p_pot_braises' as const] : [])]; } if (id === 'chemin') return [...(this.ctx.relay?.() ?? []).map((r): ModelId => `d_${r.hero}`), ...(this.ctx.spied?.() ? ['f_lanterne' as const] : [])]; const left = isNight(id) ? this.ctx.watchman?.() : null, tether = isNight(id) ? this.ctx.tether?.() : null; return [...(isNight(id) && this.ctx.belled?.() ? ['p_clarine' as const] : []), ...(tether ? ['p_longe' as const] : []), ...(tether === 'rapt' ? ['n_hughes' as const] : []), ...(this.guest?.id === id ? [`f_${this.guest.kind}` as ModelId, 'p_coulee' as const] : []), ...(left ? ['p_lampe_guet' as const] : []), ...(left === 'besace' ? ['p_besace' as const] : [])]; }
  /** Sourds à préparer dans ce lieu, invité compris. */
  kinds(id: LevelId): readonly FoeKind[] { return this.guest?.id === id ? [...kindsAt(id), this.guest.kind] : kindsAt(id); }

  get id(): LevelId | null { return this.here?.id ?? null; }
  current(): Level {
    if (!this.here?.level) throw new Error('Aucun lieu chargé');
    return this.here.level;
  }

  /** Le lieu est là, et ressemble encore à la partie en cours. */
  holds(id: LevelId): boolean { return this.here?.id === id && !this.here.level?.stale?.(); }
  readiness(id: LevelId): Readiness { if (this.here?.id === id) return 'pret'; const r = this.next; return r?.id === id && !r.gone && !r.level?.stale?.() ? r.state : 'absent'; }
  /** Le lieu gardé en réserve, prêt ou non. */
  get spareId(): LevelId | null { return this.next?.id ?? null; }

  /** Télécharge les modèles d'un lieu ; sans effet s'ils sont déjà là. */
  async fetch(id: LevelId, onProgress?: (k: number) => void): Promise<void> {
    await this.library.preload([...HERO, ...this.own, ...neededAt(id, this.ctx.won?.() ?? 5), ...this.extra(id)], onProgress);
    const { hero, look } = this.worn(); if (look) await this.library.wear(armsOf(hero), look);
  }

  /** Derrière un écran. Le lieu quitté reste entier tant que les fichiers du suivant ne sont pas arrivés. */
  async load(id: LevelId, onProgress: (k: number) => void): Promise<void> {
    if (this.holds(id)) return;
    this.ahead.stop(); this.pacer.hurry(true);
    try {
      // Une préparation en route finit sa tranche et rend ce qu'elle a pris.
      // Seul le voisin se rejoint d'un pas ; le lieu où l'on est, périmé, se reconstruit.
      // Déjà en chantier : on le laisse finir, sans pause, plutôt que de tout reprendre.
      if (this.next?.id === id && !this.next.gone && this.next.job) { onProgress(0.4); await this.next.job.catch(() => undefined); }
      if (this.next?.id === id && this.readiness(id) === 'pret') {
        const from = this.here!.id; this.cross(id);
        // Entre le village et la Fosse, on repasse la porte dans l'autre sens : celui que l'on quitte reste en réserve.
        if (!PIT.has(id) || !PIT.has(from)) this.drop(from);
        onProgress(1); return;
      }
      if (this.next) { const r = this.next; r.gone = true; await r.job?.catch(() => undefined); if (this.next === r) { this.discard(r); this.next = null; } }
      await this.crew.call(id);
      await this.fetch(id, (k) => onProgress(0.05 + k * 0.45));
      if (this.here) this.discard(this.here, id);
      onProgress(0.55);
      const room: Room = { id, extra: this.extra(id), state: 'decor', level: null, crewed: false, gone: false, job: null };
      const level = room.level = await createLevel(id, this.ctx);
      this.here = room;
      if (!level.group.parent) this.ctx.scene.add(level.group);
      onProgress(0.8);
      // Un essai manqué ne laisse pas un lieu à moitié prêt : le suivant repart de zéro.
      try { room.crewed = true; const extras = this.crew.prepare(id); this.balance(); await this.warm(level, extras); } catch (e) { this.discard(room, id); throw e; }
      room.state = 'pret';
      onProgress(1);
    } finally { this.pacer.hurry(false); }
  }
  /** Du village, on part surtout tenir la nuit : ses fichiers se téléchargent d'avance, sans être décodés. */
  foresee(night: LevelId = 'forge'): void { this.ahead.start([...new Set([...modelsOf('chemin'), ...modelsOf(night)])].filter((m) => !modelsOf('village').includes(m))); }

  /** Prépare un lieu pendant que le joueur marche, par petites tranches. Rejoint une demande identique, remplace une autre. */
  approach(id: LevelId): Promise<void> {
    if (this.here?.id === id) return Promise.resolve();
    // La réponse a pu tomber après le début des préparatifs.
    if (this.own.length) void this.library.preload([...this.own]).catch(() => undefined);
    const old = this.next;
    if (old?.id === id && !old.level?.stale?.()) { old.gone = false; return old.job ?? Promise.resolve(); }
    const room: Room = { id, extra: this.extra(id), state: 'absent', level: null, crewed: false, gone: false, job: null };
    if (old) old.gone = true;
    this.next = room; this.ahead.stop();
    return (room.job = (async () => {
      if (old) { await old.job?.catch(() => undefined); await this.leave(old, id); }
      try { await this.build(room); } catch (e) { room.gone = true; if (e !== GONE) throw e; } finally { room.job = null; if (room.gone) { this.discard(room); if (this.next === room) this.next = null; } }
    })());
  }
  private async build(room: Room): Promise<void> {
    const { id } = room, pace = async (): Promise<void> => { await this.pacer.rest(); if (room.gone) throw GONE; };
    await pace();
    await this.crew.call(id); await pace();
    room.state = 'modeles';
    for (const m of [...this.own, ...neededAt(id, this.ctx.won?.() ?? 5), ...room.extra]) { await this.library.preload([m]); await pace(); }
    room.state = 'decor';
    const level = room.level = await createLevel(id, this.ctx, { pace: this.pacer, asleep: true });
    await pace();
    room.crewed = true; const extras = this.crew.prepare(id); this.balance();
    await pace();
    room.state = 'rendu';
    await this.hall.ready(level, extras, () => room.gone); await pace();
    room.state = 'pret';
  }
  /** Passe dans le lieu voisin, dans l'image même : ni le héros, ni la caméra, ni les particules ne bougent. */
  cross(id: LevelId): Level {
    const from = this.here, to = this.next;
    if (!from?.level || to?.id !== id || to.state !== 'pret' || !to.level) throw new Error(`Lieu pas prêt : ${id}`);
    const air = from.level.air?.();
    from.level.sleep?.(); this.hall.keep(from.level);
    this.ctx.scene.add(to.level.group); to.level.wake?.(air);
    this.here = to; this.next = from; this.first.arrive();
    return to.level;
  }
  /** Oublie le voisin. Une préparation en cours s'arrête à sa prochaine tranche. */
  drop(id: LevelId): void {
    const r = this.next; if (r?.id !== id) return;
    r.gone = true; if (!r.job) { this.discard(r); this.next = null; }
  }

  /** Une lampe de plus ou de moins dans la scène : la réserve compense. */
  private balance(): void { this.spare.visible = !this.ctx.scene.children.some((o) => o.name === 'chaines_lueur'); }

  /** Compile les shaders pendant le chargement plutôt qu'à la première apparition d'un Sourd. */
  private async warm(level: Level, extras: THREE.Object3D | null): Promise<void> {
    const { scene, camera } = this.ctx, loose = !camera.parent;
    if (loose) scene.add(camera);
    if (extras) { extras.position.copy(level.spawn.position); scene.add(extras); }
    try {
      this.first.dress();
      // Le jeu dessine dans une image intermédiaire linéaire, pas à l'écran : un programme préparé pour l'écran ne resservirait jamais.
      const old = this.renderer.getRenderTarget(), linear = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      this.renderer.setRenderTarget(linear);
      let ready: Promise<unknown>;
      try { ready = this.renderer.compileAsync(scene, camera); } finally { this.renderer.setRenderTarget(old); linear.dispose(); }
      // Un pilote qui ne répond pas ne doit pas bloquer le chargement.
      await Promise.race([ready, new Promise((r) => { setTimeout(r, 6000); })]);
      // Compiler n'envoie ni textures, ni formes, ni ombres : sans cette image derrière l'écran de chargement, la première de la nuit gèle.
      const restore = reveal(scene);
      try { this.first.draw(); } finally { restore(); keepPrograms(this.renderer); }
    } catch (e) { console.warn('[jeu] compilation anticipée impossible', e); }
    extras?.removeFromParent();
    if (loose) camera.removeFromParent();
  }

  /** Rend un lieu : son monde d'abord, puis les modèles dont plus personne ne se sert, ni les objets du moment (clé, traces, table). `next` : celui qui vient. Chaque arrêt est une étape. */
  private *undo(room: Room, next?: LevelId): Generator<void> {
    const { level, id } = room; room.level = null; room.state = 'absent';
    if (this.here === room) this.here = null;
    if (room.crewed) { room.crewed = false; this.crew.release(id); this.balance(); yield; }
    if (level) { level.sleep?.(); level.group.removeFromParent(); dropSkeletons(level.group); yield; level.dispose(); yield; }
    const kept = [this.here, this.next].filter((r): r is Room => !!r && r !== room && !r.gone).flatMap((r) => [...modelsOf(r.id), ...r.extra]), keep = new Set<ModelId>([...HERO, ...this.own, ...kept, ...(next ? [...modelsOf(next), ...this.extra(next)] : [])]);
    for (const m of [...modelsOf(id), ...room.extra]) if (!keep.has(m)) { this.library.release([m]); yield; }
    const { hero, look } = this.worn(); this.library.strip(armsOf(hero), look);
    this.renderer.renderLists.dispose();
  }
  private discard(room: Room, next?: LevelId): void { for (const _ of this.undo(room, next)); }
  /** En marchant : une étape par image, la carte graphique rend la mémoire elle aussi. */
  private async leave(room: Room, next: LevelId): Promise<void> { for (const _ of this.undo(room, next)) { this.pacer.spend(); await this.pacer.rest(); } }
}
/** Deux lieux séparés par une porte. */
const PIT: ReadonlySet<LevelId> = new Set<LevelId>(['village', 'arene']);
/** Préparation abandonnée : ce n'est pas une panne. */
const GONE = Symbol('parti');
