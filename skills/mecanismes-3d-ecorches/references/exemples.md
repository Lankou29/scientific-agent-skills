# Exemples de mécanismes

Partir de l'exemple dont la physique est la plus proche, puis adapter la géométrie et la fiche.

| Fichier | Ce qu'il montre | Quand s'en inspirer |
| --- | --- | --- |
| `exemples/moteur-4-temps.js` | Bielle-manivelle, cames, soupapes, ressorts, conduits, gaz. Rendu « Studio » (PBR, étincelle, particules) et curseur de régime. | Tout moteur à pistons ; photoréalisme demandé. Les trois configurateurs utilisent ce rendu. |
| `exemples/pompe-engrenages.js` | Engrenages, carter alésé, suivi d'un volume de fluide. | Pompes volumétriques, transmission par engrenages. |
| `exemples/compresseur-spirales.js` | Poches déformables, deux plans de coupe, joint d'Oldham, moteur électrique. | Compresseurs scroll ; exemple complet de niveau de réalisme élevé. |
| `exemples/configurateur-moteurs.js` | Menus, familles de pièces, architectures en ligne, V, VR, W, à plat, étoile et Wankel, 2 et 4 temps, taux variable ; forces par ordre, comparaison, ondes d'échappement. | Comparer des architectures de moteurs. |
| `exemples/configurateur-turbines.js` | Turbines à gaz, aubes tirées des triangles de vitesses, trajet d'une particule, diagramme T-s. | Turbine à gaz et étages axiaux. |
| `exemples/configurateur-turbines-vapeur.js` | Turbines à vapeur (condensation, contre-pression, soutirage, resurchauffe, double flux), table eau-vapeur CoolProp embarquée, diagrammes de Mollier et T-s. | Turbine à vapeur et cycle eau-vapeur. |

Les configurateurs prennent des choix (menus) et des paramètres ; leurs combinaisons doivent être contrôlées avec `scripts/balayer.py`.
