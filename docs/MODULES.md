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
| modes | src/modes | `VillageMode`, `RoadMode`, `NightMode`, `DuelMode`, contrat `GameMode` / `GameHost` dans `mode.ts` |
| jeu | src/game, src/main.ts, tests | `Game` : boucle, menus, voyages ; règles et progression ; tests |

Règles : TypeScript strict sans `any` ; aucun fichier téléchargé ; textes en français ; pas d'allocation par image dans les boucles chaudes ; `dispose()` libère géométries et matériaux.
Les bras FPS sont enfants de `ctx.camera`, sur la couche 0, near = 0.05.
Le joueur émet `interact:near` / `interact:use` (touche E au village). Le jeu gère pointer lock, pause et `hitstop` ; le joueur applique `shake`.
Les ennemis touchent le héros par `ctx.player().receiveHit()` ; le héros touche par `foe.takeHit()`, qui émet `foe:hit` et `foe:death`.

## Qui dépend de qui

core, player, foes, world, fx, audio, net, duel, règles de src/game, modes, aiguillage (`game.ts`, `places.ts`, `dev.ts`, `bot.ts`), ui, `main.ts` : un fichier n'importe que son rang ou un rang d'avant, et jamais en cercle. `tests/modules.test.ts` le vérifie, ainsi que ce que porte le lancement.

Le lancement charge le titre, le village et le héros. La nuit (Sourds, arsenal, prises), le chemin, la forge, l'arène, le duel et les écrans de panneaux arrivent par `import()`. Un chargement manqué affiche « Réessayer ».

## Aller à pied d'un lieu à l'autre

Tous les lieux partagent un repère : `core/route.ts` dit où chacun se pose et par quelles galeries on passe. Une galerie est bâtie à l'identique des deux côtés, on n'en voit jamais les deux bouts, et l'échange se fait en son milieu, dans l'image, sans toucher au héros ni à la caméra.

- `game/places.ts` : le lieu où l'on est et un seul voisin prêt. `approach(id)` prépare, `cross(id)` échange, `load(id)` va droit au lieu derrière un écran.
- `game/antechamber.ts` : compile et envoie les textures du voisin hors de l'image, une petite part à la fois. Sa cible a les mêmes échantillons et la même profondeur que celle du jeu, sinon tout se recompile à l'échange.
- `game/trek.ts` : décide quel voisin préparer, lève et baisse les herses, déclenche l'échange. Un voisin pas prêt garde sa herse baissée ; il n'y a jamais d'écran d'attente.
- `game/band.ts` : Sourds et prises d'une nuit, préparés avec l'arène. `quiet(true)` : ceux de la route ne laissent rien.
- `modes/road.ts` tient le héros à pied ; `game/road/` et `world/voyageurs/` portent ce qui vit sur le chemin.
- `core/pace.ts` : tout travail de préparation passe par un `Pacer` (4 ms par image). `spend()` clôt la tranche quand la carte graphique a eu sa part.

Le nombre de lumières et leurs ombres ne varient pas d'un lieu à l'autre : un écart recompilerait toutes les matières.

`host.slip(mode, ordre)` change de mode sur place ; `host.go(mode, ordre)` charge le lieu derrière un écran. `placeOf(ordre)` donne le lieu d'un mode.

## Ajouter un mode

1. `src/modes/<nom>.ts` : une classe `implements GameMode<Ordre>`. `placeOf(ordre)` donne son lieu, `live` les écrans derrière lesquels il continue, `enter(ordre)` pose `host.phase` et affiche `play`, `leave()` range tout.
2. Son nom dans `ModeId` (`mode.ts`), puis une ligne `import()` dans `Game.need` (`game.ts`).
3. On y va par `host.go('<nom>', ordre)`.

Ce qui tient aux modèles du lieu se construit dans `prepare()`, qui rend un échantillon de chaque matière à compiler, et se rend dans `release()`. Les écouteurs posés à la construction restent : ils vérifient `host.phase`. `foes` et `stats()` remplacent, le temps du mode, ce que rendent `ctx.foes()` et `ctx.stats()`.

## Ajouter un écran

1. Son nom dans `Screen` (contrat), son fichier `src/ui/screens/<nom>.ts` : `(env, data) => ScreenView`.
2. Une ligne dans `src/ui/registry.ts` ; `later(() => import(…))` sauf s'il sert dès le titre ou en pause.
3. Posé par-dessus un autre, il va aussi dans `OVER` (`ui/index.ts`).

## Ajouter un lieu

1. Son nom dans `LevelId` (contrat), son dossier `src/world/<nom>/`, une ligne dans `LEVELS` (`world/index.ts`) et son plan dans `world/plans.ts`. Son genre et son origine dans `core/route.ts`, avec son passage si l'on y va à pied.
2. Ses modèles de décor dans `MODELS` (`game/places.ts`) ; ceux des Sourds d'une arène se déduisent de ses nuits : chargés en y allant, libérés en partant, sauf ceux que le lieu suivant montre aussi. Un oubli s'affiche en volume de remplacement et s'annonce dans la console.
   Une arène de nuit a sa règle : voir `docs/CHEMINS.md`, qui dit aussi où en sont les lots.
3. Ses niveaux d'ambiance dans `audio/ambience.ts`.

## Revoir un duel

`src/duel/film.ts` garde les poses des deux duellistes trente fois par seconde, et chaque coup avec son issue. `src/duel/replay.ts` les rejoue pendant le bilan avec deux corps neufs ; il se sert de la caméra du mode photo, qui ne bouge que sur demande ou d'un coup quand on saute ailleurs. L'écran est `src/ui/screens/replay.ts`. `replay:hit` ne porte que le son et le sang : ni quête, ni compteur, ni blessure. Le film s'efface à la revanche et en quittant la Fosse.
