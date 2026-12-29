// Pompe à engrenages extérieurs — modèle pédagogique générique (aucune cote constructeur).
definirMecanisme(K => {
  const { rad } = K, m = 5, z = 12, al = 25, b = 40, r = m * z / 2, ra = r + m, rb = r * Math.cos(al * rad), a = 2 * r, zc = 6;
  const pb = 2 * Math.PI * rb / z, Vg = 2 * Math.PI * b * (ra ** 2 - r ** 2 - pb ** 2 / 12) / 1000;      // cm³/tr
  const debitInst = (t, p) => { const f = ((t + 15) % 30 + 30) % 30 - 15, u = rb * f * rad; return b * (ra ** 2 - r ** 2 - u ** 2) * (p.n * Math.PI / 30) * 60 / 1e6; }; // L/min
  const Q = p => Vg * p.n * p.ev / 100 / 1000, frac = q => q - Math.floor(q);
  const arc = (cx, a0, sens) => Array.from({ length: 41 }, (_, i) => { const q = (a0 + sens * 240 * i / 40) * rad; return [cx + 32.2 * Math.cos(q), 32.2 * Math.sin(q), zc + 1]; });
  return {
    titre: 'Pompe à engrenages extérieurs', sousTitre: 'Pompe volumétrique à cylindrée fixe : modèle générique',
    nature: 'Représentation schématique proportionnée. Module, largeur et nombre de dents choisis pour la lisibilité ; ce n’est pas une pompe du commerce.',
    cycle: { nom: 'angle de l’arbre moteur', unite: '°', max: 360, duree: 14, depart: 60 }, vue: [22, 18], zoom: 1,
    coupe: { normale: [0, 0, 1], position: zc, normale2: [1, 0, 0], position2: 0 },
    parametres: [
      { id: 'n', nom: 'Vitesse de rotation n', unite: 'tr/min', min: 500, max: 3000, pas: 50, valeur: 1500 },
      { id: 'dp', nom: 'Écart de pression Δp', unite: 'bar', min: 0, max: 200, pas: 5, valeur: 100 },
      { id: 'ev', nom: 'Rendement volumétrique (hypothèse)', unite: '%', min: 70, max: 100, pas: 1, valeur: 92 },
      { id: 'em', nom: 'Rendement hydromécanique (hypothèse)', unite: '%', min: 70, max: 100, pas: 1, valeur: 88 },
    ],
    pieces: () => {
      const roue = () => K.engrenage({ m, z, alpha: al, b: b - .2 }), port = s => K.cylindre(11, 60, { pos: [0, s * 42, 0] }), cavites = [K.cylindre(ra + .1, b + 2, { axe: 'z', n: 128, pos: [-r, 0, 0] }), K.cylindre(ra + .1, b + 2, { axe: 'z', n: 128, pos: [r, 0, 0] })];
      const alesages = [-r, r].map(x => K.cylindre(12.05, 90, { axe: 'z', pos: [x, 0, 0] })), vis = [[-67, 42], [67, 42], [-67, -42], [67, -42]];
      const flasque = s => { const f = K.boite(152, 104, 16, { pos: [0, 0, s * 28] }); return K.soustraire(f, ...alesages, ...vis.map(([x, y]) => K.cylindre(4.05, 90, { axe: 'z', pos: [x, y, 0] }))); };
      const secteur = [...K.cercle(ra, 0, 0, 720).slice(0, 61).map(([x, y]) => { const c = Math.cos(-15 * rad), s = Math.sin(-15 * rad); return [x * c - y * s, x * s + y * c]; }), [20 * Math.cos(15 * rad), 20 * Math.sin(15 * rad)], [20 * Math.cos(-15 * rad), 20 * Math.sin(-15 * rad)]];
      return [
        { id: 'corps', nom: 'Corps', materiau: 'peinture', matiere: 'fonte ou aluminium', role: 'Enferme les creux de denture contre la paroi et porte les orifices.', mouvement: 'fixe (bâti)', ancre: [70, 10, 0], geo: K.soustraire(K.boite(152, 104, b, {}), ...cavites, port(1), port(-1), ...vis.map(([x, y]) => K.cylindre(4.05, 90, { axe: 'z', pos: [x, y, 0] }))) },
        { id: 'flasqueAV', nom: 'Flasque avant', materiau: 'alu', role: 'Ferme la chambre et porte les coussinets.', mouvement: 'fixe', eclate: [0, 0, 120], geo: flasque(1) },
        { id: 'flasqueAR', nom: 'Flasque arrière', materiau: 'alu', role: 'Ferme la chambre ; laisse passer l’arbre moteur.', mouvement: 'fixe', eclate: [0, 0, -120], geo: flasque(-1) },
        { id: 'coussinets', nom: 'Coussinets', materiau: 'bronze', role: 'Guident les arbres et reprennent la poussée radiale due à Δp.', mouvement: 'fixes', eclate: [0, 0, -85], ancre: [r + 10, 0, -28], geo: [-r, r].flatMap(x => [28, -28].map(q => K.tube(12, 9.05, 15.8, { axe: 'z', pos: [x, 0, q] }))) },
        { id: 'menante', nom: 'Pignon moteur et arbre', materiau: 'acier', couleur: '#8fa9bb', role: 'Reçoit la puissance mécanique et entraîne le second pignon.', mouvement: 'rotation à ω (sens horaire, vu de face)', eclate: [0, 0, 60], ancre: [0, 0, 0], geo: [roue(), K.cylindre(9, 115, { axe: 'z', pos: [0, 0, -23] })] },
        { id: 'menee', nom: 'Pignon mené et arbre', materiau: 'acier', role: 'Tourne en sens inverse ; assure avec le premier l’étanchéité au point d’engrènement.', mouvement: 'rotation à −ω', eclate: [0, 0, 60], ancre: [0, 0, 0], geo: [roue(), K.cylindre(9, 71, { axe: 'z' })] },
        { id: 'vis', nom: 'Vis d’assemblage', materiau: 'acier', role: 'Maintiennent les flasques contre la pression.', mouvement: 'fixes', eclate: [0, 0, 175], ancre: [67, 42, 0], geo: vis.flatMap(([x, y]) => [K.cylindre(4, 70, { axe: 'z', pos: [x, y, 1] }), K.cylindre(7, 7, { axe: 'z', n: 6, pos: [x, y, 39.6] })]) },
        { id: 'bp', nom: 'Aspiration', fluide: true, couleur: '#5aa9d6', opacite: .4, geo: K.cylindre(10.8, 26, { pos: [0, -39, 0] }) },
        { id: 'hp', nom: 'Refoulement', fluide: true, couleur: '#ef7a35', opacite: .5, geo: K.cylindre(10.8, 26, { pos: [0, 39, 0] }) },
        { id: 'creux', nom: 'Creux suivi', fluide: true, couleur: '#ffc62e', opacite: .75, geo: K.soustraire(K.extrusion(secteur, b - .4), K.engrenage({ m, z, alpha: al, b: b + 4 }, { rot: [0, 0, 15 * rad] })) },
      ];
    },
    cinematique: t => { const f = t * rad; return { menante: { pos: [-r, 0, 0], rot: [0, 0, -f] }, menee: { pos: [r, 0, 0], rot: [0, 0, K.angleEngrene(-f, z, z)] }, creux: { pos: [-r, 0, 0], rot: [0, 0, -f - 45 * rad], visible: t < 292 || t > 338 } }; },
    flux: [
      { couleur: '#125a8f', nombre: 5, points: [[0, -95, zc + 1], [0, -70, zc + 1], [0, -30, zc + 1]] }, { couleur: '#9c3a08', nombre: 5, points: [[0, 30, zc + 1], [0, 70, zc + 1], [0, 95, zc + 1]] },
      { couleur: '#1f86cc', nombre: 8, taille: 2.5, points: arc(-r, -60, -1), phase: t => frac((t - 75) / 30) }, { couleur: '#1f86cc', nombre: 8, taille: 2.5, points: arc(r, 240, 1), phase: t => frac(t / 30) },
    ],
    principe: '<p>La pompe transforme une puissance mécanique (couple × vitesse) en puissance hydraulique (débit × écart de pression).</p><p>Elle est <b>volumétrique</b> : elle déplace un volume fixe à chaque tour. Elle impose le débit ; la pression, elle, dépend du circuit.</p>',
    phases: [
      { de: 0, a: 27, nom: 'Aspiration', couleur: '#7dbce8', texte: 'Le creux jaune vient de quitter l’engrènement. Son volume se libère et l’huile le remplit.' },
      { de: 27, a: 243, nom: 'Transport', couleur: '#ffd769', texte: 'Le creux est fermé par l’alésage du corps. L’huile voyage à la périphérie, sans changer de volume.' },
      { de: 243, a: 292, nom: 'Refoulement', couleur: '#f2a06f', texte: 'Le creux s’ouvre sur le refoulement et se met à la pression du circuit.' },
      { de: 292, a: 338, nom: 'Engrènement', couleur: '#cfc6bd', texte: 'Une dent de l’autre pignon remplit le creux et chasse l’huile. Le contact des dents sépare refoulement et aspiration.' },
      { de: 338, a: 360, nom: 'Aspiration', couleur: '#7dbce8', texte: 'La dent se retire : le cycle recommence.' },
    ],
    visite: [
      { titre: 'Vue d’ensemble', texte: 'La coupe est perpendiculaire aux arbres : pignons, arbres et corps sont donc tous hachurés. Aspiration en bas (bleu), refoulement en haut (orange).', t: 60, vue: [18, 16] },
      { titre: 'Le trajet de l’huile', texte: 'L’huile <b>contourne</b> les pignons ; elle ne passe pas entre eux. Suivez le creux jaune.', t: 0, anime: true, vue: 'face', zoom: 1.15 },
      { titre: 'L’étanchéité centrale', texte: 'Au centre, les flancs en développante restent en contact et empêchent le retour direct du refoulement vers l’aspiration.', t: 100, anime: true, vue: 'face', zoom: 3.4, cible: [0, 0, zc] },
      { titre: 'Les paliers sont chargés', texte: 'La pression agit surtout du côté du refoulement : elle pousse les deux pignons vers l’aspiration. Les coussinets reprennent cet effort.', t: 60, isoler: ['menante', 'menee', 'coussinets'], coupe: 'aucune', vue: [38, 24], zoom: 1 },
      { titre: 'L’assemblage', texte: 'Les deux flasques ferment le corps. Le jeu axial entre pignons et flasques est une source majeure de fuite interne.', eclate: 1, coupe: 'aucune', reperes: true, t: 0, vue: [48, 20] },
    ],
    mesures: [
      { nom: 'Cylindrée théorique', unite: 'cm³/tr', calc: () => Vg }, { nom: 'Débit théorique instantané', unite: 'L/min', calc: debitInst },
      { nom: 'Débit réel moyen', unite: 'L/min', calc: (t, p) => Q(p) }, { nom: 'Puissance hydraulique', unite: 'kW', dec: 2, calc: (t, p) => Q(p) * p.dp / 600 },
      { nom: 'Couple à l’arbre', unite: 'N·m', calc: (t, p) => Vg * 1e-6 * p.dp * 1e5 / (2 * Math.PI * p.em / 100) }, { nom: 'Puissance à l’arbre', unite: 'kW', dec: 2, calc: (t, p) => Vg * 1e-6 * p.dp * 1e5 * p.n / 60 / (p.em / 100) / 1000 },
    ],
    courbes: [{ nom: 'Débit théorique instantané', unite: 'L/min', f: debitInst }],
    equations: [
      { eq: 'q(φ) = b ω (r<sub>a</sub>² − r² − u²), &nbsp; u = r<sub>b</sub> φ', legende: 'Débit instantané de deux pignons identiques ; u : distance du point de contact au point primitif.' },
      { eq: 'V<sub>g</sub> = 2π b (r<sub>a</sub>² − r² − p<sub>b</sub>²/12), &nbsp; p<sub>b</sub> = 2π r<sub>b</sub>/z', legende: 'Cylindrée, par intégration sur un pas.' },
      { eq: 'Q = V<sub>g</sub> n η<sub>v</sub>, &nbsp; C = V<sub>g</sub> Δp / (2π η<sub>hm</sub>)', legende: 'Débit réel et couple à l’arbre.' },
      { eq: 'P<sub>h</sub> = Q Δp, &nbsp; η = η<sub>v</sub> η<sub>hm</sub>', legende: 'Puissance hydraulique et rendement global.' },
    ],
    hypotheses: ['Fluide incompressible.', 'Rendements fixés par l’utilisateur : en réalité, ils dépendent de Δp, de n et de la viscosité.', 'Un seul point de contact actif à la fois pour le débit ; le volume piégé entre deux contacts est supposé déchargé.', 'Denture : m = 5 mm, z = 12, α = 25°, b = 40 mm.'],
    validite: ['Géométrie d’engrènement et cylindrée exactes sous ces hypothèses.', 'Débit réel et couple : résultats conditionnés aux rendements saisis, sans valeur d’essai.', 'Encoches de décompression, joints, clavettes et compensation axiale non représentés.'],
    erreurs: ['Faire passer l’huile entre les pignons.', 'Écrire que la pompe « crée » la pression : la résistance du circuit la fixe.', 'Oublier que le débit est proportionnel à n, et le couple à Δp.'],
    verifs: [
      { nom: 'Débit instantané moyen = Vg·n', test: p => { let s = 0; const N = 36000; for (let i = 0; i < N; i++) s += debitInst(360 * (i + .5) / N, p) / N; const w = Vg * p.n / 1000; return { ok: Math.abs(s / w - 1) < 1e-6, detail: `${s.toFixed(3)} contre ${w.toFixed(3)} L/min` }; } },
      { nom: 'Puissances cohérentes : Ph / Pm = ηv·ηhm', test: p => { if (!p.dp) return true; const ph = Q(p) * p.dp / 600, pm = Vg * p.dp * p.n / 6e5 / (p.em / 100); return { ok: Math.abs(ph / pm - p.ev * p.em / 1e4) < 1e-9, detail: (ph / pm).toFixed(4) }; } },
      { nom: 'Rapport de conduite > 1', test: () => { const e = 2 * (Math.sqrt(ra ** 2 - rb ** 2) - r * Math.sin(al * rad)) / pb; return { ok: e > 1, detail: e.toFixed(3) }; } },
      { nom: 'Pas de sous-taille (z > 2/sin²α)', test: () => z > 2 / Math.sin(al * rad) ** 2 },
    ],
    contacts: [],
  };
});
