/** Particules sans état : tout le mouvement est calculé dans le sommet à partir de l'instant de naissance.
 * Mélange prémultiplié : un seul appel de dessin pour la matière opaque et la lumière additive. */
export const MODE = { sprite: 0, streak: 1, ground: 2, segment: 3, column: 4, flame: 5 } as const;

export const PARTICLE_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <lights_pars_begin>
attribute vec2 aCorner;
attribute vec4 a0; // position, naissance
attribute vec4 a1; // vitesse, durée
attribute vec4 a2; // couleur, opacité
attribute vec4 a3; // taille début, taille fin, traînée, gravité
attribute vec4 a4; // mode, tuile, rotation ou étirement, additif
uniform float uTime;
varying vec2 vQuad;
varying vec4 vCol;
varying vec4 vInfo; // mode, tuile, âge 0-1, additif
varying float vSeed;

vec3 lightAt(vec3 viewPos) {
  vec3 irr = ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
    for (int i = 0; i < NUM_HEMI_LIGHTS; i++) irr += mix(hemisphereLights[i].groundColor, hemisphereLights[i].skyColor, 0.65);
  #endif
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) irr += directionalLights[i].color * 0.45;
  #endif
  IncidentLight l;
  #if NUM_POINT_LIGHTS > 0
    for (int i = 0; i < NUM_POINT_LIGHTS; i++) { getPointLightInfo(pointLights[i], viewPos, l); irr += l.color * 0.5; }
  #endif
  #if NUM_SPOT_LIGHTS > 0
    for (int i = 0; i < NUM_SPOT_LIGHTS; i++) { getSpotLightInfo(spotLights[i], viewPos, l); irr += l.color * 0.5; }
  #endif
  return clamp(irr, vec3(0.32), vec3(6.0)) * RECIPROCAL_PI;
}

