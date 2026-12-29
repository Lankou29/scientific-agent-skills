// Noyau d'affichage : écorché avec faces de coupe hachurées, éclaté, animation, visite guidée.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { onglet as ongletOndes, controler } from './ondes.js';
import { environnement, fond, plateau, matiere, Scene } from './studio.js';
import { G, volumeSigne, aretesOuvertes } from './geometrie.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (t, a = {}, h) => { const e = document.createElement(t); for (const k in a) e.setAttribute(k, a[k]); if (h != null) e.innerHTML = h; return e; };
const fr = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
const METAUX = { acier: ['#8d99a3', .9, .32], fonte: ['#5f676d', .55, .62], alu: ['#c3cbd0', .75, .42], bronze: ['#b08444', .85, .36], cuivre: ['#c0704a', .9, .3], polymere: ['#2c3338', 0, .7], ceramique: ['#ece8dd', 0, .35], peinture: ['#35657a', .1, .5] };

// Teintes de section par matière (utilisées en mode détaillé, pour distinguer les pièces)
const SECTION = { acier: '#8fa8bf', fonte: '#a9a69e', alu: '#cfdbe0', bronze: '#dcae4c', cuivre: '#dd8a55', polymere: '#4a4f54', ceramique: '#efe9d8', peinture: '#d4513c' };

