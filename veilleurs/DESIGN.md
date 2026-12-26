# Les Veilleurs de Cendreval : conception

## Boucle de jeu
Village → choisir un donjon → combats salle par salle → récompenses → améliorer héros et village → donjon suivant.

## Les systèmes voulus
| Système | Rôle |
|---|---|
| Niveau du joueur | débloque donjons et bâtiments |
| Niveau des héros | gagné en combattant, donne des points de talent |
| Arbre de talents | un par héros, des choix qui changent sa façon de jouer |
| Équipement | trouvé en donjon ou fabriqué, porté par les héros |
| Village | bâtiments à débloquer puis améliorer |
| Donjons | plusieurs, chacun avec son ambiance (`src/themes.ts`) et son boss |

## Propositions à valider (pas encore décidées)
- Bâtiments : forge (équipement), autel (talents), taverne (nouveaux héros), marché.
- Village : une vue 3D fixe où l'on touche les bâtiments, sans y déplacer les héros.
- Monnaies : or et matériaux seulement, au début.

## Ordre de construction (l’étape 1 est en place)
1. **Boucle complète en petit** : sauvegarde, carte avec 2 donjons, or et expérience, niveaux des héros,
   quelques talents, village avec la forge, quelques objets.
2. **Profondeur** : arbres de talents complets, raretés d'équipement, autres bâtiments.
3. **Contenu** : nouveaux donjons, ennemis, boss et héros.
4. **Finitions** : son, tutoriel, équilibrage, mise en ligne.

## Règles techniques
- Héros, ennemis, talents, objets, bâtiments et donjons sont des données, pas du code : on ajoute du contenu sans toucher aux règles.
- La sauvegarde porte un numéro de version et se convertit à chaque changement : une mise à jour n'efface pas la progression.

## Règle d'équipement

Chaque classe a son type d'arme : épées pour le gardien, le barbare et la voleuse ; bâtons pour le mage et la prêtresse ; arbalète pour la rôdeuse. Les armures vont à tous.

## Profondeur d'un héros

- Équipement : huit emplacements autour du personnage, quatre raretés, amélioration +1 à +10 (limite selon la forge).
- Arbre de talents : trois voies en hexagones, rangs 3/3/1, deux points par niveau.
- Compétences passives : trois par héros, un emplacement au niveau 2 et un second au niveau 5.
- Compétence principale (bouton en combat) : deux par héros, la seconde au niveau 3.
- Chaque compétence monte jusqu'au niveau 5 avec de l'or.

## Interface

Tout se lit en icônes : une case colorée par objet, talent ou compétence ; le détail s'affiche à côté quand on touche.

## Boucle rogue-like idle

- La carte est l'accueil : un chapitre par donjon, cinq niveaux (boss au dernier), un trésor, trois étoiles par niveau.
- Pendant l'expédition : un bonus au choix entre deux salles, perdu à la fin.
- Mode Auto : le groupe se bat seul, le joueur peut reprendre la main. Une victoire enchaîne sur le niveau suivant ; une défaite arrête la série.
- Au repos : de l'or s'accumule, huit heures au maximum.

## Butin légendaire

- Le boss de chaque chapitre livre, à chaque victoire, une pièce légendaire de classe encore manquante (six par chapitre).
- Chaque pièce porte un passif qui change la façon de jouer le héros, et seul ce héros peut la porter.

## Rendu et impact

- Couleurs « cinéma », halos, contre-jour, ombres douces ; mode léger au choix dans la pause, ou automatique si le téléphone peine.
- Chaque coup se voit : éclair sur la victime, arc de lame, onde de choc et arrêt sur image pour les gros coups ; chaque compétence a sa colonne de lumière.
- Un boss est présenté en gros plan avant le combat.

## Direction graphique

- Tout ce qui représente le monde est en 3D, avec les mêmes packs : village, carte, donjons.
- Habillage unique : police Lilita, village 3D flouté en bleu nuit derrière les menus, boutons ardoise (pas de fond marron), parchemin pour les fiches, gros boutons (vert : agir, orange : secondaire, rouge : fermer).
- Butin découvert lot par lot ; rareté écrite sur les objets du sac.
- Quêtes quotidiennes : elles repartent chaque jour.

## Classes, personnages et races

- La classe décide des armes et des armures ; plusieurs personnages par classe, chacun avec ses talents et compétences.
- La race (Humain, Orc, Vulpes, Sylvain, Teds) apporte un passif et décide des bijoux (colliers et bagues).
- Personnages équilibrés nus (`tools/balance.mjs` et son test) : on progresse par le farming et les combinaisons.

## Le héros commandant

- L'armée compte quatre combattants ; un héros, qui n'est pas sur le terrain, la commande.
- Il apporte un passif à toute l'armée, une doctrine au choix (niveau 3) et un ultime à déclencher quand sa jauge est pleine.
- Cinq héros, un par race, à rallier avec le niveau et l'or.

## Ergonomie

- Aucun écran ne doit demander de défiler à 740 × 300 (iPhone à l’horizontale, barres du navigateur comprises).
- Peu de texte : des onglets en icônes et une fiche à droite.

## L'armée grandit

- Niveau 1-1 : un seul combattant. Niveau 1-2 : la soigneuse. Carte 2 : un 3e. Boss de la carte 2 : un 4e, au choix et offert.
- La difficulté se règle niveau par niveau avec `tools/campaign.mjs`, pour une armée sans talents ni équipement.
