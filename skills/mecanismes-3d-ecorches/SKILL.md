---
name: mecanismes-3d-ecorches
description: Dessine un mécanisme ou une machine en 3D interactive (HTML autonome) avec écorché à faces hachurées, vue éclatée, animation, visite guidée et explication du fonctionnement. Ce skill sert aux demandes « dessine en 3D », « écorché », « vue en coupe », « éclaté », « comment fonctionne cette machine », ou à voir l'intérieur d'un moteur, d'une pompe, d'un compresseur, d'une turbine, d'une vanne, d'un réducteur ou d'un autre organe mécanique, même sans le mot 3D.
license: MIT
compatibility: Python 3.10+ pour scripts/assembler.py. scripts/verifier.py et scripts/balayer.py exigent le paquet playwright (Python) et un navigateur Chromium ; CHROMIUM_EXECUTABLE peut pointer vers un binaire existant. Le HTML produit est autonome et fonctionne hors ligne.
metadata:
  version: "1.1"
---

# Mécanismes 3D en écorché

Produit un fichier HTML hors ligne : vue 3D orientable, demi-coupe ou quart de coupe, éclaté, nomenclature, animation, paramètres, courbes, visite guidée. Le noyau fourni gère l'interface et le rendu. Le travail consiste à décrire **un mécanisme juste** et à **l'expliquer**.

## Prérequis

```bash
pip install playwright              # seulement pour verifier.py et balayer.py
playwright install chromium         # ou définir CHROMIUM_EXECUTABLE=/chemin/vers/chrome
```

`assembler.py` n'utilise que la bibliothèque standard. `assets/noyau.min.js` est le bundle du noyau, reconstructible à l'identique depuis `assets/source/` : voir `references/construction-noyau.md`.

## Démarche

1. **Cadrer.** Machine, public, objectif (découvrir, calculer, démonter). Si l'enseignant n'a rien précisé, choisir un modèle générique et l'annoncer. Charger le skill disciplinaire correspondant s'il existe (moteurs, froid, turbines à gaz, réseaux…) : il fixe notations et formules.
2. **Établir la fiche mécanique avant de coder** : classes d'équivalence, liaisons, entrée et sortie, loi de mouvement de chaque pièce en fonction d'un seul paramètre, chaîne de cotes, trajet du fluide ou de l'effort. `references/mecanismes.md` donne les lois usuelles et les pièges.
3. **Écrire `mecanisme.js`** d'après `references/api.md`, en partant de l'exemple le plus proche. Le catalogue des exemples et leurs usages est dans `references/exemples.md`.
4. **Assembler puis vérifier** (depuis la racine du skill) :
   ```bash
   python3 scripts/assembler.py mecanisme.js sortie.html
   python3 scripts/verifier.py sortie.html captures/
   ```
   Pour un configurateur, contrôler aussi les combinaisons avec `python3 scripts/balayer.py sortie.html configurations.json --captures captures_config/`.
5. **Regarder les captures** avec l'outil de lecture d'images. Le script détecte les collisions et les erreurs de calcul, mais pas une machine peu lisible, une flèche mal orientée ou une explication qui ne correspond pas à l'image.
6. **Corriger** jusqu'à « Tout est conforme » et des captures satisfaisantes, puis livrer le HTML.

## Construire une géométrie juste

- **Calculer les cotes, ne pas les ajuster à l'œil.** Déduire chaque position des précédentes (plan de joint = r + l + hauteur de piston + jeu). Le mécanisme reste cohérent quand un paramètre change.
- **Laisser un jeu réel** (0,05 à 0,1 mm) entre pièces mobiles. Deux surfaces confondues scintillent.
- **Une collision signalée est presque toujours une vraie erreur** : perçage trop court, arbre qui traverse une poulie, course excessive. Corriger la géométrie. N'inscrire un couple dans `contacts` que si l'interférence est voulue (emmanchement), avec la raison.
- **Représenter ce qui explique.** Omettre visserie, joints ou nervures inutiles à la compréhension, et le dire dans `validite`.

