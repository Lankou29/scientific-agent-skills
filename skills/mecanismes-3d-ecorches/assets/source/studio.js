// Rendu studio : éclairage à boîtes à lumière, métaux brossés, carters translucides, étincelle et particules.
// Tout est fonction de l'angle : la scène reste juste quand on déplace le curseur à la main.
import * as THREE from 'three';

export function environnement(renderer) {
  const S = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), boite = (x, y, z, l, h, i, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); S.add(m); };
  S.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: '#4a5157', side: THREE.BackSide })));
  boite(-9, 7, 7, 5, 11, 9, '#fff4e6'); boite(10, 5, 5, 2.2, 13, 11, '#eaf3ff'); boite(0, 13, 1, 12, 5, 6); boite(-7, 2, -10, 2, 10, 9, '#cfe2ff'); boite(8, 1, -9, 3, 8, 5, '#ffe2c4'); boite(0, -10, 6, 16, 6, .5);
  const t = pm.fromScene(S, .012).texture; pm.dispose(); return t;
}

export function fond() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(256, 250, 20, 256, 256, 400);
  g.addColorStop(0, '#59626a'); g.addColorStop(.45, '#2b3136'); g.addColorStop(1, '#0c0e10'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function plateau() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(256, 256, 30, 256, 256, 256); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#bbb'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const m = new THREE.Mesh(new THREE.CircleGeometry(.5, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#22272b', roughness: .82, metalness: 0, envMapIntensity: .35, transparent: true, alphaMap: new THREE.CanvasTexture(c), depthWrite: false })); m.receiveShadow = true; m.raycast = () => {}; m.renderOrder = -1; return m;
}

// Réglages PBR par matière : [couleur, métal, rugosité, options]
const PBR = {
  acier: ['#b9bfc4', 1, .27], fonte: ['#7d8286', .8, .5], alu: ['#dde1e4', 1, .3], bronze: ['#c7923e', 1, .24], cuivre: ['#d0774a', 1, .2],
  polymere: ['#16181a', 0, .55], ceramique: ['#f3f0e8', 0, .16, { clearcoat: 1, clearcoatRoughness: .05 }], peinture: ['#1b4f6e', .5, .3, { clearcoat: 1, clearcoatRoughness: .06 }],
};
export function matiere(d, commun, verre) {
  const [c, m, r, o] = PBR[d.materiau] ?? PBR.acier;
  if (verre) return new THREE.MeshPhysicalMaterial({ ...commun, color: d.materiau === 'fonte' ? '#8fa3b0' : '#c3d0d8', metalness: .15, roughness: .12, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: .04 });
  const teinte = d.couleurStudio ?? (d.couleur && !['acier', 'alu', 'fonte'].includes(d.materiau) ? d.couleur : c);
  return new THREE.MeshPhysicalMaterial({ ...commun, color: teinte, metalness: m, roughness: r, ...o });
}

const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
let tacheT = null; const tache = () => tacheT ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const points = (groupe, n, blending) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('teinte', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('taille', new THREE.BufferAttribute(new Float32Array(n), 1));
      const m = new THREE.ShaderMaterial({ uniforms: { tex: { value: tache() }, haut: { value: 700 } }, transparent: true, depthWrite: false, blending,
        vertexShader: 'attribute vec4 teinte;attribute float taille;varying vec4 vT;uniform float haut;void main(){vT=teinte;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=taille*haut*projectionMatrix[1][1]*.5/-p.z;gl_Position=projectionMatrix*p;}',
        fragmentShader: 'uniform sampler2D tex;varying vec4 vT;void main(){float a=texture2D(tex,gl_PointCoord).a*vT.a;if(a<.004)discard;gl_FragColor=vec4(vT.rgb,a);}' });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 900; o.raycast = () => {}; groupe.add(o); return o;
    };
