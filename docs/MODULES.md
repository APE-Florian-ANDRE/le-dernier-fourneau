# Répartition et points d'entrée

Chaque agent n'écrit que dans ses dossiers. `src/core/**` est en lecture seule. Communication : `ctx` et le bus d'événements.
Chaque module exporte sa fabrique depuis `index.ts` :

| Agent | Dossiers | Exports |
|---|---|---|
| combat | src/player | `createPlayer(ctx: Ctx, dom: HTMLElement): PlayerSystem` |
| ennemis | src/foes | `createFoes(ctx: Ctx): FoeSystem`, `createDirector(ctx: Ctx): NightDirector`, `NIGHTS: NightSpec[]` |
| modèles | tools/blender, public/models | un `.glb` par `ModelId` |
| décors | src/world | `createLevel(id: LevelId, ctx: Ctx): Promise<Level>`, `createRenderer(dom: HTMLElement, settings: Settings): { renderer: THREE.WebGLRenderer; render(scene, camera, dt): void; resize(): void; applySettings(): void }` |
| effets | src/fx | `createFx(ctx: Ctx): Fx` |
| interface | src/ui | `createUi(root: HTMLElement, ctx: Ctx, progress: Progress, actions: GameActions): Ui` |
| audio | src/audio | `createAudio(ctx: Ctx): Audio` |
| jeu | src/game, src/main.ts, tests | `createProgress(ctx: Ctx): Progress`, boucle, états, tests |

Règles : TypeScript strict sans `any` ; aucun fichier téléchargé ; textes en français ; pas d'allocation par image dans les boucles chaudes ; `dispose()` libère géométries et matériaux.
Les bras FPS sont enfants de `ctx.camera`, sur la couche 0, near = 0.05.
Le joueur émet `interact:near` / `interact:use` (touche E au village). Le jeu gère pointer lock, pause et `hitstop` ; le joueur applique `shake`.
Les ennemis touchent le héros par `ctx.player().receiveHit()` ; le héros touche par `foe.takeHit()`, qui émet `foe:hit` et `foe:death`.
