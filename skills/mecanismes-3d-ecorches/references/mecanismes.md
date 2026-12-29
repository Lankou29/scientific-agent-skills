# Lois de mouvement et pièges de représentation

Aide-mémoire pour l'étape 2. θ : angle d'entrée. Vérifier chaque loi par une `verif`.

## Transformations de mouvement
- **Bielle-manivelle** : y = r cos θ + √(l² − r² sin² θ) ; inclinaison de bielle β = asin(r sin θ / l). Vérifier l > r et le dégagement contrepoids–jupe au PMB.
- **Excentrique** : bielle-manivelle dont le maneton est plus gros que la manivelle (r = excentricité).
- **Came et poussoir plan** : `K.contourCame` donne le profil exact ; convexe si R_base + s + s″ > 0. En 4 temps, la came tourne à ω/2.
- **Croix de Malte** à N rainures : entraxe a = r/sin(π/N) ; entraînement sur un angle menant π − 2π/N ; angle de croix ψ = atan(r sin φ / (a − r cos φ)), φ compté depuis la ligne des centres ; immobile sinon.
- **Vis-écrou** : x = pas · θ/2π (filet simple). Indiquer le sens du filet.
- **Bielle-manivelle à coulisse (Scotch yoke)** : x = r cos θ, sinusoïde pure.

## Transmissions
- **Engrenage extérieur** : ω₂/ω₁ = −z₁/z₂ ; entraxe m(z₁+z₂)/2 ; sans sous-taille si z ≥ 2/sin²α. Utiliser `K.angleEngrene` pour caler les dents.
- **Train épicycloïdal** : (ω_s − ω_ps)/(ω_c − ω_ps) = −z_c/z_s ; z_c = z_s + 2 z_sat ; montage de k satellites équidistants si (z_s + z_c)/k est entier.
- **Courroie** : même sens de rotation ; rapport des diamètres.
- **Joint de Cardan** : tan θ₂ = tan θ₁ / cos δ (ou son inverse selon l'origine) ; vitesse de sortie non constante.

## Machines à fluide
- **Compresseur à piston** : clapets automatiques, ouverts par la différence de pression et non par une came. Montrer la détente du gaz de l'espace mort avant l'aspiration.
- **Compresseur à spirales** : la spirale mobile décrit une **translation circulaire** (`pos` varie, `rot` constant). Les poches vont de la périphérie vers le centre.
- **Compresseur à vis** : profils complexes ; annoncer une forme simplifiée. Les rotors tournent en sens inverses.
- **Pompe à engrenages** : le fluide passe à la périphérie, jamais entre les roues.
- **Pompe à palettes** : longueur sortie d'une palette ρ(φ) = e cos φ + √(R² − e² sin² φ), φ depuis la direction d'excentration ; cylindrée nulle si e = 0.
- **Pompe à pistons axiaux** : course = D_primitif · tan α ; le barillet tourne, le plateau est fixe.
- **Pompe centrifuge** : aubes habituellement couchées vers l'arrière par rapport à la rotation ; volute de section croissante vers le refoulement. Vérifier le sens de rotation sur l'image.
- **Turbine à gaz, turbocompresseur** : le stator ne tourne pas ; section décroissante au compresseur, croissante à la turbine. Orienter les aubes de façon que le fluide entraîne le rotor dans le sens animé.
- **Échangeur** : le parcours des deux fluides doit rester séparé dans chaque coupe.
- **Détendeur, vanne** : représenter position ouverte et fermée ; le repos (NO ou NF) est défini par le ressort.

## Pièges fréquents
| Défaut | Conséquence |
|---|---|
| Une pièce tourne autour du mauvais point | géométrie non centrée sur son axe : la modéliser autour de l'origine |
| Pièces figées ou patinage visible | loi de vitesse incompatible au contact |
| Élastique étiré | `echelle` appliquée à une pièce rigide |
| Creux vu plein en coupe | `K.conduit` et `K.cylindre` sont pleins : soustraire l'intérieur |
| Perçage absent | outil plus court que la matière |
| Mécanisme masqué | plan de coupe mal choisi, ou pièce `pleine` devant la zone utile |
| Flèches contraires au mouvement | ordre des `points` ou signe de `debit` |
