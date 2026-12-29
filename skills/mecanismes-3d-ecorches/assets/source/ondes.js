// Ondes de pression dans un collecteur d'échappement : acoustique linéaire 1D, résolue par les caractéristiques.
// Chaque tube porte une onde aller (soupape -> sortie) et une onde retour ; seules les valeurs aux extrémités sont mémorisées.
const mod = (x, m) => ((x % m) + m) % m, GAZ = { g: 1.33, r: 287 }, ALPHA = .12, SORTIE = -.95, OUV = .6;   // amortissement (1/m), réflexion à l'extrémité ouverte, perte de réflexion à la soupape ouverte

/** Configurations usuelles : nombre de tubes à chaque étage. */
export const CONFIGS = { 1: ['1'], 2: ['2-1', '2'], 3: ['3-1', '3'], 4: ['4-1', '4-2-1', '4-2', '4'], 5: ['5-1', '5'], 6: ['6-2', '6-2-1', '6-1', '6'], 7: ['7-1', '7'], 8: ['8-2', '8-2-1', '8-4-2', '8-4-2-1', '8-1', '8'], 9: ['9-1', '9-3-1', '9'], 10: ['10-2', '10-2-1', '10-1', '10'], 12: ['12-2', '12-4-2', '12-4', '12-2-1', '12-4-2-1', '12'], 16: ['16-4', '16-4-2', '16-4-2-1', '16-2', '16'] };
export const nomConfig = c => { const q = c.split('-'); return q.length === 1 ? (q[0] === '1' ? '1 tube' : `${q[0]} tubes séparés`) : q.join(' en '); };

/** Réseau en arbre. cyl : [{ phi, rangee, slot }]. app : 'allumage' (cylindres d'un groupe espacés au mieux) ou 'voisins' (même rangée, côte à côte). */
export function reseau(config, app, cyl, L, d) {
  const n = config.split('-').map(Number), ordre = cyl.map((_, i) => i); ordre.sort(app === 'allumage' ? (a, b) => cyl[a].phi - cyl[b].phi : (a, b) => cyl[a].rangee - cyl[b].rangee || cyl[a].slot - cyl[b].slot || a - b);
  const rang = []; ordre.forEach((c, k) => rang[c] = k);
  const T = cyl.map((_, i) => ({ etage: 0, cyl: i, k: rang[i], bas: -1, amont: [] }));             // tubes ; bas : tube suivant
  let prec = T.map((_, i) => i).sort((a, b) => T[a].k - T[b].k);
  for (let e = 1; e < n.length; e++) { const g = n[e], nv = Array.from({ length: g }, () => ({ etage: e, cyl: -1, bas: -1, amont: [] })); prec.forEach((i, k) => { const j = app === 'allumage' ? k % g : Math.floor(k * g / prec.length); nv[j].amont.push(i); T[i].bas = T.length + j; }); const b = T.length; T.push(...nv); prec = nv.map((_, j) => b + j); }
  const E = n.length; for (const t of T) { const i = t.etage === 0 ? 0 : t.etage === E - 1 ? 2 : 1; t.L = L[i] / 1000; t.d = d[i]; t.A = d[i] ** 2; }
  return { T, etages: E, n };
}

