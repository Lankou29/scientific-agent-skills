// Bibliothèque de formes. Unités : mm. Repère : X à droite, Y vers le haut, Z vers l'observateur.
// Toute forme renvoyée est un volume FERMÉ (indispensable au rendu des sections).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { Brush, Evaluator, SUBTRACTION, INTERSECTION } from 'three-bvh-csg';

const rad = Math.PI / 180;

export function volumeSigne(g) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), s = new THREE.Vector3();
  let v = 0, aire = 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, ix ? ix.getX(i) : i);
    b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1);
    c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2);
    const x = b.clone().sub(a).cross(c.clone().sub(a)).multiplyScalar(0.5);
    s.add(x); aire += x.length();
    v += a.dot(b.clone().cross(c)) / 6;
  }
  return { volume: v, aire, defaut: aire ? s.length() / aire : 1 };
}

// Nombre d'arêtes qui ne sont pas partagées par un nombre pair de triangles (0 = volume fermé).
export function aretesOuvertes(g) {
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', g.attributes.position.clone());
  if (g.index) h.setIndex(g.index.clone());
  const m = mergeVertices(h, 1e-3), ix = m.index, e = new Map();
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    for (let k = 0; k < 3; k++) {
      const u = t[k], v = t[(k + 1) % 3], c = u < v ? u + '_' + v : v + '_' + u;
      e.set(c, (e.get(c) || 0) + 1);
    }
  }
  let n = 0; for (const c of e.values()) if (c % 2) n++;
  return n;
}

function finir(g, o = {}) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.clearGroups(); g.morphAttributes = {};
  if (volumeSigne(g).volume < 0) {                       // orientation sortante des faces
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i += 3) for (const t of [p, n]) {
      const x = t.getX(i + 1), y = t.getY(i + 1), z = t.getZ(i + 1);
      t.setXYZ(i + 1, t.getX(i + 2), t.getY(i + 2), t.getZ(i + 2)); t.setXYZ(i + 2, x, y, z);
    }
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  }
  if (o.axe === 'x') g.rotateZ(-Math.PI / 2);
  if (o.axe === 'z') g.rotateX(Math.PI / 2);
  if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
  if (o.pos) g.translate(...o.pos);
  return g;
}

const cercle = (r, x = 0, y = 0, n = 64) => Array.from({ length: n }, (_, i) =>
  [x + r * Math.cos(2 * Math.PI * i / n), y + r * Math.sin(2 * Math.PI * i / n)]);

