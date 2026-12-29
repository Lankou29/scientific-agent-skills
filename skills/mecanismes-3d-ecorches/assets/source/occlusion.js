// Occlusion ambiante écran (SSAO) pour le rendu Studio : assombrit les recoins entre pièces, sous le bloc,
// dans les raccords. Trois étapes : scène et profondeur, occlusion brute à demi-résolution, lissage puis application.
// Hors Studio, le noyau appelle directement le renderer : ce module n'est pas utilisé.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// Calcul brut : pour chaque pixel, fraction de voisins situés au-dessus de la surface. Sortie dans le canal rouge.
const FS_AO = `
uniform sampler2D tProf;
uniform mat4 projInv;
uniform mat4 proj;
uniform vec2 taille;
uniform float rayon;
uniform float force;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec3 vuePos(vec2 uv) {
  float d = texture2D(tProf, uv).x;
  vec4 v = projInv * vec4(uv * 2. - 1., d * 2. - 1., 1.);
  return v.xyz / v.w;
}

void main() {
  float d = texture2D(tProf, vUv).x;
  float occ = 0.;
  if (d < 1.) {
    vec3 P = vuePos(vUv);
    // normale reconstruite à partir des voisins en profondeur, orientée vers la caméra
    vec3 Px = vuePos(vUv + vec2(1. / taille.x, 0.)) - P;
    vec3 Py = vuePos(vUv + vec2(0., 1. / taille.y)) - P;
    vec3 N = normalize(cross(Px, Py));
    if (N.z < 0.) N = -N;
    // rayon écran : le rayon monde se projette d'autant plus que la surface est proche
    float rEcran = rayon * proj[1][1] * .5 / max(-P.z, 1e-3);
    float rot = hash(gl_FragCoord.xy) * 6.2831853;
    const int N_ECH = 16;
    for (int i = 0; i < N_ECH; i++) {
      float fi = float(i);
      float a = fi * 2.3999632 + rot;                 // spirale de Vogel, tournée par pixel
      float r = sqrt((fi + .5) / float(N_ECH));
      vec2 dec = vec2(cos(a), sin(a)) * r * rEcran * vec2(taille.y / taille.x, 1.);
      vec3 S = vuePos(vUv + dec);
      vec3 v = S - P;
      float dist = length(v);
      // un point situé au-dessus de la surface (côté normale) et proche bouche la lumière
      float haut = smoothstep(.15 * rayon, .6 * rayon, dot(N, v));
      float proche = 1. - smoothstep(.5 * rayon, rayon, dist);
      occ += haut * proche;
    }
    occ = clamp(occ / float(N_ECH) * force, 0., 1.);
  }
  gl_FragColor = vec4(1. - occ, 0., 0., 1.);
}
`;

// Lissage 5 × 5 de l'occlusion brute, puis application à la couleur (le bruit par pixel disparaît).
const FS_COMPOSE = `
uniform sampler2D tColor;
uniform sampler2D tAO;
uniform vec2 taille;
varying vec2 vUv;
void main() {
  float a = 0.;
  for (int y = -3; y <= 3; y++)
    for (int x = -3; x <= 3; x++)
      a += texture2D(tAO, vUv + vec2(float(x), float(y)) * 1.5 / taille).r;
  a /= 49.;
  vec4 c = texture2D(tColor, vUv);
  gl_FragColor = vec4(c.rgb * a, c.a);
}
`;

class PasAO extends Pass {
  constructor(camera, rayon, force) {
    super();
    this.needsSwap = false;                               // la couleur reste dans readBuffer pour la composition
    this.camera = camera;
    this.materiau = new THREE.ShaderMaterial({
      uniforms: {
        tProf: { value: null }, projInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() },
        taille: { value: new THREE.Vector2(1, 1) }, rayon: { value: rayon }, force: { value: force },
      },
      vertexShader: VS, fragmentShader: FS_AO,
    });
    this.quad = new FullScreenQuad(this.materiau);
    this.cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  }
  setSize(w, h) { this.cible.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.materiau.uniforms;
    u.tProf.value = readBuffer.depthTexture;
    u.projInv.value.copy(this.camera.projectionMatrixInverse);
    u.proj.value.copy(this.camera.projectionMatrix);
    u.taille.value.set(readBuffer.width, readBuffer.height);
    renderer.setRenderTarget(this.cible);
    this.quad.render(renderer);
    renderer.setRenderTarget(null);
  }
  dispose() { this.materiau.dispose(); this.quad.dispose(); this.cible.dispose(); }
}

class PasComposition extends Pass {
  constructor(pasAO) {
    super();
    this.pasAO = pasAO;
    this.materiau = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, tAO: { value: null }, taille: { value: new THREE.Vector2(1, 1) } },
      vertexShader: VS, fragmentShader: FS_COMPOSE,
    });
    this.quad = new FullScreenQuad(this.materiau);
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.materiau.uniforms;
    u.tColor.value = readBuffer.texture;
    u.tAO.value = this.pasAO.cible.texture;
    u.taille.value.set(readBuffer.width, readBuffer.height);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.materiau.dispose(); this.quad.dispose(); }
}

export class Occlusion {
  // rayon : portée de l'occlusion, en mm (unités de la géométrie) ; force : intensité entre 0 et 1.
  constructor(renderer, { rayon = 30, force = 1 } = {}) {
    this.R = renderer; this.rayon = rayon; this.force = force; this.composeur = null; this.cle = '';
  }
  // Le composeur est recréé à chaque changement de taille ou de ratio : les cibles naissent à la bonne taille.
  _creer(w, h, pr) {
    // Sans MSAA : la profondeur d'une cible multi-échantillonnée n'est pas lisible (mesuré : occlusion nulle).
    // Les contours sont lissés après le tone mapping, par SMAA.
    const cible = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 0 });
    cible.depthTexture = new THREE.DepthTexture(w * pr, h * pr);
    this.composeur?.dispose();
    this.composeur = new EffectComposer(this.R, cible);
    this.composeur.setPixelRatio(pr);
    this.composeur.setSize(w, h);
    this.passeScene = new RenderPass(this.scene, this.camera);
    this.passeAO = new PasAO(this.camera, this.rayon, this.force);
    this.passeAO.setSize(Math.round(w * pr / 2), Math.round(h * pr / 2));
    this.passeComp = new PasComposition(this.passeAO);
    this.passeSortie = new OutputPass();
    this.passeSMAA = new SMAAPass();
    this.composeur.addPass(this.passeScene); this.composeur.addPass(this.passeAO); this.composeur.addPass(this.passeComp);
    this.composeur.addPass(this.passeSortie); this.composeur.addPass(this.passeSMAA);
  }
  // Rend la scène avec occlusion ambiante. À appeler à la place de renderer.render(scene, camera).
  rendre(scene, camera) {
    this.scene = scene; this.camera = camera;
    const taille = this.R.getSize(new THREE.Vector2()), w = taille.x, h = taille.y, pr = this.R.getPixelRatio(), cle = `${w}x${h}@${pr}`;
    if (!this.composeur || this.cle !== cle) { this.cle = cle; this._creer(w, h, pr); }
    this.passeScene.scene = scene; this.passeScene.camera = camera; this.passeAO.camera = camera;
    this.composeur.render();
  }
}