/** Régime périodique établi. src(i, θ) : onde émise à la soupape i ; lev(i, θ) : levée relative. */
export function resoudre(R, { TC, n, T, amp, src, lev }, N = TC * 2) {
  const c = Math.sqrt(GAZ.g * GAZ.r * T), dt = TC / N / (6 * n), K = R.T.map(t => { const tau = Math.max(1.001, t.L / c / dt), e = Math.exp(-ALPHA * t.L), i = Math.floor(tau); return { tau, e, i, f: tau - i, a: new Float64Array(N), b: new Float64Array(N) }; });   // a : onde quittant l'amont ; b : onde quittant l'aval
  const Z = R.T.filter(t => t.etage === 0).map(t => { const s = new Float64Array(N), r = new Float64Array(N); for (let k = 0; k < N; k++) { const th = k * TC / N; s[k] = amp * src(t.cyl, th); r[k] = 1 - OUV * lev(t.cyl, th); } return { s, r }; });
  const lu = (v, k, q) => { let i = k - q.i; if (i < 0) i += N; const j = i ? i - 1 : N - 1; return (v[i] * (1 - q.f) + v[j] * q.f) * q.e; };
  const noeuds = R.T.map((t, i) => ({ i, l: [...t.amont, i] })).filter(q => q.l.length > 1), fins = R.T.map((t, i) => i).filter(i => R.T[i].bas < 0), pr = R.T.map((t, i) => i).filter(i => !R.T[i].amont.length); let ecart = 1, cycles = 0;
  for (; cycles < 60 && ecart > 1e-5 * amp; cycles++) {
    ecart = 0;
    for (let k = 0; k < N; k++) {
      for (const i of pr) { const v = Z[i].r[k] * lu(K[i].b, k, K[i]) + Z[i].s[k]; ecart = Math.max(ecart, Math.abs(v - K[i].a[k])); K[i].a[k] = v; }
      for (const { i, l } of noeuds) { let S = 0, P = 0; const w = l.map(j => { const x = j === i ? lu(K[j].b, k, K[j]) : lu(K[j].a, k, K[j]), A = R.T[j].A; S += A; P += A * x; return x; }); P *= 2 / S; l.forEach((j, q) => { if (j === i) K[j].a[k] = P - w[q]; else K[j].b[k] = P - w[q]; }); }
      for (const i of fins) K[i].b[k] = SORTIE * lu(K[i].a, k, K[i]);
    }
  }
  const val = (v, x) => { x = mod(x, N); const i = Math.floor(x), f = x - i; return v[i] * (1 - f) + v[(i + 1) % N] * f; };
  // pression relative (bar) dans le tube i, à la fraction s de sa longueur, à l'angle θ
  const p = (i, s, th) => { const q = K[i], k = th * N / TC, L = R.T[i].L; return val(q.a, k - s * q.tau) * Math.exp(-ALPHA * s * L) + val(q.b, k - (1 - s) * q.tau) * Math.exp(-ALPHA * (1 - s) * L); };
  return { p, c, cycles, N, K };
}

/** Moyenne de la pression à la soupape i sur la fenêtre [a, b] (degrés vilebrequin). */
export const moyenne = (S, i, a, b) => { let s = 0; for (let k = 0; k <= 30; k++) s += S.p(i, 0, a + (b - a) * k / 30); return s / 31; };
export const chemin = (R, c) => { const l = []; for (let i = c; i >= 0; i = R.T[i].bas) l.push(i); return l; };

/** Contrôles indépendants des réglages : regroupements, énergie aux jonctions, retour d'un écho à l'instant attendu, régime périodique atteint. */
export function controler(o) {
  const nz = o.cyl.length, L = [700, 450, 900], d = [40, 48, 58], pb = []; let e = 0, cy = 0, nb = 0;
  for (const cfg of CONFIGS[nz] ?? []) for (const app of ['allumage', 'voisins']) {
    const R = reseau(cfg, app, o.cyl, L, d), n = cfg.split('-').map(Number); nb++; n.forEach((g, i) => { if (R.T.filter(t => t.etage === i).length !== g) pb.push(cfg + ' : étage ' + i); }); for (let c = 0; c < nz; c++) if (chemin(R, c).length !== n.length) pb.push(cfg + ' : chemin');
    const S = resoudre(R, { TC: o.TC, n: 3000, T: 950, amp: .5, src: (i, t) => o.cyl[i].src(t), lev: (i, t) => o.cyl[i].lev(t) }, o.TC); cy = Math.max(cy, S.cycles);
    R.T.forEach((t, j) => { if (!t.amont.length) return; for (let a = 0; a < o.TC; a += 37) { const p = S.p(j, 0, a); for (const i of t.amont) e = Math.max(e, Math.abs(S.p(i, 1, a) - p)); } });
  }
  const R = reseau('1', 'allumage', [{ phi: 0, rangee: 0, slot: 0 }], [900], [40]), g = t => Math.exp(-((((t % 720) - 100) / 6) ** 2)), S = resoudre(R, { TC: 720, n: 3000, T: 950, amp: 1, src: (i, t) => g(t), lev: () => .999 }), att = 100 + 12 * 3000 * .9 / S.c; let m = 0, am = 0; for (let t = 120; t < 230; t += .25) { const v = S.p(0, 0, t); if (v < m) { m = v; am = t; } }
  if (e > 5e-3) pb.push('pression discontinue à une jonction'); if (cy >= 60) pb.push('régime périodique non atteint'); if (Math.abs(am - att) > 1) pb.push(`écho à ${am.toFixed(1)}° au lieu de ${att.toFixed(1)}°`);
  return { nom: 'Ondes : regroupements, jonctions et instant de l’écho', ok: !pb.length, detail: pb[0] ?? `${nb} collecteurs, écho à ${am.toFixed(1)}° pour ${att.toFixed(1)}° attendus` };
}

