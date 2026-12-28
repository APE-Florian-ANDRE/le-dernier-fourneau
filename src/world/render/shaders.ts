/** Passes plein écran : occlusion ambiante, flou, lueur, image finale. */
export const QUAD_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** Position vue d’un point de l’image. La passe est en demi-résolution : le centre de ses pixels tombe pile entre quatre texels de profondeur, et l’arrondi prenait l’un ou l’autre
 *  par bandes entières. On place donc le point au centre du texel réellement lu, sinon les surfaces planes se couvrent de rectangles sombres. */
const DEPTH = `uniform sampler2D tDepth; uniform vec2 uNF; uniform vec4 uProj;
vec3 viewPos(vec2 uv){ vec2 size = vec2(textureSize(tDepth, 0)), t = floor(uv * size + .01);
  float d = texelFetch(tDepth, ivec2(clamp(t, vec2(0.), size - 1.)), 0).x, z = (uNF.x * uNF.y) / ((uNF.y - uNF.x) * d - uNF.y); return vec3(((t + .5) / size * 2. - 1. + uProj.zw) * uProj.xy * -z, z); }`;

/** Occlusion par horizons, normales reconstruites depuis la profondeur. r = occlusion, g = profondeur pour le flou. */
export const AO_F = `varying vec2 vUv; uniform vec2 uTexel; uniform float uRadius, uScale; ${DEPTH}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec3 p = viewPos(vUv); float dist = -p.z;
  if (dist < .9 || dist > 70.) { gl_FragColor = vec4(1., dist / 100., 0., 1.); return; }
  vec3 l = viewPos(vUv - vec2(uTexel.x, 0.)), r = viewPos(vUv + vec2(uTexel.x, 0.)), b = viewPos(vUv - vec2(0., uTexel.y)), t = viewPos(vUv + vec2(0., uTexel.y));
  vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p;
  vec3 n = normalize(cross(dx, dy)), v = normalize(-p);
  float rad = clamp(uRadius * uScale / dist, uTexel.y * 5., .16), jit = ign(gl_FragCoord.xy), jit2 = ign(gl_FragCoord.yx + 17.);
  float vis = 0.;
  for (int s = 0; s < SLICES; s++) {
    float phi = (float(s) + jit) * 3.14159265 / float(SLICES); vec2 dir = vec2(cos(phi), sin(phi)); vec3 dv = vec3(dir, 0.);
    vec3 ortho = dv - dot(dv, v) * v, axis = normalize(cross(dv, v)), pn = n - axis * dot(n, axis); float pl = length(pn) + 1e-5;
    vec3 slide = (axis - n * dot(n, axis)) / max(.05, 1. - dot(n, axis) * dot(n, axis));
    float gam = sign(dot(ortho, pn)) * acos(clamp(dot(pn, v) / pl, -1., 1.));
    float h0 = -1., h1 = -1.; vec2 off = dir * vec2(uTexel.x / uTexel.y, 1.) * rad;
    for (int i = 0; i < STEPS; i++) {
      float k = (float(i) + .35 + jit2 * .65) / float(STEPS); k = max(k * k, uTexel.y * 1.2 / rad);
      // L’arrondi au texel écarte le point de la coupe : on l’y ramène en glissant le long de la surface, sinon un sol plat vu de loin s’ombre lui-même.
      vec3 a = viewPos(vUv + off * k) - p, c = viewPos(vUv - off * k) - p; a -= slide * dot(a, axis); c -= slide * dot(c, axis); float la = length(a), lc = length(c);
      h0 = max(h0, mix(-1., dot(a / la, v), clamp(1.6 - la / uRadius, 0., 1.))); h1 = max(h1, mix(-1., dot(c / lc, v), clamp(1.6 - lc / uRadius, 0., 1.)));
    }
    float a1 = gam + min(acos(clamp(h0, -1., 1.)) - gam, 1.5708), a0 = gam + max(-acos(clamp(h1, -1., 1.)) - gam, -1.5708);
    vis += pl * .25 * ((-cos(2. * a0 - gam) + cos(gam) + 2. * a0 * sin(gam)) + (-cos(2. * a1 - gam) + cos(gam) + 2. * a1 * sin(gam)));
  }
  vis = clamp(vis / float(SLICES), 0., 1.); vis = mix(vis, 1., smoothstep(45., 70., dist));
  gl_FragColor = vec4(vis, dist / 100., 0., 1.);
}`;
export const AO_BLUR_F = `varying vec2 vUv; uniform sampler2D tAo; uniform vec2 uDir;
void main(){ vec2 c = texture2D(tAo, vUv).rg; float s = c.r, w = 1.;
  for (int i = 1; i <= 3; i++) for (int k = -1; k <= 1; k += 2) { vec2 t = texture2D(tAo, vUv + uDir * float(i * k)).rg; float e = exp(-float(i * i) * .16) * max(0., 1. - abs(t.g - c.g) * 45. / (c.g * 4. + .06)); s += t.r * e; w += e; }
  gl_FragColor = vec4(s / w, c.g, 0., 1.); }`;