export class Effets {
  constructor(scene, cfg, part = 1) {                       // part : nombre de chambres à se partager les particules
    this.cfg = cfg; this.groupe = new THREE.Group(); scene.add(this.groupe); if (cfg.repere) { this.groupe.position.set(...cfg.repere.pos); this.groupe.rotation.z = cfg.repere.angle; this.groupe.updateMatrixWorld(true); }
    const pastille = tache(), nuage = (n, b) => points(this.groupe, n, b);
    this.N = Math.max(170, Math.round(1500 / part ** .75)); this.gaz = nuage(this.N, THREE.NormalBlending); this.feu = nuage(this.N, THREE.AdditiveBlending); this.NJ = Math.max(36, Math.round(260 / part ** .75)); this.gros = Math.min(1.7, (1500 / this.N) ** .3); this.jets = nuage(this.NJ * 2, THREE.NormalBlending);
    this.g = Array.from({ length: this.N }, () => { const q = rnd() * 6.283, r = Math.sqrt(rnd()) * .97; return [r * Math.cos(q), r * Math.sin(q), .03 + .94 * rnd(), rnd(), rnd() * 6.283, .6 + .8 * rnd()]; });
    this.j = Array.from({ length: this.NJ * 2 }, () => [rnd(), rnd() * 6.283, Math.sqrt(rnd()), .6 + .8 * rnd()]);
    this.lum = { feu: 0, arc: 0, pf: new THREE.Vector3(), pa: new THREE.Vector3() };
    const hal = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pastille, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.raycast = () => {}; s.renderOrder = 910; this.groupe.add(s); return s; };
    this.halo = hal('#8fb8ff'); this.boule = hal('#ffb257');
    this.arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), new THREE.LineBasicMaterial({ color: '#e8f1ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.arc.frustumCulled = false; this.arc.renderOrder = 920; this.arc.raycast = () => {}; this.groupe.add(this.arc);
    this.courbes = null; this.cle = '';
  }
  poser(t, p, hauteur, visible, horloge) {
    this.groupe.visible = visible; this.lum.feu = this.lum.arc = 0; if (!visible) return;
    const C = this.cfg.chambre(t, p); t = C.t ?? t; const pt = C.point, g0 = this.gros, bs = Array.isArray(C.bougie[0]) ? C.bougie : [C.bougie], { r, y0, y1, levees, allumage, comb, fin } = C, H = Math.max(.2, y1 - y0), k = JSON.stringify(p);
    for (const o of [this.gaz, this.feu, this.jets]) o.material.uniforms.haut.value = hauteur;
    if (k !== this.cle) { this.cle = k; this.courbes = [this.cfg.admission(p), this.cfg.echappement(p)].map(l => new THREE.CatmullRomCurve3(l.map(v => new THREE.Vector3(...v)))); }
    const adm = t < 180, cps = t >= 180 && t < allumage, brule = t >= allumage && t < 540, ech = t >= 540, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const rem = adm ? sm(0, 165, t) : ech ? 1 - .92 * sm(545, 715, t) : 1, front = brule ? sm(allumage, comb, t) * r * 2.6 : 0, age = brule ? Math.max(0, (t - comb) / (fin - comb)) : 0;
    const gp = this.gaz.geometry.attributes, fp = this.feu.geometry.attributes, w = horloge * 2.2;
    for (let i = 0; i < this.N; i++) {
      const [a, b, e, s, q, z] = this.g[i], vor = (brule ? 1.4 : .7) * (t / 57.3) * .55, co = Math.cos(vor), si = Math.sin(vor), ag = .035 * r; let X = (a * co - b * si) * (r - 2) + Math.sin(q + w * z) * ag * .5, Z = (a * si + b * co) * (r - 2) + Math.cos(q * 1.7 + w * z) * ag * .5, Y = y0 + H * Math.max(.02, Math.min(.98, e + .02 * Math.sin(q * 3 + w)));
      if (pt) [X, Y, Z] = pt(.02 + .96 * s, e, (q / 6.283 + .1 * Math.sin(w * z)) % 1);
      gp.position.setXYZ(i, X, Y, Z); fp.position.setXYZ(i, X, Y, Z);
      let d = 1e9; for (const o of bs) d = Math.min(d, Math.hypot(X - o[0], Y - o[1], Z - o[2])); const enf = brule && d < front, dens = Math.min(1, .5 + 14 / H);
      // mélange frais : fines gouttelettes bleutées ; gaz brûlés : fumée grise
      const vu = s < rem ? 1 : 0; let al = 0, c = [.55, .8, 1];
      if (adm || cps || (brule && !enf)) al = .34 * dens * vu; else if (ech) { c = [.52, .48, .45]; al = .3 * vu; } else if (enf) { c = [.5, .42, .37]; al = .26 * sm(.25, 1, age); }
      gp.teinte.setXYZW(i, ...c, al); gp.taille.setX(i, (ech || enf ? 9 : 2.6) * z * g0);
      if (enf) { const ch = Math.max(0, 1 - age * 1.12), bord = Math.max(0, 1 - Math.abs(front - d) / 9), T = Math.min(1, ch * (.75 + .5 * s) + .5 * bord); const serre = Math.min(1, H / 34); fp.teinte.setXYZW(i, .95 * Math.min(1, .35 + T), .50 * T ** 1.5, .16 * T ** 3, (.035 + .16 * T * (s > .55 ? 1 : .35)) * (.35 + .65 * serre) * sm(0, .12, ch) * g0); fp.taille.setX(i, s > .8 ? 2.2 * z : (5 + 8 * s) * (.75 + .5 * T) * g0); } else fp.teinte.setXYZW(i, 0, 0, 0, 0);
    }
    for (const g of [gp, fp]) for (const n of ['position', 'teinte', 'taille']) g[n].needsUpdate = true;
    // jets dans les conduits
    const jp = this.jets.geometry.attributes, v = new THREE.Vector3();
    for (let i = 0; i < this.NJ * 2; i++) {
      const c = i < this.NJ ? 0 : 1, lv = Math.max(0, levees[c]), [s, q, e, z] = this.j[i], u = (s + t / 57.3 * .9 * z + horloge * .25) % 1; this.courbes[c].getPointAt(u, v); const o = this.cfg.rayonJet * e * (c ? .6 + .7 * u : 1 - .25 * u);
      jp.position.setXYZ(i, v.x + Math.cos(q + u * 5) * o * .55, v.y + Math.sin(q + u * 5) * o * .75, v.z + Math.cos(q * 2 + u * 4) * o); const a = Math.min(1, lv * 2.4) * Math.min(1, u * 8, (1 - u) * 6);
      if (c) { const h = sm(700, 500, t); jp.teinte.setXYZW(i, .55 + .35 * h, .47 - .02 * h, .42 - .2 * h, .24 * a); jp.taille.setX(i, 11 * z * (.7 + u)); } else { jp.teinte.setXYZW(i, .55, .82, 1, .42 * a); jp.taille.setX(i, 4 * z); }
    }
    for (const n of ['position', 'teinte', 'taille']) jp[n].needsUpdate = true;
    // étincelle : arc brisé entre les électrodes
    const et = !this.cfg.diesel && t >= allumage - 4 && t < allumage + 12, [A, B] = this.cfg.electrodes(p), ap = this.arc.geometry.attributes.position, fl = .65 + .35 * Math.sin(t * 9.7) * Math.sin(t * 3.1);
    this.arc.visible = this.halo.visible = et; if (et) for (let i = 0; i < 14; i++) { const u = i / 13, m = Math.sin(Math.PI * u) * .9, h = n => { const x = Math.sin((i * 12.9898 + Math.floor(t * 1.7) * 78.233 + n) * 1.13) * 43758.5; return (x - Math.floor(x) - .5) * 2; }; ap.setXYZ(i, A[0] + (B[0] - A[0]) * u + h(1) * m, A[1] + (B[1] - A[1]) * u + h(2) * m, A[2] + (B[2] - A[2]) * u + h(3) * m); } ap.needsUpdate = true;
    const M = A.map((x, i) => (x + B[i]) / 2); this.halo.position.set(...M); this.halo.scale.setScalar(44 * fl); this.lum.pa.set(...M).applyMatrix4(this.groupe.matrixWorld); this.lum.arc = et ? 1.6e4 * fl : 0;
    const I = brule ? sm(allumage, comb - 8, t) * Math.max(0, 1 - age * 1.15) ** 1.6 : 0; const ce = pt ? pt(.5, .5, .5) : [0, y0 + H * .5, 0]; this.lum.pf.set(...ce).applyMatrix4(this.groupe.matrixWorld); this.lum.feu = 2.6e4 * I; this.boule.visible = I > .01; this.boule.position.set(...ce); this.boule.scale.set(r * 2.7, Math.max(24, H * 1.7), 1); this.boule.material.opacity = .2 * I;
  }
  detruire() { this.groupe.removeFromParent(); this.groupe.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
}

// Courants de particules le long de trajets : gaz de combustion, vapeur, eau. `tour` : écoulement annulaire autour de l'axe X.
class Courants {
  constructor(scene, cfg) {
    this.cfg = cfg; this.groupe = new THREE.Group(); scene.add(this.groupe); this.N = cfg.nombre ?? 2600; this.NF = cfg.flammes ? 900 : 0;
    this.a = points(this.groupe, this.N, THREE.NormalBlending); if (this.NF) this.f = points(this.groupe, this.NF, THREE.AdditiveBlending);
    this.r = Array.from({ length: Math.max(this.N, this.NF) }, () => [rnd(), rnd() * 6.283, 2 * rnd() - 1, 2 * rnd() - 1, .6 + .8 * rnd()]);
  }
  preparer(l, n) {                                          // trajets rééchantillonnés ; particules réparties selon la longueur
    const L = l.map(q => { const c = new THREE.CatmullRomCurve3(q.points.map(v => new THREE.Vector3(...v)), false, 'centripetal'); return { ...q, L: c.getLength(), P: c.getSpacedPoints(48) }; }), S = L.reduce((s, q) => s + q.L * (q.dense ?? 1), 0); let k = 0, s = 0;
    return { L, de: Array.from({ length: n }, (_, i) => { while (k < L.length - 1 && i / n * S > s + L[k].L * (L[k].dense ?? 1)) { s += L[k].L * (L[k].dense ?? 1); k++; } return k; }) };
  }
  poser(p, hauteur, visible, horloge) {
    this.groupe.visible = visible; if (!visible) return; const k = JSON.stringify(p);
    if (k !== this.cle) { this.cle = k; this.A = this.preparer(this.cfg.courants(p), this.N); if (this.NF) this.F = this.preparer(this.cfg.flammes(p), this.NF); }
    const tracer = (o, J, n, feu) => {
      const g = o.geometry.attributes; o.material.uniforms.haut.value = hauteur;
      for (let i = 0; i < n; i++) {
        const q = J.L[J.de[i]], [s, a, j, l, z] = this.r[i], u = (s + horloge * (q.vitesse ?? 130) * (.75 + .35 * z) / q.L) % 1, w = u * 48, m = Math.min(47, Math.floor(w)), A = q.P[m], B = q.P[m + 1], f = w - m, e = q.jeu ?? 6, bat = feu ? Math.sin(horloge * 5 * z + a * 3) : 0;
        let x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, d = A.z + (B.z - A.z) * f;
        if (q.tour) { const R = y + j * e * (feu ? Math.sin(Math.PI * Math.min(1, u * 1.1 + .06)) : 1), h = q.secteurs ? (Math.round(a / 6.283 * q.secteurs) + l * .1 * (1 - .4 * u)) * 6.283 / q.secteurs : a + (q.giration ?? 0) * (u + horloge * .15); y = R * Math.cos(h); d = R * Math.sin(h); x += l * 2 + 3 * bat; }
        else { const h = Math.sqrt(Math.abs(j)) * e; y += h * Math.cos(a + u * 3); d += h * Math.sin(a + u * 3); x += l * e * .5; }
        const al = Math.min(1, u * 10, (1 - u) * 10) * (q.opacite ?? .5), c = q.couleurs, v = (i, k) => c[0][i] + (c[1][i] - c[0][i]) * k;
        g.position.setXYZ(i, x, y, d);
        if (feu) { const T = Math.max(0, Math.sin(Math.PI * Math.min(1, .12 + u))) * (.75 + .25 * bat); g.teinte.setXYZW(i, .95 * Math.min(1, .35 + T), .5 * T ** 1.5, .16 * T ** 3, .16 * T * Math.min(1, u * 8)); g.taille.setX(i, (9 + 8 * z) * (.7 + .5 * T)); }
        else { g.teinte.setXYZW(i, v(0, u), v(1, u), v(2, u), al); g.taille.setX(i, (q.taille ?? 5) * z); }
      }
      for (const k of ['position', 'teinte', 'taille']) g[k].needsUpdate = true;
    };
    tracer(this.a, this.A, this.N, false); if (this.NF) tracer(this.f, this.F, this.NF, true);
  }
  detruire() { Effets.prototype.detruire.call(this); }
}

// Regroupe les effets d'un mécanisme ; trois lampes au plus, quel que soit le nombre de cylindres.
export class Scene {
  constructor(scene, cfg) {
    const l = cfg.cylindres ?? (cfg.chambre ? [cfg] : []); this.e = l.map(c => new Effets(scene, { ...cfg, ...c }, l.length)); this.c = cfg.courants ? new Courants(scene, cfg) : null;
    this.f = l.length ? [0, 1].slice(0, Math.min(2, l.length)).map(() => new THREE.PointLight('#ff9a3c', 0, 95, 1.6)) : []; this.a = l.length && !cfg.diesel ? new THREE.PointLight('#a9c8ff', 0, 80, 1.6) : null; for (const L of [...this.f, this.a]) if (L) scene.add(L);
  }
  poser(t, p, h, visible, horloge) {
    for (const e of this.e) e.poser(t, p, h, visible, horloge); this.c?.poser(p, h, visible, horloge);
    const q = this.e.map(e => e.lum), o = [...q].sort((a, b) => b.feu - a.feu); this.f.forEach((L, i) => { L.intensity = o[i].feu; L.position.copy(o[i].pf); }); if (this.a) { const m = q.reduce((a, b) => b.arc > a.arc ? b : a); this.a.intensity = m.arc; this.a.position.copy(m.pa); }
  }
  detruire() { this.e.forEach(e => e.detruire()); this.c?.detruire(); for (const L of [...this.f, this.a]) L?.removeFromParent(); }
}
