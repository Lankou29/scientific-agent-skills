# Reconstruire `assets/noyau.min.js`

`assets/noyau.min.js` est le bundle du noyau (`assets/source/*.js`, avec Three.js et deux bibliothèques associées). Il est reconstruit avec esbuild. Cette reconstruction a été vérifiée : le fichier obtenu est **identique octet par octet** au bundle livré (941 884 octets).

## Versions

| Paquet | Version | Rôle |
| --- | --- | --- |
| `three` | 0.188.0 | Rendu 3D (le bundle affiche `__THREE__="188"`) |
| `three-mesh-bvh` | 0.10.1 | Détection de collisions (`MeshBVH`) |
| `three-bvh-csg` | 0.0.19 | Opérations booléennes (`geometrie.js`) |
| `esbuild` | 0.28.2 | Bundler et minifieur |

## Commande

Depuis un dossier de travail vide, hors du skill :

```bash
npm init -y
npm install three@0.188.0 three-mesh-bvh@0.10.1 three-bvh-csg@0.0.19 esbuild@0.28.2
cp -r /chemin/vers/skill/assets/source ./source
npx esbuild source/noyau.js --bundle --minify --format=iife --legal-comments=inline --outfile=noyau.min.js
```

`--legal-comments=inline` conserve la bannière de licence Three.js ; sans ce drapeau, le fichier diffère (même comportement, octets différents).

## Vérifier avant de remplacer le bundle

```bash
cmp noyau.min.js /chemin/vers/skill/assets/noyau.min.js && echo IDENTIQUE
```

Si le fichier diffère (version de Three.js ou d'esbuild modifiée), remplacer `assets/noyau.min.js` seulement après un contrôle complet :

```bash
cp noyau.min.js /chemin/vers/copie/assets/noyau.min.js   # sur une copie du skill
python3 scripts/assembler.py exemples/pompe-engrenages.js pompe.html
python3 scripts/verifier.py pompe.html captures/          # doit afficher « Tout est conforme »
```

Puis lancer la suite `tests/mecanismes-3d-ecorches`. Une mise à jour de Three.js change le rendu et peut casser des vérifications : la documenter dans `metadata.version` du skill.