export const G = {
  rad, cercle,

  /** Déplace / tourne une forme existante. */
  placer: (g, o) => finir(g.clone(), o),

  /** Cylindre plein centré, axe 'x' | 'y' (défaut) | 'z'. */
  cylindre: (r, h, o = {}) => o.chanfrein ? G.tour([[0, -h / 2], [r - o.chanfrein, -h / 2], [r, -h / 2 + o.chanfrein], [r, h / 2 - o.chanfrein], [r - o.chanfrein, h / 2], [0, h / 2]], o) : finir(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.n ?? 64), o),

  /** Tube (rayon extérieur, rayon intérieur, hauteur). */
  tube(re, ri, h, o = {}) {
    const c = o.chanfrein ?? 0, H = h / 2;
    return G.tour(c ? [[ri + c, -H], [re - c, -H], [re, -H + c], [re, H - c], [re - c, H], [ri + c, H], [ri, H - c], [ri, -H + c]] : [[ri, -H], [re, -H], [re, H], [ri, H]], o);
  },

  /** Pièce de révolution : profil fermé [[rayon, cote axiale], ...]. Un rayon nul est ramené à 1 µm. */
  tour(profil, o = {}) {
    const p = profil.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y));
    // sommets dédoublés : arêtes vives
    const pts = []; for (let i = 0; i < p.length; i++) pts.push([p[i], p[(i + 1) % p.length]]);
    const n = o.n ?? 72, gs = pts.map(([a, b]) => new THREE.LatheGeometry([a, b], n).toNonIndexed());
    return finir(mergeGeometries(gs), o);
  },

  boite: (x, y, z, o = {}) => o.chanfrein ? G.extrusion([[-x / 2, -y / 2], [x / 2, -y / 2], [x / 2, y / 2], [-x / 2, y / 2]], z, o) : finir(new THREE.BoxGeometry(x, y, z), o),
  sphere: (r, o = {}) => finir(new THREE.SphereGeometry(r, 48, 32), o),
  tore: (R, r, o = {}) => finir(new THREE.TorusGeometry(R, r, 20, 72).rotateX(Math.PI / 2), o),

  /** Extrusion d'un contour [[x, y], ...] suivant Z, centrée ; trous = liste de contours. */
  extrusion(contour, ep, o = {}) {
    const c = o.chanfrein ?? 0;
    const s = new THREE.Shape(contour.map(p => new THREE.Vector2(...p)));
    for (const t of o.trous ?? []) s.holes.push(new THREE.Path(t.map(p => new THREE.Vector2(...p))));
    const g = new THREE.ExtrudeGeometry(s, { depth: ep - 2 * c, bevelEnabled: c > 0, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 2, curveSegments: 24 });
    g.translate(0, 0, -ep / 2 + c);
    return finir(g, o);
  },

  /** Barre cylindrique entre deux points. */
  barre(a, b, r, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r, r, d.length(), o.n ?? 32);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate(...A.add(B).multiplyScalar(0.5).toArray());
    return finir(g, o);
  },

  /** Tuyau plein suivant une ligne lissée de points. */
  conduit(points, r, o = {}) {
    const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const N = o.pas ?? 80, M = o.cotes ?? 16, t = new THREE.TubeGeometry(c, N, r, M, false).toNonIndexed();
    const bouts = [0, 1].map(k => {                       // bouchons d'extrémité
      const q = new THREE.TubeGeometry(c, N, r, M, false).attributes.position, v = [];
      const O = c.getPoint(k), i0 = k * N * (M + 1);
      for (let j = 0; j < M; j++) {
        const A = new THREE.Vector3().fromBufferAttribute(q, i0 + j), B = new THREE.Vector3().fromBufferAttribute(q, i0 + j + 1);
        v.push(...O.toArray(), ...(k ? B : A).toArray(), ...(k ? A : B).toArray());
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals(); return g;
    });
    // orientation des bouchons : vers l'extérieur
    bouts.forEach((g, k) => {
      const n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0), T = c.getTangent(k).multiplyScalar(k ? 1 : -1);
      if (n.dot(T) < 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a); } g.computeVertexNormals(); }
    });
    t.deleteAttribute('uv');
    return finir(mergeGeometries([t, ...bouts]), o);
  },

  /** Ressort hélicoïdal d'axe Y, base en y = 0. Animer sa compression par echelle:[1, k, 1]. */
  ressort(R, fil, hauteur, spires, o = {}) {
    const pts = Array.from({ length: spires * 16 + 1 }, (_, i) => {
      const a = i / 16 * 2 * Math.PI; return [R * Math.cos(a), fil + (hauteur - 2 * fil) * i / (spires * 16), R * Math.sin(a)];
    });
    return G.conduit(pts, fil, { pas: spires * 20, ...o });
  },

  /** Contour convexe enveloppant plusieurs cercles [[x, y, r], ...] : biellettes, courroies, flasques. */
  enveloppe(cercles, n = 96) {
    const p = cercles.flatMap(([x, y, r]) => cercle(r, x, y, n)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const demi = l => { const h = []; for (const q of l) { while (h.length > 1 && cr(h.at(-2), h.at(-1), q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
    return [...demi(p), ...demi([...p].reverse())];
  },

  /** Contour d'une denture droite en développante de cercle. Une dent est centrée sur l'axe +X. */
  contourEngrenage({ m, z, alpha = 20, jeu = 0.04 }) {
    const r = m * z / 2, rb = r * Math.cos(alpha * rad), ra = r + m, rf = r - 1.25 * m;
    const inv = a => Math.tan(a) - a, demi = q => Math.PI / (2 * z) - jeu * m / (2 * r) + inv(alpha * rad) - inv(Math.acos(Math.min(1, rb / q)));
    const r0 = Math.max(rb, rf), N = 10, pts = [], P = (q, a) => pts.push([q * Math.cos(a), q * Math.sin(a)]);
    for (let k = 0; k < z; k++) {
      const c = 2 * Math.PI * k / z;
      if (rf < rb - 1e-6) P(rf, c - demi(r0));
      for (let i = 0; i <= N; i++) { const q = r0 + (ra - r0) * i / N; P(q, c - demi(q)); }
      P(ra, c);
      for (let i = N; i >= 0; i--) { const q = r0 + (ra - r0) * i / N; P(q, c + demi(q)); }
      if (rf < rb - 1e-6) P(rf, c + demi(r0));
      P(rf, c + Math.PI / z);
    }
    return pts;
  },
  /** Roue dentée droite, axe Z. */
  engrenage: ({ b, alesage = 0, ...d }, o = {}) =>
    G.extrusion(G.contourEngrenage(d), b, { ...o, trous: alesage ? [cercle(alesage / 2)] : [] }),
  /** Angle de la roue 2 engrenée avec la roue 1 (angle a1), centre 2 dans la direction `dir` vue du centre 1. */
  angleEngrene: (a1, z1, z2, dir = 0) => dir + Math.PI + Math.PI / z2 - (z1 / z2) * (a1 - dir),

  /** Loi de levée (accélérations constantes par morceaux). a : angle de came depuis le sommet, duree : angle total, en rad. */
  levee(a, duree, h, e = 0.3) {
    a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    const B = duree / 2, u = B - a, V = 2 * h / B;
    if (u <= 0) return { s: 0, v: 0, a: 0 };
    const sg = 1;
    if (u < e * B) { const A = V / (e * B); return { s: A * u * u / 2, v: sg * A * u, a: A }; }
    const A = V / ((1 - e) * B), w = B - u; return { s: h - A * w * w / 2, v: A * w, a: -A };
  },
  /** Contour exact d'une came attaquant un poussoir PLAN ; sommet vers +Y. Vérifie la convexité. */
  contourCame({ rBase, h, duree, e = 0.3, n = 240 }) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = 2 * Math.PI * i / n, tt = Math.atan2(Math.sin(t), Math.cos(t)), L = G.levee(tt, duree, h, e);
      if (rBase + L.s + L.a <= 0) throw new Error(`Came non convexe : augmenter rBase (> ${(-L.s - L.a).toFixed(1)} mm) ou la durée`);
      const ds = -Math.sign(tt) * L.v, R = rBase + L.s;   // enveloppe des plans de contact
      pts.push([R * Math.sin(t) + ds * Math.cos(t), R * Math.cos(t) - ds * Math.sin(t)]);
    }
    return pts;
  },

  /** Volume lissé entre des sections successives : listes de points [x, y, z] de même longueur (aubes, conduits de forme).
   *  boucle: true si la dernière section est identique à la première (paroi creuse : sections extérieures puis intérieures). */
  loft(sections, o = {}) {
    const v = [], n = sections[0].length, tri = (a, b, c) => v.push(...a, ...b, ...c), moy = s => [0, 1, 2].map(k => s.reduce((t, q) => t + q[k], 0) / n);
    for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < n; j++) { const a = sections[i][j], b = sections[i][(j + 1) % n], c = sections[i + 1][(j + 1) % n], d = sections[i + 1][j]; tri(a, b, c); tri(a, c, d); }
    const A = sections[0], Z = sections.at(-1), ca = o.centre0 ?? moy(A), cz = o.centre1 ?? moy(Z);
    if (!o.boucle) for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri(ca, A[k], A[j]); tri(cz, Z[j], Z[k]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return finir(g, o);
  },

  /** Volume convexe enveloppant un nuage de points 3D. */
  convexe(points, o = {}) {
    const h = new ConvexHull().setFromPoints(points.map(p => new THREE.Vector3(...p))), v = [];
    for (const f of h.faces) { let e = f.edge; do { v.push(...e.head().point.toArray()); e = e.next; } while (e !== f.edge); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    return finir(g, o);
  },

  /** Booléens : A moins B, C, ... / A ∩ B. Pour une réunion, passer simplement une liste de formes à la pièce. */
  soustraire: (a, ...bs) => booleen(a, bs.flat(), SUBTRACTION),
  intersecter: (a, ...bs) => booleen(a, bs.flat(), INTERSECTION),

  reunir: l => mergeGeometries(l.map(g => finir(g))),
};

function booleen(a, bs, op) {
  const ev = new Evaluator(); ev.useGroups = false; ev.attributes = ['position', 'normal'];
  let A = new Brush(a.clone()); A.updateMatrixWorld();
  for (const b of bs) { const B = new Brush(b); B.updateMatrixWorld(); A = ev.evaluate(A, B, op); A.updateMatrixWorld(); }
  const g = finir(A.geometry); g.userData.booleen = true; return g;
}
