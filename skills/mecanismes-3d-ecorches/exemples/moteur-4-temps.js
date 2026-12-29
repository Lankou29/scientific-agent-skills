// Moteur 4 temps monocylindre à allumage commandé — modèle pédagogique générique (aucune cote constructeur).
definirMecanisme(K => {
  const { rad } = K, D = 80, r = 40, C = 2 * r, A = Math.PI * D * D / 4, hc = 35, h = 6, e = .2, duree = 115 * rad, G = 1.4, p0 = 1;
  const yH = p => r + p.l + hc + C / (p.eps - 1);                         // plan de joint de culasse
  const yA = p => yH(p) + 103;                                            // axe des arbres à cames
  const x = (t, p) => { const a = t * rad; return r * (1 - Math.cos(a)) + p.l * (1 - Math.sqrt(1 - (r / p.l * Math.sin(a)) ** 2)); };
  const dx = (t, p) => { const a = t * rad, s = Math.sin(a), c = Math.cos(a); return r * s * (1 + r * c / Math.sqrt(p.l ** 2 - (r * s) ** 2)); }; // mm/rad
  const V = (t, p) => A * (C / (p.eps - 1) + x(t, p)) / 1000;             // cm³
  const V1 = p => A * C / 1000 * p.eps / (p.eps - 1);
  const pr = (t, p) => { if (t < 180 || t >= 540) return p0; const k = p0 * (V1(p) / V(t, p)) ** G; return t < 360 ? k : k * p.alpha; }; // bar
  const couple = (t, p) => (pr(t, p) - p0) * 1e5 * A * 1e-6 * dx(t, p) * 1e-3;                                       // N·m
  const travail = p => { const v1 = V1(p) * 1e-6, p1 = p0 * 1e5, k = p.eps ** (G - 1); return (p.alpha - 1) * p1 * v1 * (k - 1) / (G - 1); }; // J
  const psiA = t => Math.PI - (t - 105) / 2 * rad, psiE = t => Math.PI + (t - 615) / 2 * rad;
  const levA = t => K.levee(psiA(t) - Math.PI, duree, h, e).s, levE = t => K.levee(psiE(t) - Math.PI, duree, h, e).s;
  const sX = 19;
  // --- courroie crantée : trajet, longueur, dents (pas 2π·18/20 ; 20 et 40 dents) ---
  const pasC = 2 * Math.PI * 18 / 20, zP = -72;
  const trajet = p => {
    const yc = yA(p), L = Math.hypot(sX, yc), f = Math.atan2(yc, -sX), q = Math.acos(-18 / L), g = f + q, d = f - q, pt = (c, R, u) => [c[0] + R * Math.cos(u), c[1] + R * Math.sin(u)], O = [0, 0], S = [-sX, yc];
    const lg = Math.sqrt(L * L - 18 * 18), a2 = 2 * q, a1 = 2 * Math.PI - 2 * q, s1 = lg, s2 = s1 + 36 * a2, s3 = s2 + lg, tot = s3 + 18 * a1;
    // sens horaire vu de face : brin gauche montant, poulie de came, brin droit, poulie de vilebrequin
    const en = (s, e = 0) => { s = ((s % tot) + tot) % tot;
      if (s < s1) { const A = pt(O, 18 + e, g), B = pt(S, 36 + e, g), k = s / lg; return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]; }
      if (s < s2) return pt(S, 36 + e, g - (s - s1) / 36);
      if (s < s3) { const A = pt(S, 36 + e, d), B = pt(O, 18 + e, d), k = (s - s2) / lg; return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]; }
      return pt(O, 18 + e, d - (s - s3) / 18); };
    const nd = Math.round(tot / pasC);
    return { en, tot, nd, pas: tot / nd, s1, s3, g, d };
  };
  const dentCour = [[-1.65, .05], [-1.05, -1.6], [1.05, -1.6], [1.65, .05]];
  const poulie = (z, R, phi, alesage, trous = []) => { const c = []; for (let k = 0; k < z; k++) { const q = phi + 2 * Math.PI * k / z, w = u => u / R; for (const [u, e] of [[-1.95, 0], [-1.3, -1.9], [1.3, -1.9], [1.95, 0]]) c.push([(R + e) * Math.cos(q + w(u)), (R + e) * Math.sin(q + w(u))]); } return [c, [K.cercle(alesage), ...trous]]; };
  // calage : un creux de chaque poulie en face d'une dent de courroie à t = 0
  const calages = p => { const T = trajet(p), k3 = Math.ceil(T.s3 / T.pas) + 5, k1 = Math.ceil(T.s1 / T.pas) + 10; return { v: T.d - (k3 * T.pas - T.s3) / 18, c: T.g - (k1 * T.pas - T.s1) / 36 - psiA(0) }; };
  const images = new Map(), NI = 16;
  const courroieDentee = (t, p) => {
    const T = trajet(p), avance = (18 * t * rad / T.pas) % 1, i = Math.round(avance * NI) % NI, cle = p.l + '|' + p.eps + '|' + i;
    if (images.size > 96) images.clear();
    if (!images.has(cle)) {
      const ext = [], int = [], n = 260; for (let j = 0; j < n; j++) ext.push(T.en(T.tot * j / n, 2.6));
      for (let k = 0; k < T.nd; k++) { const s0 = (k + i / NI) * T.pas; for (const [u, e] of dentCour) int.push(T.en(s0 + u, e)); }
      const g = K.extrusion(ext, 11, { pos: [0, 0, zP], trous: [int] }); g.userData.garde = true; images.set(cle, g);
    }
    return images.get(cle);
  };

  return {
    titre: 'Moteur 4 temps à allumage commandé', sousTitre: 'Monocylindre refroidi par eau, double arbre à cames en tête : modèle générique',
    nature: 'Représentation schématique proportionnée, à cotes choisies pour l’enseignement (alésage 80 mm, course 80 mm). Ce n’est pas la maquette d’un moteur du commerce.',
    cycle: { nom: 'angle vilebrequin', unite: '°', max: 720, duree: 10, depart: 50 },
    vue: [24, 14], zoom: 1, niveaux: true,
    initial: { coupe: 'aucune', flux: false, joue: true, onglet: 1 }, regime: { param: 'n', ralenti: 50 },
    studio: {
      verre: ['bloc', 'carter', 'culasse', 'carterAC', 'chemise', 'joint', 'tubA', 'tubE', 'raccords'], masquer: ['gaz', 'etincelle', 'eau'], rayonJet: 9, vue: [122, 13],
      chambre: (t, p) => { const H = yH(p); return { r: 40, y0: H - C / (p.eps - 1) - x(t, p), y1: H, bougie: [0, H - 4, -18], levees: [t < 200 ? levA(t) / h : 0, t > 495 ? levE(t) / h : 0], allumage: 348, comb: 385, fin: 520 }; },
      electrodes: p => { const H = yH(p), q = s => [0, H - 1 + s * Math.cos(50 * rad), -21 - s * Math.sin(50 * rad)]; return [q(-2.5), q(-4.5)]; },
      admission: p => { const H = yH(p); return [[-112, H + 28, 0], [-75, H + 28, 0], [-42, H + 27.5, 0], [-27, H + 21, 0], [-26, H + 8, 3], [-34, H - 4, 6], [-25, H - 20, 6]]; },
      echappement: p => { const H = yH(p); return [[24, H - 18, 6], [34, H - 4, 6], [26, H + 8, 3], [27, H + 21, 0], [42, H + 27.5, 0], [75, H + 28, 0], [150, H + 30, 0]]; },
    },
    coupe: { normale: [0, 0, 1], position: 0, normale2: [1, 0, 0], position2: 0 },
    parametres: [
      { id: 'eps', nom: 'Rapport volumétrique ε', unite: '', min: 7, max: 13, pas: .5, dec: 1, valeur: 10, geometrie: true },
      { id: 'l', nom: 'Longueur de bielle l', unite: 'mm', min: 130, max: 170, pas: 5, valeur: 140, geometrie: true },
      { id: 'n', nom: 'Régime n', unite: 'tr/min', min: 100, max: 6000, pas: 100, valeur: 3000 },
      { id: 'alpha', nom: 'Élévation de pression p₃/p₂', unite: '', min: 1.5, max: 4, pas: .1, dec: 1, valeur: 3 },
    ],
    pieces: (p, det) => {
      const cal = calages(p), hj = det ? 1.2 : 0, ch = .5;
      const plan4 = [[57, 42], [-57, 42], [57, -42], [-57, -42]];
      const siegeDet = s => K.tour([[0, -1], [17.55, -1], [17.55, 7], [13.1, 7], [13.1, 10], [0, 10]], { pos: [s * sX, yH(p), 0] });
      const oblique = (g) => K.placer(K.placer(g, { rot: [-50 * rad, 0, 0] }), { pos: [0, yH(p) - 1, -21] });   // axe de bougie, base en s = 0
      const H = yH(p), yc = yA(p), T = H + 45;
      const conduitA = s => K.conduit([[s * sX, H + 2, 0], [s * sX, H + 12, 0], [s * 24, H + 22, 0], [s * 40, H + 28, 0], [s * 75, H + 28, 0]], 12);
      const siege = s => det ? siegeDet(s) : K.tour([[0, -1], [16.1, -1], [16.1, 1.5], [13.1, 4.5], [13.1, 10], [0, 10]], { pos: [s * sX, H, 0] });
      const soupape = () => K.tour([[0, 0], [16, 0], [16, 1.5], [13, 4.5], [6, 8], [3.5, 14], [3.5, 84], [0, 84]]);
      const poussoir = () => K.tour([[0, 84.05], [3.55, 84.05], [3.55, 79], [14, 79], [14, 88], [0, 88]]);
      const came = (g, L) => [K.extrusion(K.contourCame({ rBase: 15, h, duree, e }), 14, { chanfrein: .4 }), K.cylindre(8, L, { axe: 'z', pos: [0, 0, 48 - L / 2], chanfrein: ch }), K.engrenage({ m: 2, z: 19, b: 10 }, { rot: [0, 0, g], pos: [0, 0, -58] })];
      const bougieRot = [-50 * rad, 0, 0], bp = s => [0, H - 1 + s * Math.cos(50 * rad), -21 - s * Math.sin(50 * rad)];
      const contrepoids = [...Array(25)].map((_, i) => { const a = (200 + 140 * i / 24) * rad; return [58 * Math.cos(a), 58 * Math.sin(a)]; });
      const flasque = z => [K.extrusion(K.enveloppe([[0, r, 23], [0, 0, 24]]), 14, { pos: [0, 0, z], chanfrein: .8 }), K.extrusion([...contrepoids, [20, 6], [-20, 6]], 14, { pos: [0, 0, z], chanfrein: .8 })];
      const courroie = e => K.enveloppe([[0, 0, 18 + e], [-sX, yc, 36 + e]]);
      return [
        { id: 'bloc', nom: 'Bloc-cylindre', materiau: 'fonte', matiere: 'fonte ou alliage d’aluminium', role: 'Porte la chemise et contient la chambre d’eau.', mouvement: 'fixe (bâti)', eclate: [0, 0, 0], ancre: [50, 150, 0],
          geo: K.soustraire(K.boite(124, H - 60 - hj, 100, { pos: [0, (H - hj + 60) / 2, 0], chanfrein: 1 }), ...(det ? [...plan4.map(([x, z]) => K.cylindre(3.55, 100, { pos: [x, H - 8, z], n: 32 })), K.cylindre(8.05, 20, { axe: 'x', pos: [-62, 115, 0] }), K.cylindre(8.05, 20, { axe: 'x', pos: [62, H - 25, 0] })] : []), K.cylindre(44.05, H, { pos: [0, H / 2 + 50, 0] }), K.intersecter(K.tube(57, 49, H - 118, { pos: [0, (H + 98) / 2, 0] }), K.boite(140, H, 92, { pos: [0, (H + 98) / 2, 0] })), K.cylindre(76.05, 140, { axe: 'z' })) },
        { id: 'carter', nom: 'Carter', materiau: 'alu', role: 'Porte les paliers du vilebrequin et contient l’huile.', mouvement: 'fixe (bâti)', eclate: [0, -130, 0], ancre: [0, -72, 0],
          geo: [K.soustraire(K.cylindre(76, 84, { axe: 'z', n: 120, chanfrein: 1.5 }), K.cylindre(68, 68, { axe: 'z', n: 120 }), K.cylindre(det ? 18.05 : 16.05, 120, { axe: 'z' }), K.cylindre(44.05, 100, { pos: [0, 80, 0] }), ...(det ? [K.cylindre(5.05, 30, { pos: [0, -76, 0] })] : [])), ...(det ? [1, -1].map(s => K.soustraire(K.boite(40, 12, 84, { pos: [s * 62, -74, 0], chanfrein: 1 }), ...[28, -28].map(z => K.cylindre(4, 30, { pos: [s * 72, -74, z], n: 32 })))) : [])] },
        { id: 'chemise', nom: 'Chemise', materiau: 'acier', role: 'Guide le piston et transmet la chaleur à l’eau.', mouvement: 'fixe', eclate: [0, 40, 0], ancre: [-42, 110, 0], geo: K.tube(44, 40.05, H - 78 - hj, { pos: [0, (H - hj + 78) / 2, 0], n: 120, chanfrein: ch }) },
        { id: 'culasse', nom: 'Culasse', materiau: 'alu', role: 'Ferme la chambre ; porte les conduits, les soupapes et la bougie.', mouvement: 'fixe', eclate: [0, 130, 0], ancre: [48, H + 10, 0],
          geo: K.soustraire(K.boite(124, 45, 100, { pos: [0, H + 22.5, 0], chanfrein: 1 }), ...(det ? [...plan4.map(([x, z]) => K.cylindre(3.55, 80, { pos: [x, H + 22, z], n: 32 })), ...[-sX, sX].map(x => K.cylindre(13.05, 4, { pos: [x, T + .9, 0] })), ...[-1, 1].flatMap(s => [21, -21].map(z => K.cylindre(2.55, 30, { axe: 'x', n: 24, pos: [s * 62, H + 28, z] })))] : []), conduitA(-1), conduitA(1), siege(-1), siege(1), K.cylindre(7.05, 60, { pos: [-sX, H + 52, 0] }), K.cylindre(7.05, 60, { pos: [sX, H + 52, 0] }), K.cylindre(7.05, 90, { rot: bougieRot, pos: bp(30) })) },
        { id: 'guides', nom: 'Guides de soupapes', materiau: 'bronze', role: 'Guident les queues de soupapes et évacuent une part de leur chaleur.', mouvement: 'fixes', eclate: [0, 130, 0], ancre: [-sX, H + 48, 0], geo: [K.tube(7, 3.55, 24, { pos: [-sX, H + 38, 0] }), K.tube(7, 3.55, 24, { pos: [sX, H + 38, 0] })] },
        { id: 'carterAC', nom: 'Carter d’arbres à cames', materiau: 'peinture', role: 'Porte les paliers des arbres à cames et retient l’huile.', mouvement: 'fixe', eclate: [0, 300, 0], ancre: [48, yc + 10, 0],
          geo: K.soustraire(K.boite(104, 88, 100, { pos: [0, T + 44, 0], chanfrein: 1.5 }), K.boite(94, 90, 84, { pos: [0, T + 38, 0] }), ...(det ? [K.cylindre(9.05, 30, { pos: [0, T + 88, -22] })] : []), K.cylindre(8.05, 140, { axe: 'z', pos: [-sX, yc, 0] }), K.cylindre(8.05, 140, { axe: 'z', pos: [sX, yc, 0] })) },
        { id: 'piston', nom: 'Piston', materiau: 'alu', role: 'Reçoit la pression des gaz et la transmet à la bielle.', mouvement: 'translation alternative d’axe Y', eclate: [190, 60, 0], ancre: [28, 32, 0],
          geo: [K.soustraire(K.tour([[0, 35], [39.9, 35], [39.9, 30.1], [36.9, 30.1], [36.9, 27.9], [39.9, 27.9], [39.9, 25.1], [36.9, 25.1], [36.9, 22.9], [39.9, 22.9], [39.9, 20.1], [36.9, 20.1], [36.9, 17.9], [39.9, 17.9], [39.9, -25], [34, -25], [34, 20], [28, 25], [0, 25]]), K.cylindre(9.05, 100, { axe: 'z' })), K.tube(15, 9.05, 22, { axe: 'z', pos: [0, 0, 24] }), K.tube(15, 9.05, 22, { axe: 'z', pos: [0, 0, -24] })] },
        { id: 'segments', nom: 'Segments', materiau: 'fonte', couleur: '#30383d', role: 'Étanchéité aux gaz (feu et étanchéité) et raclage de l’huile.', mouvement: 'solidaires du piston, à un jeu près', eclate: [190, 110, 0], ancre: [-38.5, 24, 0], geo: [29, 24, 19].map((y, i) => { const g = K.tube(40, 37.1, 2, { pos: [0, y, 0], n: 120 }); return det ? K.soustraire(g, K.boite(6, 4, 1.4, { rot: [0, (40 + 120 * i) * rad, 0], pos: [38.5 * Math.cos((40 + 120 * i) * rad), y, -38.5 * Math.sin((40 + 120 * i) * rad)] })) : g; }) },
        { id: 'axe', nom: 'Axe de piston', materiau: 'acier', role: 'Réalise la liaison pivot entre piston et bielle.', mouvement: 'translation avec le piston', eclate: [190, 60, 70], geo: K.tube(9, 5, 70, { axe: 'z', chanfrein: ch }) },
        { id: 'bielle', nom: 'Bielle', pleine: true, materiau: 'acier', role: 'Transforme, avec la manivelle, la translation du piston en rotation.', mouvement: 'mouvement plan général', eclate: [190, 0, 0], ancre: [0, 70, 0],
          geo: [...(det ? [K.soustraire(K.extrusion(K.enveloppe([[0, 0, 22], [20, 6, 4], [-20, 6, 4]]), 22, { chanfrein: ch }), K.cylindre(15.95, 40, { axe: 'z' }), K.boite(80, 40, 40, { pos: [0, -19.95, 0] }), ...[19.8, -19.8].map(x => K.cylindre(2.25, 60, { pos: [x, 0, 0], n: 24 })))] : [K.tube(22, 14, 22, { axe: 'z', n: 96, chanfrein: ch })]), K.tube(14, det ? 10.95 : 9.05, 24, { axe: 'z', pos: [0, p.l, 0], chanfrein: ch }), K.extrusion([[-10, 20], [10, 20], [7, p.l - 12], [-7, p.l - 12]], 8), K.extrusion([[-10, 20], [-6, 20], [-4, p.l - 12], [-7, p.l - 12]], 16), K.extrusion([[10, 20], [6, 20], [4, p.l - 12], [7, p.l - 12]], 16)] },
        { id: 'vilebrequin', nom: 'Vilebrequin', materiau: 'acier', role: 'Arbre moteur : le maneton excentré de r reçoit l’effort de la bielle ; les contrepoids équilibrent les masses tournantes.', mouvement: 'rotation à la vitesse ω', eclate: [190, -60, 0], ancre: [0, -40, -19],
          geo: [K.cylindre(13.95, 26, { axe: 'z', pos: [0, r, 0] }), ...flasque(19), ...flasque(-19), K.cylindre(16, 55, { axe: 'z', pos: [0, 0, 52.5], chanfrein: ch }), K.cylindre(16, 37, { axe: 'z', pos: [0, 0, -43.5], chanfrein: ch }), K.cylindre(10, 25, { axe: 'z', pos: [0, 0, -71.5], chanfrein: ch })] },
        { id: 'volant', nom: 'Volant d’inertie', materiau: 'fonte', role: 'Stocke l’énergie cinétique du temps moteur et la restitue pendant les trois autres temps.', mouvement: 'rotation à ω', eclate: [0, -60, 150], geo: K.tour([[16.05, 50], ...(det ? [[66, 50], [66, 67], [65, 68]] : [[70, 50], [70, 68]]), [52, 68], [50, 60], [30, 60], [28, 68], [16.05, 68]], { axe: 'z', n: 120 }) },
        { id: 'soupapeA', nom: 'Soupape d’admission', pleine: true, materiau: 'acier', couleur: '#6f9fc4', role: 'Ouvre le conduit d’admission.', mouvement: 'translation commandée par la came, rappel par ressort', eclate: [0, 50, 0], ancre: [0, 60, 0], geo: soupape() },
        { id: 'soupapeE', nom: 'Soupape d’échappement', pleine: true, materiau: 'acier', couleur: '#b98262', role: 'Ouvre le conduit d’échappement ; soupape la plus chaude.', mouvement: 'translation commandée par la came, rappel par ressort', eclate: [0, 50, 0], ancre: [0, 60, 0], geo: soupape() },
        { id: 'ressortA', nom: 'Ressort d’admission', pleine: true, materiau: 'acier', role: 'Rappelle la soupape sur son siège et garde le contact avec la came.', mouvement: 'compression', eclate: [0, 185, 0], geo: K.ressort(10, 1.4, 34, 5) },
        { id: 'ressortE', nom: 'Ressort d’échappement', pleine: true, materiau: 'acier', role: 'Même rôle, côté échappement.', mouvement: 'compression', eclate: [0, 185, 0], geo: K.ressort(10, 1.4, 34, 5) },
        { id: 'poussoirA', nom: 'Poussoir d’admission', materiau: 'acier', role: 'Transmet la levée de came à la queue de soupape.', mouvement: 'translation', eclate: [0, 205, 0], ancre: [0, 86, 0], geo: poussoir() },
        { id: 'poussoirE', nom: 'Poussoir d’échappement', materiau: 'acier', role: 'Transmet la levée de came à la queue de soupape.', mouvement: 'translation', eclate: [0, 205, 0], ancre: [0, 86, 0], geo: poussoir() },
        { id: 'cameA', nom: 'Arbre à cames d’admission', materiau: 'acier', couleur: '#6f9fc4', role: 'Commande la levée ; reçoit la courroie et entraîne l’autre arbre par engrenage.', mouvement: 'rotation à ω/2', eclate: [0, 235, 0], ancre: [0, 0, 0], geo: came(0, 128) },
        { id: 'cameE', nom: 'Arbre à cames d’échappement', materiau: 'acier', couleur: '#b98262', role: 'Commande la soupape d’échappement.', mouvement: 'rotation à ω/2, en sens inverse', eclate: [0, 235, 0], ancre: [0, 0, 0], geo: came(Math.PI / 19 - Math.PI + 255 * rad, 112) },
        { id: 'pouliesV', nom: 'Poulie de vilebrequin', materiau: 'acier', role: 'Entraîne la courroie de distribution ; diamètre moitié de celui de la poulie d’arbre à cames.', mouvement: 'rotation à ω', eclate: [0, 0, -120], geo: det ? (([c, tr]) => K.extrusion(c, 12, { pos: [0, 0, zP], trous: tr }))(poulie(20, 18, cal.v, 10.05)) : K.tube(18, 10.05, 12, { axe: 'z', pos: [0, 0, zP] }) },
        { id: 'pouliesC', nom: 'Poulie d’arbre à cames', materiau: 'alu', role: 'Réalise la réduction 1/2 : un tour de came pour deux tours de vilebrequin.', mouvement: 'rotation à ω/2', eclate: [0, 235, -120], geo: (([c, tr]) => K.extrusion(det ? c : K.cercle(36), 12, { pos: [0, 0, zP], trous: tr }))(poulie(40, 36, cal.c, 8.05, [0, 1, 2, 3, 4].map(i => K.cercle(6.5, 22 * Math.cos(i * 72 * rad), 22 * Math.sin(i * 72 * rad), 32)))) },
        { id: 'courroie', nom: 'Courroie de distribution', materiau: 'polymere', role: 'Synchronise l’arbre à cames et le vilebrequin.', mouvement: det ? 'défilement synchronisé avec les poulies' : 'défilement (non animé)', eclate: [0, 0, -170], ...(det ? { forme: courroieDentee } : { geo: K.extrusion(courroie(3), 11, { pos: [0, 0, zP], trous: [courroie(.05)] }) }) },
        { id: 'bougie', nom: det ? 'Culot de bougie' : 'Bougie', pleine: true, materiau: det ? 'acier' : 'ceramique', role: 'Enflamme le mélange un peu avant le PMH.', mouvement: 'fixe', eclate: [0, 130, -90], ancre: bp(45),
          geo: det ? [oblique(K.tour([[3.6, 1], [6.6, 1], ...Array.from({ length: 12 }, (_, i) => [i % 2 ? 7 : 6.4, 2 + i * 1.5]), [6.6, 21], [6.6, 45], [3.6, 45]], { n: 48 })), oblique(K.extrusion(K.cercle(9, 0, 0, 6), 6, { rot: [Math.PI / 2, 0, 0], pos: [0, 49, 0], trous: [K.cercle(3.6)], chanfrein: .4 }))] : [K.cylindre(7, 24, { rot: bougieRot, pos: bp(13) }), K.cylindre(5, 30, { rot: bougieRot, pos: bp(38) }), K.cylindre(1.2, 6, { rot: bougieRot, pos: bp(-1) })] },
        ...(det ? [
          { id: 'isolant', nom: 'Isolant de bougie', pleine: true, materiau: 'ceramique', role: 'Isole l’électrode centrale de la masse et évacue la chaleur vers le culot.', mouvement: 'fixe', eclate: [0, 150, -115], ancre: bp(58), geo: oblique(K.tour([[0, 2], [2.2, 2], [3.5, 10], [3.5, 52.1], [5, 52.1], [5, 54], [4.3, 55], [5, 56], [5, 57], [4.3, 58], [5, 59], [4.6, 62], [0, 62]], { n: 40 })) },
          { id: 'electrodes', nom: 'Électrodes', pleine: true, materiau: 'acier', role: 'L’étincelle jaillit entre l’électrode centrale et l’électrode de masse.', mouvement: 'fixes', eclate: [0, 118, -72], ancre: bp(-3), geo: [oblique(K.cylindre(1.1, 4.5, { pos: [0, -.3, 0], n: 24 })), oblique(K.boite(2.6, 6.4, 1.2, { pos: [0, -2.3, 5.2] })), oblique(K.boite(2.6, 1.2, 6.4, { pos: [0, -5, 2.6] })), oblique(K.cylindre(2, 4, { pos: [0, 64.1, 0], n: 24 }))] },
          { id: 'chapeau', nom: 'Chapeau de bielle', pleine: true, materiau: 'acier', role: 'Ferme la tête de bielle autour du maneton : sans lui, la bielle ne pourrait pas être montée sur un vilebrequin monobloc.', mouvement: 'suit la bielle', eclate: [190, -34, 0], ancre: [0, -19, 0], geo: K.soustraire(K.extrusion(K.enveloppe([[0, 0, 22], [20, -5, 4], [-20, -5, 4]]), 22, { chanfrein: ch }), K.cylindre(15.95, 40, { axe: 'z' }), K.boite(80, 40, 40, { pos: [0, 19.95, 0] }), ...[19.8, -19.8].map(x => K.cylindre(2.25, 60, { pos: [x, 0, 0], n: 24 })), ...[19.8, -19.8].map(x => K.cylindre(3.9, 20, { pos: [x, -20, 0], n: 32 }))) },
          { id: 'visB', nom: 'Vis de bielle', pleine: true, materiau: 'acier', couleur: '#3e464b', role: 'Serrent le chapeau. Très sollicitées : l’inertie du piston tend à ouvrir la tête de bielle au PMH.', mouvement: 'suivent la bielle', eclate: [190, -62, 0], ancre: [19.8, -12, 0], geo: [19.8, -19.8].flatMap(x => [K.cylindre(2.2, 18, { pos: [x, -.4, 0], n: 24 }), K.cylindre(3.4, 3, { pos: [x, -11.55, 0], n: 6 })]) },
          { id: 'coussB', nom: 'Coussinets de bielle', materiau: 'bronze', role: 'Demi-coquilles : l’arbre y tourne sur un film d’huile.', mouvement: 'suivent la bielle', eclate: [190, -14, 40], ancre: [0, -15, 0], geo: [K.tube(15.9, 14, 21, { axe: 'z', chanfrein: .3 }), K.tube(10.9, 9.05, 23.6, { axe: 'z', pos: [0, p.l, 0], chanfrein: .3 })] },
          { id: 'circlips', nom: 'Circlips d’axe', materiau: 'acier', couleur: '#4a5358', role: 'Empêchent l’axe de piston de se déplacer et de rayer la chemise.', mouvement: 'suivent le piston', eclate: [190, 60, 95], ancre: [0, 8, 36], geo: [35.8, -35.8].map(z => K.tube(9, 6.8, 1.2, { axe: 'z', pos: [0, 0, z] })) },
          { id: 'paliersV', nom: 'Coussinets de vilebrequin', materiau: 'bronze', role: 'Guident le vilebrequin dans le carter, sur un film d’huile.', mouvement: 'fixes', eclate: [0, -130, 45], ancre: [0, -17, 38], geo: [38, -38].map(z => K.tube(18, 16.05, 7.8, { axe: 'z', pos: [0, 0, z], chanfrein: .3 })) },
          { id: 'spi', nom: 'Joints à lèvre', materiau: 'polymere', role: 'Retiennent l’huile là où l’arbre sort du carter.', mouvement: 'fixes', eclate: [0, -130, 70], ancre: [0, 20, 45], geo: [44.8, -44.8].map(z => K.tube(23, 16.05, 5, { axe: 'z', pos: [0, 0, z], chanfrein: .6 })) },
          { id: 'couronne', nom: 'Couronne de démarreur', materiau: 'acier', role: 'Reçoit le pignon du démarreur, qui lance le moteur.', mouvement: 'rotation à ω', eclate: [0, -60, 190], ancre: [0, 70, 57], geo: K.engrenage({ m: 2, z: 72, b: 9, alesage: 132.1 }, { pos: [0, 0, 57] }) },
          { id: 'ecrou', nom: 'Écrou de volant', materiau: 'acier', couleur: '#4a5358', role: 'Bloque le volant sur le vilebrequin.', mouvement: 'rotation à ω', eclate: [0, -60, 225], ancre: [0, 20, 73], geo: K.extrusion(K.cercle(25, 0, 0, 6), 9, { pos: [0, 0, 72.7], trous: [K.cercle(16.05)], chanfrein: .8 }) },
          { id: 'joint', nom: 'Joint de culasse', materiau: 'polymere', couleur: '#6d7479', role: 'Étanchéité entre bloc et culasse : gaz à haute pression, eau de refroidissement.', mouvement: 'fixe', eclate: [0, 95, 0], ancre: [50, H - .6, 30], geo: K.extrusion([[-61, -49], [61, -49], [61, 49], [-61, 49]], 1.1, { rot: [-Math.PI / 2, 0, 0], pos: [0, H - .6, 0], trous: [K.cercle(40.6, 0, 0, 96), ...plan4.map(([x, z]) => K.cercle(3.6, x, z, 24))] }) },
          { id: 'visC', nom: 'Vis de culasse', materiau: 'acier', couleur: '#3e464b', role: 'Plaquent la culasse sur le bloc contre la poussée des gaz.', mouvement: 'fixes', eclate: [0, 190, 0], ancre: [57, H + 47, -42], geo: plan4.flatMap(([x, z]) => [K.cylindre(3.5, 96, { pos: [x, H - 3, z], n: 32 }), K.cylindre(4.7, 5, { pos: [x, H + 47.6, z], n: 6 })]) },
          { id: 'sieges', nom: 'Sièges de soupapes', materiau: 'acier', couleur: '#d5cfae', couleurCoupe: '#e6d48a', role: 'Bagues dures rapportées : elles résistent au matage et à la chaleur, ce que l’aluminium ne ferait pas.', mouvement: 'fixes', eclate: [0, 105, 0], ancre: [sX + 16, H + 4, 0], geo: [-sX, sX].map(x => K.tour([[16.1, 0], [17.5, 0], [17.5, 6.95], [13.1, 6.95], [13.1, 4.5], [16.1, 1.5]], { pos: [x, H, 0] })) },
          { id: 'coupelles', nom: 'Rondelles d’appui de ressort', materiau: 'acier', role: 'Protègent la culasse en aluminium de l’usure par les ressorts.', mouvement: 'fixes', eclate: [0, 160, 0], ancre: [sX + 11, T - .5, 0], geo: [-sX, sX].map(x => K.tube(13, 7.05, 1, { pos: [x, T - .55, 0] })) },
          { id: 'jointsQ', nom: 'Joints de queue de soupape', materiau: 'polymere', couleur: '#2f6b4a', couleurCoupe: '#3f8f63', role: 'Limitent la descente d’huile le long des queues de soupapes, donc la fumée bleue.', mouvement: 'fixes', eclate: [0, 172, 0], ancre: [sX, H + 53, 0], geo: [-sX, sX].map(x => K.tube(8, 3.55, 5, { pos: [x, H + 52.6, 0], chanfrein: .7 })) },
          { id: 'galet', nom: 'Galet tendeur', materiau: 'acier', role: 'Maintient la tension du brin mou, pour éviter le saut de dents.', mouvement: 'rotation, en sens inverse des poulies', eclate: [0, 0, -120], ancre: [0, 0, zP], geo: K.extrusion(K.cercle(14, 0, 0, 72), 13, { pos: [0, 0, zP], chanfrein: .8, trous: [K.cercle(5.05), ...[0, 1, 2, 3, 4, 5].map(i => K.cercle(2, 9.3 * Math.cos(i * 60 * rad), 9.3 * Math.sin(i * 60 * rad), 20))] }) },
          { id: 'axeG', nom: 'Axe du galet', materiau: 'acier', couleur: '#3e464b', role: 'Porte le galet ; sa position règle la tension.', mouvement: 'fixe', eclate: [0, 0, -150], ancre: [0, 0, -81], geo: [K.cylindre(5, 30, { axe: 'z', pos: [0, 0, -65.1] }), K.cylindre(8, 4, { axe: 'z', n: 6, pos: [0, 0, -81] })] },
          { id: 'tubA', nom: 'Tubulure d’admission', materiau: 'alu', role: 'Amène le mélange frais à la culasse.', mouvement: 'fixe', eclate: [-90, 130, 0], ancre: [-85, H + 40, 0], geo: [K.tube(15, 12, 36, { axe: 'x', pos: [-80.1, H + 28, 0], chanfrein: ch }), K.soustraire(K.boite(5, 32, 54, { pos: [-64.6, H + 28, 0], chanfrein: ch }), K.cylindre(12, 20, { axe: 'x', pos: [-64.6, H + 28, 0] }), ...[21, -21].map(z => K.cylindre(2.55, 20, { axe: 'x', n: 24, pos: [-64.6, H + 28, z] })))] },
          { id: 'tubE', nom: 'Tubulure d’échappement', materiau: 'fonte', couleur: '#7a5a49', role: 'Évacue les gaz brûlés.', mouvement: 'fixe', eclate: [90, 130, 0], ancre: [85, H + 40, 0], geo: [K.tube(15, 12, 36, { axe: 'x', pos: [80.1, H + 28, 0], chanfrein: ch }), K.soustraire(K.boite(5, 32, 54, { pos: [64.6, H + 28, 0], chanfrein: ch }), K.cylindre(12, 20, { axe: 'x', pos: [64.6, H + 28, 0] }), ...[21, -21].map(z => K.cylindre(2.55, 20, { axe: 'x', n: 24, pos: [64.6, H + 28, z] })))] },
          { id: 'goujons', nom: 'Vis de tubulures', materiau: 'acier', couleur: '#3e464b', role: 'Fixent les tubulures.', mouvement: 'fixes', eclate: [0, 130, 60], ancre: [70, H + 28, -21], geo: [-1, 1].flatMap(s => [21, -21].flatMap(z => [K.cylindre(2.5, 20, { axe: 'x', n: 24, pos: [s * 58, H + 28, z] }), K.cylindre(4.2, 3.5, { axe: 'x', n: 6, pos: [s * 69, H + 28, z] })])) },
          { id: 'raccords', nom: 'Raccords d’eau', materiau: 'acier', role: 'L’eau entre par le bas et sort par le haut, dans le sens de la convection naturelle.', mouvement: 'fixes', eclate: [0, 0, 0], ancre: [80, H - 20, 0], geo: [K.tube(8, 6, 30, { axe: 'x', pos: [-72.5, 115, 0], chanfrein: ch }), K.tube(8, 6, 30, { axe: 'x', pos: [72.5, H - 25, 0], chanfrein: ch })] },
          { id: 'bouchon', nom: 'Bouchon de remplissage d’huile', materiau: 'polymere', role: 'Permet le remplissage en huile.', mouvement: 'fixe', eclate: [0, 335, 0], ancre: [0, T + 95, -22], geo: [K.extrusion(Array.from({ length: 72 }, (_, i) => { const R = i % 6 < 3 ? 15 : 13.8; return [R * Math.cos(i * 5 * rad), R * Math.sin(i * 5 * rad)]; }), 9, { rot: [-Math.PI / 2, 0, 0], pos: [0, T + 92.6, -22], chanfrein: .6 }), K.cylindre(9, 8, { pos: [0, T + 85, -22] })] },
          { id: 'vidange', nom: 'Bouchon de vidange', materiau: 'acier', role: 'Permet de vider l’huile usée.', mouvement: 'fixe', eclate: [0, -165, 0], ancre: [0, -79, 0], geo: [K.cylindre(5, 9, { pos: [0, -73, 0] }), K.cylindre(8, 5, { pos: [0, -78.7, 0], n: 6 })] },
        ] : []),
        { id: 'gaz', nom: 'Gaz', fluide: true, geo: K.cylindre(39.8, 1, { pos: [0, .5, 0] }) },
        ...(det ? [{ id: 'huile', nom: 'Huile', fluide: true, couleur: '#d3a63a', opacite: .6, geo: K.extrusion(Array.from({ length: 31 }, (_, i) => { const q = (-90 - 21 + 42 * i / 30) * rad; return [67.8 * Math.cos(q), 67.8 * Math.sin(q)]; }), 67, {}) }] : []),
        { id: 'eau', nom: 'Eau', fluide: true, couleur: '#5aa9d6', opacite: .4, geo: K.intersecter(K.tube(56.8, 49.2, H - 119, { pos: [0, (H + 98) / 2, 0] }), K.boite(140, H, 91.6, { pos: [0, (H + 98) / 2, 0] })) },
        { id: 'etincelle', nom: 'Étincelle', fluide: true, couleur: '#ffe34d', opacite: .95, geo: K.sphere(5, { pos: bp(-4) }) },
      ];
    },
    cinematique: (t, p) => {
      const a = t * rad, H = yH(p), yc = yA(p), yp = r * Math.cos(a) + Math.sqrt(p.l ** 2 - (r * Math.sin(a)) ** 2), la = levA(t), le = levE(t), P = { pos: [0, yp, 0] }, B = { pos: [r * Math.sin(a), r * Math.cos(a), 0], rot: [0, 0, Math.asin(r * Math.sin(a) / p.l)] };
      const Tj = trajet(p), G0 = Tj.en(Tj.s1 * .45, 2.6 + 14.1);
      const coul = t < 180 ? '#6fb6e8' : t < 360 ? '#8f86dd' : t < 540 ? '#f0642f' : '#9a8f86';
      return {
        vilebrequin: { rot: [0, 0, -a] }, volant: { rot: [0, 0, -a] }, couronne: { rot: [0, 0, -a] }, ecrou: { rot: [0, 0, -a] }, chapeau: B, visB: B, coussB: B, circlips: P, axeG: { pos: [G0[0], G0[1], 0] }, galet: { pos: [G0[0], G0[1], 0], rot: [0, 0, a * 18 / 14] }, pouliesV: { rot: [0, 0, -a] },
        bielle: { pos: [r * Math.sin(a), r * Math.cos(a), 0], rot: [0, 0, Math.asin(r * Math.sin(a) / p.l)] }, piston: P, segments: P, axe: P,
        soupapeA: { pos: [-sX, H - la, 0] }, soupapeE: { pos: [sX, H - le, 0] }, poussoirA: { pos: [-sX, H - la, 0] }, poussoirE: { pos: [sX, H - le, 0] },
        ressortA: { pos: [-sX, H + 45, 0], echelle: [1, (34 - la) / 34, 1] }, ressortE: { pos: [sX, H + 45, 0], echelle: [1, (34 - le) / 34, 1] },
        cameA: { pos: [-sX, yc, 0], rot: [0, 0, psiA(t)] }, cameE: { pos: [sX, yc, 0], rot: [0, 0, psiE(t)] }, pouliesC: { pos: [-sX, yc, 0], rot: [0, 0, psiA(t)] },
        gaz: { pos: [0, yp + hc, 0], echelle: [1, H - yp - hc, 1], couleur: coul, opacite: .32 + .4 * Math.min(1, pr(t, p) / 40) }, etincelle: { visible: t > 345 && t < 372 },
      };
    },
    flux: [
      { nom: 'Mélange frais', couleur: '#2387cf', nombre: 9, points: p => { const H = yH(p); return [[-125, H + 28, 0], [-60, H + 28, 0], [-34, H + 25, 2], [-30, H + 12, 6], [-33, H - 3, 8], [-22, H - 22, 8], [-8, H - 45, 6]]; }, debit: t => t < 180 ? levA(t) / h : 0 },
      { nom: 'Gaz brûlés', couleur: '#8a5a3c', nombre: 9, points: p => { const H = yH(p); return [[8, H - 45, 6], [22, H - 22, 8], [33, H - 3, 8], [30, H + 12, 6], [34, H + 25, 2], [60, H + 28, 0], [125, H + 28, 0]]; }, debit: t => t > 500 ? levE(t) / h : 0 },
    ],
    principe: '<p>Le moteur transforme l’énergie chimique du carburant en chaleur, puis une partie de cette chaleur en travail mécanique. Il fournit ce travail pendant <b>un seul temps sur quatre</b> : la détente.</p><p>Chaîne d’énergie : mélange air-carburant → pression des gaz → translation du piston → rotation du vilebrequin.</p>',
    phases: [
      { de: 0, a: 180, nom: 'Admission', couleur: '#7dbce8', texte: 'La soupape d’admission est ouverte. Le piston descend et aspire le mélange frais.' },
      { de: 180, a: 360, nom: 'Compression', couleur: '#aaa3ea', texte: 'Les soupapes sont fermées (admission fermée 40° après le PMB). Le volume est divisé par ε : pression et température montent. L’étincelle jaillit juste avant le PMH.' },
      { de: 360, a: 540, nom: 'Combustion et détente', couleur: '#f2895f', texte: 'La combustion élève la pression au voisinage du PMH, puis les gaz repoussent le piston. C’est le seul temps moteur.' },
      { de: 540, a: 720, nom: 'Échappement', couleur: '#c0b5aa', texte: 'La soupape d’échappement est ouverte (depuis 40° avant le PMB). Le piston remonte et chasse les gaz brûlés.' },
    ],
    visite: [
      { titre: 'Vue d’ensemble', texte: 'La moitié avant est retirée. Les surfaces <b>hachurées</b> sont les faces coupées ; en mode détaillé, leur teinte indique la matière. Bielle, soupapes et ressorts restent entiers, comme en dessin technique.', t: 60, vue: [24, 14] },
      { titre: 'Du piston à l’arbre', texte: 'Piston, axe, bielle et maneton forment le système bielle-manivelle. Un demi-tour d’arbre correspond à une course C = 2r. Observez le ralentissement du piston aux points morts.', isoler: ['piston', 'segments', 'axe', 'bielle', 'vilebrequin', 'chemise', 'chapeau', 'visB', 'coussB'], detail: false, anime: true, t: 360, vue: [12, 8], zoom: 1 },
      { titre: 'Une bielle démontable', texte: 'La tête de bielle est coupée en deux : le chapeau, serré par deux vis, permet de la monter sur le maneton. Les coussinets supportent l’arbre sur un film d’huile.', detail: true, coupe: 'aucune', isoler: ['bielle', 'chapeau', 'visB', 'coussB', 'piston', 'segments', 'axe', 'circlips'], seul: true, t: 40, vue: [30, 10], zoom: 1 },
      { titre: 'La chambre et l’étanchéité', texte: 'Les gaz sont enfermés entre le piston, la chemise, la culasse et les soupapes. Les segments assurent l’étanchéité mobile. Ici, le volume est minimal : c’est le volume mort V<sub>c</sub>. Le joint de culasse et les sièges de soupapes complètent l’étanchéité.', detail: true, t: 358, vue: [10, 4], zoom: 3, cible: [0, 215, 0] },
      { titre: 'L’allumage', texte: 'La haute tension traverse la bougie par l’électrode centrale, isolée par la céramique. L’étincelle jaillit vers l’électrode de masse, un peu avant le PMH.', detail: true, coupe: 'aucune', isoler: ['bougie', 'isolant', 'electrodes', 'soupapeA', 'soupapeE', 'sieges'], seul: true, t: 352, vue: [62, -20], zoom: 2, cible: [0, 226, -30] },
      { titre: 'La distribution', texte: 'La came pousse le poussoir, donc la soupape ; le ressort la rappelle. La soupape doit s’ouvrir une fois tous les deux tours : l’arbre à cames tourne à ω/2.', detail: true, t: 90, anime: true, vue: [16, 10], zoom: 2.1, cible: [0, 290, 0] },
      { titre: 'La synchronisation', texte: 'Vue arrière : la courroie crantée relie une poulie de 20 dents à une poulie de 40 dents, d’où le rapport 1/2. Le galet tend le brin mou. Un engrenage 1:1 entraîne le second arbre.', detail: true, t: 100, coupe: 'aucune', anime: true, vue: [205, 12], zoom: 1.1 },
      { titre: 'Le refroidissement', texte: 'L’eau circule autour de la chemise et limite la température des parois, donc protège le film d’huile. Cette chaleur évacuée n’est pas convertie en travail.', detail: true, t: 430, coupe: 'quart', vue: [38, 24], zoom: 1.8, cible: [0, 180, 0] },
      { titre: 'L’ordre de montage', texte: 'L’éclaté sépare la distribution, la culasse, l’attelage mobile et le bas-moteur. Passez en « Détaillé » pour voir la visserie, les joints et les coussinets.', detail: false, t: 40, eclate: 1, coupe: 'aucune', reperes: true, vue: [32, 16] },
    ],
    mesures: [
      { nom: 'Déplacement du piston depuis le PMH', unite: 'mm', calc: x },
      { nom: 'Volume de la chambre V(θ)', unite: 'cm³', calc: V },
      { nom: 'Pression p(θ), modèle idéal', unite: 'bar', calc: pr },
      { nom: 'Vitesse du piston (+ vers le bas)', unite: 'm/s', calc: (t, p) => dx(t, p) * 1e-3 * p.n * Math.PI / 30 },
      { nom: 'Couple instantané des gaz', unite: 'N·m', calc: couple },
      { nom: 'Levée admission', unite: 'mm', calc: t => levA(t) }, { nom: 'Levée échappement', unite: 'mm', calc: t => levE(t) },
      { nom: 'Vitesse moyenne du piston', unite: 'm/s', calc: (t, p) => C * 1e-3 * p.n / 30 },
      { nom: 'Couple indiqué moyen', unite: 'N·m', calc: (t, p) => travail(p) / (4 * Math.PI) },
      { nom: 'Rendement théorique (Otto)', unite: '%', calc: (t, p) => 100 * (1 - p.eps ** (1 - G)) },
    ],
    courbes: [{ nom: 'Pression dans le cylindre', unite: 'bar', f: pr, dec: 0 }, { nom: 'Couple instantané des gaz', unite: 'N·m', f: couple, dec: 0 }, { nom: 'Vitesse du piston', unite: 'm/s', f: (t, p) => dx(t, p) * 1e-3 * p.n * Math.PI / 30 }],
    equations: [
      { eq: 'x(θ) = r (1 − cos θ) + l [1 − √(1 − λ² sin² θ)], &nbsp; λ = r/l', legende: 'Position du piston depuis le PMH (relation exacte).' },
      { eq: 'V(θ) = V<sub>c</sub> + (πD²/4) x(θ), &nbsp; V<sub>c</sub> = V<sub>u</sub>/(ε − 1)', legende: 'Volume instantané.' },
      { eq: 'p V<sup>γ</sup> = cste, &nbsp; γ = 1,4', legende: 'Compression et détente isentropiques.' },
      { eq: 'C(θ) = (p − p<sub>0</sub>) (πD²/4) dx/dθ', legende: 'Couple des seuls gaz ; inerties et frottements exclus.' },
      { eq: 'η<sub>Otto</sub> = 1 − ε<sup>1−γ</sup>', legende: 'Rendement du cycle idéal, borne supérieure du rendement réel.' },
    ],
    hypotheses: ['Cycle Otto idéal : gaz parfait, γ constant, combustion instantanée à volume constant au PMH.', 'Compression et détente calculées entre les points morts, sans tenir compte des avances et retards de soupapes animés.', 'Admission et échappement à p₀ = 1 bar ; carter à p₀.', 'Pièces indéformables, liaisons parfaites, sans jeu fonctionnel.', 'Loi de levée à accélérations constantes par morceaux, levée maximale 6 mm.'],
    validite: ['Cinématique exacte pour toutes les valeurs proposées.', 'Rendu « Studio » : étincelle, flamme, gouttelettes et fumées sont des particules illustratives, calées sur l’angle du vilebrequin. Ce n’est pas un calcul de combustion : l’avance (12°) et la durée (37°) de combustion sont supposées, et les couleurs ne donnent pas la température.', 'En temps réel, à haut régime, l’écran n’affiche que quelques images par tour : le mouvement peut sembler lent ou inversé (effet stroboscopique). Utiliser le ralenti pour observer.', 'Pressions, couples et rendement : ordre de grandeur théorique, supérieur au réel. À ne pas comparer à un essai au banc.', 'Mode « Détaillé » : organes usuels d’un moteur, aux formes et cotes supposées. Il aide à les reconnaître, il ne décrit aucun modèle réel.', 'Non représentés : injection ou carburateur, pompes à eau et à huile, canalisations de graissage, carter de courroie, démarreur, paliers intermédiaires des arbres à cames.'],
    erreurs: ['Croire que chaque tour d’arbre est moteur : il y a une détente pour deux tours.', 'Placer la vitesse maximale du piston à 90° : elle survient avant, à cause de l’obliquité de la bielle.', 'Confondre volume mort et cylindrée.'],
    verifs: [
      { nom: 'Courroie : dents en face des creux des deux poulies', test: p => { const T = trajet(p), c = calages(p); let m = 0; const ec = (a, pas) => { const q = a / pas; return Math.abs(q - Math.round(q)); };
        for (const t of [0, 77, 400]) for (let k = 0; k < T.nd; k++) { const s = ((k * T.pas + 18 * t * rad) % T.tot + T.tot) % T.tot; if (s > T.s3) m = Math.max(m, ec(T.d - (s - T.s3) / 18 - (c.v - t * rad), 2 * Math.PI / 20)); else if (s > T.s1 && s < T.s1 + 36 * (T.g - T.d)) m = Math.max(m, ec(T.g - (s - T.s1) / 36 - (c.c + psiA(t)), 2 * Math.PI / 40)); }
        return { ok: m < .12, detail: `${T.nd} dents, décalage max ${(100 * m).toFixed(1)} % du pas` }; } },
      { nom: 'Rapport volumétrique géométrique = ε', test: p => { const e = V(180, p) / V(0, p); return { ok: Math.abs(e - p.eps) < 1e-9, detail: e.toFixed(6) }; } },
      { nom: 'Travail intégré du couple = travail analytique du cycle', test: p => { const N = 72000; let s = 0; for (let i = 0; i < N; i++) s += couple(720 * (i + .5) / N, p); s *= 4 * Math.PI / N; const w = travail(p); return { ok: Math.abs(s / w - 1) < 1e-4, detail: `${s.toFixed(2)} J contre ${w.toFixed(2)} J` }; } },
      { nom: 'dx/dθ = dérivée numérique de x', test: p => { let m = 0; for (let t = 0; t < 720; t += 7) m = Math.max(m, Math.abs(dx(t, p) - (x(t + .01, p) - x(t - .01, p)) / (.02 * rad))); return { ok: m < 1e-4, detail: 'écart max ' + m.toExponential(1) + ' mm/rad' }; } },
      { nom: 'Soupapes fermées de 220° à 500°', test: () => { for (let t = 221; t < 500; t++) if (levA(t) + levE(t) > 1e-9) return 'ouverte à ' + t; return true; } },
    ],
    contacts: [['courroie', 'pouliesV', 'engrènement cranté'], ['courroie', 'pouliesC', 'engrènement cranté']],
  };
});