// Finitions : grain, tôles, peinture... calculés dans le repère de la pièce (aucune image à charger)
const FINITION = { fonte: 'brut', peinture: 'peint', cuivre: 'poli', acier: 'usine', alu: 'usine', bronze: 'usine', polymere: 'peint', ceramique: 'poli' };
const HAUTEUR = {
  brut: 'return .55*bruit(p*1.1)*att(1.1)+.35*bruit(p*2.6)*att(2.6);',
  usine: 'return .05*bruit(p*vec3(.7,7.,.7))*att(7.);',
  brosse: 'float l=dot(p,uAxe);vec3 q=p-uAxe*l;return .045*bruit(q*.2+uAxe*l*11.)*att(7.)+.022*bruit(q*.1+uAxe*l*4.)*att(4.);',
  peint: 'return .06*bruit(p*.45)*att(.45)+.03*bruit(p*2.)*att(2.);',
  poli: 'return .12*bruit(p*.25)*att(.25);',
  toles: 'return .16*sin(p.y*4.2)*att(1.4);',
};
const RUGO = { brosse: '.16', brut: '.30', usine: '.07', peint: '.10', poli: '.06', toles: '.08' };
function texturer(mat, fin, u, opt = {}) {
  mat.onBeforeCompile = s => {
    s.uniforms.uMat = u; s.uniforms.uAxe = { value: opt.axe ?? new THREE.Vector3(0, 1, 0) }; if (opt.verre) s.uniforms.uVerre = opt.verre;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vObj; uniform float uMat; uniform vec3 uAxe; uniform mat3 normalMatrix;${opt.verre ? 'uniform float uVerre;' : ''}
float hach(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float bruit(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hach(i),hach(i+vec3(1,0,0)),f.x),mix(hach(i+vec3(0,1,0)),hach(i+vec3(1,1,0)),f.x),f.y),mix(mix(hach(i+vec3(0,0,1)),hach(i+vec3(1,0,1)),f.x),mix(hach(i+vec3(0,1,1)),hach(i+vec3(1,1,1)),f.x),f.y),f.z)-.5;}
float ech; float att(float q){return clamp(1.6-2.2*q*ech,0.,1.);}
float relief(vec3 p){${HAUTEUR[fin]}}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nech=length(fwidth(vObj));roughnessFactor=clamp(roughnessFactor+uMat*${RUGO[fin]}*bruit(vObj*vec3(.12,.3,.12)),.12,1.);`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.+uMat*.05*bruit(vObj*.09);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uMat>.5){float e=.12,h0=relief(vObj);vec3 gr=vec3(relief(vObj+vec3(e,0,0))-h0,relief(vObj+vec3(0,e,0))-h0,relief(vObj+vec3(0,0,e))-h0)/e;gr=normalMatrix*gr;normal=normalize(normal-(gr-dot(gr,normal)*normal));}');
  };
  // carter translucide : presque invisible de face, dense sur les bords (effet Fresnel)
  const suite = mat.onBeforeCompile; mat.onBeforeCompile = s => { suite(s); if (opt.verre) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float bordV=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.2);diffuseColor.a=clamp(uVerre*(.35+2.4*bordV)+.55*uVerre*min(1.,dot(outgoingLight,vec3(.33))),0.,1.);\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'fin-' + fin + (opt.verre ? '-verre' : '');
}

// Une pièce peut appartenir à une famille (pistons, bielles...) : une seule ligne de nomenclature pour toutes
const cleDe = q => q.famille ?? q.id;
function demarrer(def, choix = {}, garde = {}) {
  const M = typeof def === 'function' ? def(G, choix) : def, stop = new AbortController(); let vivant = true;
  const p = Object.fromEntries((M.parametres ?? []).map(q => [q.id, q.valeur]));
  const cyc = { nom: 'Position', unite: '°', max: 360, duree: 6, ...M.cycle };
  const E = { t: cyc.depart ?? 0, coupe: 'demi', pos: 0, eclate: 0, pleines: false, rep: false, flux: true, joue: false, vitesse: 1, choisie: null, visite: -1, isole: null, masquees: new Set(), detail: !!M.niveaux, realiste: true, studio: !!M.studio, verre: .3, seul: false, ...M.initial, ...garde.etat };
  const dansStudio = (l, q) => l?.includes(q.id) || l?.includes(q.famille), coupeT = M.initial?.coupe && M.initial.coupe !== 'aucune' ? M.initial.coupe : 'demi'; if (!M.studio) E.studio = false; if (E.studio) { E.coupe = M.studio.coupe ?? 'aucune'; if (!garde.etat) E.flux = false; }
  const uMat = { value: 1 };

  const dansIsole = q => E.isole.includes(q.id) || E.isole.includes(q.famille);
  /* --- rendu --- */
  const boite = $('#scene');
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true, stencil: true, preserveDrawingBuffer: true, alpha: true }); }
  catch (e) { boite.append(el('div', { id: 'erreur' }, 'La 3D (WebGL) n’est pas disponible dans ce navigateur.<br>Les explications et les calculs restent consultables à côté.')); }
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 1e5);
  let envT = null, envS = null, fondS = null, plat = null, contre = null, ambiance = null, fx = null; const uVerre = { value: .3 };
  let ciel = null, O = null, soleil = null, sol = null;
  if (R) {
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.localClippingEnabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    boite.prepend(R.domElement); R.domElement.setAttribute('role', 'img'); R.domElement.setAttribute('aria-label', M.titre + ' : modèle 3D orientable à la souris');
    envT = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environment = envT; S.environmentIntensity = .75;
    O = new OrbitControls(cam, R.domElement); O.enableDamping = true; O.dampingFactor = .12;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    soleil = new THREE.DirectionalLight('#fff6ea', 2.3); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 5; S.add(soleil, soleil.target);
    ciel = new THREE.DirectionalLight('#dce9ff', .55); ciel.position.set(-1, .4, -.6); S.add(ciel);
    if (M.studio) { envS = environnement(R); fondS = fond(); plat = plateau(); contre = new THREE.DirectionalLight('#bcd6ff', 1.6); contre.position.set(-1.2, .9, -1.3); S.add(plat, contre); fx = new Scene(S, M.studio); }
    sol = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .15 })); sol.receiveShadow = true; sol.raycast = () => {}; S.add(sol);
  }

  /* --- coupe : plans de base (n·x < c conservé) --- */
  const nA = new THREE.Vector3(...(M.coupe?.normale ?? [0, 0, 1])).normalize(), nB = new THREE.Vector3(...(M.coupe?.normale2 ?? [1, 0, 0])).normalize();
  const c0 = M.coupe?.position ?? 0, cB = M.coupe?.position2 ?? 0;
  const TR = M.coupe?.transversale, nT = TR && new THREE.Vector3(...TR.normale).normalize();   // second plan de coupe, au choix
  let rayon = 100, centre = new THREE.Vector3(), P = [], fluxObj = [];
  const hachure = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(0,0,0,.42)'; x.fillRect(0, 0, 11, 64); return c;
  })();

  let version = 0; const cache = new Map();
  function construire() {
    version++;
    for (const q of P) { S.remove(q.groupe, ...q.caps.flatMap(c => [c.dos, c.face, c.plan])); if (q.forme && !q.geo.userData.garde) q.geo.dispose(); }
    for (const f of fluxObj) S.remove(f.obj);
    const cle = JSON.stringify([E.detail, ...(M.parametres ?? []).filter(q => q.geometrie).map(q => p[q.id])]);
    if (!cache.has(cle)) { if (cache.size > 6) cache.clear(); cache.set(cle, M.pieces(p, E.detail)); }
    const liste = cache.get(cle); P = [];
    let rep = 0;
    const bb = new THREE.Box3();
    liste.forEach((d, i) => {
      const parts = [d.geo ?? d.forme(E.t, p)].flat().map(g => { const c = g.clone(); c.userData = { ...g.userData }; return c; });
      let geo = parts.length > 1 ? G.reunir(parts) : parts[0];
      if (!d.fluide) geo = d.lisse ??= toCreasedNormals(geo, .62);          // surfaces courbes lisses, arêtes vives conservées
      const [col, met, rug] = METAUX[d.materiau] ?? METAUX.acier, fluide = !!d.fluide;
      const plans = [new THREE.Plane(), new THREE.Plane()];
      const verre = E.studio && dansStudio(M.studio.verre, d), communs = { clipIntersection: true, clipShadows: true, clippingPlanes: [], side: THREE.DoubleSide };
      const mat = E.studio && !fluide ? matiere(d, communs, verre) : new THREE.MeshStandardMaterial({ color: d.couleur ?? col, metalness: fluide ? 0 : met, roughness: fluide ? .6 : rug, transparent: fluide, opacity: fluide ? (d.opacite ?? .45) : 1, depthWrite: !fluide, side: fluide ? THREE.FrontSide : THREE.DoubleSide, clipIntersection: true, clipShadows: true, clippingPlanes: [] });
      if (!fluide) { let fin = d.finition ?? FINITION[d.materiau] ?? 'usine', axe; if (verre) fin = 'poli'; if (E.studio && fin === 'usine') { fin = 'brosse'; geo.computeBoundingBox(); const t = geo.boundingBox.getSize(new THREE.Vector3()); axe = d.brosse ? new THREE.Vector3(...d.brosse) : new THREE.Vector3(t.x >= t.y && t.x >= t.z ? 1 : 0, t.y > t.x && t.y >= t.z ? 1 : 0, t.z > t.x && t.z > t.y ? 1 : 0); } texturer(mat, fin, uMat, { axe, verre: verre ? uVerre : null }); }
      const groupe = new THREE.Mesh(geo, mat); groupe.userData.id = d.id; groupe.castShadow = !fluide && !verre; groupe.receiveShadow = !fluide; if (verre) groupe.renderOrder = 800; S.add(groupe);
      // section : une passe pochoir par plan, puis un quadrilatère hachuré limité à l'intérieur du volume
      const caps = [0, 1].map(k => {
        const base = { colorWrite: false, depthWrite: false, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc };
        const w = (side, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...base, side, clippingPlanes: [plans[k]], stencilFail: op, stencilZFail: op, stencilZPass: op }));
        const dos = w(THREE.BackSide, THREE.IncrementWrapStencilOp), face = w(THREE.FrontSide, THREE.DecrementWrapStencilOp);
        let map = null;
        if (!fluide) { map = new THREE.CanvasTexture(hachure); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.rotation = [Math.PI / 4, -Math.PI / 4, Math.PI / 6, -Math.PI / 3][i % 4]; }
        const plan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: fluide ? (d.couleur ?? '#69a') : (d.couleurCoupe ?? ((M.niveaux && E.detail) || M.sectionsMatiere ? SECTION[d.materiau] : null) ?? '#d4513c'), map, side: THREE.DoubleSide, toneMapped: false, polygonOffset: fluide, polygonOffsetFactor: 1, polygonOffsetUnits: 4, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
        plan.onAfterRender = r => r.clearStencil();
        const o = 10 + i * 6 + k * 3; dos.renderOrder = o; face.renderOrder = o + .1; plan.renderOrder = o + 1;
        plan.raycast = dos.raycast = face.raycast = () => {};
        S.add(dos, face, plan); return { dos, face, plan, map };
      });
      const deja = d.famille && P.find(q => q.famille === d.famille);
      if (!fluide && !deja) rep++;
      const q = { ...d, suivante: !!deja, verre, repere: deja ? deja.repere : d.repere ?? (fluide ? null : rep), parts, geo, groupe, caps, plans, fluide };
      P.push(q);
    });
    poser(0);
    for (const q of P) if (!q.fluide) bb.expandByObject(q.groupe, true);
    centre = bb.getCenter(new THREE.Vector3()); rayon = bb.getSize(new THREE.Vector3()).length() / 2;
    for (const q of P) for (const c of q.caps) { c.plan.scale.setScalar(rayon * 6); c.map?.repeat.setScalar(6 * rayon / (rayon / 42)); }
    if (soleil) {
      const r = rayon * 1.5; soleil.target.position.copy(centre); soleil.position.copy(centre).add(new THREE.Vector3(.5, 1.7, 1).normalize().multiplyScalar(rayon * 5));
      Object.assign(soleil.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: rayon, far: rayon * 9 }); soleil.shadow.camera.updateProjectionMatrix(); soleil.shadow.normalBias = rayon / 500; soleil.shadow.bias = -.0004;
      if (plat) { plat.position.set(centre.x, bb.min.y - .3, centre.z); plat.scale.setScalar(rayon * 9); }
      sol.position.set(centre.x, bb.min.y - .2, centre.z); sol.scale.setScalar(rayon * 9);
    }
    fluxObj = (M.flux ?? []).map(f => {
      const pts = typeof f.points === 'function' ? f.points(p, E.detail) : f.points, n = f.nombre ?? 9, r = f.taille ?? rayon / 38;
      const obj = new THREE.InstancedMesh(new THREE.ConeGeometry(r, r * 2.6, 14), new THREE.MeshBasicMaterial({ color: f.couleur, toneMapped: false }), n);
      obj.frustumCulled = false; obj.raycast = () => {}; S.add(obj);
      return { ...f, obj, n, s: 0, courbe: new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v)), false, 'centripetal') };
    });
  }

  /* --- mise en position --- */
  function etat(t) { return M.cinematique ? M.cinematique(t, p) : {}; }
  const tmpB = new THREE.Box3(), dec = new THREE.Vector3(), Q = new THREE.Quaternion();
  function poser(k = E.eclate) {
    uMat.value = E.realiste ? E.studio ? .75 : 1 : 0;
    if (soleil) { soleil.castShadow = E.realiste; sol.visible = E.realiste && !E.studio && k < .02 && !E.isole; if (plat) { plat.visible = E.studio && k < .02 && !E.isole; contre.visible = E.studio; S.background = E.studio ? fondS : null; S.environment = E.studio ? envS : envT; S.environmentIntensity = E.studio ? 1.05 : .75; soleil.intensity = E.studio ? 2.6 : 2.3; ciel.intensity = E.studio ? .25 : .55; R.toneMappingExposure = E.studio ? .95 : 1.05; uVerre.value = E.verre; } }
    const e = etat(E.t);
    for (const q of P) {
      const s = e[q.id] ?? {}, m = q.groupe;
      if (q.forme && (q.tForme !== E.t || q.vForme !== version)) {   // volume déformable, recalculé à chaque position
        q.tForme = E.t; q.vForme = version; const v = [q.forme(E.t, p)].flat(), g = v.length > 1 ? G.reunir(v) : v[0];
        if (!q.geo.userData.garde) q.geo.dispose(); q.geo = m.geometry = g; g.computeBoundingSphere(); for (const c of q.caps) c.dos.geometry = c.face.geometry = g;
      }
      dec.set(...(q.eclate ?? [0, 0, 0])).multiplyScalar(k);
      m.position.set(...(s.pos ?? [0, 0, 0])).add(dec); m.rotation.set(...(s.rot ?? [0, 0, 0])); m.scale.set(...(s.echelle ?? [1, 1, 1]));
      if (s.couleur) { m.material.color.set(s.couleur); q.caps.forEach(c => q.fluide && c.plan.material.color.set(s.couleur)); }
      if (s.opacite != null) m.material.opacity = s.opacite;
      m.updateMatrixWorld();
      const vis = !E.masquees.has(cleDe(q)) && s.visible !== false && !(q.fluide && k > .02);
      const estompe = E.isole && !dansIsole(q);
      m.visible = vis && !(estompe && (q.fluide || E.seul)) && !(E.studio && dansStudio(M.studio.masquer, q));
      const tv = E.coupe === 'transv', plein = q.pleine === 'toujours' || q.pleine === 'partout' || (q.pleine === true && !tv) || (q.pleine === 'transv' && tv), coupee = E.coupe !== 'aucune' && (!plein || (E.pleines && q.pleine !== 'toujours'));
      if (E.coupe !== 'aucune' && !coupee && m.visible) {      // pièce non coupée, entièrement du côté retiré : masquée
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const b = tmpB.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld), hors = (n, c) => Math.min(b.min.x * n.x, b.max.x * n.x) + Math.min(b.min.y * n.y, b.max.y * n.y) + Math.min(b.min.z * n.z, b.max.z * n.z) - n.dot(dec) > c;
        const cA = (tv ? TR.position : c0) + E.pos * rayon; if (hors(tv ? nT : nA, cA) && (E.coupe !== 'quart' || hors(nB, cB))) m.visible = false;
      }
      const C = (tv ? TR.position : c0) + E.pos * rayon;
      [[tv ? nT : nA, C], [nB, cB]].forEach(([n, c], j) => {
        q.plans[j].normal.copy(n).negate(); q.plans[j].constant = c + n.dot(dec);
        const cap = q.caps[j], actif = m.visible && coupee && !estompe && (j === 0 || E.coupe === 'quart');
        cap.dos.visible = cap.face.visible = cap.plan.visible = actif;
        if (actif) {
          for (const w of [cap.dos, cap.face]) { w.position.copy(m.position); w.quaternion.copy(m.quaternion); w.scale.copy(m.scale); }
          cap.plan.position.copy(centre).addScaledVector(n, c + n.dot(dec) - n.dot(centre));
          cap.plan.quaternion.copy(Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
          // la face de coupe du plan j n'existe que du côté retiré par l'autre plan
          cap.plan.material.clippingPlanes = E.coupe === 'quart' ? [q.plans[1 - j].clone().negate()] : [];
        }
      });
      const mt = m.material;
      mt.clippingPlanes = !coupee ? [] : E.coupe === 'quart' ? q.plans : [q.plans[0]];
      if (!q.fluide) {
        const tr = !!estompe; if (!q.verre) { if (mt.transparent !== tr) { mt.transparent = tr; mt.needsUpdate = true; }
        mt.opacity = tr ? .1 : 1; mt.depthWrite = !tr; } else m.visible &&= !tr;
      }
      mt.emissive.set(E.choisie === cleDe(q) ? '#b34a10' : '#000'); mt.emissiveIntensity = .55;
    }
  }
  const YV = new THREE.Vector3(0, 1, 0), mm = new THREE.Matrix4(), un = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
  function ecouler(dt) {
    for (const f of fluxObj) {
      const d = f.debit ? f.debit(E.t, p) : 1, on = E.flux && E.eclate < .02 && !E.isole && Math.abs(d) > .01;
      f.obj.visible = on; if (!on) continue;
      f.s = (f.s + dt * d * .45 + 1) % 1;
      for (let i = 0; i < f.n; i++) {
        const u = f.phase ? (i + ((f.phase(E.t, p) % 1) + 1) % 1) / f.n : ((i / f.n + f.s / f.n * 3) % 1 + 1) % 1, a = f.courbe.getPointAt(u), T = f.courbe.getTangentAt(u).multiplyScalar(Math.sign(d));
        const k = Math.min(1, u * 8, (1 - u) * 8);
        mm.compose(a, Q.setFromUnitVectors(YV, T), k > 0 ? un.clone().multiplyScalar(k) : zero); f.obj.setMatrixAt(i, mm);
      }
      f.obj.instanceMatrix.needsUpdate = true;
    }
  }

  /* --- caméra --- */
  const VUES = { iso: [32, 20], face: [0, 0], cote: [90, 0], dessus: [0, 89.9] };
  let anim = null;
  const marge = () => boite.clientWidth > 760 ? 256 : 0;      // largeur prise par la palette d'outils
  function viser(v, zoom = 1, doux = true, cible) {
    if (!O) return;
    poser();                                                 // cadrage exact sur les pièces visibles, éclaté compris
    const bb = new THREE.Box3(), dir = new THREE.Vector3();
    for (const q of P) if (!q.fluide && q.groupe.visible && !(E.isole && !dansIsole(q))) bb.expandByObject(q.groupe, true);
    if (v == null) dir.copy(cam.position).sub(O.target).normalize();
    else { const [a, h] = (Array.isArray(v) ? v : VUES[v]).map(x => x * Math.PI / 180); dir.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)); }
    const but = cible ? new THREE.Vector3(...cible) : bb.getCenter(new THREE.Vector3()), dx = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), dy = dir.clone().cross(dx);
    const tv = Math.tan(cam.fov / 2 * Math.PI / 180), W = boite.clientWidth || 1, H = boite.clientHeight || 1, th = tv * Math.max(.3, (W - marge()) / H), c = bb.getCenter(new THREE.Vector3());
    let d = 0; for (let i = 0; i < 8; i++) { const k = new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).sub(c); d = Math.max(d, k.dot(dir) + Math.max(Math.abs(k.dot(dx)) / th, Math.abs(k.dot(dy)) / tv)); }
    const pos = dir.clone().multiplyScalar(d * 1.09 / zoom).add(but);
    cam.near = rayon / 50; cam.far = rayon * 40; cam.updateProjectionMatrix();
    if (!doux || matchMedia('(prefers-reduced-motion: reduce)').matches) { cam.position.copy(pos); O.target.copy(but); O.update(); anim = null; }
    else anim = { p0: cam.position.clone(), c0: O.target.clone(), p1: pos, c1: but, k: 0 };
  }

  /* --- repères --- */
  function reperes() {
    const z = $('#reperes'); if (!E.rep) { if (z.firstChild) z.replaceChildren(); return; }
    const W = boite.clientWidth, H = boite.clientHeight, noms = W > 760, svg = '<svg aria-hidden="true">';
    const cote = [[], []], o = $('#outils').getBoundingClientRect(), bas = o.bottom - boite.getBoundingClientRect().top + 16;
    for (const q of P) {
      if (q.fluide || q.suivante || !q.groupe.visible || (E.isole && !dansIsole(q))) continue;
      const bb = new THREE.Box3().setFromObject(q.groupe), v = q.ancre ? q.groupe.localToWorld(new THREE.Vector3(...q.ancre)) : bb.getCenter(new THREE.Vector3()), pl = q.groupe.material.clippingPlanes;
      if (pl.length) {                                       // pièce entièrement retirée : pas de repère ; ancre retirée : ramenée sur la section
        const loin = k => k.distanceToPoint(new THREE.Vector3(k.normal.x > 0 ? bb.max.x : bb.min.x, k.normal.y > 0 ? bb.max.y : bb.min.y, k.normal.z > 0 ? bb.max.z : bb.min.z));
        if (pl.every(k => loin(k) < 1e-6)) continue;
        if (pl.every(k => k.distanceToPoint(v) < 0)) v.addScaledVector(pl[0].normal, -pl[0].distanceToPoint(v));
      }
      v.project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
      cote[x < (W + marge()) / 2 && y > bas - 40 ? 0 : 1].push({ q, x, y });
    }
    // équilibrage des deux colonnes, puis espacement vertical
    const pas = 25, cap = [Math.max(1, Math.floor((H - bas - 12) / pas)), Math.max(1, Math.floor((H - 70) / pas))];
    for (const s of [1, 0]) { cote[s].sort((a, b) => (s ? a.x - b.x : b.x - a.x)); while (cote[s].length > cap[s] && cote[1 - s].length < cap[1 - s]) cote[1 - s].push(cote[s].shift()); }
    let lignes = '', frag = [];
    cote.forEach((l, s) => {
      l.sort((a, b) => a.y - b.y); const haut = s ? 18 : bas, fin = s ? H - 56 : H - 14; let y = haut;
      l.forEach(r => { r.Y = Math.max(y, Math.min(r.y, fin)); y = r.Y + pas; });
      let m = fin; for (let i = l.length - 1; i >= 0; i--) { l[i].Y = Math.min(l[i].Y, m); m = l[i].Y - pas; }
      for (const r of l) {
        const b = el('button', { 'data-id': cleDe(r.q) }, `<b>${r.q.repere}</b>${noms ? r.q.nom : ''}`); if (!noms) b.setAttribute('aria-label', r.q.nom);
        b.style[s ? 'right' : 'left'] = '12px'; b.style.top = r.Y + 'px'; frag.push([b, r, s]);
      }
    });
    z.replaceChildren(...frag.map(f => f[0]));
    for (const [b, r, s] of frag) { const X = s ? W - 12 - b.offsetWidth : 12 + b.offsetWidth; lignes += `<line x1="${X}" y1="${r.Y}" x2="${r.x}" y2="${r.y}"/><circle cx="${r.x}" cy="${r.y}" r="2.5"/>`; }
    z.insertAdjacentHTML('afterbegin', svg + lignes + '</svg>');
  }

  let memoire = () => ({}), signature = '', comp = garde.comp ?? null;                         // moteurs comparés, conservés d'une configuration à l'autre
  /* --- menus de configuration --- */
  if (M.choix?.length) {
    const z = $('#config'), act = Object.fromEntries(M.choix.map(c => [c.id, c.valeur])); z.hidden = false; z.open = garde.ouvert ?? true; if (garde.onglet === 5) requestAnimationFrame(() => z.open = !!garde.ouvert);
    const garder = memoire = () => ({ onde: onde?.etat(), regime: M.regime && p[M.regime.param] !== M.parametres.find(x => x.id === M.regime.param).valeur ? p[M.regime.param] : null, comp, cfgOuvert, large: document.body.classList.contains('large'), etat: { joue: E.joue, vitesse: E.vitesse, realiste: E.realiste, flux: E.flux, studio: E.studio, verre: E.verre, ...(E.ralenti ? { ralenti: E.ralenti } : {}) }, onglet: [1, 2, 3, 4, 5, 6].find(i => !$('#p' + i).hidden), ouvert: z.open }), lance = o => relancer(def, { ...act, ...o }, garder());
    z.querySelector('.resume').textContent = M.resumeChoix ?? '';
    const g = z.querySelector('.menus');
    if (M.prereglages) { const d = el('label', { class: 'large' }, 'Exemples'), s = el('select', {}, '<option value="">Choisir un moteur type…</option>' + M.prereglages.map(([n], i) => `<option value="${i}">${n}</option>`).join('')); s.firstChild.textContent = M.invitePrereglage ?? 'Choisir un exemple…'; s.onchange = () => s.value && relancer(def, M.prereglages[+s.value][1], garder()); d.append(s); g.append(d); }
    for (const c of M.choix) {
      if (c.min != null) {
        const d = el('label', { class: 'large' }, `${c.nom} <b>${fr(c.valeur, 0)}${c.unite ?? ''}</b>`), i = el('input', { type: 'range', 'data-choix': c.id, min: c.min, max: c.max, step: c.pas ?? 1, value: c.valeur, 'aria-label': c.nom });
        i.oninput = () => d.querySelector('b').textContent = fr(+i.value, 0) + (c.unite ?? ''); i.onchange = () => lance({ [c.id]: +i.value }); i.disabled = !!c.raison; if (c.raison) i.title = c.raison; d.append(i); g.append(d); continue;
      }
      const d = el('label', {}, c.nom), s = el('select', { 'data-choix': c.id }, c.options.map(([v, n, non]) => `<option value="${v}" ${String(v) === String(c.valeur) ? 'selected' : ''} ${non ? `disabled title="${non}"` : ''}>${n}</option>`).join('')); s.onchange = () => { const o = c.options.find(o => String(o[0]) === s.value); lance({ ...Object.fromEntries((c.reinit ?? []).map(k => [k, undefined])), [c.id]: o[0] }); }; d.append(s); g.append(d); }
    z.querySelector('.note').innerHTML = [...new Set(M.choix.flatMap(c => [c.raison, ...(c.options ?? []).map(o => o[2])].filter(Boolean)))].join(' ');
  }

  /* --- panneaux --- */
  $('#titre').textContent = document.title = M.titre; $('#sous').textContent = M.sousTitre ?? '';
  const li = l => `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const p1 = $('#p1'), p2 = $('#p2'), p3 = $('#p3'), p4 = $('#p4');
  p1.innerHTML = `<h2>${M.titrePrincipe ?? 'À quoi sert la machine'}</h2>${M.principe ?? ''}` + (M.chronogramme ? `<h2>${M.chronogramme.nom}</h2><figure class="courbe"><canvas id="chrono" role="img" style="height:${M.chronogramme.lignes.length * 17 + 20}px"></canvas><figcaption>${M.chronogramme.legende ?? ''}</figcaption></figure>` : '') + (M.fiche ? `<h2>${M.titreFiche ?? 'Fiche'}</h2><table class="mes fiche"><tbody>${M.fiche.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>` : '') + (M.visite?.length ? `<h2>Visite guidée</h2><div class="visite" aria-live="polite"></div>` : '') + (M.phases?.length ? `<h2>Les phases du cycle</h2><div id="phases"></div>` : '');
  (M.phases ?? []).forEach((f, i) => {
    const b = el('button', { class: 'phase', style: `--c:${f.couleur}` }, `<i></i><div><b>${f.nom}</b><span>${f.texte}</span></div>`);
    b.onclick = () => { jouer(false); aller((f.de + f.a) / 2); }; $('#phases').append(b);
    $('#frise').append(el('span', { style: `--c:${f.couleur};flex:${f.a - f.de} 0 0` }, f.nom));
  });
  function visite(i) {
    const z = $('.visite'); if (!z) return; const n = M.visite.length; E.visite = i;
    if (i < 0) { z.innerHTML = `<p>${n} étapes : la caméra, la coupe et la position du mécanisme suivent l’explication.</p><button>Commencer la visite</button>`; z.querySelector('button').onclick = () => visite(0); return; }
    const v = M.visite[i];
    z.innerHTML = `<h3>${v.titre}</h3><p>${v.texte}</p><div class="nav"><button>${i ? 'Précédent' : 'Quitter'}</button><span>${i + 1} / ${n}</span><button>${i < n - 1 ? 'Suivant' : 'Terminer'}</button></div>`;
    const [a, b] = z.querySelectorAll('button'); a.onclick = () => i ? visite(i - 1) : finVisite(); b.onclick = () => i < n - 1 ? visite(i + 1) : finVisite();
    E.coupe = v.coupe ?? 'demi'; E.eclate = v.eclate ?? 0; E.isole = v.isoler ?? null; E.seul = !!v.seul; E.pleines = !!v.pleines; E.pos = v.position ?? 0; E.choisie = null; E.rep = !!v.reperes;
    if (M.niveaux && v.detail != null) niveau(v.detail);
    if (v.t != null) aller(v.t); jouer(!!v.anime); synchro(); viser(v.vue ?? 'iso', v.zoom ?? 1, true, v.cible);
  }
  function finVisite() { E.isole = null; E.seul = false; E.eclate = 0; E.rep = false; visite(-1); synchro(); viser(M.vue ?? 'iso', M.zoom ?? 1); }

  function pieces() {
    p2.innerHTML = '<h2>Nomenclature</h2><p>Cliquez sur une pièce, ici ou dans la vue 3D.</p>';
    if (E.isole) { const b = el('button', {}, 'Tout réafficher'); b.onclick = () => { E.isole = null; pieces(); }; p2.append(b); }
    for (const q of P) {
      if (q.fluide || q.suivante) continue; const kq = cleDe(q), on = E.choisie === kq;
      const d = el('div', { class: 'piece' + (on ? ' choisie' : '') });
      const c = el('input', { type: 'checkbox', 'aria-label': 'Afficher ' + q.nom }); c.checked = !E.masquees.has(kq); c.onchange = () => c.checked ? E.masquees.delete(kq) : E.masquees.add(kq);
      const n = el('button', { class: 'nom', 'aria-expanded': on, 'data-piece': kq }, `<b>${q.repere}</b>${q.nom}`); n.onclick = () => choisir(on ? null : kq);
      const iso = E.isole?.length === 1 && E.isole[0] === kq, s = el('button', { 'aria-pressed': iso }, 'Isoler'); s.onclick = () => { E.isole = iso ? null : [kq]; pieces(); };
      d.append(c, n, s);
      if (on) d.append(el('div', { class: 'det' }, `<p><b>Rôle.</b> ${q.role ?? '–'}</p>${q.mouvement ? `<p><b>Mouvement.</b> ${q.mouvement}</p>` : ''}${q.matiere ? `<p><b>Matière.</b> ${q.matiere}</p>` : ''}`));
      p2.append(d);
    }
  }
  function choisir(id) { E.choisie = id; pieces(); if (id) { onglet(2); p2.querySelector('.choisie')?.scrollIntoView({ block: 'nearest' }); } }

  const courbes = [];
  p3.innerHTML = (M.parametres?.length ? '<h2>Paramètres</h2><div id="pars"></div>' : '') + '<div id="tabs"></div><div id="diags"></div>' + (M.mesures?.length ? '<h2>Valeurs instantanées et globales</h2><table class="mes"><tbody></tbody></table>' : '') + (M.courbes?.length ? '<h2>Évolution sur le cycle</h2><div id="courbes"></div>' : '') + (M.equations?.length ? '<h2>Équations utilisées</h2>' + M.equations.map(e => `<div class="eq">${e.eq}<small>${e.legende ?? ''}</small></div>`).join('') : '');
  for (const q of M.parametres ?? []) {
    const d = el('div', { class: 'par' }, `<label for="q-${q.id}">${q.nom}</label><output></output><input id="q-${q.id}" type="range" min="${q.min}" max="${q.max}" step="${q.pas}" value="${q.valeur}">`), o = d.querySelector('output');
    const m = () => o.textContent = fr(p[q.id], q.dec ?? 0) + ' ' + (q.unite ?? ''); m();
    d.querySelector('input').oninput = e => { p[q.id] = +e.target.value; m(); clearTimeout(q.tempo); if (q.geometrie) q.tempo = setTimeout(() => { if (vivant) { construire(); tracer(); } }, 140); else tracer(); }; $('#pars').append(d);
  }
  for (const m of M.mesures ?? []) $('#p3 .mes tbody').append(el('tr', {}, `<td>${m.nom}</td><td></td>`));
  for (const c of M.courbes ?? []) { const f = el('figure', { class: 'courbe' }, `<canvas role="img" aria-label="${c.nom} en fonction de ${cyc.nom}"></canvas><figcaption>${c.nom} (${c.unite})</figcaption>`); $('#courbes').append(f); courbes.push({ ...c, cv: f.querySelector('canvas') }); }
  // Diagrammes y(x) paramétrés (p-V, T-s, Q-H...) avec point animé
  const diags = (M.diagrammes ?? []).map(d => {
    const cle = c => `<span><svg width="22" height="10" aria-hidden="true">${c.remplir && c.trait === false ? `<rect width="22" height="10" fill="${c.couleur}" fill-opacity="${c.remplir}"/>` : `<path d="M0 5H22" stroke="${c.couleur}" stroke-width="2.5" ${c.tirets ? 'stroke-dasharray="8 4"' : ''}/>`}</svg>${c.nom}</span>`;
    $('#diags').insertAdjacentHTML('beforeend', `<h2>${d.nom}</h2><figure class="courbe diag"><div class="cles">${d.courbes(p).filter(c => c.nom).map(cle).join('')}</div><canvas role="img"></canvas><figcaption>${d.legende ?? ''}</figcaption></figure>`);
    return { ...d, cv: $('#diags').lastElementChild.querySelector('canvas') };
  });
  function dessinerDiagrammes(st, k) {
    for (const d of diags) {
      const w = d.cv.clientWidth, h = d.cv.clientHeight; if (!w) continue; if (d.cv.width !== Math.round(w * k)) { d.cv.width = Math.round(w * k); d.cv.height = Math.round(h * k); }
      const x = d.cv.getContext('2d'), g = 34, b = 34, xm = d.x.max, ym = typeof d.y.max === 'function' ? d.y.max(p) : d.y.max, x0 = d.x.min ?? 0, y0 = typeof d.y.min === 'function' ? d.y.min(p) : d.y.min ?? 0, X = v => g + (w - g - 8) * (v - x0) / (xm - x0), Y = v => 20 + (h - 20 - b) * (1 - (v - y0) / (ym - y0));
      x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '11px system-ui'; x.fillStyle = st.getPropertyValue('--doux'); x.strokeStyle = st.getPropertyValue('--trait'); x.lineWidth = 1;
      const pas = m => { const u = 10 ** Math.floor(Math.log10(m / 4)); return [1, 2, 5, 10].map(q => q * u).find(q => m / q <= 6); };
      x.textAlign = 'right'; for (let s = pas(ym - y0), v = (Math.ceil(y0 / s - 1e-9) || 0) * s; v <= ym * 1.0001; v += s) { x.beginPath(); x.moveTo(g, Y(v)); x.lineTo(w - 8, Y(v)); x.stroke(); x.fillText(fr(v, s < 1 ? 1 : 0), g - 5, Y(v) + 4); }
      x.textAlign = 'center'; for (let s = d.x.pas ?? pas(xm - x0), v = (Math.ceil(x0 / s - 1e-9) || 0) * s; v <= xm * 1.0001; v += s) x.fillText(fr(v, s < 1 ? 1 : 0), Math.min(X(v), w - 13), h - b + 15);
      x.textAlign = 'left'; x.fillText(d.y.nom, 2, 11); x.textAlign = 'right'; x.fillText(d.x.nom, w - 8, h - 4);
      x.save(); x.beginPath(); x.rect(g, 14, w - g - 2, h - b - 13); x.clip();
      for (const c of d.courbes(p)) {
        x.beginPath(); c.points.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](X(u), Y(v))); if (c.ferme || c.remplir) x.closePath();
        if (c.remplir) { x.globalAlpha = c.remplir; x.fillStyle = c.couleur; x.fill(); x.globalAlpha = 1; }
        if (c.trait !== false) { x.strokeStyle = c.couleur; x.lineWidth = 2; x.lineJoin = 'round'; x.setLineDash(c.tirets ? [8, 4] : []); x.stroke(); x.setLineDash([]); }
      }
      x.restore();
      if (d.point) { const [u, v] = d.point(E.t, p); x.beginPath(); x.arc(X(u), Y(v), 5.5, 0, 7); x.fillStyle = st.getPropertyValue('--coupe'); x.fill(); x.strokeStyle = st.getPropertyValue('--panneau'); x.lineWidth = 2; x.stroke(); }
    }
  }
  const tableaux = () => { $('#tabs').innerHTML = (M.tableaux ?? []).map(t => `<h2>${t.nom}</h2><table class="tab"><thead><tr>${t.entetes.map(e => `<th>${e}</th>`).join('')}</tr></thead><tbody>${t.lignes(p).map(l => `<tr>${l.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="cmp-note">${t.note ?? ''}</p>`).join(''); };
  $('#loupe')?.remove();
  if (M.loupe) $('#scene').append(el('details', { id: 'loupe', ...(innerWidth > 900 ? { open: '' } : {}) }, `<summary>${M.loupe.nom}</summary><div></div>`));
  function tracer() { if (M.loupe) $('#loupe div').innerHTML = M.loupe.svg(p); tableaux(); calculerComp(); onde?.calculer(); for (const d of diags) d.cv.setAttribute('aria-label', d.resume ? d.resume(p) : d.nom); for (const c of courbes) { const N = 360; c.v = Array.from({ length: N + 1 }, (_, i) => c.f(cyc.max * i / N, p)); c.min = Math.min(0, ...c.v); c.max = Math.max(...c.v); if (c.max - c.min < 1e-9) c.max = c.min + 1; } }
  if (M.chronogramme) $('#chrono').setAttribute('aria-label', M.chronogramme.resume ?? M.chronogramme.nom);
  function dessinerChrono() {
    const cv = $('#chrono'); if (!cv || p1.hidden) return; const k = devicePixelRatio, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const x = cv.getContext('2d'), st = getComputedStyle(document.documentElement), g = 34, X = t => g + (w - g - 4) * t / cyc.max; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '11px system-ui';
    M.chronogramme.lignes.forEach((l, i) => {
      const y = i * 17 + 1; x.fillStyle = st.getPropertyValue('--doux'); x.textAlign = 'right'; x.fillText(l.nom, g - 6, y + 11);
      for (const [de, a, c] of l.segments) for (const s of [-cyc.max, 0, cyc.max]) { const u = Math.max(0, de + s), v = Math.min(cyc.max, a + s); if (v > u) { x.fillStyle = c; x.fillRect(X(u), y, X(v) - X(u) + .4, 15); } }
      for (const q of l.reperes ?? []) { x.fillStyle = '#7a1205'; x.beginPath(); x.moveTo(X(q) - 4, y); x.lineTo(X(q) + 4, y); x.lineTo(X(q), y + 9); x.fill(); }
    });
    const b = M.chronogramme.lignes.length * 17; x.fillStyle = st.getPropertyValue('--doux'); x.textAlign = 'center'; for (let i = 0; i <= 4; i++) x.fillText(fr(cyc.max * i / 4, 0) + cyc.unite, Math.min(X(cyc.max * i / 4), w - 14), b + 14);
    x.strokeStyle = st.getPropertyValue('--encre'); x.lineWidth = 2; x.beginPath(); x.moveTo(X(E.t), 0); x.lineTo(X(E.t), b); x.stroke();
  }
  function dessinerCourbes() { dessinerChrono(); dessinerComp(); onde?.dessiner(E.t);
    if (p3.hidden) return; const st = getComputedStyle(document.documentElement), k = devicePixelRatio;
    dessinerDiagrammes(st, k);
    for (const c of courbes) {
      const w = c.cv.clientWidth, h = c.cv.clientHeight; if (!w) continue; if (c.cv.width !== Math.round(w * k)) { c.cv.width = w * k; c.cv.height = h * k; }
      const x = c.cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
      const g = 46, Y = v => 8 + (h - 26) * (1 - (v - c.min) / (c.max - c.min)), X = t => g + (w - g - 6) * t / cyc.max;
      x.font = '11px system-ui'; x.fillStyle = st.getPropertyValue('--doux'); x.strokeStyle = st.getPropertyValue('--trait'); x.textAlign = 'right';
      for (const v of new Set([c.min, 0, c.max])) { if (v !== c.min && v !== c.max && (Math.abs(Y(v) - Y(c.min)) < 12 || Math.abs(Y(v) - Y(c.max)) < 12)) continue; x.beginPath(); x.moveTo(g, Y(v)); x.lineTo(w - 6, Y(v)); x.stroke(); x.fillText(fr(v, c.dec ?? 1), g - 5, Y(v) + 4); }
      x.textAlign = 'center'; for (let i = 0; i <= 4; i++) x.fillText(fr(cyc.max * i / 4, 0) + cyc.unite, Math.min(X(cyc.max * i / 4), w - 16), h - 4);
      x.strokeStyle = st.getPropertyValue('--encre'); x.lineWidth = 1.8; x.beginPath(); c.v.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](X(cyc.max * i / 360), Y(v))); x.stroke(); x.lineWidth = 1;
      x.fillStyle = st.getPropertyValue('--coupe'); x.beginPath(); x.arc(X(E.t), Y(c.f(E.t, p)), 4.5, 0, 7); x.fill();
    }
  }
  p4.innerHTML = [['Nature du modèle', M.nature], ['Hypothèses', M.hypotheses], ['Domaine de validité', M.validite], ['Erreurs fréquentes', M.erreurs], ['Sources', M.sources ?? ['Aucune source externe consultée : dimensions et valeurs choisies pour l’illustration.']]].filter(x => x[1]?.length).map(([a, b]) => `<h2>${a}</h2>${Array.isArray(b) ? li(b) : `<p>${b}</p>`}`).join('');

  /* --- comparaison de courbes entre configurations --- */
  const TEINTES = ['#257de0', '#f47230', '#00a888', '#9a6bea', '#e24d8b', '#c99500'], TIRETS = [[], [9, 4], [3, 3], [12, 3, 3, 3], [6, 2], [2, 5]], CMP = M.comparaison;
  if (CMP) {
    comp ??= { liste: CMP.defaut.map(i => ({ nom: CMP.modeles[i][0], choix: CMP.modeles[i][1] })), relatif: false }; comp.g ??= CMP.grandeurs[0].id;
    $('#o5').hidden = false; const z = $('#p5');
    z.innerHTML = `<h2>${CMP.nom}</h2><div class="cmp-outils"><select aria-label="Ajouter un moteur à la comparaison"><option value="">Ajouter…</option>${CMP.modeles.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select>${(CMP.raccourcis ?? []).map((r, i) => `<button data-rac="${i}">${r.nom}</button>`).join('')}<button data-a="fig">Garder le moteur affiché</button><button data-a="large" aria-pressed="false">Agrandir</button></div><label class="gr">Grandeur tracée <select id="gr">${CMP.grandeurs.map(g => `<option value="${g.id}" ${g.id === comp.g ? 'selected' : ''}>${g.nom}</option>`).join('')}</select></label><div class="seg2 ord" role="group" aria-label="Ordre" hidden></div><div class="seg2 ech" role="group" aria-label="Échelle"><button data-r="0">En ${CMP.unite}</button><button data-r="1">Rapporté au couple moyen</button></div><figure class="courbe"><canvas id="cmp" role="img"></canvas></figure><p class="cmp-note" id="gr-note"></p><div class="cmp-tab"></div><p class="cmp-note">${CMP.legende ?? ''}</p>`;
    z.querySelector('select').onchange = e => { const i = e.target.value; e.target.value = ''; if (i !== '') { const [nom, c] = CMP.modeles[+i]; if (comp.liste.length < 6 && !comp.liste.some(q => q.nom === nom)) comp.liste.push({ nom, choix: c }); calculerComp(); } };
    $('#gr').onchange = e => { comp.g = e.target.value; calculerComp(); };
    for (const b of z.querySelectorAll('[data-rac]')) b.onclick = () => { const r = CMP.raccourcis[+b.dataset.rac]; comp.liste = r.liste.map(i => ({ nom: CMP.modeles[i][0], choix: CMP.modeles[i][1] })); comp.g = r.grandeur; comp.relatif = false; relancer(def, { ...CMP.heriter, ...r.choix }, memoire()); };
    z.querySelector('[data-a=fig]').onclick = () => { const nom = CMP.nomCourant; if (comp.liste.length < 6 && !comp.liste.some(q => q.nom === nom)) comp.liste.push({ nom, choix: Object.fromEntries(M.choix.map(c => [c.id, c.valeur])) }); calculerComp(); };
    z.querySelector('[data-a=large]').onclick = () => elargir(!document.body.classList.contains('large'));
    z.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { comp.relatif = b.dataset.r === '1'; calculerComp(); });
  }
  /* --- ondes dans l'échappement --- */
  $('#o6').hidden = !M.echappement; let onde = null, ctrlO = null;
  if (M.echappement) onde = ongletOndes($('#p6'), M.echappement, { p, fr, el, garde: garde.onde, signal: stop.signal, style: () => getComputedStyle(document.documentElement), redessiner: () => { signature = ''; } }); else $('#p6').innerHTML = '';
  let series = []; const modeles = new Map();
  function calculerComp() {
    if (!CMP || $('#p5').hidden) return; const N = 720, D = CMP.duree, Gr = CMP.grandeurs.find(g => g.id === comp.g), exclus = []; if (!Gr.couple) comp.relatif = false; const od = $('.ord'); od.hidden = !Gr.ordres; if (Gr.ordres) { od.innerHTML = ['', ...Gr.ordres].map(k => `<button data-o="${k}" aria-pressed="${String(comp.o ?? '') === String(k)}">${k ? 'Ordre ' + k : 'Tous'}</button>`).join(''); od.querySelectorAll('button').forEach(b => b.onclick = () => { comp.o = b.dataset.o; calculerComp(); }); } const cF = comp.g + (Gr.ordres ? comp.o ?? '' : '');
    const ligne = (nom, f, i) => { if (!f) { exclus.push(nom); return null; } const v = Array.from({ length: N }, (_, k) => f(D * k / N)), moy = v.reduce((a, b) => a + b, 0) / N; let c = 0, a = 0, b = 0; for (const x of v) { c += (x - moy) * D / N * Math.PI / 180; a = Math.max(a, c); b = Math.min(b, c); } return { nom, v, moy, max: Math.max(...v), min: Math.min(...v), dE: a - b, i }; };
    series = [ligne(CMP.nomCourant, CMP.fs[cF] && (t => CMP.fs[cF](t, p)), -1), ...comp.liste.map((q, i) => { const h = { ...CMP.heriter, ...q.choix }, k = JSON.stringify(h); if (!modeles.has(k)) modeles.set(k, def(G, h)); const m = modeles.get(k), P2 = Object.fromEntries((m.parametres ?? []).map(x => [x.id, (CMP.communs ?? []).includes(x.id) && p[x.id] != null ? p[x.id] : x.valeur])); return ligne(q.nom, m.comparaison.fs[cF] && (t => m.comparaison.fs[cF](t, P2)), i); })].filter(Boolean);
    series.forEach((s, j) => { const e = Math.max(1e-6, s.max - s.min) * .01, o = series.slice(0, j).find(q => q.v.every((v, k) => Math.abs(v - s.v[k]) < e)); s.idem = o?.nom; });
    $('.ech').hidden = !Gr.couple; $('.ech [data-r="0"]').textContent = 'En ' + Gr.unite; $('#gr-note').innerHTML = Gr.note + (exclus.length ? ` <b>Non défini pour : ${exclus.join(', ')}.</b>` : ''); const dc = Gr.couple ? 0 : 1, nul = v => Math.abs(v) < .5 / 10 ** dc ? 0 : v;
    const T = $('.cmp-tab'), trait = i => i < 0 ? '<svg width="26" height="8"><path d="M0 4H26" stroke="currentColor" stroke-width="3"/></svg>' : `<svg width="26" height="8"><path d="M0 4H26" stroke="${TEINTES[i % 6]}" stroke-width="2.5" stroke-dasharray="${TIRETS[i % 6].join(' ')}"/></svg>`;
    T.innerHTML = `<table class="mes cmp"><thead><tr><th>Moteur</th><th>Moyen</th><th>Max.</th><th>Min.</th><th>${Gr.couple ? 'ΔE (J)' : 'Crête à crête'}</th><th></th></tr></thead><tbody>${series.map(s => `<tr><td>${trait(s.i)} ${s.nom}${s.i < 0 ? ' <small>(affiché)</small>' : ''}${s.idem ? `<small class="idem">même courbe que « ${s.idem} »</small>` : ''}</td><td>${fr(nul(s.moy), dc)}</td><td>${fr(nul(s.max), dc)}</td><td>${fr(nul(s.min), dc)}</td><td>${Gr.couple ? fr(s.dE, 0) : fr(s.max - s.min, 1)}</td><td>${s.i < 0 ? '' : `<button data-x="${s.i}" aria-label="Retirer ${s.nom}">×</button>`}</td></tr>`).join('')}</tbody></table>`;
    T.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { comp.liste.splice(+b.dataset.x, 1); calculerComp(); });
    $$('#p5 [data-r]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.r === '1') === comp.relatif));
    $('#cmp').setAttribute('aria-label', series.map(s => `${s.nom} : moyen ${fr(s.moy, 0)}, maximum ${fr(s.max, 0)}, minimum ${fr(s.min, dc)} ${Gr.unite}`).join(' ; ')); signature = '';
  }
  function dessinerComp() {
    const cv = $('#cmp'); if (!cv || $('#p5').hidden || !series.length) return; const k = devicePixelRatio, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const x = cv.getContext('2d'), st = getComputedStyle(document.documentElement), D = CMP.duree, R = comp.relatif, val = s => s.v.map(v => R ? v / s.moy : v), all = series.map(val), M1 = Math.max(...all.flat()), m1 = Math.min(0, ...all.flat()), g = 42, X = t => g + (w - g - 8) * t / D, Y = v => 10 + (h - 34) * (M1 - v) / (M1 - m1);
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '11px system-ui'; x.lineWidth = 1; x.strokeStyle = st.getPropertyValue('--trait'); x.fillStyle = st.getPropertyValue('--doux'); x.textAlign = 'right';
    const u = 10 ** Math.floor(Math.log10((M1 - m1) / 4)), pas = [1, 2, 5, 10].map(q => q * u).find(q => (M1 - m1) / q <= 7); for (let v = Math.ceil(m1 / pas) * pas; v <= M1; v += pas) { x.lineWidth = Math.abs(v) < pas / 2 ? 1.6 : 1; x.beginPath(); x.moveTo(g, Y(v)); x.lineTo(w - 8, Y(v)); x.stroke(); x.fillText(fr(Math.abs(v) < pas / 2 ? 0 : v, pas < 1 ? 1 : 0), g - 5, Y(v) + 4); }
    x.textAlign = 'center'; for (let i = 0; i <= 4; i++) x.fillText(fr(D * i / 4, 0) + '°', Math.min(X(D * i / 4), w - 14), h - 6);
    x.lineJoin = 'round'; for (const [j, dessus] of [...[...series.keys()].reverse(), ...series.keys()].map((j, i) => [j, i >= series.length]).filter(([j, u]) => !u || series[j].idem)) { const s = series[j]; x.strokeStyle = s.i < 0 ? st.getPropertyValue('--encre') : TEINTES[s.i % 6]; x.lineWidth = s.i < 0 ? 2.8 : 1.9; x.setLineDash(dessus ? [9, 9] : s.i < 0 ? [] : TIRETS[s.i % 6]); x.beginPath(); all[j].forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](X(D * i / 720), Y(v))); x.stroke(); } x.setLineDash([]);
    const t = E.t % D; x.strokeStyle = st.getPropertyValue('--coupe'); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(t), 8); x.lineTo(X(t), h - 22); x.stroke();
  }

  /* --- largeur du panneau d'explications --- */
  const largeur = () => { signature = ''; setTimeout(() => vivant && viser(null), 60); };
  function elargir(b) { document.body.classList.toggle('large', b); for (const q of $$('[data-a=large]')) { q.setAttribute('aria-pressed', b); q.textContent = (b ? 'Réduire' : 'Agrandir') + (q.id ? ' le panneau' : ''); } if (innerWidth > 900) $('#outils details').open = !b; largeur(); }
  $('#agr').onclick = () => elargir(!document.body.classList.contains('large'));
  { const sep = $('#sep'), regler = l => { l = Math.round(Math.max(320, Math.min(innerWidth * .75, l))); document.body.classList.remove('large'); document.body.style.setProperty('--pan', l + 'px'); signature = ''; };
    const fini = () => { document.body.classList.remove('glisse'); sep.onpointermove = null; elargir(false); };
    sep.onpointerdown = e => { sep.setPointerCapture(e.pointerId); document.body.classList.add('glisse'); sep.onpointermove = m => regler(innerWidth - m.clientX); }; sep.onpointerup = sep.onpointercancel = () => sep.onpointermove && fini();
    sep.ondblclick = () => { document.body.style.removeProperty('--pan'); elargir(false); };
    sep.onkeydown = e => { const s = { ArrowLeft: 40, ArrowRight: -40 }[e.key]; if (s) { e.preventDefault(); regler($('aside').offsetWidth + s); largeur(); } }; }
  // séparateur horizontal : hauteur du panneau de configuration (au-dessus des onglets)
  { const s = $('#sep-h'), cfg = $('#config'), regler = h => { h = Math.round(Math.max(40, Math.min($('aside').clientHeight - 140, h))); document.body.style.setProperty('--cfg', h + 'px'); };
    const fini = () => { document.body.classList.remove('glisse-h'); s.onpointermove = null; };
    s.onpointerdown = e => { s.setPointerCapture(e.pointerId); document.body.classList.add('glisse-h'); const d = e.clientY - cfg.offsetHeight; s.onpointermove = m => regler(m.clientY - d); }; s.onpointerup = s.onpointercancel = fini;
    s.ondblclick = () => document.body.style.removeProperty('--cfg');
    s.onkeydown = e => { const k = { ArrowUp: -40, ArrowDown: 40 }[e.key]; if (k) { e.preventDefault(); regler(cfg.offsetHeight + k); } }; }
  if (document.body.classList.contains('large')) setTimeout(() => vivant && elargir(true));

  /* --- régime et ralenti --- */
  let horloge = 0; const REG = M.regime;
  const allure = () => REG ? 6 * p[REG.param] / E.ralenti * cyc.duree / cyc.max : E.vitesse;     // 6·n degrés par seconde, divisés par le ralenti
  if (REG) {
    E.ralenti ??= REG.ralenti; const q = M.parametres.find(x => x.id === REG.param); $('#vitesse').hidden = true; const z = $('#regime'); z.hidden = false;
    z.innerHTML = `<label>Régime <output></output><input type="range" id="rpm" min="${q.min}" max="${q.max}" step="${q.pas}" value="${q.valeur}"></label><label>Ralenti <select id="ral">${[1, 5, 10, 25, 50, 100, 200].map(v => `<option value="${v}" ${v === E.ralenti ? 'selected' : ''}>${v === 1 ? 'temps réel' : '÷ ' + v}</option>`).join('')}</select></label>`;
    // rappel du curseur de régime au-dessus des courbes (onglets « Calculs » et « Comparer »)
    const RL = [], rappel = avant => { const d = el('div', { class: 'par rpm' }, `<label>Régime (${q.unite})</label><output></output>`), i = el('input', { type: 'range', min: q.min, max: q.max, step: q.pas, value: q.valeur, 'aria-label': 'Régime, ' + q.unite }); i.oninput = () => maj(+i.value); d.append(i); avant.before(d); RL.push([i, d.querySelector('output')]); };
    if (M.courbes?.length) rappel($('#courbes')); if (CMP) rappel($('#p5 figure')); if (onde) rappel($('#p6 .curs'));
    const maj = v => { for (const [i, o] of RL) { if (+i.value !== v) i.value = v; o.textContent = fr(v, 0); } p[REG.param] = v; z.querySelector('output').textContent = fr(v, 0) + ' tr/min'; for (const i of [$('#rpm'), $('#q-' + q.id)]) if (i && +i.value !== v) i.value = v; const o = $('#q-' + q.id)?.closest('.par').querySelector('output'); if (o) o.textContent = fr(v, 0) + ' ' + q.unite; tracer(); };
    $('#rpm').oninput = e => maj(+e.target.value); $('#q-' + q.id).addEventListener('input', e => maj(+e.target.value)); $('#ral').onchange = e => E.ralenti = +e.target.value; setTimeout(() => vivant && maj(garde.regime ? Math.max(q.min, Math.min(q.max, garde.regime)) : q.valeur));
  }
  // paramètres repris dans la barre du bas (`barre: 'libellé'`) : ils pilotent le curseur de l'onglet « Calculs »
  for (const q of (M.parametres ?? []).filter(x => x.barre)) {
    const src = $('#q-' + q.id), z = $('#regime'); if (!src) continue;
    const l = el('label', {}, `${q.barre} <output></output>`), i = el('input', { type: 'range', min: q.min, max: q.max, step: q.pas, value: src.value, 'aria-label': q.nom }), maj = () => { i.value = src.value; l.querySelector('output').textContent = fr(+src.value, q.dec ?? 0) + (q.unite ? ' ' + q.unite : ''); };
    i.oninput = () => { src.value = i.value; src.dispatchEvent(new Event('input', { bubbles: true })); };
    src.addEventListener('input', maj); l.append(i); z.append(l); z.hidden = false; maj();
  }
  if (M.studio) { $('#rendu').hidden = $('#l-verre').hidden = false; $('#verre').oninput = e => E.verre = +e.target.value; $$('[data-rendu]').forEach(b => b.onclick = () => { const s = b.dataset.rendu === '1'; if (s === E.studio) return; E.studio = s; E.coupe = s ? M.studio.coupe ?? 'aucune' : coupeT; E.flux = !s; construire(); synchro(); }); }

  /* --- commandes --- */
  let surComp = null, cfgOuvert = garde.cfgOuvert ?? true;      // les menus se replient pour laisser la place aux courbes comparées
  function onglet(n) { if ((n === 5 && !CMP) || (n === 6 && !onde)) n = 1; for (let i = 1; i < 7; i++) { $('#o' + i).setAttribute('aria-selected', i === n); $('#o' + i).tabIndex = i === n ? 0 : -1; $('#p' + i).hidden = i !== n; } if (M.choix && (n > 4) !== surComp) { const z = $('#config'); if (n > 4) { cfgOuvert = z.open; z.open = false; } else if (surComp !== null) z.open = cfgOuvert; surComp = n > 4; } calculerComp(); onde?.calculer(); signature = ''; }
  $$('[role=tab]:not([hidden])').forEach((b, i, L) => { b.onclick = () => onglet(i + 1); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const j = (i + d + L.length) % L.length; onglet(j + 1); $('#o' + (j + 1)).focus(); } }; });
  const T = $('#t'); T.min = 0; T.max = cyc.max; T.step = cyc.max / 720;
  function aller(t) { E.t = ((t % cyc.max) + cyc.max) % cyc.max; T.value = E.t; }
  function jouer(b) { E.joue = b; $('#lecture').textContent = b ? 'Pause' : 'Animer'; }
  T.oninput = () => { jouer(false); E.t = Math.min(+T.value, cyc.max - 1e-6); };
  $('#lecture').onclick = () => jouer(!E.joue); $('#vit').onchange = e => E.vitesse = +e.target.value;
  $$('[data-coupe]').forEach(b => b.onclick = () => { E.coupe = b.dataset.coupe; synchro(); });
  $('#pos').oninput = e => E.pos = +e.target.value; $('#eclate').oninput = e => { E.eclate = +e.target.value; };
  $('#eclate').onchange = () => viser(null);
  for (const [i, k] of [['pleines', 'pleines'], ['rep', 'rep'], ['flux', 'flux'], ['real', 'realiste']]) $('#' + i).onchange = e => E[k] = e.target.checked;
  if (TR) { const b = $('[data-coupe=transv]'); b.hidden = false; $('[data-coupe=demi]').textContent = 'Longit.'; }
  function niveau(d) { if (E.detail === d) return; E.detail = d; E.choisie = null; construire(); }
  $('#niveaux').hidden = !M.niveaux; $$('[data-niv]').forEach(b => b.onclick = () => { niveau(b.dataset.niv === '1'); synchro(); });
  if (!M.flux?.length) $('#flux').parentElement.hidden = true;
  if (!M.cinematique) $('footer').hidden = true;
  $$('[data-vue]').forEach(b => b.onclick = () => viser(b.dataset.vue, M.zoom ?? 1));
  function synchro() { $$('[data-coupe]').forEach(b => b.setAttribute('aria-pressed', b.dataset.coupe === E.coupe)); $('#l-pos').hidden = E.coupe === 'aucune'; $('#pos').value = E.pos; $('#eclate').value = E.eclate; $('#pleines').checked = E.pleines; $('#rep').checked = E.rep; $('#real').checked = E.realiste; $('#flux').checked = E.flux; $$('[data-rendu]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.rendu === '1') === E.studio)); $('#l-verre').hidden = !E.studio; $('#verre').value = E.verre; boite.classList.toggle('studio', E.studio); $$('[data-niv]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.niv === '1') === E.detail)); pieces(); }
  $('#theme').onchange = e => { document.documentElement.dataset.theme = e.target.value; try { localStorage.setItem('meca-theme', e.target.value); } catch {} };
  try { const t = localStorage.getItem('meca-theme'); if (t) { document.documentElement.dataset.theme = t; $('#theme').value = t; } } catch {}
  const enreg = (b, n) => { const a = el('a', { href: URL.createObjectURL(b), download: n }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
  const nomF = M.titre.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '_');
  $('#png').onclick = () => { dessiner(0, true); R.domElement.toBlob(b => enreg(b, nomF + '.png')); };
  async function glb() {
    const g = new THREE.Group(); g.scale.setScalar(.001 * (M.echelle ?? 1));      // mm -> m, à la taille réelle
    for (const q of P) if (!q.fluide && q.groupe.visible) { const m = new THREE.Mesh(q.geo, new THREE.MeshStandardMaterial({ color: q.groupe.material.color, metalness: q.groupe.material.metalness, roughness: q.groupe.material.roughness })); m.name = q.nom; m.position.copy(q.groupe.position); m.quaternion.copy(q.groupe.quaternion); m.scale.copy(q.groupe.scale); g.add(m); }
    return new GLTFExporter().parseAsync(g, { binary: true });
  }
  $('#glb').onclick = async () => enreg(new Blob([await glb()], { type: 'model/gltf-binary' }), nomF + '.glb');
  $('#reperes').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) choisir(b.dataset.id); });
  $('#reperes').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) choisir(b.dataset.id); });

  // sélection dans la vue : la partie retirée par la coupe ne doit pas être sélectionnable
  if (R) {
    let bas = null; const ray = new THREE.Raycaster(), cv = R.domElement;
    cv.addEventListener('pointerdown', e => bas = [e.clientX, e.clientY]);
    cv.addEventListener('pointerup', e => {
      if (!bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 5) return; const r = cv.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
      const h = ray.intersectObjects(P.filter(q => !q.fluide && q.groupe.visible && !(E.isole && !dansIsole(q))).map(q => q.groupe)).find(h => { const c = h.object.material.clippingPlanes; return !c.length || c.some(k => k.distanceToPoint(h.point) >= 0); });
      choisir(h ? cleDe(P.find(q => q.id === h.object.userData.id)) : null);
    });
    addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); jouer(!E.joue); } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { jouer(false); aller(E.t + (e.key === 'ArrowRight' ? 1 : -1) * cyc.max / 144); } }, { signal: stop.signal });
    const dim = () => { const w = boite.clientWidth, h = boite.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.setViewOffset(w, h, -marge() / 2, 0, w, h); cam.updateProjectionMatrix(); };
    new ResizeObserver(dim).observe(boite); dim();
  }

  // Rendu à la demande : rien n'est recalculé tant que ni la vue, ni l'état ne changent
  function dessiner(dt, force) {
    const sg = JSON.stringify([E, [...E.masquees], p, cam.position.toArray(), O?.target.toArray(), boite.clientWidth, boite.clientHeight, document.documentElement.dataset.theme, matchMedia('(prefers-color-scheme: dark)').matches, p1.hidden, $('#p5').hidden, $('#p5').clientWidth, p3.hidden, p3.clientWidth, p1.clientWidth, version, devicePixelRatio]);
    if (!force && !anim && !E.joue && sg === signature) { if (O?.update()) signature = ''; return; }
    signature = sg;
    poser(); ecouler(E.joue ? dt * Math.min(3, allure()) : 0); if (E.joue) horloge += dt * Math.min(2, allure()); fx?.poser(E.t, p, R.domElement.height, E.studio && E.eclate < .02 && !E.isole, horloge);
    if (anim) { anim.k = Math.min(1, anim.k + dt / .7); const s = anim.k * anim.k * (3 - 2 * anim.k); cam.position.lerpVectors(anim.p0, anim.p1, s); O.target.lerpVectors(anim.c0, anim.c1, s); if (anim.k === 1) anim = null; }
    O?.update(); R?.render(S, cam); reperes();
    (M.mesures ?? []).forEach((m, i) => { const v = m.calc(E.t, p); $$('#p3 .mes td:last-child')[i].textContent = typeof v === 'string' ? v : fr(v, m.dec ?? 1) + ' ' + (m.unite ?? ''); });
    (M.phases ?? []).forEach((f, i) => $$('.phase')[i].classList.toggle('active', E.t >= f.de && E.t < f.a));
    const ph = M.phases?.find(f => E.t >= f.de && E.t < f.a); $('#lect-t').textContent = fr(E.t, 0) + ' ' + cyc.unite; T.setAttribute('aria-valuetext', fr(E.t, 0) + cyc.unite + (ph ? ', ' + ph.nom : '')); dessinerCourbes();
  }
  // Machine trop lente : on allège les ombres, puis la définition (le choix reste modifiable)
  let lent = 0, palier = 0;
  function surveiller(dt) {
    if (navigator.webdriver || !E.joue || palier > 1) return;
    lent = dt > .055 ? lent + 1 : Math.max(0, lent - 1);
    if (lent > 45) { lent = 0; palier++; if (palier === 1) { E.realiste = false; synchro(); } else R.setPixelRatio(1); }
  }
  let av = 0; function boucle(ms) { if (!vivant) return; const dt = Math.min(.5, (ms - av) / 1e3 || 0); av = ms; surveiller(Math.min(.1, dt)); if (E.joue) aller(E.t + dt * cyc.max / cyc.duree * allure()); dessiner(dt); requestAnimationFrame(boucle); }

  if (boite.clientWidth <= 760) $('#outils details').open = false;
  $('#theme').value = document.documentElement.dataset.theme || 'systeme';
  construire(); tracer(); jouer(E.joue); $('#vit').value = String(E.vitesse).replace(/^0/, ''); onglet(garde.onglet ?? 1); visite(-1); synchro(); aller(E.t); viser((E.studio && M.studio.vue) || (M.vue ?? 'iso'), M.zoom ?? 1, false); requestAnimationFrame(boucle);

  /* --- contrôles automatiques (utilisés par scripts/verifier.py) --- */
  function collisions(nPos = 12, tol = .25, nPts = 260) {
    let g = 12345; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
    const sol = P.filter(q => !q.fluide), memoC = E.coupe, memo = E.t, out = {}, autorise = new Set((M.contacts ?? []).map(c => [c[0], c[1]].sort().join('|')));
    const dt = sol.map(q => {
      const ps = q.geo.attributes.position, n = ps.count / 3, cum = []; let s = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const tri = i => { a.fromBufferAttribute(ps, 3 * i); b.fromBufferAttribute(ps, 3 * i + 1); c.fromBufferAttribute(ps, 3 * i + 2); };
      for (let i = 0; i < n; i++) { tri(i); s += b.clone().sub(a).cross(c.clone().sub(a)).length(); cum.push(s); }
      const pts = Array.from({ length: nPts }, () => { const u = al() * s; let l = 0, h = n - 1; while (l < h) { const m = l + h >> 1; cum[m] < u ? l = m + 1 : h = m; } tri(l); let x = al(), y = al(); if (x + y > 1) { x = 1 - x; y = 1 - y; } return a.clone().addScaledVector(b.clone().sub(a), x).addScaledVector(c.clone().sub(a), y); });
      return { q, pts, bvh: q.parts.map(h => new MeshBVH(h)) };
    });
    const dirs = [[.5773, .5911, .5633], [-.31, .823, .476]].map(v => new THREE.Vector3(...v).normalize()), ray = new THREE.Ray();
    const dedans = (d, v) => d.bvh.some(b => { ray.origin.copy(v); return dirs.every(q => { ray.direction.copy(q); return b.raycast(ray, THREE.DoubleSide).length % 2 === 1; }) && b.closestPointToPoint(v).distance > tol; });
    E.coupe = 'aucune';
    for (let k = 0; k < nPos; k++) {
      E.t = cyc.max * k / nPos; poser(0); const bx = dt.map(d => new THREE.Box3().setFromObject(d.q.groupe)), inv = dt.map(d => d.q.groupe.matrixWorld.clone().invert());
      for (let i = 0; i < dt.length; i++) for (let j = 0; j < dt.length; j++) {
        if (i === j || !bx[i].intersectsBox(bx[j])) continue; const c = [dt[i].q.id, dt[j].q.id].sort().join('|'); if (autorise.has(c) || autorise.has([cleDe(dt[i].q), cleDe(dt[j].q)].sort().join('|'))) continue;
        for (const v of dt[i].pts) { const w = v.clone().applyMatrix4(dt[i].q.groupe.matrixWorld); if (!bx[j].containsPoint(w)) continue; if (dedans(dt[j], w.applyMatrix4(inv[j]))) { (out[c] ??= { points: 0, positions: new Set() }).points++; out[c].positions.add(Math.round(E.t)); } }
      }
    }
    E.t = memo; E.coupe = memoC; poser(); return Object.entries(out).map(([c, v]) => ({ pieces: c, points: v.points, positions: [...v.positions] }));
  }
  arreter = () => { vivant = false; stop.abort(); if (R) { for (const q of P) { q.geo.dispose(); q.groupe.material.dispose(); } envT?.dispose(); envS?.dispose(); fx?.detruire(); R.dispose(); R.forceContextLoss(); } };
  window.meca = {
    relancer: c => relancer(def, c, {}), dansIsole,
    get onde() { return onde; }, E, P, p, M, G, aller, jouer, synchro, visite, viser: (v, z, c) => viser(v, z, false, c), glb, collisions, onglet, choisir, rendre: () => dessiner(0, true), niveau: d => { niveau(d); synchro(); },
    fixer(o) { Object.assign(E, o); synchro(); poser(); }, reconstruire(o) { Object.assign(p, o); construire(); tracer(); },
    volumes: () => P.flatMap(q => q.parts.map((g, i) => { const v = volumeSigne(g); return { id: q.id, i, volume: v.volume, defaut: v.defaut, ouvertes: g.userData.booleen || q.forme ? 0 : aretesOuvertes(g) }; })),
    verifs: () => (M.verifs ?? []).map(v => { let r; try { r = v.test(p); } catch (e) { r = 'exception : ' + e.message; } return { nom: v.nom, ok: r === true || r?.ok === true, detail: r?.detail ?? (r === true ? '' : String(r)) }; }).concat(M.echappement ? [ctrlO ??= controler(M.echappement)] : []),
  };
}
let arreter = null, page = null;
const ZONES = ['header', '#scene', 'aside', 'footer'];
function relancer(def, choix, garde) {
  arreter?.(); arreter = null; ZONES.forEach((z, i) => $(z).outerHTML = page[i]); lancer(def, choix, garde);
}
function lancer(def, choix, garde) { try { demarrer(def, choix, garde); } catch (e) { console.error(e); $('#scene').append(el('div', { id: 'erreur' }, 'Erreur de construction : ' + e.message)); } }
window.definirMecanisme = d => { page = ZONES.map(z => $(z).outerHTML); lancer(d); };