## Réussir l'écorché

- Choisir le plan qui contient l'axe principal et montre le mécanisme de face. Placer volant, poulies et accessoires derrière lui, ou les laisser couper.
- `pleine: true` laisse une pièce entière. En dessin technique, arbres pleins, bielles, vis, clavettes, soupapes, billes et dents ne sont pas coupés **longitudinalement** ; un plan perpendiculaire à leur axe les coupe. Décider pièce par pièce selon le plan.
- Les pièces voisines reçoivent des hachures d'orientations différentes selon leur ordre dans la liste ; intervertir deux pièces si elles se confondent.
- Donner une couleur propre aux seules pièces à distinguer (admission et échappement, par exemple). Les couleurs vives sont réservées aux sections et aux fluides.
- Éclater selon les axes de montage, dans l'ordre de démontage.

## Choisir le niveau de réalisme

Commencer par un modèle simplifié juste. Si l'enseignant veut du réalisme, distinguer trois demandes : un **rendu** plus soigné (chanfreins, finitions), des **organes technologiques** (`niveaux: true`), ou la **fidélité à une machine réelle**, qui exige un plan, une notice, un fichier CAO ou des photos cotées. Sans document, un modèle détaillé est plus crédible mais pas plus exact : le dire. Exemple complet : `exemples/compresseur-spirales.js`.

## Expliquer le fonctionnement

L'image montre ; le texte doit donner la **cause**. Suivre cette progression :

1. `principe` : fonction globale, énergie d'entrée et de sortie, en deux ou trois phrases.
2. `visite` : 5 à 7 étapes, une idée par étape, chacune avec la vue, la coupe et la position qui la rendent visible. Ordre conseillé : ensemble, transmission du mouvement, chambre ou étanchéité, commande, auxiliaires, montage.
3. `phases` : ce que fait le fluide ou l'effort, et **pourquoi**, à chaque phase.
4. `role` et `mouvement` pour chaque pièce : que se passerait-il sans elle ?
5. `equations`, `hypotheses`, `validite`, `erreurs` : relier l'animation au calcul sans masquer les limites.

Dire « regardez » seulement si l'élément est visible sur la capture de cette étape.

## Faire un configurateur

Si l'enseignant veut comparer des variantes (nombre d'étages, architecture, cycle), proposer des menus plutôt que plusieurs fichiers ; voir « Configurateur » dans `references/api.md`. Pour une demande déjà couverte par un configurateur existant (`configurateur-moteurs.js`, `configurateur-turbines.js`, `configurateur-turbines-vapeur.js`), le livrer ou l'étendre au lieu de repartir de zéro. Désactiver les combinaisons sans sens physique et dire pourquoi. Contrôler avec `scripts/balayer.py`, pas seulement sur la configuration de départ.

## Rigueur

- Unités : géométrie en mm ; convertir en SI dans les calculs ; afficher l'unité partout.
- Séparer cinématique exacte, modèle idéal et données supposées. Ne jamais présenter le modèle comme la maquette d'un produit réel sans plan ni notice. Pour une machine nommée, dire « modèle inspiré de » et citer la source de chaque cote ; compléter le reste comme hypothèse.
- Ajouter au moins deux `verifs` par comparaison **indépendante** : intégrale numérique contre formule analytique, dérivée numérique contre vitesse, bilan de puissance, conservation du volume. Recalculer la même formule ne vérifie rien.
- Placer dans `sources` uniquement des références réellement consultées.

## Livrer

Envoyer le HTML et l'enregistrer dans OUTPUTS si le dossier est accessible. Indiquer : ce que montre le modèle, les hypothèses fortes, les contrôles réellement passés et ce qui n'est pas représenté. Le bouton « Modèle GLB » exporte la machine assemblée, sans coupe, pour un logiciel qui lit ce format ; « Image PNG » conserve la coupe.

Pour une impression 3D ou un plan coté, ce skill ne convient pas : passer par un outil de CAO.