export const BRIGHT_F = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
vec3 g(vec2 o){ vec3 c = min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.85, 1.9, l) / (1. + l * .12); }
void main(){ vec3 c = g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.)); gl_FragColor = vec4(c * .25, 1.); }`;
export const DOWN_F = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
vec3 s(float x, float y){ return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main(){ vec3 c = s(0.,0.) * .125 + (s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.)) * .125 + (s(-2.,-2.) + s(2.,-2.) + s(-2.,2.) + s(2.,2.)) * .03125 + (s(0.,-2.) + s(-2.,0.) + s(2.,0.) + s(0.,2.)) * .0625; gl_FragColor = vec4(c, 1.); }`;
export const UP_F = `varying vec2 vUv; uniform sampler2D tMap, tPrev; uniform vec2 uTexel; uniform float uMix;
vec3 s(float x, float y){ return texture2D(tPrev, vUv + vec2(x, y) * uTexel).rgb; }
void main(){ vec3 u = (s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.)) + 2. * (s(0.,-1.) + s(-1.,0.) + s(1.,0.) + s(0.,1.)) + 4. * s(0.,0.); gl_FragColor = vec4(texture2D(tMap, vUv).rgb + u / 16. * uMix, 1.); }`;

/** Image finale : occlusion, lueur, courbe ACES, ombres relevées, étalonnage, vignette, grain anti-bandes. */
export const FINAL_F = `varying vec2 vUv; uniform sampler2D tMap, tAo, tBloom; uniform vec2 uTexel; uniform float uExposure, uBloom, uTime, uLift, uVignette;
vec3 aces(vec3 c){
  c = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * c;
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
vec3 load(vec2 uv){
  vec3 c = texture2D(tMap, uv).rgb;
  #ifdef USE_AO
    float a = texture2D(tAo, uv).r, l = max(c.r, max(c.g, c.b));
    a = mix(a, 1., smoothstep(.7, 1.8, l)); c *= mix(vec3(a), vec3(1.), .08 + c * .25);
  #endif
  c += texture2D(tBloom, uv).rgb * uBloom;
  return aces(c * uExposure / .6); }
vec3 grade(vec3 c){
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float l = dot(c, vec3(.2126, .7152, .0722));
  // Les noirs restent lisibles : on relève seulement le bas de la courbe, vers un bleu froid.
  c += uLift * vec3(.8, .95, 1.25) * pow(1. - clamp(l, 0., 1.), 5.);
  c = mix(vec3(l), c, 1.06); c += vec3(.012, .002, -.012) * smoothstep(.35, .9, l) + vec3(-.006, .0, .01) * smoothstep(.4, .0, l);
  return c; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  #ifdef FXAA
    vec3 m = load(vUv), a = load(vUv + vec2(-1.,-1.) * uTexel), b = load(vUv + vec2(1.,-1.) * uTexel), c1 = load(vUv + vec2(-1.,1.) * uTexel), d = load(vUv + uTexel);
    vec3 L = vec3(.299,.587,.114); float lm = dot(sqrt(m),L), la = dot(sqrt(a),L), lb = dot(sqrt(b),L), lc = dot(sqrt(c1),L), ld = dot(sqrt(d),L);
    float lo = min(lm, min(min(la,lb),min(lc,ld))), hi = max(lm, max(max(la,lb),max(lc,ld))); vec3 col = m;
    if (hi - lo > .055) { vec2 dir = vec2(-((la + lb) - (lc + ld)), (la + lc) - (lb + ld)); float red = max((la + lb + lc + ld) * .03125, .0078);
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -6., 6.) * uTexel;
      vec3 A = .5 * (load(vUv - dir * .1667) + load(vUv + dir * .1667)), B = A * .5 + .25 * (load(vUv - dir * .5) + load(vUv + dir * .5)); float lB = dot(sqrt(B),L); col = (lB < lo || lB > hi) ? A : B; }
  #else
    vec3 col = load(vUv);
  #endif
  vec3 c = grade(col); vec2 q = vUv - .5; c *= 1. - uVignette * smoothstep(.12, .62, dot(q, q) * 1.35);
  c += (ign(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .012;
  gl_FragColor = vec4(c, 1.); }`;
