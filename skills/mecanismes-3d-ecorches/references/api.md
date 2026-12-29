# Décrire un mécanisme

Sommaire : structure · pièces · cinématique · coupe et vues · fluides · explication · calculs · formes · contrôle

Un fichier `.js` contient un seul appel. `K` est la bibliothèque de formes.

```js
definirMecanisme(K => ({
  titre: 'Nom', sousTitre: 'Type', nature: 'Ce que le modèle est et n’est pas',
  cycle: { nom: 'angle de manivelle', unite: '°', max: 360, duree: 8, depart: 40 }, // duree en s
  parametres: [{ id: 'l', nom: 'Longueur l', unite: 'mm', min: 100, max: 160, pas: 5, dec: 0, valeur: 120, geometrie: true }],
  pieces: p => [ /* voir ci-dessous */ ],
  cinematique: (t, p) => ({ bielle: { pos: [x, y, 0], rot: [0, 0, a] } }),
}));
```

Repère : X à droite, Y vers le haut, Z vers l'observateur. Longueurs en mm, rotations en radians. Rotation positive autour de Z : sens antihoraire vu de face. `geometrie: true` reconstruit les pièces quand le curseur bouge.

## Pièces
| Champ | Rôle |
|---|---|
| `id`, `nom` | identifiant unique ; libellé affiché |
| `geo` | une forme, ou une liste de formes réunies |
| `materiau` | `acier` `fonte` `alu` `bronze` `cuivre` `polymere` `ceramique` `peinture` |
| `couleur`, `couleurCoupe` | remplacent la teinte et celle de la section |
| `pleine` | `true` : non coupée |
| `eclate` | décalage [x, y, z] en vue éclatée |
| `ancre` | point visé par le repère, en coordonnées de la pièce ; utile si le centre de l'encombrement est vide |
| `role`, `mouvement`, `matiere` | textes de la nomenclature |

Modéliser une pièce mobile autour de l'origine de son mouvement (bielle : centre de la tête ; roue : son axe), puis la placer par `cinematique`. Une pièce fixe se dessine directement en place.

## Réalisme et niveaux de détail
- **Finition** : déduite du matériau, ou imposée par `finition: 'brut' | 'usine' | 'peint' | 'poli' | 'toles'`. Ombres, lissage des surfaces courbes et grain de matière sont automatiques.
- **Chanfreins** : option `chanfrein: 0.5` de `K.cylindre`, `K.tube`, `K.boite`, `K.extrusion`. Une arête légèrement cassée accroche la lumière : c'est l'amélioration la plus rentable.
- **Deux niveaux** : `niveaux: true` affiche les boutons « Simplifié / Détaillé » ; `pieces: (p, det) => [...]` ajoute les organes technologiques quand `det` est vrai. Placer ces pièces **après** les pièces communes, pour garder la même numérotation. Dans une étape de visite, `detail: true | false` choisit le niveau. En mode détaillé, les sections prennent la teinte de leur matière.
- Le mode simplifié sert à expliquer, le mode détaillé à reconnaître les organes sur une vraie machine. Signaler dans `validite` que les formes et cotes ajoutées sont supposées, sauf document fourni.
- Vérifier la fluidité : rester sous environ 150 000 triangles ; réduire `pas` et `cotes` de `K.conduit` pour les pièces répétées. Sur une machine lente, la page coupe d'elle-même les ombres.

## Configurateur (menus)
La fonction reçoit les choix : `definirMecanisme((K, choix) => { const X = { z: 4, ...choix }; … return { choix: […], … } })`. À chaque changement de menu, la page se reconstruit avec les nouveaux choix ; tout peut donc en dépendre (pièces, cycle, textes, visite).
- `choix: [{ id, nom, valeur, options: [[valeur, libellé, raison]] }]` : une `raison` non vide désactive l'option et s'affiche sous les menus. Ramener d'abord les combinaisons impossibles à une valeur admise.
- `prereglages: [[nom, { …choix }]]`, `resumeChoix`, `fiche: [[nom, valeur]]`, `titrePrincipe`.
- `chronogramme: { nom, legende, lignes: [{ nom, segments: [[de, a, couleur]], reperes: [t] }] }` : qui fait quoi au cours du cycle.
- `famille: 'piston'` sur des pièces répétées : une seule ligne de nomenclature, un seul repère ; `isoler` et `contacts` acceptent le nom de famille.
- `sectionsMatiere: true` : teintes de section par matière.
- Garder les formes coûteuses dans une table (voir `memo` dans `exemples/configurateur-moteurs.js`) avec une clé contenant **tous** les choix dont elles dépendent.
- Contrôler par balayage : `python3 scripts/balayer.py page.html configurations.json` ; couvrir au moins toutes les paires de choix.

## Cinématique
Pour chaque `id` : `pos`, `rot` (Euler XYZ), `echelle` (ressort, volume de gaz), `visible`, et pour un fluide `couleur` et `opacite`. Une pièce absente reste fixe.

