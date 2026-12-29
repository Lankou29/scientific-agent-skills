// Compresseur hermétique à spirales (scroll) — modèle pédagogique générique (aucune cote constructeur).
definirMecanisme(K => {
  const { rad, cercle } = K, PI = Math.PI;
  // --- géométrie des spirales : développantes de cercle, plan (u, v) vu de dessus ---
  const a = 2.8, ep = 4, a0 = ep / (2 * a), Ro = PI * a - ep, h = 32, fs = 2.2, fe = fs + 7 * PI, beta = -120 * rad;
  const inv = (f, s) => { const L = a * (f + s * a0), g = f + beta; return [a * Math.cos(g) + L * Math.sin(g), a * Math.sin(g) - L * Math.cos(g)]; };   // s = -1 flanc intérieur, +1 extérieur
  const suite = (f1, f2, s, n = Math.max(4, Math.ceil(Math.abs(f2 - f1) * 14))) => Array.from({ length: n + 1 }, (_, i) => inv(f1 + (f2 - f1) * i / n, s));
  const nez = (() => { const A = inv(fs, -1), B = inv(fs, 1), c = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], q = Math.atan2(A[1] - c[1], A[0] - c[0]); return Array.from({ length: 9 }, (_, i) => { const w = q - PI * (i + 1) / 10; return [c[0] + ep / 2 * Math.cos(w), c[1] + ep / 2 * Math.sin(w)]; }); })();
  const spirale = [...suite(fe, fs, -1), ...nez, ...suite(fs, fe, 1)];
  const dep = f => [Ro * Math.sin(f + beta), -Ro * Math.cos(f + beta)];                        // excentration quand le contact est en f
  const orb = (l, d) => l.map(([x, y]) => [d[0] - x, d[1] - y]);                               // spirale mobile = symétrique + translation
  const fDe = t => fe - t * rad, k2 = x => ((x % 360) + 360) % 360;
  const plan = (pt, y) => [pt[0], y, -pt[1]];                                                 // plan (u,v) -> repère 3D

  // Contour d'une poche (contact extérieur f, contact intérieur f - 2π), et de la chambre centrale
  const pocheA = (f, d) => { const f1 = Math.min(f, fe); return [...suite(f - 2 * PI, f1, -1), ...orb(suite(f1 - PI - (f1 < f ? 0 : .05), f - 3 * PI + .05, 1), d)]; };
  const chambre = (f, d) => [...suite(f, fs, -1), ...nez, ...suite(fs, f - PI - .05, 1), ...orb([...suite(f, fs, -1), ...nez, ...suite(fs, f - PI - .05, 1)], d)];
  const aire = l => Math.abs(l.reduce((s, q, i) => { const r = l[(i + 1) % l.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;

  // --- volumes (cm³), t compté depuis le début d'aspiration ---
  const Vpaire = f => 4 * PI * a * Ro * h * (f - 1.5 * PI) / 1000, Va = Vpaire(fe), Vd = Vpaire(fs + 3 * PI), eps = Va / Vd;
  const Vasp = t => { const f = fDe(t), N = 60; let s = 0; const w = (fe - f) / N; for (let i = 0; i < N; i++) { const q = f + w * (i + .5); s += (1 - Math.cos(q - f)) * (q - PI / 2) * w; } return 2 * h * Ro * a * s / 1000; };
  const Vcen = t => { const f = fs + 3 * PI - (t - 1080) * rad; return aire(chambre(f, dep(f))) * h / 1000; };
  const V = t => t < 360 ? Vasp(t) : t < 1080 ? Vpaire(fDe(t - 360)) : Vcen(t);
  const pInt = p => p.pa * eps ** p.k, pr = (t, p) => t < 360 ? p.pa : t < 1080 ? p.pa * (Va / V(t)) ** p.k : p.pr;
  const trav = p => 0.1 * (p.pa * Va * (eps ** (p.k - 1) - 1) / (p.k - 1) + (p.pr - p.pa) * Vd) - 0.1 * p.pa * (Va - Vd);       // J/tr (1 bar·cm³ = 0,1 J)
  const travId = p => 0.1 * p.k / (p.k - 1) * p.pa * Va * ((p.pr / p.pa) ** ((p.k - 1) / p.k) - 1);
  const comp = (v1, v2, p) => Array.from({ length: 61 }, (_, i) => { const v = v1 + (v2 - v1) * i / 60; return [v, p.pa * (Va / v) ** p.k]; });
  const Vis = p => Va * (p.pa / p.pr) ** (1 / p.k), cycle = p => [...comp(Va, Vd, p), [Vd, p.pr], [0, p.pr], [0, p.pa], [Va, p.pa]];
  const perte = p => [...comp(Vd, Vis(p), p), [Vis(p), p.pr], [Vd, p.pr]], Vmin = Vcen(1440), VpV = t => t < 1080 ? V(t) : Math.max(0, Vcen(t) - Vmin);
  const airePV = l => aire(l) * .1, nb = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
  const dV = (F, t) => (F(t + .05) - F(t - .05)) / (.1 * rad);
  const couple = (t, p) => { const q = k2(t); let c = 0; for (const b of [360, 720]) { const u = Math.min(1079.94, Math.max(360.06, q + b)); c -= (pr(u, p) - p.pa) * dV(x => Vpaire(fDe(x - 360)), u); } const u = Math.min(1439.94, Math.max(1080.06, q + 1080)); return .1 * (c - (p.pr - p.pa) * dV(Vcen, u)); };

  const teinte = q => { q = Math.max(0, Math.min(1, q)); const c = [[111, 182, 232], [150, 132, 220], [232, 96, 52]], i = q < .5 ? 0 : 1, w = q * 2 - i; return '#' + c[i].map((x, j) => Math.round(x + (c[i + 1][j] - x) * w).toString(16).padStart(2, '0')).join(''); };
  const nivP = (x, p) => Math.log(x / p.pa) / Math.log(Math.max(p.pr, pInt(p)) / p.pa);
  const prisme = l => K.extrusion(l, h - .3, { rot: [-PI / 2, 0, 0], pos: [0, h / 2, 0] });
  const etage = i => t => { const f = fDe(k2(t) + 360 * (i - 1)), d = dep(f); if (i === 3) return prisme(chambre(f, d)); if (i === 0 && f > fe + 2 * PI - .08) return K.cylindre(.05, .05, { pos: [0, h / 2, 0] }); const A = pocheA(i === 0 ? f : f, d); return [prisme(A), prisme(orb(A, d))]; };
  // Bille repère, au milieu du jeu entre les deux flancs
  const bille = t => { let f = fDe(t - 360), q = f - PI; if (t >= 1080) q = Math.max(q, fs + .3); const d = dep(f), A = inv(q, -1), B = orb([inv(q - PI, 1)], d)[0]; return [[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], d]; };

  return {
    titre: 'Compresseur à spirales (scroll)', sousTitre: 'Compresseur hermétique vertical pour machine frigorifique : modèle générique',
    nature: 'Représentation schématique proportionnée, à cotes choisies pour la lisibilité. La géométrie des spirales est calculée ; ce n’est pas la maquette d’un produit du commerce.',
    cycle: { nom: 'angle de l’arbre depuis le début d’aspiration', unite: '°', max: 1440, duree: 20, depart: 200 },
    vue: [26, 16], zoom: 1, niveaux: true,
    coupe: { normale: [0, 0, 1], position: 0, normale2: [1, 0, 0], position2: 0, transversale: { normale: [0, 1, 0], position: 17 } },
    parametres: [
      { id: 'n', nom: 'Vitesse de rotation n', unite: 'tr/min', min: 900, max: 7200, pas: 100, valeur: 2900 },
      { id: 'pa', nom: 'Pression d’aspiration (absolue)', unite: 'bar', min: 3, max: 12, pas: .5, dec: 1, valeur: 8 },
      { id: 'pr', nom: 'Pression de refoulement (absolue)', unite: 'bar', min: 14, max: 45, pas: .5, dec: 1, valeur: 27.5 },
      { id: 'k', nom: 'Exposant de compression k', unite: '', min: 1.05, max: 1.35, pas: .01, dec: 2, valeur: 1.2 },
      { id: 'ev', nom: 'Rendement volumétrique (hypothèse)', unite: '%', min: 80, max: 100, pas: 1, valeur: 95 },
    ],
    pieces: (_, det) => {
      const coque = (() => { const n = 14, arc = (r, y0, hb, s) => Array.from({ length: n + 1 }, (_, i) => { const q = PI / 2 * i / n; return [r * Math.cos(q), y0 + s * hb * Math.sin(q)]; });
        return { haut: [...arc(104, 60, 30, 1), ...arc(96.1, 60, 22, 1).reverse(), [96.1, 47], [104, 47]], bas: [...arc(104, -206, 30, -1), ...arc(96.1, -206, 22, -1).reverse(), [96.1, -200], [104, -200]] }; })();
      const taillade = (x, y, z, L, l, H) => K.boite(L, H, l, { pos: [x, y, z] });
      const pol = (r, q, y = 0) => [r * Math.cos(q * rad), y, -r * Math.sin(q * rad)], six = [30, 90, 150, 210, 270, 330];
      const bande = (f1, f2, l) => [...suite(f1, f2, -l), ...suite(f2, f1, l)];                 // ruban centré dans l'épaisseur de spirale
      const rainure = bande(fs + 1, fe - .5, .42), joint = bande(fs + 1.03, fe - .53, .4);
      const paroi = (l, y, haut) => { const g = K.extrusion(l, h - .05, { rot: [-PI / 2, 0, 0], pos: [0, y, 0], chanfrein: .2 }); return det ? K.soustraire(g, K.extrusion(haut ? orb(rainure, [0, 0]) : rainure, 4, { rot: [-PI / 2, 0, 0], pos: [0, haut ? y + h / 2 + .375 : y - h / 2 - .375, 0] })) : g; };
      const trous = (y, H) => det ? six.map(q => K.cylindre(3.05, H, { pos: pol(90, q, y), n: 32 })) : [];
      // Stator et rotor : tôles découpées, contours exacts
      const enc = 24, alesage = [...Array(enc)].flatMap((_, i) => { const q = i * 360 / enc, c = Math.cos(q * rad), n = Math.sin(q * rad), T = (u, v) => [u * c - v * n, u * n + v * c], R = 43, w = det ? .9 : 2.1;
        return [...(det ? [T(Math.sqrt(R * R - w * w), -w), T(46, -w), T(47, -2.2), T(63, -3.4), T(64.5, -2), T(64.5, 2), T(63, 3.4), T(47, 2.2), T(46, w), T(Math.sqrt(R * R - w * w), w)] : [T(Math.sqrt(R * R - w * w), -w), T(62.5, -w), T(62.5, w), T(Math.sqrt(R * R - w * w), w)]), ...[1, 2, 3].map(k => [R * Math.cos((q + 1.5 + k * 3) * rad), R * Math.sin((q + 1.5 + k * 3) * rad)])]; });
      const extSt = det ? [...Array(180)].map((_, i) => { const q = i * 2 * rad, z = Math.abs(((i * 2 + 45) % 90) - 45), R = Math.min(96, 90 / Math.cos(z * rad)); return [R * Math.cos(q), R * Math.sin(q)]; }) : cercle(96, 0, 0, 120);
      const V3 = (r, q, y) => [r * Math.cos(q * rad), y, r * Math.sin(q * rad)];
      const tetes = s => [...Array(enc)].map((_, i) => { const q = i * 15, y0 = -128 + s * 39, Y = d => y0 + s * d; return K.conduit([V3(56, q, Y(0)), V3(56, q, Y(5)), V3(54, q + 8, Y(12 + (i % 2) * 1.5)), V3(58, q + 30, Y(14)), V3(61, q + 52, Y(12 - (i % 2) * 1.5)), V3(59, q + 60, Y(5)), V3(59, q + 60, Y(0))], 2.7, { pas: 26, cotes: 10 }); });
      const encoches = [...Array(enc)].map((_, i) => K.extrusion([[48, -1.9], [62.6, -3], [63.8, -1.8], [63.8, 1.8], [62.6, 3], [48, 1.9]], 79, { rot: [-PI / 2, 0, 0] })).map((g, i) => K.placer(K.placer(g, { rot: [0, i * 15 * rad, 0] }), { pos: [0, -128, 0] }));
      const barres = [...Array(28)].map((_, i) => [36.5 * Math.cos(i * 360 / 28 * rad), 36.5 * Math.sin(i * 360 / 28 * rad)]);
      const cordon = (R, y, e = 2.4) => K.tour([[R, y - e], ...[-60, -30, 0, 30, 60].map(q => [R + e * .85 * Math.cos(q * rad), y + e * Math.sin(q * rad)]), [R, y + e]], { n: 120 });
      return [
        { id: 'fixe', nom: 'Spirale fixe', materiau: 'fonte', couleur: '#8a979e', couleurCoupe: '#c3ced4', role: 'Forme, avec la spirale mobile, les poches de gaz ; son centre porte l’orifice de refoulement.', mouvement: 'fixe', eclate: [0, 150, 0], ancre: [80, 40, 0],
          geo: [K.soustraire(K.cylindre(96, 14, { pos: [0, h + 7.1, 0], n: 120, chanfrein: 1 }), K.cylindre(6, 40, { pos: [0, h + 5, 0] }), ...trous(h, 60)), K.soustraire(K.tube(96, 84, h + .6, { pos: [0, h / 2 + .4, 0], n: 120 }), K.cylindre(11.05, 40, { axe: 'x', pos: [-90, 16, 0] }), ...trous(h / 2, 80)), paroi(spirale, h / 2 + .13, false)] },
        { id: 'mobile', nom: 'Spirale mobile', materiau: 'alu', couleurCoupe: '#5d6e79', role: 'Décrit un petit cercle sans tourner sur elle-même : elle déplace les poches vers le centre en réduisant leur volume.', mouvement: 'translation circulaire de rayon e', eclate: [0, 75, 0], ancre: [70, -5, 0],
          geo: [K.soustraire(K.cylindre(76, 10, { pos: [0, -5, 0], n: 120, chanfrein: .8 }), taillade(56, -10, 0, 19.5, 8.1, 10.4), taillade(-56, -10, 0, 19.5, 8.1, 10.4)), paroi(orb(spirale, [0, 0]), h / 2 - .07, true), K.tube(20, 14.05, 26, { pos: [0, -22.95, 0], chanfrein: .8 })] },
        { id: 'oldham', nom: 'Joint d’Oldham', materiau: 'acier', couleur: '#c79a3a', role: 'Interdit à la spirale mobile de tourner sur elle-même : deux clavettes glissent dans le bâti, deux dans la spirale, à 90°.', mouvement: 'translation alternative rectiligne', eclate: [0, 25, 0], ancre: [0, -14, 56],
          geo: [K.tube(62, 50, 3.8, { pos: [0, -13.1, 0], n: 120, chanfrein: .5 }), K.boite(9, 7, 8, { pos: [56, -9, 0], chanfrein: .5 }), K.boite(9, 7, 8, { pos: [-56, -9, 0], chanfrein: .5 }), K.boite(8, 7, 9, { pos: [0, -17.5, 56], chanfrein: .5 }), K.boite(8, 7, 9, { pos: [0, -17.5, -56], chanfrein: .5 })] },
        { id: 'bati', nom: 'Bâti supérieur', materiau: 'fonte', role: 'Porte la spirale mobile (butée axiale), guide le joint d’Oldham et le haut de l’arbre.', mouvement: 'fixe', eclate: [0, -20, 0], ancre: [80, -30, 0],
          geo: K.soustraire(K.tour([[96, 0], [96, -42], [94, -44], [44, -44], [40, -47], [30, -60], [28, -62], ...(det ? [[19.05, -62], [19.05, -39.5], [16.05, -39.5]] : [[16.05, -62]]), [16.05, -38], [27, -38], [27, -10.1], [44, -10.1], [44, -15.1], [70, -15.1], [70, -10.1], [84, -10.1], [84, 0]], { n: 120 }), taillade(0, -18, 56, 8.1, 19.5, 8), taillade(0, -18, -56, 8.1, 19.5, 8), ...trous(-10, 44), ...(det ? [0, 120, 240].map(q => K.cylindre(3.2, 60, { pos: pol(79.5, q + 60, -30), n: 32 })) : [])) },
        { id: 'bague', nom: 'Coussinet d’excentrique', materiau: 'bronze', role: 'Réduit le frottement entre l’excentrique de l’arbre et le moyeu de la spirale mobile.', mouvement: 'suit la spirale mobile', eclate: [0, 5, 0], ancre: [12, -24, 0], geo: K.tube(14, 10.05, 24, { pos: [0, -23.5, 0], chanfrein: .4 }) },
        { id: 'arbre', nom: 'Arbre à excentrique', pleine: true, materiau: 'acier', role: 'Transmet le couple du moteur ; son excentrique impose l’orbite de rayon e. Un canal y fait monter l’huile.', mouvement: 'rotation à ω', eclate: [0, -110, 0], ancre: [0, -70, 0],
          geo: [K.soustraire(K.cylindre(16, 168, { pos: [0, -122, 0], chanfrein: .8 }), K.cylindre(2.5, 200, { pos: [8, -122, 0] })), K.soustraire(K.cylindre(10, 27, { pos: [Ro, -25, 0], chanfrein: .6 }), K.cylindre(2.5, 60, { pos: [8, -25, 0] }))] },
        { id: 'contrepoids', nom: 'Contrepoids', materiau: 'bronze', role: 'Équilibre la force centrifuge de la spirale mobile, dont le centre reste excentré.', mouvement: 'rotation avec l’arbre', eclate: [0, -110, 0], ancre: [-30, -74, 0],
          geo: K.extrusion([...Array(41)].map((_, i) => { const q = (95 + 170 * i / 40) * rad; return [40 * Math.cos(q), 40 * Math.sin(q)]; }).concat([...Array(41)].map((_, i) => { const q = (265 - 170 * i / 40) * rad; return [16.05 * Math.cos(q), 16.05 * Math.sin(q)]; })), 14, { rot: [-PI / 2, 0, 0], pos: [0, -72, 0], chanfrein: .8 }) },
        { id: 'rotor', nom: 'Rotor', materiau: 'acier', finition: 'toles', couleur: '#6b757c', role: 'Partie tournante du moteur électrique, solidaire de l’arbre.', mouvement: 'rotation à ω', eclate: [0, -200, 0], ancre: [32, -128, 0], geo: K.extrusion(cercle(42, 0, 0, 120), 78, { rot: [-PI / 2, 0, 0], pos: [0, -128, 0], trous: [cercle(16.05), ...(det ? barres.map(([x, y]) => cercle(2.55, x, y, 20)) : [])] }) },
        { id: 'stator', nom: 'Stator', materiau: 'acier', finition: 'toles', couleur: '#7d878d', role: 'Crée le champ magnétique tournant qui entraîne le rotor. Il est formé de tôles empilées, qui limitent les courants induits dans le fer.', mouvement: 'fixe', eclate: [190, -60, 0], ancre: [80, -128, 0], geo: K.extrusion(extSt, 80, { rot: [-PI / 2, 0, 0], pos: [0, -128, 0], trous: [alesage] }) },
        { id: 'bobinage', nom: 'Bobinage', materiau: 'cuivre', role: 'Conducteurs parcourus par le courant du moteur. Les têtes de bobines relient les encoches entre elles.', mouvement: 'fixe', eclate: [190, 60, 0], ancre: [56, -80, 0], geo: det ? [...encoches, ...tetes(1), ...tetes(-1)] : [K.tube(66, 47, 11, { pos: [0, -81.5, 0], chanfrein: 2 }), K.tube(66, 47, 11, { pos: [0, -174.5, 0], chanfrein: 2 })] },
        { id: 'palier', nom: 'Palier inférieur', materiau: 'fonte', role: 'Guide le bas de l’arbre.', mouvement: 'fixe', eclate: [0, -290, 0], ancre: [60, -190, 0], geo: K.soustraire(K.tube(96, det ? 19.05 : 16.05, 8, { pos: [0, -191, 0], n: 120, chanfrein: .6 }), ...[45, 135, 225, 315].map(q => K.cylindre(16, 30, { pos: [58 * Math.cos(q * rad), -191, 58 * Math.sin(q * rad)] }))) },
        { id: 'calotte', nom: 'Calotte supérieure', materiau: 'peinture', role: 'Ferme la chambre de refoulement au-dessus de la spirale fixe.', mouvement: 'fixe', eclate: [0, 230, 0], ancre: [70, 78, 0], geo: K.soustraire(K.tour(coque.haut, { n: 96 }), K.cylindre(10.05, 60, { pos: [0, 85, 0] })) },
        { id: 'virole', nom: 'Virole', materiau: 'peinture', role: 'Enveloppe étanche : moteur et compresseur sont dans le même volume, sans garniture d’arbre.', mouvement: 'fixe', eclate: [-250, 0, 0], ancre: [100, -100, 0], geo: K.soustraire(K.tube(104, 96.05, 246.8, { pos: [0, -76.5, 0], n: 96 }), K.cylindre(11.05, 40, { axe: 'x', pos: [-100, 16, 0] })) },
        { id: 'fond', nom: 'Fond', materiau: 'peinture', role: 'Ferme l’enveloppe et retient l’huile.', mouvement: 'fixe', eclate: [0, -330, 0], ancre: [70, -228, 0], geo: K.tour(coque.bas, { n: 96 }) },
        { id: 'tubeA', nom: 'Tube d’aspiration', materiau: 'cuivre', role: 'Amène la vapeur surchauffée à basse pression.', mouvement: 'fixe', eclate: [-330, 0, 0], ancre: [-125, 16, 0], geo: K.tube(11, 9, 55, { axe: 'x', pos: [-112.5, 16, 0], chanfrein: .3 }) },
        { id: 'tubeR', nom: 'Tube de refoulement', materiau: 'cuivre', role: 'Évacue la vapeur comprimée vers le condenseur.', mouvement: 'fixe', eclate: [0, 260, 0], ancre: [0, 115, 0], geo: K.tube(10, 8, 48, { pos: [0, 102, 0], chanfrein: .3 }) },
        ...(det ? [
          { id: 'jointsF', nom: 'Joint de sommet (spirale fixe)', materiau: 'polymere', couleurCoupe: '#e0b21c', couleur: '#d9b13a', role: 'Ruban logé en bout de spirale : il limite la fuite radiale entre poches, par le sommet.', mouvement: 'fixe', eclate: [0, 118, 0], ancre: [...plan(inv(fe - 3, 0), 1)], geo: K.extrusion(joint, 1.45, { rot: [-PI / 2, 0, 0], pos: [0, .765, 0] }) },
          { id: 'jointsM', nom: 'Joint de sommet (spirale mobile)', materiau: 'polymere', couleurCoupe: '#e0b21c', couleur: '#d9b13a', role: 'Même rôle, contre le plateau de la spirale fixe.', mouvement: 'suit la spirale mobile', eclate: [0, 100, 0], ancre: [...plan(orb([inv(fe - 3, 0)], [0, 0])[0], 31)], geo: K.extrusion(orb(joint, [0, 0]), 1.45, { rot: [-PI / 2, 0, 0], pos: [0, 31.3, 0] }) },
          { id: 'clapet', nom: 'Clapet antiretour', materiau: 'acier', role: 'À l’arrêt, il retombe sur l’orifice : il empêche le gaz haute pression de faire tourner la machine à l’envers. En marche, il reste levé.', mouvement: 'levé en marche (représenté ainsi)', eclate: [0, 178, 0], ancre: [8, 50, 0], geo: K.cylindre(8.5, 1.2, { pos: [0, 50.3, 0], chanfrein: .3 }) },
          { id: 'butee', nom: 'Butée de clapet', materiau: 'acier', couleur: '#a7b0b5', role: 'Limite la levée du clapet et le guide.', mouvement: 'fixe', eclate: [0, 195, 0], ancre: [11, 53, 0], geo: [K.cylindre(12.5, 2, { pos: [0, 52.1, 0], chanfrein: .4 }), ...[60, 180, 300].map(q => K.cylindre(1.6, 5.4, { pos: pol(10.6, q, 48.9), n: 24 }))] },
          { id: 'vis', nom: 'Vis de fixation', materiau: 'acier', couleur: '#3e464b', role: 'Fixent la spirale fixe sur le bâti et conservent son orientation.', mouvement: 'fixes', eclate: [0, 205, 0], ancre: pol(90, 330, 49), geo: six.flatMap(q => [K.cylindre(3, 74, { pos: pol(90, q, 9.5), n: 32 }), K.soustraire(K.cylindre(5, 5, { pos: pol(90, q, 48.7), n: 40, chanfrein: .5 }), K.cylindre(2.6, 6, { pos: pol(90, q, 51), n: 6 }))]) },
          { id: 'cage', nom: 'Cage du rotor', materiau: 'alu', role: 'Barres et anneaux de court-circuit : les courants induits y créent le couple du moteur asynchrone.', mouvement: 'rotation à ω', eclate: [0, -200, 0], ancre: [32, -86, 0], geo: [...barres.map(([x, y]) => K.cylindre(2.5, 80, { pos: [x, -128, -y], n: 20 })), K.tube(41, 25, 5.8, { pos: [0, -86, 0], chanfrein: .8 }), K.tube(41, 25, 5.8, { pos: [0, -170, 0], chanfrein: .8 })] },
          { id: 'paliers', nom: 'Coussinets d’arbre', materiau: 'bronze', role: 'Guident l’arbre sur un film d’huile.', mouvement: 'fixes', eclate: [0, -48, 0], ancre: [17.5, -58, 0], geo: [K.tube(19, 16.05, 22, { pos: [0, -50.8, 0], chanfrein: .4 }), K.tube(19, 16.05, 10, { pos: [0, -191, 0], chanfrein: .4 })] },
          { id: 'plongeur', nom: 'Plongeur d’huile', materiau: 'acier', couleur: '#99a3a8', role: 'Plonge dans l’huile ; la rotation la centrifuge vers le canal excentré, qui alimente les paliers.', mouvement: 'rotation à ω', eclate: [0, -240, 0], ancre: [11, -212, 0], geo: K.tour([[13, -206.1], [15, -206.1], [15, -209], [6.5, -221], [3, -221], [3, -219.5], [5.5, -219.5], [13, -208.6]], {}) },
          { id: 'cordons', nom: 'Cordons de soudure', materiau: 'acier', finition: 'brut', couleur: '#54616a', role: 'Rendent l’enveloppe étanche et non démontable : c’est le sens du mot hermétique.', mouvement: 'fixes', eclate: [0, 330, 0], ancre: [104, 47, 0], geo: [cordon(104.05, 47), cordon(104.05, -200)] },
          { id: 'brasures', nom: 'Brasures des tubes', materiau: 'bronze', finition: 'brut', role: 'Assemblent les tubes de cuivre à l’enveloppe.', mouvement: 'fixes', eclate: [0, 245, 0], ancre: [11, 91, 0], geo: K.tour([[10.05, 90.2], [14.5, 90.2], [12, 91.6], [10.05, 94]], {}) },
          { id: 'bornier', nom: 'Traversée électrique', materiau: 'acier', role: 'Amène le courant au moteur à travers l’enveloppe, par des broches isolées et étanches.', mouvement: 'fixe', eclate: [90, 0, 0], ancre: [112, -100, 14], geo: [K.tube(20, 16, 12, { axe: 'x', pos: [107, -100, 0], chanfrein: .8 }), K.cylindre(17, 4, { axe: 'x', pos: [106, -100, 0] }), ...[90, 210, 330].map(q => K.cylindre(1.8, 20, { axe: 'x', n: 24, pos: [116, -100 + 8.5 * Math.sin(q * rad), 8.5 * Math.cos(q * rad)] }))] },
          { id: 'isolants', nom: 'Perles isolantes', materiau: 'ceramique', role: 'Isolent les broches de la masse.', mouvement: 'fixes', eclate: [90, 0, 0], ancre: [110, -91.5, 0], geo: [90, 210, 330].map(q => K.tube(4, 1.85, 5, { axe: 'x', pos: [110.6, -100 + 8.5 * Math.sin(q * rad), 8.5 * Math.cos(q * rad)], chanfrein: .6 })) },
          { id: 'socle', nom: 'Socle', materiau: 'peinture', couleur: '#3b464c', role: 'Porte l’enveloppe et reçoit les plots.', mouvement: 'fixe', eclate: [0, -360, 0], ancre: [90, -234, 80], geo: K.extrusion(K.enveloppe([[92, 92, 16], [-92, 92, 16], [92, -92, 16], [-92, -92, 16]], 48), 3.4, { rot: [-PI / 2, 0, 0], pos: [0, -234.3, 0], chanfrein: .5, trous: [cercle(50), ...[[92, 92], [-92, 92], [92, -92], [-92, -92]].map(([x, y]) => cercle(7.05, x, y, 32))] }) },
          { id: 'plots', nom: 'Plots antivibratiles', materiau: 'polymere', role: 'Filtrent les vibrations transmises au châssis.', mouvement: 'fixes', eclate: [0, -385, 0], ancre: [92, -242, 92], geo: [[92, 92], [-92, 92], [92, -92], [-92, -92]].map(([x, z]) => K.tour([[4, -248], [14, -248], [14, -236.1], [7, -236.1], [7, -232.4], [12, -232.4], [12, -229], [4, -229]], { pos: [x, 0, z], n: 40 })) },
        ] : []),
        ...[0, 1, 2, 3].map(i => ({ id: 'gaz' + i, nom: 'Gaz', fluide: true, opacite: .6, forme: etage(i) })),
        { id: 'hp', nom: 'Chambre de refoulement', fluide: true, couleur: '#e86034', opacite: .35, geo: K.tour([[0, 46.3], [95.8, 46.3], [95.8, 60], [90, 67], [74, 73.5], [50, 78], [0, 81]]) },
        { id: 'huile', nom: 'Huile', fluide: true, couleur: '#d3a63a', opacite: .55, geo: K.tour([[0, -198], [95.8, -198], [95.8, -206], [84, -216], [62, -222.5], [35, -226], [0, -227.5]]) },
        { id: 'billeA', nom: 'Repère', fluide: true, pleine: 'toujours', couleur: '#ffe14a', opacite: 1, geo: K.sphere(3.1) },
        { id: 'billeB', nom: 'Repère', fluide: true, pleine: 'toujours', couleur: '#ffe14a', opacite: 1, geo: K.sphere(3.1) },
      ];
    },
    cinematique: (t, p) => {
      const d = dep(fDe(t)), e = (Ro - .05) / Ro, D = [d[0] * e, 0, -d[1] * e], w = Math.atan2(d[1], d[0]), rot = { rot: [0, w, 0] }, c = {};
      [0, 1, 2, 3].forEach(i => { c['gaz' + i] = { couleur: teinte(i === 0 ? 0 : i === 3 ? nivP(p.pr, p) : nivP(pr(k2(t) + 360 * i, p), p)) }; });
      const [A, dd] = bille(t), B = [dd[0] - A[0], dd[1] - A[1]];
      return { ...c, mobile: { pos: D }, bague: { pos: D }, oldham: { pos: [0, 0, D[2]] }, arbre: rot, contrepoids: rot, rotor: rot, cage: rot, plongeur: rot, jointsM: { pos: D }, billeA: { pos: plan(A, 18.5) }, billeB: { pos: plan(B, 18.5) } };
    },
    flux: [
      { nom: 'Aspiration', couleur: '#1f78b8', nombre: 7, taille: 3.4, points: [[-175, 16, 0], [-140, 16, 0], [-100, 16, 0], [-84, 17, 0]] },
      { nom: 'Vers la poche A', couleur: '#1f78b8', nombre: 5, taille: 2.8, points: [180, 160, 140, 122, 106].map((q, i) => plan([(78 - i * 2) * Math.cos(q * rad), (78 - i * 2) * Math.sin(q * rad)], 18)) },
      { nom: 'Vers la poche B', couleur: '#1f78b8', nombre: 11, taille: 2.8, points: Array.from({ length: 14 }, (_, i) => { const q = (165 - 18 * i) * rad; return plan([79 * Math.cos(q), 79 * Math.sin(q)], 18); }) },
      { nom: 'Refoulement', couleur: '#a83208', nombre: 7, taille: 3.4, points: (_, det) => det ? [[0, 25, 0], [1, 44, 0], [5, 48.2, 0], [11, 48.6, 0], [15.5, 53, 0], [9, 66, 0], [0, 82, 0], [0, 125, 0], [0, 160, 0]] : [[0, 30, 0], [0, 50, 0], [0, 85, 0], [0, 125, 0], [0, 160, 0]] },
    ],
    principe: '<p>Le compresseur aspire la vapeur à basse pression sortant de l’évaporateur et la refoule à haute pression vers le condenseur. Il reçoit un travail mécanique, fourni ici par un moteur électrique intégré.</p><p>Il est <b>volumétrique</b> : deux spirales emboîtées enferment des poches de gaz, qui avancent vers le centre en rétrécissant. La pression monte parce que le volume diminue.</p>',
    phases: [
      { de: 0, a: 360, nom: 'Aspiration', couleur: '#7dbce8', texte: 'En périphérie, deux poches symétriques s’ouvrent puis se remplissent. Après un tour, les spirales se touchent et les enferment.' },
      { de: 360, a: 1080, nom: 'Compression', couleur: '#b3a5ea', texte: 'Les points de contact glissent vers le centre pendant deux tours. Le volume enfermé diminue, donc la pression augmente, sans clapet.' },
      { de: 1080, a: 1440, nom: 'Refoulement', couleur: '#f2895f', texte: 'Les deux poches se rejoignent au centre et communiquent avec l’orifice. La chambre centrale se réduit encore et pousse le gaz dehors.' },
    ],
    visite: [
      { titre: 'Vue d’ensemble', detail: true, texte: 'Le moteur électrique est en bas, le compresseur en haut, dans une seule enveloppe étanche. Le gaz entre à gauche (bleu) et sort par le haut (rouge). L’arbre est laissé entier, comme en dessin technique.', t: 200, coupe: 'demi', vue: [22, 12] },
      { titre: 'Les deux spirales', detail: false, texte: 'Coupe transversale, vue de dessus. La spirale fixe est en gris clair ; la mobile, en gris foncé, lui est identique mais tournée de 180°. Elles se touchent en plusieurs points : chaque paire de contacts délimite une poche.', t: 330, coupe: 'transv', vue: 'dessus', zoom: 1.2, cible: [0, 0, 0] },
      { titre: 'Le trajet du gaz', detail: false, texte: 'Suivez les deux billes jaunes : elles voyagent avec deux poches symétriques. Il faut <b>quatre tours</b> d’arbre entre l’entrée et la sortie. La couleur indique la pression.', t: 0, coupe: 'transv', anime: true, vue: 'dessus', zoom: 1.5, cible: [0, 0, 0] },
      { titre: 'Plusieurs poches à la fois', texte: 'Aspiration, compression et refoulement ont lieu en même temps, dans des poches différentes. Le couple et le débit sont donc plus réguliers que ceux d’un compresseur à un piston.', t: 480, coupe: 'transv', vue: [20, 50], zoom: 1.5, cible: [0, 10, 0] },
      { titre: 'Une orbite, pas une rotation', texte: 'L’excentrique de l’arbre entraîne la spirale mobile sur un cercle de rayon e = 4,8 mm. Le joint d’Oldham (doré) glisse dans deux directions perpendiculaires et l’empêche de tourner sur elle-même.', t: 60, coupe: 'aucune', isoler: ['mobile', 'oldham', 'arbre', 'contrepoids'], seul: true, anime: true, vue: [35, -28], zoom: 1 },
      { titre: 'La chambre et les fuites', texte: 'L’étanchéité dépend de jeux très faibles : sur les flancs (fuite d’une poche à l’autre) et en bout de spirale (fuite par le sommet), où des joints rapportés (jaune) la limitent. Aucun clapet n’est nécessaire à l’aspiration.', t: 480, coupe: 'demi', detail: true, vue: [8, 6], zoom: 3, cible: [0, 14, 0] },
      { titre: 'Au refoulement', texte: 'Au-dessus de l’orifice central, un clapet antiretour reste levé en marche. À l’arrêt, il se ferme : sans lui, le gaz haute pression ferait tourner la machine à l’envers.', t: 1150, detail: true, coupe: 'demi', vue: [20, 22], zoom: 4.2, cible: [0, 48, 0] },
      { titre: 'Le moteur électrique', texte: 'Le stator empilé en tôles porte les bobines de cuivre. Les courants induits dans la cage du rotor créent le couple. Ici, la vapeur aspirée baigne le moteur et le refroidit.', t: 200, detail: true, coupe: 'quart', vue: [40, 24], zoom: 1.9, cible: [0, -110, 0] },
      { titre: 'L’assemblage', detail: false, texte: 'De haut en bas : spirale fixe, spirale mobile, joint d’Oldham, bâti, arbre et rotor, palier. La virole et le stator sont décalés sur le côté.', eclate: 1, coupe: 'aucune', reperes: true, t: 0, vue: [28, 14] },
    ],
    mesures: [
      { nom: 'Volume des deux poches suivies', unite: 'cm³', calc: V }, { nom: 'Pression dans ces poches', unite: 'bar', calc: pr },
      { nom: 'Couple instantané du gaz', unite: 'N·m', calc: couple },
      { nom: 'Cylindrée', unite: 'cm³/tr', calc: () => Va }, { nom: 'Rapport volumétrique interne', unite: '', dec: 2, calc: () => eps },
      { nom: 'Pression en fin de compression interne', unite: 'bar', calc: (t, p) => pInt(p) },
      { nom: 'Situation', calc: (t, p) => { const q = pInt(p) / p.pr; return q > 1.02 ? 'surcompression' : q < .98 ? 'sous-compression' : 'adaptée'; } },
      { nom: 'Travail reçu par tour', unite: 'J', calc: (t, p) => trav(p) }, { nom: 'Travail perdu par inadaptation', unite: 'J', calc: (t, p) => Math.max(0, trav(p) - travId(p)) },
      { nom: 'Rendement d’adaptation', unite: '%', calc: (t, p) => 100 * travId(p) / trav(p) },
      { nom: 'Débit-volume aspiré', unite: 'm³/h', calc: (t, p) => Va * 1e-6 * p.n * 60 * p.ev / 100 },
      { nom: 'Puissance indiquée', unite: 'kW', dec: 2, calc: (t, p) => trav(p) * p.n / 60 / 1000 },
    ],
    diagrammes: [{
      nom: 'Diagramme p-V d’un tour', x: { nom: 'V (cm³, deux poches)', max: 115 }, y: { nom: 'p (bar, absolue)', max: p => Math.max(p.pr, pInt(p)) * 1.08 },
      legende: 'Le point suit les poches repérées par les billes. Au refoulement, V est le volume restant à expulser (volume mort central déduit). L’aire orange est nulle quand p<sub>r</sub>/p<sub>a</sub> = ε<sub>v</sub><sup>k</sup>.',
      courbes: p => [{ points: cycle(p), couleur: '#257de0', remplir: .1, trait: false }, { nom: 'travail perdu', points: perte(p), couleur: '#f47230', remplir: .6, trait: false }, { nom: 'cycle du compresseur', points: cycle(p), couleur: '#257de0', ferme: true }, { nom: 'compression idéale', points: comp(Va, Vis(p), p), couleur: '#00a888', tirets: true }],
      point: (t, p) => [VpV(t), pr(t, p)],
      resume: p => `Diagramme p-V : aspiration ${nb(p.pa)} bar, refoulement ${nb(p.pr)} bar, pression interne finale ${nb(pInt(p))} bar, travail ${nb(trav(p))} J par tour dont ${nb(trav(p) - travId(p))} J perdus`,
    }],
    courbes: [{ nom: 'Volume des deux poches suivies', unite: 'cm³', f: V, dec: 0 }, { nom: 'Pression dans ces poches', unite: 'bar', f: pr, dec: 0 }, { nom: 'Couple instantané du gaz', unite: 'N·m', f: couple, dec: 0 }],
    equations: [
      { eq: 'e = πa − t<sub>s</sub>', legende: 'Rayon d’orbite ; a : rayon du cercle de base (2,8 mm), t<sub>s</sub> : épaisseur de spirale (4 mm).' },
      { eq: 'V(φ) = 4π a e h (φ − 3π/2)', legende: 'Volume des deux poches ; φ : angle de développante du contact extérieur, qui diminue de 2π par tour.' },
      { eq: 'ε<sub>v</sub> = V<sub>asp</sub> / V<sub>ouv</sub>', legende: 'Rapport volumétrique interne : fixé par la géométrie seule.' },
      { eq: 'p<sub>i</sub> = p<sub>a</sub> ε<sub>v</sub><sup>k</sup>', legende: 'Pression atteinte à l’ouverture sur le refoulement, indépendante de p<sub>r</sub>.' },
      { eq: 'W = p<sub>a</sub>V<sub>asp</sub>(ε<sub>v</sub><sup>k−1</sup> − 1)/(k − 1) + p<sub>r</sub>V<sub>ouv</sub> − p<sub>a</sub>V<sub>asp</sub>', legende: 'Travail reçu par tour, avec égalisation brutale à l’ouverture.' },
      { eq: 'η<sub>ad</sub> = W<sub>is</sub>/W', legende: 'W<sub>is</sub> : travail de la compression idéale, de p<sub>a</sub> à p<sub>r</sub>.' },
    ],
    hypotheses: ['Compression polytropique sans fuite ni échange thermique, exposant k constant : k est une valeur saisie, non la propriété d’un fluide précis.', 'Égalisation instantanée à p<sub>r</sub> quand les poches s’ouvrent au centre.', 'Aspiration à pression constante p<sub>a</sub>, sans perte de charge ni échauffement.', 'Les deux poches symétriques sont identiques.', 'Pressions absolues ; travail reçu compté positivement. Frottements et rendement du moteur exclus de la puissance indiquée.'],
    validite: ['Forme des spirales, contacts et volumes : exacts pour les cotes choisies.', 'Pressions, couple et puissance : modèle idéal, à ne pas comparer à une fiche constructeur.', 'Pour un calcul réel, remplacer pV<sup>k</sup> par les propriétés du fluide (tables ou CoolProp).', 'Mode « Détaillé » : organes usuels d’un scroll hermétique, aux formes et cotes supposées. Il aide à les reconnaître, il ne décrit aucun modèle réel.', 'Non représentés : protection thermique du moteur, soupape interne, filtre d’aspiration, circuit d’huile complet, dispositif de démarrage à vide.'],
    erreurs: ['Dire que la spirale mobile tourne : elle orbite, son orientation reste fixe.', 'Croire que le refoulement se fait en un tour : ici, une poche met quatre tours à traverser la machine.', 'Confondre rapport volumétrique interne et taux de compression p<sub>r</sub>/p<sub>a</sub> : le premier est géométrique, le second est imposé par l’installation.', 'Croire que toute pression p<sub>r</sub> est obtenue au mieux : hors adaptation, il y a sur- ou sous-compression.'],
    sources: ['I. Bell, E. A. Groll, J. E. Braun, G. King, « Update on Scroll Compressor Chamber Geometry », International Compressor Engineering Conference at Purdue, 2010 : relation du rayon d’orbite. La formule de volume de poche est établie ici et vérifiée numériquement.'],
    verifs: [
      { nom: 'Volume de poche : formule = aire du contour tracé', test: () => { let m = 0; for (const f of [fe, fe - 3, fe - 7, fs + 3 * PI]) m = Math.max(m, Math.abs(2 * h * aire(pocheA(f, dep(f))) / 1000 / Vpaire(f) - 1)); return { ok: m < 3e-3, detail: 'écart max ' + (100 * m).toFixed(3) + ' %' }; } },
      { nom: 'Fin d’aspiration : volume continu', test: () => ({ ok: Math.abs(Vasp(359.999) / Va - 1) < 1e-3, detail: `${Vasp(359.999).toFixed(2)} contre ${Va.toFixed(2)} cm³` }) },
      { nom: 'Ouverture au centre : V central après = V central avant + V des poches', test: () => { const x = Vcen(1080), y = Vcen(1440) + Vd; return { ok: Math.abs(x / y - 1) < 5e-3, detail: `${x.toFixed(2)} contre ${y.toFixed(2)} cm³` }; } },
      { nom: 'Travail intégré du couple = travail analytique', test: p => { const N = 720; let s = 0; for (let i = 0; i < N; i++) s += couple(360 * (i + .5) / N, p) * 2 * PI / N; const w = trav(p); return { ok: Math.abs(s / w - 1) < 5e-3, detail: `${s.toFixed(1)} J contre ${w.toFixed(1)} J par tour` }; } },
      { nom: 'Aire du cycle p-V = travail analytique', test: p => { const s = airePV(cycle(p)), w = trav(p); return { ok: Math.abs(s / w - 1) < 2e-3, detail: `${s.toFixed(2)} J contre ${w.toFixed(2)} J` }; } },
      { nom: 'Aire orange = travail perdu', test: p => { const s = airePV(perte(p)), w = trav(p) - travId(p); return { ok: Math.abs(s - w) < .1, detail: `${s.toFixed(3)} J contre ${w.toFixed(3)} J` }; } },
      { nom: 'Point animé sur le cycle (raccords)', test: () => { const e = Math.max(Math.abs(VpV(1080) - Vd), Math.abs(VpV(1439.999)), Math.abs(VpV(359.999) - Va)); return { ok: e < .1, detail: 'écart max ' + e.toFixed(3) + ' cm³' }; } },
      { nom: 'Travail réel ≥ travail idéal', test: p => ({ ok: trav(p) >= travId(p) * (1 - 1e-9), detail: `${trav(p).toFixed(1)} ≥ ${travId(p).toFixed(1)} J` }) },
      { nom: 'Flancs conjugués : jeu nul au contact', test: () => { let m = 0; for (let f = fs + PI; f < fe; f += .5) { const d = dep(f), A = inv(f, -1), B = orb([inv(f - PI, 1)], d)[0]; m = Math.max(m, Math.hypot(A[0] - B[0], A[1] - B[1])); } return { ok: m < 1e-9, detail: m.toExponential(1) + ' mm' }; } },
    ],
    contacts: [['bornier', 'virole', 'soudé dans l’enveloppe']],
  };
});
