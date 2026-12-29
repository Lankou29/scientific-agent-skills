// Occlusion ambiante écran (SSAO) pour le rendu Studio : assombrit les recoins entre pièces.
// La scène est dessinée directement à l'écran (stencil des faces de coupe, antialiasing et tone mapping inchangés),
// puis l'occlusion est multipliée par-dessus. La profondeur vient d'un second rendu dans une cible à part.
// Ne pas faire passer la couleur par une cible intermédiaire : les transparences et les coupes changent.
import * as THREE from 'three';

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
    // rotation sur un motif régulier 4 × 4, que le lissage 4 × 4 efface exactement
    vec2 m = mod(floor(gl_FragCoord.xy), 4.);
    float rot = (m.x * 4. + m.y) / 16. * 6.2831853;
    const int N_ECH = 16;
    for (int i = 0; i < N_ECH; i++) {
      float fi = float(i);
      float a = fi * 2.3999632 + rot;                 // spirale de Vogel
      float r = sqrt((fi + .5) / float(N_ECH));
      vec2 dec = vec2(cos(a), sin(a)) * r * rEcran * vec2(taille.y / taille.x, 1.);
      vec3 v = vuePos(vUv + dec) - P;
      // un voisin proche et haut sur l'horizon (cosinus avec la normale) bouche la lumière ;
      // le seuil 0,12 évite l'auto-occlusion des surfaces planes ou peu courbes
      float dist = max(length(v), 1e-4);
      float haut = max(dot(N, v) / dist - .12, 0.);
      float proche = 1. - smoothstep(.5 * rayon, rayon, dist);
      occ += haut * proche;
    }
    occ = clamp(occ / float(N_ECH) * force, 0., 1.);
  }
  gl_FragColor = vec4(1. - occ, 0., 0., 1.);
}
`;

// Lissage 4 × 4 puis facteur multiplicatif. L'écran est déjà encodé sRGB : puissance 1/2,2 pour
// assombrir comme le ferait une multiplication en lumière linéaire.
const FS_APPLIQUER = `
uniform sampler2D tAO;
uniform vec2 pas;
varying vec2 vUv;
void main() {
  float a = 0.;
  for (int y = -2; y < 2; y++)
    for (int x = -2; x < 2; x++)
      a += texture2D(tAO, vUv + (vec2(float(x), float(y)) + .5) * pas).r;
  gl_FragColor = vec4(vec3(pow(a / 16., 1. / 2.2)), 1.);
}
`;

export class Occlusion {
  // rayon : portée de l'occlusion, en mm (unités de la géométrie) ; force : gain appliqué à la fraction occultée.
  constructor(renderer, { rayon = 20, force = 4 } = {}) {
    this.R = renderer; this.cle = ''; this.prof = null; this.ao = null;
    this.calcul = new THREE.ShaderMaterial({
      uniforms: {
        tProf: { value: null }, projInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() },
        taille: { value: new THREE.Vector2(1, 1) }, rayon: { value: rayon }, force: { value: force },
      },
      vertexShader: VS, fragmentShader: FS_AO, depthTest: false, depthWrite: false,
    });
    // résultat = écran × facteur ; l'alpha du canvas est conservé
    this.appliquer = new THREE.ShaderMaterial({
      uniforms: { tAO: { value: null }, pas: { value: new THREE.Vector2() } },
      vertexShader: VS, fragmentShader: FS_APPLIQUER, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.calcul);
    this.quad.frustumCulled = false;
    this.camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // Cibles recréées à chaque changement de taille du canvas.
  _creer(w, h) {
    this.prof?.dispose(); this.ao?.dispose();
    this.prof = new THREE.WebGLRenderTarget(w, h, { stencilBuffer: true });
    this.prof.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type);
    this.prof.depthTexture.format = THREE.DepthStencilFormat;
    this.ao = new THREE.WebGLRenderTarget(Math.max(1, w >> 1), Math.max(1, h >> 1), { depthBuffer: false });
  }
  _passe(materiau, cible) {
    this.quad.material = materiau;
    this.R.setRenderTarget(cible);
    this.R.render(this.quad, this.camQuad);
  }
  // Rend la scène avec occlusion ambiante. À appeler à la place de renderer.render(scene, camera).
  rendre(scene, camera) {
    const R = this.R, t = R.getDrawingBufferSize(new THREE.Vector2()), cle = `${t.x}x${t.y}`;
    if (cle !== this.cle) { this.cle = cle; this._creer(t.x, t.y); }
    // 1. profondeur (mêmes matériaux, donc mêmes coupes)
    R.setRenderTarget(this.prof);
    R.render(scene, camera);
    // 2. occlusion brute, à demi-résolution
    const u = this.calcul.uniforms;
    u.tProf.value = this.prof.depthTexture;
    u.projInv.value.copy(camera.projectionMatrixInverse);
    u.proj.value.copy(camera.projectionMatrix);
    u.taille.value.copy(t);
    this._passe(this.calcul, this.ao);
    // 3. image normale à l'écran, sans recalculer les ombres
    const ombres = R.shadowMap.autoUpdate, effacer = R.autoClear;
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(null);
    R.render(scene, camera);
    // 4. multiplication par l'occlusion lissée
    this.appliquer.uniforms.tAO.value = this.ao.texture;
    this.appliquer.uniforms.pas.value.set(1 / this.ao.width, 1 / this.ao.height);
    R.autoClear = false;
    this._passe(this.appliquer, null);
    R.autoClear = effacer; R.shadowMap.autoUpdate = ombres;
  }
}