## Coupe et vues
`coupe: { normale: [0,0,1], position: 0, normale2: [1,0,0], position2: 0 }` : la matière située du côté de la normale est retirée. Le quart retire l'intersection des deux côtés.
`transversale: { normale: [0,1,0], position: 16 }` ajoute un troisième mode, `coupe: 'transv'`, avec son propre plan : utile si l'axe et la section droite apportent deux informations différentes. Les pièces `pleine: true` y sont coupées ; `pleine: 'partout'` reste entière dans les deux coupes (bielle coupée en long, par exemple) ; `'transv'` seulement en coupe transversale ; `'toujours'` ignore aussi la case « couper les pièces pleines ». Une pièce non coupée située entièrement du côté retiré est masquée.
`vue: [azimut°, hauteur°]` ou `'iso' 'face' 'cote' 'dessus'` ; `zoom: 1` cadre toute la machine. `initial: { coupe: 'quart' }` change l'état de départ.

## Fluides
- **Volume** : pièce avec `fluide: true`, `couleur`, `opacite` ; masquée en éclaté, ignorée par les collisions.
- **Volume déformable** : `forme: (t, p) => geo` à la place de `geo`, recalculé à chaque position (poches d'un compresseur à spirales, à vis ou à palettes). Rester sous quelques centaines de points. Voir `exemples/compresseur-spirales.js`.
- **Écoulement** : `flux: [{ nom, couleur, nombre, taille, points, debit }]`. `points` : liste ou `p => liste`. `debit(t, p)` entre −1 et 1 ; 0 masque les flèches. `phase(t, p)` remplace le défilement : les flèches avancent d'un intervalle quand `phase` augmente de 1 (fluide entraîné par des dents ou des palettes).

## Explication
- `principe`, textes HTML courts.
- `phases: [{ de, a, nom, couleur, texte }]` : couvrir tout le cycle ; couleurs claires, texte noir par-dessus.
- `visite: [{ titre, texte, vue, zoom, cible, t, anime, coupe, position, eclate, isoler, pleines, reperes }]` ; `isoler` : liste d'identifiants, le reste devient translucide, ou disparaît avec `seul: true` ; `cible` : point visé.
- `hypotheses`, `validite`, `erreurs`, `sources` : listes.

## Calculs
- `mesures: [{ nom, unite, dec, calc: (t, p) => valeur }]`
- `courbes: [{ nom, unite, dec, f: (t, p) => valeur }]` tracées sur le cycle.
- `diagrammes: [{ nom, legende, x: { nom, max }, y: { nom, max }, courbes: p => [{ nom, points, couleur, tirets, ferme, remplir, trait }], point: (t, p) => [x, y], resume: p => 'texte lu par un lecteur d’écran' }]` : diagramme p-V, T-s ou Q-H placé sous les curseurs, avec point synchronisé à l'animation. `remplir` : opacité de l'aire ; `trait: false` : aire sans contour. Axes à partir de 0 ; `y.max` et `y.min` peuvent être des fonctions de `p` ; `x.min` et `y.min` décalent l'origine (diagramme de Mollier).
- `tableaux: [{ nom, entetes, lignes: p => [[…]], note }]` : tableau recalculé à chaque réglage, au-dessus des diagrammes.
- `equations: [{ eq: 'HTML avec sub, sup', legende }]`
- `verifs: [{ nom, test: p => true | { ok, detail } | 'message d’échec' }]` évaluées aux bornes de chaque paramètre.
- `contacts: [['a', 'b', 'raison']]` : couples exclus du contrôle de collision.

## Formes (`K`)
Options communes : `{ axe: 'x'|'y'|'z', rot: [..], pos: [..] }`, appliquées dans cet ordre. Axe par défaut Y ; extrusions et engrenages suivant Z, sans option `axe`.

| Appel | Forme |
|---|---|
| `K.cylindre(r, h, { r2, n })` | cylindre, tronc de cône, prisme (`n: 6`) |
| `K.tube(re, ri, h)` | tube |
| `K.tour([[r, z], …])` | révolution d'un profil fermé |
| `K.boite(x, y, z)` `K.sphere(r)` `K.tore(R, r)` | solides simples |
| `K.extrusion(contour, ep, { trous: [contour] })` | extrusion centrée |
| `K.barre(a, b, r)` | barre entre deux points |
| `K.conduit(points, r)` | tuyau **plein** lissé ; creux : soustraire un second conduit plus fin |
| `K.ressort(R, fil, h, spires)` | ressort, base en y = 0 ; hauteur variable par `echelle` |
| `K.loft([section, …], { boucle })` | volume lissé entre sections 3D de même nombre de points (aubes, transitions) |
| `K.convexe(points)` | enveloppe convexe 3D |
| `K.engrenage({ m, z, alpha, b, alesage })` | denture en développante, une dent sur +X |
| `K.soustraire(a, b, …)` `K.intersecter(a, b)` | booléens |

Contours 2D : `K.cercle(r, x, y, n)`, `K.enveloppe([[x, y, r], …])` (biellette, courroie), `K.contourEngrenage`, `K.contourCame({ rBase, h, duree, e })`.
Outils : `K.rad`, `K.placer(geo, options)`, `K.angleEngrene(a1, z1, z2, direction)` (angle de la roue engrenée), `K.levee(a, duree, h, e)` → `{ s, v, a }` pour un poussoir plan.

Règles : un outil de perçage dépasse la matière des deux côtés (surfaces confondues = booléen instable). Pour réunir, donner une liste : pas de booléen. Garder moins de 30 pièces environ ; regrouper les éléments identiques.

## Contrôle depuis la console
`meca.fixer({ coupe: 'quart', eclate: 0 })`, `meca.aller(t)`, `meca.viser([20, 10], 1.5, [0, 50, 0])`, `meca.collisions()`, `meca.volumes()`, `meca.verifs()`.

La détection de collision échantillonne 260 points par pièce, sur 12 positions, avec 0,25 mm de tolérance : elle peut manquer une interférence petite ou brève, et rarement en signaler une à tort : confirmer avec la commande plus fine avant de modifier la géométrie. Affiner avec `meca.collisions(48, 0.1, 1500)` en cas de doute.

## Modifier le noyau
Sources dans `assets/source/`. Après modification :
`npm i three@0.188 three-bvh-csg@0.0.19 three-mesh-bvh@0.10.1 esbuild` puis
`npx esbuild assets/source/noyau.js --bundle --minify --format=iife --legal-comments=inline --outfile=assets/noyau.min.js`.
Bibliothèques embarquées sous licence MIT : conserver leurs mentions.

## Choix numériques, comparaison, rendu studio
- Un `choix` sans `options` mais avec `{ min, max, pas, unite, valeur }` devient un curseur (angle du V). `reinit: ['id', …]` remet à leur défaut les choix qui dépendent de celui qu'on modifie.
- `comparaison: { nom, modeles, fs: { id: (t, p) => valeur }, grandeurs: [{ id, nom, unite, couple, note }], raccourcis: [{ nom, choix, liste, grandeur }], … }` ajoute l'onglet « Comparer » : voir `comparer()` dans `exemples/configurateur-moteurs.js`.
- `regime: { param: 'n', ralenti: 50 }` remplace le menu de vitesse par un curseur de régime (tr/min) et un ralenti. L'angle avance de 6·n/ralenti degrés par seconde : réservé aux cycles exprimés en degrés. Le curseur est répété au-dessus des courbes et sa valeur est conservée d'une configuration à l'autre.
- `echelle` : facteur entre la géométrie dessinée et la taille réelle, appliqué à l'export GLB (alésage réglable). `comparaison.heriter` : choix du modèle affiché transmis aux modèles comparés.
- `studio: { verre: [ids ou familles], masquer: [ids ou familles], vue, coupe, … }` ajoute le rendu « Studio » : matières PBR, éclairage à boîtes à lumière, carters translucides. Trois sortes d'effets, à combiner :
  - moteur : `rayonJet`, `diesel`, `chambre: (t, p) => ({ t, r, y0, y1, bougie, levees: [adm, éch], allumage, comb, fin, point })`, `electrodes: p => [A, B]`, `admission` et `echappement: p => [points]`. `t` : angle ramené à quatre phases de 180° (360 = PMH de combustion). `point(u, v, w)` remplace la chambre cylindrique (Wankel). Plusieurs chambres : `cylindres: [{ repere: { pos, angle }, chambre, … }]` ;
  - machine à écoulement continu : `nombre`, `courants: p => [{ points, couleurs: [début, fin], tour, jeu, giration, secteurs, dense, vitesse, taille, opacite }]` ; `tour: true` répartit les particules autour de l'axe X (veine annulaire) ;
  - `flammes: p => [mêmes trajets]`, en lumière additive.
  Les effets sont illustratifs : le dire dans `validite`. Exemples : les trois configurateurs et `moteur-4-temps.js`.
- Panneau d'explications : bouton « Agrandir le panneau » et séparation à glisser, présents dans tous les modèles.
- `echappement: { TC, param, plage, d1, app, defaut, nomVoisins, nomCyl, orifice, fenTxt, accordTxt, signe, juger, cyl: [{ nom, phi, rangee, slot, lev: θ => 0..1, src: θ => 0..1, pic, fen: [a, b], retour }] }` ajoute l'onglet « Échappement » : collecteur au choix (4 en 1, 4 en 2 en 1, 8 en 2…), schéma animé, diagramme distance-angle, pression à la soupape, accord selon le régime. Calcul dans `assets/source/ondes.js` : acoustique linéaire 1D par les caractéristiques, validée contre une résolution fréquentielle. Ajouter une configuration : table `CONFIGS`.

## Curseur dans la barre du bas

Un paramètre muni de `barre: 'libellé court'` est repris à côté du curseur de régime, synchronisé avec celui de l'onglet « Calculs ». À réserver au réglage principal (par exemple le taux de compression variable).

## Loupe et curseur de choix désactivé

- `loupe: { nom, svg: p => chaîne SVG }` : petit schéma repliable superposé à la vue 3D, redessiné à chaque changement de paramètre.
- Un curseur de `choix` muni de `raison` est grisé, et la raison s’affiche sous les menus.