void main() {
  float t = uTime - a0.w, life = a1.w;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vQuad = vec2(0.0); vCol = vec4(0.0); vInfo = vec4(0.0); vSeed = 0.0;
  #ifdef USE_FOG
    vFogDepth = 0.0;
  #endif
  if (t < 0.0 || t >= life) return;
  float k = t / life, mode = a4.x, add = a4.w;
  float seed = fract(sin(dot(a0.xzw, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float drag = max(a3.z, 0.05), e = exp(-drag * t);
  vec3 vt = vec3(0.0, -a3.w / drag, 0.0);
  vec3 pos = a0.xyz, vel = a1.xyz;
  if (mode != 3.0) {
    pos += (a1.xyz - vt) * ((1.0 - e) / drag) + vt * t;
    vel = (a1.xyz - vt) * e + vt;
  }
  float ik = 1.0 - k, size = mix(a3.x, a3.y, 1.0 - ik * ik);
  vec2 c = aCorner;
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float nearFade = 1.0;
  vec3 light = add > 0.001 ? vec3(1.0) : lightAt(mv.xyz);
  if (mode == 1.0) {
    vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
    vec2 ax = vv.xy - mv.xy / min(mv.z, -0.05) * vv.z;
    float l = length(ax);
    ax = l > 0.0001 ? ax / l : vec2(0.0, 1.0);
    float len = size + min(l * a4.z, size * 16.0);
    mv.xy += ax * c.x * len + vec2(-ax.y, ax.x) * c.y * size;
  } else if (mode == 2.0) {
    float an = seed * 6.2831 + a4.z * t, cs = cos(an), sn = sin(an);
    mv = viewMatrix * vec4(pos + vec3(c.x * cs - c.y * sn, 0.0, c.x * sn + c.y * cs) * size, 1.0);
  } else if (mode == 3.0) {
    vec3 b = (viewMatrix * vec4(a0.xyz + a1.xyz, 1.0)).xyz;
    vec3 p = mix(mv.xyz, b, c.x + 0.5), n = cross(b - mv.xyz, p);
    float ln = length(n);
    mv.xyz = p + (ln > 0.00001 ? n / ln : vec3(0.0, 1.0, 0.0)) * c.y * size;
  } else if (mode == 4.0) {
    vec3 toCam = cameraPosition - pos;
    vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(0.0001, 0.0, 0.0));
    mv = viewMatrix * vec4(pos + right * c.x * a3.x + vec3(0.0, (c.y + 0.5) * a3.y, 0.0), 1.0);
  } else {
    float an = mode == 5.0 ? sin(t * 9.0 + seed * 6.28) * 0.22 + (seed - 0.5) * 0.4 : seed * 6.2831 + a4.z * t;
    float cs = cos(an), sn = sin(an);
    vec2 q = mode == 5.0 ? vec2(c.x * 0.8 * (seed > 0.5 ? 1.0 : -1.0), c.y * 1.45 + 0.35) : c;
    mv.xy += vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs) * size;
  }
  if (mode < 2.0 || mode == 5.0) nearFade = smoothstep(0.1, 0.16 + size * 0.9, -mv.z);
  float env;
  if (mode == 1.0 && a4.y > 1.5) env = add > 0.001 ? 1.0 - k * k * k : 1.0 - smoothstep(0.94, 1.0, k);
  else if (mode == 3.0) env = ik * ik;
  else if (mode == 2.0 && a4.y > 8.5) env = smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.82, 1.0, k));
  else env = smoothstep(0.0, 0.06, k) * pow(ik, 1.25);
  vCol = vec4(a2.rgb * light, a2.a * env * nearFade);
  if (add > 0.001 && mode == 1.0) vCol.rgb *= mix(vec3(1.0), vec3(0.9, 0.32, 0.1), k);
  vQuad = c; vInfo = vec4(mode, a4.y, k, add); vSeed = seed;
  gl_Position = projectionMatrix * mv;
  #ifdef USE_FOG
    vFogDepth = -mv.z;
  #endif
}`;

export const PARTICLE_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uAtlas;
uniform float uTime;
varying vec2 vQuad;
varying vec4 vCol;
varying vec4 vInfo;
varying float vSeed;

void main() {
  int mode = int(vInfo.x + 0.5), tile = int(vInfo.y + 0.5);
  float k = vInfo.z, add = vInfo.w;
  int cell = tile > 7 ? 0 : tile;
  vec2 uv = clamp(vQuad + 0.5, 0.01, 0.99);
  if (tile == 9) uv = fract(uv * 1.7 + vec2(uTime * 0.03, vSeed)) * 0.7 + 0.15;
  vec4 tx = texture2D(uAtlas, (vec2(float(cell % 4), float(cell / 4)) + uv) * vec2(0.25, 0.5), tile == 9 ? -4.0 : 0.0);
  vec3 col = vCol.rgb;
  float a = tx.r;
  float r = length(vQuad) * 2.0;
  if (mode == 3) {
    a = (1.0 - abs(vQuad.y) * 2.0); a *= a;
  } else if (mode == 4) {
    float x = vQuad.x * 2.0, y = vQuad.y + 0.5;
    a = exp(-x * x * 22.0) + 0.4 * exp(-x * x * 5.0) * (1.0 - smoothstep(0.7, 1.0, abs(x)));
    a *= smoothstep(0.0, 0.03, y) * pow(1.0 - y, 1.4) * (0.85 + 0.15 * sin(y * 40.0 - uTime * 14.0));
  } else if (tile == 8) {
    float wob = 0.035 * sin(atan(vQuad.y, vQuad.x) * 9.0 + vSeed * 20.0);
    a = smoothstep(0.52, 0.86, r + wob) * (1.0 - smoothstep(0.88, 0.99, r));
  } else if (tile == 9) {
    float heat = tx.g * 0.75 + 0.35 * sin(uTime * 3.0 + tx.g * 14.0 + vSeed * 6.0) * 0.4;
    a = (1.0 - smoothstep(0.62 + (tx.g - 0.5) * 0.35, 1.0, r)) * (0.35 + 0.9 * smoothstep(0.3, 0.75, heat));
    col = mix(col * vec3(0.45, 0.12, 0.05), col, smoothstep(0.25, 0.7, heat));
  } else if (mode == 5) {
    float er = k * 0.85;
    a = smoothstep(er, er + 0.32, tx.r);
    float core = smoothstep(er + 0.25, er + 0.85, tx.r) * (1.0 - k);
    col = mix(col * vec3(0.75, 0.22, 0.07), col * vec3(1.35, 1.1, 0.75), core);
  } else if (tile <= 1) {
    // Le dernier bord se perd en rond : vue de près, une grande nappe ne montre pas son carré.
    a *= smoothstep(k * 0.55, k * 0.55 + 0.45, tx.r + 0.12) * (1.0 - smoothstep(0.72, 0.98, r));
    col *= 0.6 + 0.65 * tx.g;
  } else if (tile <= 3) {
    // Goutte de sang : corps sombre, reflet humide.
    col = col * (0.75 + 0.5 * tx.g) + vec3(0.55, 0.5, 0.5) * tx.g * tx.g * max(vCol.r, 0.02) * 1.6;
  } else if (tile == 5) {
    col *= 0.55 + 0.8 * tx.g;
  }
  a = clamp(a * vCol.a, 0.0, 1.0);
  if (a < 0.003) discard;
  gl_FragColor = vec4(col * a, a * (1.0 - add));
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float ff = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, ff);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
