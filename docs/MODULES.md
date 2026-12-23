# Répartition et points d'entrée

Chaque agent n'écrit que dans ses dossiers. `src/core/**` est en lecture seule. Communication : `ctx` et le bus d'événements.
Chaque module exporte sa fabrique depuis `index.ts` :

| Agent | Dossiers | Exports |
|---|---|---|
| combat | src/player | `createPlayer(ctx: Ctx, dom: HTMLElement): PlayerSystem` |
| ennemis | src/foes | `createFoes(ctx: Ctx): Foes`, `createDirector(ctx: Ctx): NightDirector`, `NIGHTS: NightSpec[]` |
| modèles | tools/blender, public/models | un `.glb` par `ModelId` |
| décors | src/world | `createLevel(id: LevelId, ctx: Ctx): Promise<Level>`, `createRenderer(dom: HTMLElement, settings: Settings): { renderer: THREE.WebGLRenderer; render(scene, camera, dt): void; resize(): void; applySettings(): void }` |
| effets | src/fx | `createFx(ctx: Ctx): Fx` |
| interface | src/ui | `createUi(root, ctx, progress, actions): GameUi`, table des écrans dans `registry.ts` |
| audio | src/audio | `createAudio(ctx: Ctx): Audio` |
| duel | src/duel | `LocalLink` (champion), `Rival`, `DuelBody`, règles communes |
| réseau | src/net, server | `createLink(url): DuelLink` ; serveur Node à part, `npm start` dans `server/` |
| modes | src/modes | `VillageMode`, `NightMode`, `DuelMode`, contrat `GameMode` / `GameHost` dans `mode.ts` |
| jeu | src/game, src/main.ts, tests | `Game` : boucle, menus, voyages ; règles et progression ; tests |

Règles : TypeScript strict sans `any` ; aucun fichier téléchargé ; textes en français ; pas d'allocation par image dans les boucles chaudes ; `dispose()` libère géométries et matériaux.
Les bras FPS sont enfants de `ctx.camera`, sur la couche 0, near = 0.05.
Le joueur émet `interact:near` / `interact:use` (touche E au village). Le jeu gère pointer lock, pause et `hitstop` ; le joueur applique `shake`.
Les ennemis touchent le héros par `ctx.player().receiveHit()` ; le héros touche par `foe.takeHit()`, qui émet `foe:hit` et `foe:death`.

## Qui dépend de qui

core, player, foes, world, fx, audio, net, duel, règles de src/game, modes, aiguillage (`game.ts`, `places.ts`, `dev.ts`, `bot.ts`), ui, `main.ts` : un fichier n'importe que son rang ou un rang d'avant, et jamais en cercle. `tests/modules.test.ts` le vérifie, ainsi que ce que porte le lancement.

Le lancement charge le titre, le village et le héros. La nuit (Sourds, arsenal, prises), la forge, l'arène, le duel et les écrans de panneaux arrivent par `import()`. Un chargement manqué affiche « Réessayer ».

## Ajouter un mode

1. `src/modes/<nom>.ts` : une classe `implements GameMode<Ordre>`. `place` donne son lieu, `live` les écrans derrière lesquels il continue, `enter(ordre)` pose `host.phase` et affiche `play`, `leave()` range tout.
2. Son nom dans `ModeId` (`mode.ts`), puis une ligne `import()` dans `Game.need` (`game.ts`).
3. On y va par `host.go('<nom>', ordre)`.

Ce qui tient aux modèles du lieu se construit dans `prepare()`, qui rend un échantillon de chaque matière à compiler, et se rend dans `release()`. Les écouteurs posés à la construction restent : ils vérifient `host.phase`. `foes` et `stats()` remplacent, le temps du mode, ce que rendent `ctx.foes()` et `ctx.stats()`.

## Ajouter un écran

1. Son nom dans `Screen` (contrat), son fichier `src/ui/screens/<nom>.ts` : `(env, data) => ScreenView`.
2. Une ligne dans `src/ui/registry.ts` ; `later(() => import(…))` sauf s'il sert dès le titre ou en pause.
3. Posé par-dessus un autre, il va aussi dans `OVER` (`ui/index.ts`).

## Ajouter un lieu

1. Son nom dans `LevelId` (contrat), son dossier `src/world/<nom>/`, une ligne dans `LEVELS` (`world/index.ts`).
2. Ses modèles dans `MODELS` (`game/places.ts`) : chargés en y allant, libérés en partant, sauf ceux que le lieu suivant montre aussi. Un oubli s'affiche en volume de remplacement et s'annonce dans la console.
3. Ses niveaux d'ambiance dans `audio/ambience.ts`.
