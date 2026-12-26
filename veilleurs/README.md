# Les Veilleurs de Cendreval (prototype)

Combats tactiques fantasy en 3D low-poly : glisse le doigt d'un héros vers un ennemi pour
attaquer, vers un allié pour soigner, vers le sol pour se déplacer.

    npm i
    npm run dev     # jouer en local
    npm test        # tests des règles
    npm run build   # dist/index.html, fichier unique

- `src/config.ts` : héros, ennemis, vagues (à modifier pour équilibrer)
- `src/themes.ts` : ambiances de donjon (une par niveau)
- `src/progress.ts` : sauvegarde, niveaux, talents, équipement, forge
- `src/village.ts`, `src/ui.ts` : village et écrans
- `src/looks.ts`, `src/preview.ts` : apparence des personnages et aperçus dans les menus
- `src/world.ts`, `src/map.ts` : carte 3D des chapitres et ses menus
- `src/boons.ts`, `src/auto.ts` : bonus d'expédition et mode Auto
- `src/sim.ts` : règles du jeu, sans affichage
- `src/render.ts` : scène 3D, animations et effets
- `src/dragon.ts` : modèle et animations du dragon
- `src/models.ts`, `src/assets/` : modèles KayKit (CC0), préparés par `tools/assets.mjs`
- `src/main.ts` : commandes tactiles et interface

Icônes : [game-icons.net](https://game-icons.net) (Lorc, Delapouite et contributeurs), CC BY 3.0, extraites avec `node tools/icons.mjs`. Le crédit est affiché dans le village.

## Mise en ligne

Le jeu est servi par GitHub Pages depuis le dossier `jouer/` de la branche `main` : y copier `dist/index.html` et `web/icone.png`.

Police : Lilita One (SIL Open Font License 1.1), via `@fontsource/lilita-one`.