/** Onglet complet. o = M.echappement ; env : { p, fr, el, style, garde } */
export function onglet(z, o, env) {
  const { p, fr, el } = env, nz = o.cyl.length, opts = CONFIGS[nz] ?? [`${nz}-1`, `${nz}`], E = Object.assign({ cfg: null, app: null, vu: 0, L: [700, 450, 900], d: null, T: 950, amp: .5 }, env.garde ?? {});
  if (!opts.includes(E.cfg)) E.cfg = o.defaut && opts.includes(o.defaut) ? o.defaut : opts[0]; E.app ??= o.app ?? 'allumage'; if (E.vu >= nz) E.vu = 0; E.d ??= [o.d1, Math.round(o.d1 * 1.2), Math.round(o.d1 * 1.45)];
  const cur = (id, nom, u, min, max, pas) => `<label data-l="${id}">${nom} <b></b><input type="range" data-e="${id}" min="${min}" max="${max}" step="${pas}"></label>`;
  const or = o.orifice ?? 'soupape';
  z.innerHTML = `<h2>Ondes de pression dans l’échappement</h2><p>À l’ouverture d’une ${or}, une bouffée de gaz lance une <b>onde de surpression</b>. À chaque élargissement (jonction, sortie), une partie revient en <b>dépression</b>. Bien synchronisée, elle aide à vider le cylindre.</p>
<div class="menus"><label>Collecteur <select data-s="cfg">${opts.map(c => `<option value="${c}">${nomConfig(c)}</option>`).join('')}</select></label><label data-l="app">Cylindres réunis <select data-s="app"><option value="allumage">Selon l’ordre d’allumage</option><option value="voisins">${o.nomVoisins}</option></select></label><label>${o.nomCyl} observé <select data-s="vu">${o.cyl.map((c, i) => `<option value="${i}">${c.nom}</option>`).join('')}</select></label></div>
<div class="menus curs">${cur('L0', 'Tubes primaires', 'mm', 200, 1400, 10)}${cur('L1', 'Tubes intermédiaires', 'mm', 150, 1200, 10)}${cur('L2', 'Tube de sortie', 'mm', 200, 2500, 10)}${cur('d0', 'Diamètre primaire', 'mm', 25, 70, 1)}${cur('d1', 'Diamètre intermédiaire', 'mm', 25, 90, 1)}${cur('d2', 'Diamètre de sortie', 'mm', 30, 120, 1)}${cur('T', 'Température des gaz', 'K', 500, 1300, 10)}${cur('amp', 'Amplitude de la bouffée', 'bar', .1, 1, .05)}</div>
<h3>Le collecteur, à l’instant affiché</h3><figure class="courbe"><canvas data-c="sch" role="img"></canvas><figcaption class="gr-groupes"></figcaption></figure>
<h3>Diagramme d’onde : distance parcourue et angle</h3><div class="echelle"><span></span><i></i><span></span></div><figure class="courbe"><canvas data-c="xt" role="img"></canvas><figcaption>De haut en bas : de la ${or} à la sortie. Rouge : surpression ; bleu : dépression. Les lignes blanches suivent la bouffée du ${o.nomCyl.toLowerCase()} observé et ses premiers échos ; les autres bandes viennent des autres ${o.nomCyl.toLowerCase()}s.</figcaption></figure>
<h3>Pression à la ${or}</h3><figure class="courbe"><canvas data-c="pt" role="img"></canvas><figcaption>Zone grisée : ${or} d’échappement ouverte. Zone verte : fenêtre utile, ${o.fenTxt}.</figcaption></figure>
<h3>Accord selon le régime</h3><figure class="courbe"><canvas data-c="ac" role="img"></canvas><figcaption>Pression moyenne dans la fenêtre utile. ${o.accordTxt} Trait plein : ${o.nomCyl.toLowerCase()} observé ; tirets : moyenne de tous.</figcaption></figure>
<table class="tab"><tbody></tbody></table><p class="cmp-note"><b>Modèle.</b> Acoustique linéaire 1D : ondes de faible amplitude, célérité uniforme c = √(γrT) avec γ = 1,33, vitesse moyenne des gaz négligée, tubes droits. Coefficients supposés : réflexion −0,95 à la sortie, amortissement 0,12 par mètre, soupape ouverte réfléchissant jusqu’à 60 % de moins. La bouffée a une forme et une amplitude choisies, non calculées par le cycle. Le modèle situe bien les instants d’arrivée et les effets de longueur ; il ne prédit ni le remplissage ni la puissance. Une bouffée réelle (0,5 bar et plus) se déforme et va un peu plus vite.</p>`;
  const q = s => z.querySelector(s), cv = n => q(`[data-c=${n}]`), U = { L0: ' mm', L1: ' mm', L2: ' mm', d0: ' mm', d1: ' mm', d2: ' mm', T: ' K', amp: ' bar' }, lire = k => k[0] === 'L' ? E.L[+k[1]] : k[0] === 'd' ? E.d[+k[1]] : E[k];
  let R, S, img = null, max = 1, acc = null, tempo = 0; const src = (i, th) => o.cyl[i].src(th), lev = (i, th) => o.cyl[i].lev(th), reg = n => ({ TC: o.TC, n, T: E.T, amp: E.amp, src, lev }), fen = i => o.cyl[i].fen;
  const maj = () => {
    for (const s of z.querySelectorAll('[data-s]')) s.value = E[s.dataset.s]; for (const i of z.querySelectorAll('[data-e]')) { i.value = lire(i.dataset.e); i.parentNode.querySelector('b').textContent = fr(lire(i.dataset.e), i.dataset.e === 'amp' ? 2 : 0) + U[i.dataset.e]; }
    const e = E.cfg.split('-').map(Number), voir = (k, v) => q(`[data-l=${k}]`).hidden = !v; voir('app', e.slice(1).some(g => g > 1)); voir('L1', e.length > 2); voir('d1', e.length > 2); voir('L2', e.length > 1); voir('d2', e.length > 1);
  };
  const calculer = () => {
    if (z.hidden) return; maj(); R = reseau(E.cfg, E.app, o.cyl, E.L, E.d); S = resoudre(R, reg(p[o.param])); img = null;
    const g = R.T.filter(t => t.etage === 1).map(t => t.amont.map(i => o.cyl[i].nom).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).join(' + ')); q('.gr-groupes').textContent = g.length ? `Réunis à la première jonction : ${g.join(' | ')}.` : 'Chaque tube débouche seul : aucune interaction entre cylindres.';
    const i = E.vu, w = fen(i), n = p[o.param], l = chemin(R, i), Lt = l.reduce((s, j) => s + R.T[j].L, 0), deg = L => 12 * n * L / S.c, m = moyenne(S, i, ...w), jct = l.length > 1; let k = 0, A = 0; if (jct) { const t = R.T[l[1]]; const s = t.A + t.amont.reduce((x, j) => x + R.T[j].A, 0); k = 2 * R.T[l[0]].A / s - 1; A = 1; }
    const dth = o.cyl[i].retour, nA = L => dth * S.c / (12 * L);
    q('tbody').innerHTML = [['Célérité des ondes', fr(S.c, 0) + ' m/s'], ...(A ? [['Part de l’onde réfléchie à la première jonction', fr(100 * k, 0) + ' %' + (k < 0 ? ' (en dépression)' : ' (en surpression)')], ['Écho de la première jonction', `${fr(2000 * R.T[l[0]].L / S.c, 1)} ms, soit ${fr(deg(R.T[l[0]].L), 0)}° d’arbre`]] : []), ['Écho de la sortie', `${fr(2000 * Lt / S.c, 1)} ms, soit ${fr(deg(Lt), 0)}°`], ['Régime où cet écho tombe au milieu de la fenêtre utile', (A ? `jonction : ${fr(nA(R.T[l[0]].L), 0)} ; ` : '') + `sortie : ${fr(nA(Lt), 0)} tr/min`], ['Régime le plus favorable, tous échos et cylindres compris', '<span class="opt">calcul…</span>'], ['Pression moyenne dans la fenêtre utile', `${m > 0 ? '+' : ''}${fr(m, 3)} bar : ${o.juger(m, E.amp)}`]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    clearTimeout(tempo); acc = null; tempo = setTimeout(accord, 120);
  };
  const accord = () => { const [a, b] = o.plage, N = 44, l = []; for (let k = 0; k <= N; k++) { const n = a + (b - a) * k / N, s = resoudre(R, reg(n), o.TC); l.push([n, moyenne(s, E.vu, ...fen(E.vu)), o.cyl.reduce((x, _, i) => x + moyenne(s, i, ...fen(i)), 0) / nz]); } acc = l; const m = l.reduce((a, b) => (o.signe ?? -1) * b[2] > (o.signe ?? -1) * a[2] ? b : a), s = q('.opt'); if (s) s.textContent = `${fr(Math.round(m[0] / 50) * 50, 0)} tr/min (moyenne des ${o.nomCyl.toLowerCase()}s, entre ${fr(a, 0)} et ${fr(b, 0)})`; env.redessiner(); };
  const teinte = (v, st) => { const k = Math.max(-1, Math.min(1, v / max)), a = Math.abs(k) ** .8, c = k > 0 ? [214, 62, 34] : [32, 104, 200]; return st.fond.map((x, i) => Math.round(x + (c[i] - x) * a)); };
  const prep = (n, h) => { const c = cv(n), k = devicePixelRatio, w = c.clientWidth; if (!w) return null; c.style.height = h + 'px'; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '11px system-ui'; return { x, w, h }; };
  const G = 44, D = 10;
  const dessiner = t => {
    if (z.hidden || !S) return; const cs = env.style(), v = n => cs.getPropertyValue(n).trim(), hex = v('--panneau'), st = { doux: v('--doux'), trait: v('--trait'), encre: v('--encre'), coupe: v('--coupe'), fond: /^#/.test(hex) ? [1, 3, 5].map(i => parseInt(hex.length === 4 ? hex[(i + 1) / 2] + hex[(i + 1) / 2] : hex.slice(i, i + 2), 16)) : [245, 248, 248] }, th = mod(t, o.TC), l = chemin(R, E.vu), Lt = l.reduce((s, i) => s + R.T[i].L, 0), larg = document.body.classList.contains('large');
    /* image distance-angle, recalculée seulement si un réglage change */
    const clef = st.fond.join(); if (!img || img.clef !== clef) {
      const NX = o.TC / 2, NY = 150, val = new Float32Array(NX * NY); max = 1e-6; for (let j = 0; j < NY; j++) { let s = (j + .5) / NY * Lt, a = 0; while (a < l.length - 1 && s > R.T[l[a]].L) s -= R.T[l[a++]].L; for (let i = 0; i < NX; i++) { const u = val[j * NX + i] = S.p(l[a], Math.min(1, s / R.T[l[a]].L), i * 2); max = Math.max(max, Math.abs(u)); } } max *= .85;
      const c = document.createElement('canvas'); c.width = NX; c.height = NY; const x = c.getContext('2d'), I = x.createImageData(NX, NY); for (let i = 0; i < val.length; i++) { const [r, g, b] = teinte(val[i], st); I.data.set([r, g, b, 255], 4 * i); } x.putImageData(I, 0, 0); img = { c, clef }; const e = z.querySelectorAll('.echelle span'); e[0].textContent = '−' + fr(max, 2) + ' bar'; e[1].textContent = '+' + fr(max, 2) + ' bar'; q('.echelle i').style.background = `linear-gradient(90deg,rgb(${teinte(-max, st)}),rgb(${teinte(-max / 2, st)}),rgb(${st.fond}),rgb(${teinte(max / 2, st)}),rgb(${teinte(max, st)}))`;
    }
    let g = prep('xt', larg ? 330 : 250); if (!g) return; let { x, w, h } = g; const X = a => G + (w - G - D) * a / o.TC, H = h - 22, Y = s => 4 + (H - 4) * s / Lt, axe = (hh) => { x.fillStyle = st.doux; x.textAlign = 'center'; for (let i = 0; i <= 4; i++) x.fillText(fr(o.TC * i / 4, 0) + '°', Math.min(X(o.TC * i / 4), w - 16), hh); };
    x.imageSmoothingEnabled = true; x.drawImage(img.c, X(0), 4, X(o.TC) - X(0), H - 4); x.strokeStyle = st.encre; x.lineWidth = 1; let s = 0; x.textAlign = 'right'; x.fillStyle = st.doux; x.fillText('0', G - 5, 13); l.forEach((i, k) => { s += R.T[i].L; x.setLineDash(k < l.length - 1 ? [5, 4] : []); x.beginPath(); x.moveTo(X(0), Y(s)); x.lineTo(X(o.TC), Y(s)); x.stroke(); x.fillText(fr(1000 * s, 0), G - 5, Y(s) + (k === l.length - 1 ? 0 : 4)); }); x.setLineDash([]); axe(h - 6);
    // trajets de la bouffée : aller, écho de chaque jonction et de la sortie
    x.save(); x.beginPath(); x.rect(X(0), 4, X(o.TC) - X(0), H - 4); x.clip(); x.lineWidth = 1.8; const a0 = o.cyl[E.vu].pic, dg = L => 6 * p[o.param] * L / S.c; for (const dec of [-o.TC, 0, o.TC]) for (const a of a0) { const b = a + dec; x.strokeStyle = 'rgba(255,255,255,.95)'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 3; x.beginPath(); x.moveTo(X(b), Y(0)); x.lineTo(X(b + dg(Lt)), Y(Lt)); x.stroke(); let u = 0; x.setLineDash([6, 4]); for (const i of l) { u += R.T[i].L; x.beginPath(); x.moveTo(X(b + dg(u)), Y(u)); x.lineTo(X(b + 2 * dg(u)), Y(0)); x.stroke(); } x.setLineDash([]); } x.restore();
    const curseur = hh => { x.strokeStyle = st.coupe; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(th), 2); x.lineTo(X(th), hh); x.stroke(); }; curseur(H);
    /* pression à la soupape */
    g = prep('pt', larg ? 190 : 140); ({ x, w, h } = g); const h2 = h - 20, P = Array.from({ length: o.TC / 2 + 1 }, (_, k) => S.p(E.vu, 0, 2 * k)), m = Math.max(...P.map(Math.abs)) * 1.08, Yp = u => 4 + (h2 - 4) * (m - u) / (2 * m);
    x.fillStyle = st.trait; x.globalAlpha = .55; for (let a = 0, d = -1; a <= o.TC; a += 2) { const u = a < o.TC && lev(E.vu, a) > .01; if (u && d < 0) d = a; if (!u && d >= 0) { x.fillRect(X(d), 4, X(a) - X(d), h2 - 4); d = -1; } } x.fillStyle = '#00a888'; x.globalAlpha = .3; const wf = fen(E.vu); for (const dec of [-o.TC, 0, o.TC]) { const a = Math.max(0, wf[0] + dec), b = Math.min(o.TC, wf[1] + dec); if (b > a) x.fillRect(X(a), 4, X(b) - X(a), h2 - 4); } x.globalAlpha = 1;
    x.fillStyle = st.doux; x.textAlign = 'right'; x.strokeStyle = st.trait; for (const u of [m / 1.08, 0, -m / 1.08]) { x.beginPath(); x.moveTo(G, Yp(u)); x.lineTo(w - D, Yp(u)); x.stroke(); x.fillText(fr(u, 2), G - 5, Yp(u) + 4); } x.strokeStyle = st.encre; x.lineWidth = 1.8; x.beginPath(); P.forEach((u, k) => x[k ? 'lineTo' : 'moveTo'](X(2 * k), Yp(u))); x.stroke(); axe(h - 5); curseur(h2);
    /* accord */
    g = prep('ac', larg ? 190 : 140); ({ x, w, h } = g); const h3 = h - 20; if (acc) { const [a, b] = o.plage, ma = Math.max(1e-3, ...acc.flatMap(r => [Math.abs(r[1]), Math.abs(r[2])])) * 1.1, Xa = n => G + (w - G - D) * (n - a) / (b - a), Ya = u => 4 + (h3 - 4) * (ma - u) / (2 * ma); x.textAlign = 'right'; x.fillStyle = st.doux; x.strokeStyle = st.trait; x.lineWidth = 1; for (const u of [ma / 1.1, 0, -ma / 1.1]) { x.beginPath(); x.moveTo(G, Ya(u)); x.lineTo(w - D, Ya(u)); x.stroke(); x.fillText(fr(u, 2), G - 5, Ya(u) + 4); } x.textAlign = 'center'; for (let n = Math.ceil(a / 1000) * 1000; n <= b; n += 1000) x.fillText(fr(n, 0), Math.min(Xa(n), w - 16), h - 5);
      for (const [k, d, e] of [[2, [6, 4], st.doux], [1, [], '#257de0']]) { x.strokeStyle = e; x.lineWidth = k === 1 ? 2.2 : 1.6; x.setLineDash(d); x.beginPath(); acc.forEach((r, i) => x[i ? 'lineTo' : 'moveTo'](Xa(r[0]), Ya(r[k]))); x.stroke(); } x.setLineDash([]); const n = Math.max(a, Math.min(b, p[o.param])); x.strokeStyle = st.coupe; x.lineWidth = 1.5; x.beginPath(); x.moveTo(Xa(n), 2); x.lineTo(Xa(n), h3); x.stroke(); }
    /* schéma du collecteur, coloré par la pression */
    const pas = nz > 8 ? 19 : nz > 4 ? 23 : 30; g = prep('sch', Math.max(86, nz * pas + 18)); ({ x, w, h } = g); const Le = [0, 1, 2].map(e => (R.T.find(t => t.etage === e) ?? { L: 0 }).L), tot = Array.from({ length: R.etages }, (_, e) => R.T.find(t => t.etage === e).L), som = tot.reduce((a, b) => a + b, 0), XG = 34, ech = (w - XG - 26) / som, ord = []; const visiter = i => { const t = R.T[i]; t.amont.length ? t.amont.forEach(visiter) : ord.push(i); }; R.T.forEach((t, i) => t.bas < 0 && visiter(i)); const y = []; ord.forEach((i, k) => y[i] = 10 + pas / 2 + k * pas); for (let i = 0; i < R.T.length; i++) if (R.T[i].amont.length) y[i] = R.T[i].amont.reduce((a, j) => a + y[j], 0) / R.T[i].amont.length;
    const xd = tot.map((_, e) => XG + ech * tot.slice(0, e).reduce((a, b) => a + b, 0)); x.lineCap = 'butt';
    const pt = (i, s) => { const e = R.T[i].etage, x0 = xd[e], x1 = x0 + ech * tot[e], y0 = y[i], y1 = R.T[i].bas < 0 ? y0 : y[R.T[i].bas], u = Math.max(0, (s - .55) / .45); return [x0 + (x1 - x0) * s, y0 + (y1 - y0) * u * u * (3 - 2 * u)]; };
    for (const bord of [true, false]) R.T.forEach((t, i) => { const e = Math.max(4, Math.min(pas - 7, t.d * .17)) * (l.includes(i) ? 1.15 : 1); if (bord) { x.strokeStyle = l.includes(i) ? st.encre : st.doux; x.lineWidth = e + 2.4; x.beginPath(); for (let k = 0; k <= 30; k++) x[k ? 'lineTo' : 'moveTo'](...pt(i, k / 30)); x.stroke(); } else { x.lineWidth = e; for (let k = 0; k < 44; k++) { x.strokeStyle = `rgb(${teinte(S.p(i, (k + .5) / 44, th), st)})`; x.beginPath(); x.moveTo(...pt(i, k / 44)); x.lineTo(...pt(i, Math.min(1, (k + 1.25) / 44))); x.stroke(); } } });
    x.textAlign = 'right'; for (const i of ord) { x.fillStyle = i === E.vu ? st.encre : st.doux; x.font = (i === E.vu ? '600 ' : '') + '11px system-ui'; x.fillText(o.cyl[i].nom, XG - 14, y[i] + 4); x.beginPath(); x.arc(XG - 7, y[i], 3.6, 0, 7); x.strokeStyle = st.encre; x.lineWidth = 1; if (lev(i, th) > .01) { x.fillStyle = st.coupe; x.fill(); } x.stroke(); }
  };
  z.oninput = e => { const k = e.target.dataset.e; if (!k) return; const v = +e.target.value; if (k[0] === 'L') E.L[+k[1]] = v; else if (k[0] === 'd') E.d[+k[1]] = v; else E[k] = v; calculer(); env.redessiner(); };
  z.addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; E[k] = k === 'vu' ? +e.target.value : e.target.value; calculer(); env.redessiner(); }, { signal: env.signal });
  return { calculer, dessiner, etat: () => ({ ...E }), reglages: E, solution: () => ({ R, S }) };
}
