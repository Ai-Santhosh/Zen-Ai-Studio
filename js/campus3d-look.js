/* What makes the campus look real: the sky that glass reflects, and surfaces with grain, joints, dirt and shade.
   Everything is drawn in code from one small noise picture, so there are no image files to download. */
import * as T from '../vendor/three.module.min.js';

export const dusk = { value: 0 };   // 0 by day, 1 at night
const random = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export { random };

function noisePicture(N = 256) {
  const r = random(7), sum = new Float32Array(N * N); let total = 0;
  for (let cells = 8, amp = 1; cells <= 128; cells *= 2, amp *= .62) {
    const g = Float32Array.from({ length: cells * cells }, r); total += amp;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * cells, v = y / N * cells, a = Math.floor(u), b = Math.floor(v), s = t => t * t * (3 - 2 * t), p = s(u - a), q = s(v - b), at = (i, j) => g[(j % cells) * cells + i % cells];
      sum[y * N + x] += amp * ((at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q);
    }
  }
  const data = new Uint8Array(N * N * 4); sum.forEach((v, i) => { const c = Math.max(0, Math.min(255, ((v / total - .5) * 1.9 + .5) * 255)); data.set([c, c, c, 255], i * 4); });
  const t = new T.DataTexture(data, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* a late-morning sky with soft cloud, used only for light and reflections */
export function skyLight(renderer) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), r = random(21);
  const g = x.createLinearGradient(0, 0, 0, 512); [[0, '#4f86bd'], [.3, '#8fb8dc'], [.47, '#dfe9ef'], [.5, '#b9c0bd'], [.56, '#7d857a'], [1, '#5c6356']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 70; i++) { const px = r() * 1024, py = 90 + r() * 130, w = 30 + r() * 90, q = x.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(px, py); x.scale(1, .32); x.fillStyle = q; x.fillRect(-w, -w, w * 2, w * 2); x.restore(); }
  for (let i = 0; i < 80; i++) { const h = 6 + r() * 34; x.fillStyle = `rgba(88,100,110,${.25 + r() * .4})`; x.fillRect(r() * 1024, 256 - h, 8 + r() * 26, h); }   // a skyline for the glass to pick up
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping;
  const p = new T.PMREMGenerator(renderer), out = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); return out;
}

/* the sky you see when you stand on the campus */
export function skyDome() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), r = random(33);
  const g = x.createLinearGradient(0, 0, 0, 512); [[0, '#3f7fc0'], [.45, '#7fb2de'], [.8, '#c3d8e4'], [1, '#d3dde0']].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 26; i++) { const cx = r() * 2048, cy = 190 + r() * 230, size = .4 + r() * .9; for (let j = 0; j < 22; j++) { const w = (18 + r() * 46) * size, px = cx + (r() - .5) * 240 * size, py = cy + (r() - .5) * 34 * size; for (const at of [px - 2048, px, px + 2048]) { const q = x.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(at, py); x.scale(1, .5); x.fillStyle = q; x.fillRect(-w, -w, w * 2, w * 2); x.restore(); } } }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.SphereGeometry(110, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, toneMapped: false, depthWrite: false })); m.renderOrder = -1; m.frustumCulled = false; return m;
}

const SKIN = {
  /* painted panels on walls, gravel on roofs, darker near the ground */
  wall: `vec2 q = vec2(abs(vUp.x) > .5 ? vW.z : vW.x, vW.y); float a = texture2D(uNoise, q * .22).r, b = texture2D(uNoise, q * 1.3).r, top = smoothstep(.97, .995, vUp.y);
    vec2 cell = q / vec2(.72, .42), w = fwidth(cell), j = abs(fract(cell) - .5); float seam = max(smoothstep(.5 - w.x * 1.5, .5, j.x), smoothstep(.5 - w.y * 1.5, .5, j.y)) * clamp(1. - max(w.x, w.y) * 5., 0., 1.) * (1. - top);
    vec3 wall = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .9) * mix(.8, 1.02, a) * mix(.93, 1.05, b) * (1. - seam * .28) * mix(.55, 1., smoothstep(0., .6, vW.y));
    float c = texture2D(uNoise, vW.xz * 1.9).r; vec3 gravel = vec3(.34, .345, .34) * mix(.7, 1.2, c) * mix(.85, 1.1, a);
    diffuseColor.rgb = mix(wall, mix(wall, gravel, .86), top * step(.3, vW.y));`,
  grass: `float a = texture2D(uNoise, vW.xz * .03).r, b = texture2D(uNoise, vW.xz * .17).r, c = texture2D(uNoise, vW.xz * 1.6).r;
    diffuseColor.rgb = mix(mix(vec3(.115, .185, .05), vec3(.2, .275, .085), a), vec3(.33, .32, .15), smoothstep(.56, .8, b) * .4) * mix(.68, 1.28, c);`,
  paving: `float a = texture2D(uNoise, vW.xz * .12).r, c = texture2D(uNoise, vW.xz * 2.2).r; vec2 cell = vW.xz / .46, w = fwidth(cell), j = abs(fract(cell) - .5);
    float seam = max(smoothstep(.5 - w.x * 1.5, .5, j.x), smoothstep(.5 - w.y * 1.5, .5, j.y)) * clamp(1. - max(w.x, w.y) * 4., 0., 1.); diffuseColor.rgb *= mix(.8, 1.05, a) * mix(.86, 1.1, c) * (1. - seam * .3);`,
  road: `float a = texture2D(uNoise, vW.xz * .16).r, c = texture2D(uNoise, vW.xz * 3.1).r; diffuseColor.rgb *= mix(.74, 1.14, a) * mix(.7, 1.3, c);`,
  /* the office blocks of the city around the campus */
  tower: `vec2 q = vec2(abs(vUp.x) > .5 ? vW.z : vW.x, vW.y) / vec2(.36, .34), w = fwidth(q), f = fract(q); float top = smoothstep(.9, .99, vUp.y), a = texture2D(uNoise, vW.xz * .4 + vW.y * .1).r;
    gGlass = smoothstep(.1 - w.x, .1 + w.x, f.x) * smoothstep(.3 - w.y, .3 + w.y, f.y) * (1. - top); vec2 id = floor(q); gHash = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(.8, 1.05, a) * mix(.5, 1., smoothstep(0., .9, vW.y)), vec3(.1, .14, .17), gGlass);`
};
let noise = null;
/* put one of the skins above on a standard material */
export function skin(material, kind) {
  noise = noise || noisePicture();
  material.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: noise }; s.uniforms.uDusk = dusk;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vUp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 spot = vec4(transformed, 1.); vec3 up = objectNormal;\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot; up = mat3(instanceMatrix) * up;\n#endif\nvW = (modelMatrix * spot).xyz; vUp = normalize(mat3(modelMatrix) * up);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vUp; uniform sampler2D uNoise; uniform float uDusk; float gGlass = 0., gHash = 0.;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${SKIN[kind] || ''} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, gGlass);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .7, gGlass);')
      .replace('#include <emissivemap_fragment>', kind === 'glass'
        ? '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(.35, 1.1, vColor.r) * 1.5;'   // some rooms are brighter than others
        : '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlass * step(.62, gHash) * vec3(1., .72, .38) * uDusk * .8;');
  };
  material.customProgramCacheKey = () => kind; return material;
}
