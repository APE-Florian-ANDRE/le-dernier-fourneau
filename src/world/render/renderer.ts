/** Chaîne de rendu : scène HDR multi-échantillonnée → occlusion → lueur → image finale. */
import * as THREE from 'three';
import type { Settings } from '../../core/types';
import { QUALITY, type WorldQuality } from '../quality';
import { AO_BLUR_F, AO_F, BRIGHT_F, DOWN_F, FINAL_F, QUAD_V, UP_F } from './shaders';

/** Réglages d'image. */
export const LOOK = { exposure: 1.0, bloom: 0.17, lift: 0.028, vignette: 0.34, aoRadius: 0.75 };
const MIPS = 5;
type U = Record<string, THREE.IUniform>;
const pass = (fragmentShader: string, uniforms: U, defines: Record<string, number | string> = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const target = (type: THREE.TextureDataType, format: THREE.PixelFormat = THREE.RGBAFormat) => new THREE.WebGLRenderTarget(4, 4, { type, format, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

export interface GameRenderer { renderer: THREE.WebGLRenderer; render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void; resize(): void; applySettings(): void }

export function buildRenderer(dom: HTMLElement, settings: Settings): GameRenderer {
  const canvas = dom instanceof HTMLCanvasElement ? dom : undefined;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  if (!canvas) { renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'; dom.appendChild(renderer.domElement); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.info.autoReset = false;

  let q: WorldQuality = QUALITY[settings.quality], main = target(THREE.HalfFloatType), w = 1, h = 1;
  const aoA = target(THREE.HalfFloatType), aoB = target(THREE.HalfFloatType);
  const down = Array.from({ length: MIPS }, () => target(THREE.HalfFloatType)), up = Array.from({ length: MIPS - 1 }, () => target(THREE.HalfFloatType));
  const v2 = () => ({ value: new THREE.Vector2() }), tx = (): THREE.IUniform<THREE.Texture | null> => ({ value: null });
  const ao = pass(AO_F, { tDepth: tx(), uNF: v2(), uProj: { value: new THREE.Vector4() }, uTexel: v2(), uRadius: { value: LOOK.aoRadius }, uScale: { value: 1 } }, { SLICES: 2, STEPS: 4 });
  const blur = pass(AO_BLUR_F, { tAo: tx(), uDir: v2() }), bright = pass(BRIGHT_F, { tMap: tx(), uTexel: v2() }), downM = pass(DOWN_F, { tMap: tx(), uTexel: v2() });
  const upM = pass(UP_F, { tMap: tx(), tPrev: tx(), uTexel: v2(), uMix: { value: 0.85 } });
  const final = pass(FINAL_F, { tMap: tx(), tAo: tx(), tBloom: tx(), uTexel: v2(), uExposure: { value: 1 }, uBloom: { value: LOOK.bloom }, uTime: { value: 0 }, uLift: { value: LOOK.lift }, uVignette: { value: LOOK.vignette } });

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri, final); quad.frustumCulled = false; const screen = new THREE.Scene(); screen.add(quad); screen.matrixWorldAutoUpdate = false;
  const blit = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(screen, cam); };
  const texel = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget, name = 'uTexel') => (m.uniforms[name].value as THREE.Vector2).set(1 / t.width, 1 / t.height);

  // Résolution adaptative : un cran de moins si la machine peine durablement. Si ce cran n'accélère rien,
  // la limite n'est pas dans les pixels (navigateur bridé, processeur) : on le rend et on n'insiste plus.
  let scale = 1, slow = 0, mean = 16, time = 0, before = 0, trial = 0, futile = false;
  const cssSize = () => { const e = renderer.domElement.parentElement; return [Math.max(1, e?.clientWidth || window.innerWidth), Math.max(1, e?.clientHeight || window.innerHeight)] as const; };
  function resize(): void {
    const [cw, ch] = cssSize(), ratio = Math.min(window.devicePixelRatio || 1, q.maxRatio, Math.sqrt(q.pixels / (cw * ch))) * scale;
    renderer.setPixelRatio(ratio); renderer.setSize(cw, ch, false);
    w = Math.max(2, Math.floor(cw * ratio)); h = Math.max(2, Math.floor(ch * ratio));
    if (main.samples !== q.samples || !main.depthTexture) {
      main.depthTexture?.dispose(); main.dispose();
      const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
      main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.samples, depthTexture: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    }
    main.setSize(w, h);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); aoA.setSize(hw, hh); aoB.setSize(hw, hh);
    for (let i = 0; i < MIPS; i++) { const a = Math.max(1, w >> (i + 1)), b = Math.max(1, h >> (i + 1)); down[i].setSize(a, b); if (i < MIPS - 1) up[i].setSize(a, b); }
  }
  function applySettings(): void {
    q = QUALITY[settings.quality]; scale = 1; slow = 0; mean = 16; trial = 0; futile = false;
    ao.defines.STEPS = Math.max(1, q.aoSteps); ao.needsUpdate = true;
    if (q.ao) final.defines.USE_AO = 1; else delete final.defines.USE_AO;
    if (q.fxaa) final.defines.FXAA = 1; else delete final.defines.FXAA;
    final.needsUpdate = true; resize();
  }
  function adapt(dt: number): void {
    if (dt <= 0 || dt > 0.12) return;
    mean += (dt * 1000 - mean) * 0.04;
    if (trial > 0) {
      trial -= dt;
      if (trial <= 0 && mean > before * 0.93) { scale += 0.1; futile = true; resize(); }
      return;
    }
    slow = mean > 21 && !futile ? slow + dt : 0;
    if (slow > 3 && scale > 0.75) { before = mean; scale -= 0.1; slow = 0; trial = 4; resize(); }
  }
  function render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void {
    adapt(dt); time += dt; renderer.info.reset();
    const p = camera as THREE.PerspectiveCamera, aspect = w / h;
    if (p.isPerspectiveCamera && Math.abs(p.aspect - aspect) > 0.002) { p.aspect = aspect; p.updateProjectionMatrix(); }
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    const f = final.uniforms;
    if (q.ao && p.isPerspectiveCamera) {
      const u = ao.uniforms, e = p.projectionMatrix.elements;
      u.tDepth.value = main.depthTexture; (u.uNF.value as THREE.Vector2).set(p.near, p.far); (u.uProj.value as THREE.Vector4).set(1 / e[0], 1 / e[5], e[8], e[9]); u.uScale.value = e[5] * 0.5; texel(ao, aoA);
      blit(ao, aoA); blur.uniforms.tAo.value = aoA.texture; (blur.uniforms.uDir.value as THREE.Vector2).set(1 / aoA.width, 0); blit(blur, aoB);
      blur.uniforms.tAo.value = aoB.texture; (blur.uniforms.uDir.value as THREE.Vector2).set(0, 1 / aoA.height); blit(blur, aoA); f.tAo.value = aoA.texture;
    }
    bright.uniforms.tMap.value = main.texture; texel(bright, main); blit(bright, down[0]);
    for (let i = 1; i < MIPS; i++) { downM.uniforms.tMap.value = down[i - 1].texture; texel(downM, down[i - 1]); blit(downM, down[i]); }
    let prev = down[MIPS - 1];
    for (let i = MIPS - 2; i >= 0; i--) { upM.uniforms.tMap.value = down[i].texture; upM.uniforms.tPrev.value = prev.texture; texel(upM, prev); blit(upM, up[i]); prev = up[i]; }
    f.tMap.value = main.texture; f.tBloom.value = prev.texture; f.uTime.value = time % 97; f.uExposure.value = renderer.toneMappingExposure * LOOK.exposure; texel(final, main);
    blit(final, null);
  }
  if (renderer.domElement.parentElement) new ResizeObserver(resize).observe(renderer.domElement.parentElement);
  applySettings();
  return { renderer, render, resize, applySettings };
}
