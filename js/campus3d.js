/* The 3D campus on the home screen. One renderer is kept for the whole visit and re-used each time the learner
   comes home. Finely modelled but kept quick: merged meshes, repeated parts drawn together, every leaf only on the trees
   nearest to you, grass only when you are on foot, shadows drawn once, 30 frames a second when idle,
   and nothing at all while the campus is off screen. app.js falls back to the flat map (campus.js) if this fails. */
import * as T from '../vendor/three.module.min.js';
import { Kit, makers } from './campus3d-buildings.js?v=arch3';
import { LANTERNS, arch, car, foliage, inArch, lamp, rock, scooter, shrub, tree, tuft, van } from './campus3d-detail.js?v=arch3';
import { dusk, random, skin, skyDome, skyLight } from './campus3d-look.js?v=arch3';

/* The roadmap: one road climbs from the bottom left to the top right. Day 1 runs left to right along the front,
   Day 2 comes back right to left through the middle, and the extra labs lead along the back to the learner's firm. */
const PX = 4.2, RZ = 7.1, ROAD = 2.35, R = RZ / 2, XE = 9.9, X0 = -12.2, ARC = Math.PI * R, ENDS = [XE - X0, 2 * XE, XE + 2 * PX];
const LENGTH = ENDS[0] + ENDS[1] + ENDS[2] + 2 * ARC;
const spotOf = i => i < 5 ? [(i - 2) * PX, RZ] : i < 10 ? [(7 - i) * PX, 0] : [(i - 12) * PX, -RZ];
export function route(s) {   // distance along the road to a place and a heading
  const z = RZ + ROAD;
  if (s < ENDS[0]) return [X0 + s, z, 0]; s -= ENDS[0];
  if (s < ARC) { const a = s / R; return [XE + R * Math.sin(a), z - R + R * Math.cos(a), a]; } s -= ARC;
  if (s < ENDS[1]) return [XE - s, z - RZ, Math.PI]; s -= ENDS[1];
  if (s < ARC) { const a = s / R; return [-XE - R * Math.sin(a), z - RZ - R + R * Math.cos(a), Math.PI - a]; } s -= ARC;
  return [-XE + s, z - 2 * RZ, 0];
}
export const stopAt = i => { const [x] = spotOf(i); return i < 5 ? x - X0 : i < 10 ? ENDS[0] + ARC + XE - x : ENDS[0] + ENDS[1] + 2 * ARC + x + XE; };
const GATE = [-17.6, RZ + ROAD], YARD = [-17.6, 17.6, -RZ - 4.7, RZ + 5.4], EYE = .5;   // the campus wall, its gate, and how high your eyes are
const HOME = { az: -.13, el: .86 }, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* A computer set to reduce motion starts paused; the Play button turns everything on, and the choice is remembered. */
const MOTION = 'aistudio.motion'; let calm = reduced; try { const v = localStorage.getItem(MOTION); if (v) calm = v === 'off'; } catch {}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), turn = az => clamp(az, HOME.az - .8, HOME.az + .8);   // the fronts, with their brand signs, stay in view
const ease = u => 1 - Math.pow(1 - u, 3);
const WARM = '#ffbf69';

function makeWorld() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const canvas = renderer.domElement; canvas.className = 'world-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 160);
  scene.environment = skyLight(renderer); scene.environmentIntensity = 1.15; scene.fog = new T.Fog('#c3d0d6', 60, 120);
  const sun = new T.DirectionalLight('#ffedd2', 3.9); sun.position.set(-15, 20, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 17, bottom: -17, near: 2, far: 60 }); scene.add(sun);
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: .8, metalness: 0, ...o });
  const mat = std({ vertexColors: true, roughness: .55 }), walls = skin(std({ vertexColors: true, roughness: .78 }), 'wall'), paint2 = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }), leafy = foliage();

  /* ---------- signs ---------- */
  const textures = [];
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; textures.push(t); return t; };
  function signFace(s) {
    const H = 128, W = Math.round(H * s.w / s.h);
    return paint(W, H, x => {
      x.fillStyle = s.bg; x.fillRect(0, 0, W, H);
      const font = px => `${s.weight || 700} ${px}px "IBM Plex Sans", system-ui, sans-serif`, logo = s.mark && STUDIO.logos[s.mark];
      const runs = s.runs || (s.text ? [[s.lower ? s.text.toLowerCase() : s.text, s.ink || s.fg]] : []);
      let px = 78; const size = () => { x.font = font(px); return runs.reduce((n, r) => n + x.measureText(r[0]).width, 0); };
      const icon = logo ? (runs.length ? 74 : Math.min(W, H * 2) * .78) : 0, gap = logo && runs.length ? 18 : 0;
      while (px > 30 && size() + icon + gap > W - 28) px -= 2;
      const total = size() + icon + gap; let left = (W - total) / 2;
      if (logo) {
        // two-tone marks (Paytm) are the same published shape, painted navy then cyan
        const k = icon / 24; x.save(); x.translate(left, H / 2 - icon / 2); x.scale(k, k); const path = new Path2D(logo[1]);
        if (s.two) { x.save(); x.beginPath(); x.rect(0, 0, 13.2, 24); x.clip(); x.fillStyle = s.two[0]; x.fill(path); x.restore(); x.beginPath(); x.rect(13.2, 0, 11, 24); x.clip(); x.fillStyle = s.two[1]; x.fill(path); }
        else { x.fillStyle = s.markInk || s.fg; x.fill(path); }
        x.restore(); left += icon + gap;
      }
      x.textBaseline = 'middle'; x.font = font(px);
      if (s.grad) { const g = x.createLinearGradient(left, 0, left + total, 0); s.grad.forEach((c, i) => g.addColorStop(i / (s.grad.length - 1), c)); runs.forEach(r => { r[1] = g; }); }
      for (const [t, c] of runs) { x.fillStyle = c; x.fillText(t, left, H / 2 + 5); left += x.measureText(t).width; }
    });
  }

  /* ---------- the ground and the road ---------- */
  const r = random(11), flat = (w, d, x, y, z, m) => { const f = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); f.position.set(x, y, z); f.receiveShadow = true; scene.add(f); return f; };
  flat(220, 220, 0, 0, 0, skin(std({ roughness: 1 }), 'grass'));
  const stone = skin(std({ color: '#b3b1aa', roughness: .9 }), 'paving');
  for (let i = 0; i < 12; i++) { const [x, z] = spotOf(i); flat(3.1, 3, x, .012, z, stone); flat(1.1, .7, x, .012, z + 1.75, stone); }
  flat(3.1, 3, 2 * PX, .012, -RZ, stone); flat(1.1, .7, 2 * PX, .012, -RZ + 1.75, stone);
  function ribbon(from, to, width, y, out = [], side = 0) {
    const n = Math.max(1, Math.ceil((to - from) / .35)), edge = s => { const [x, z, r] = route(s), nx = Math.sin(r), nz = Math.cos(r); return [[x + nx * (side - width / 2), z + nz * (side - width / 2)], [x + nx * (side + width / 2), z + nz * (side + width / 2)]]; };
    for (let i = 0; i < n; i++) { const [a, b] = edge(from + (to - from) * i / n), [c, d] = edge(from + (to - from) * (i + 1) / n); out.push(a[0], y, a[1], b[0], y, b[1], d[0], y, d[1], a[0], y, a[1], d[0], y, d[1], c[0], y, c[1]); }
    return out;
  }
  const strip = (points, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(points, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(points.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); m.side = T.DoubleSide; const q = new T.Mesh(g, m); q.receiveShadow = true; scene.add(q); return q; };
  // raised kerb stones along both sides of the road
  const kerb = (a, b) => { const p = [], n = [], quad = (q, m) => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q[i]); n.push(...m[i]); } }, N = Math.ceil((b - a) / .2);
    for (const e of [-1, 1]) for (let i = 0; i < N; i++) { const at = (s, o, y) => { const [x, z, r] = route(s); return [x + Math.sin(r) * o * e, y, z + Math.cos(r) * o * e]; }, face = (s, v) => { const r = route(s)[2]; return [Math.sin(r) * v * e, .25, Math.cos(r) * v * e]; }, s0 = a + (b - a) * i / N, s1 = a + (b - a) * (i + 1) / N - (i % 3 === 2 ? .012 : 0), U = [0, 1, 0];
      quad([at(s0, .752, .03), at(s1, .752, .03), at(s1, .762, .062), at(s0, .762, .062)], [face(s0, -1), face(s1, -1), face(s1, -1), face(s0, -1)]); quad([at(s0, .762, .062), at(s1, .762, .062), at(s1, .83, .062), at(s0, .83, .062)], [U, U, U, U]); quad([at(s0, .83, .062), at(s1, .83, .062), at(s1, .842, .015), at(s0, .842, .015)], [face(s0, 1), face(s1, 1), face(s1, 1), face(s0, 1)]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); const m = new T.Mesh(g, skin(std({ color: '#c6c3ba', roughness: .85, side: T.DoubleSide }), 'road')); m.receiveShadow = true; scene.add(m); };
  kerb(.1, LENGTH);
  const FIRM = LENGTH - .3, line = std({ color: '#e9e6dc', roughness: .7 });
  strip(ribbon(.1, LENGTH, 2.1, .018), stone.clone()); strip(ribbon(.1, LENGTH, 1.5, .03), skin(std({ color: '#4b4e52', roughness: .94 }), 'road'));
  const marks = []; for (let d = .6; d < LENGTH - .6; d += 1.15) ribbon(d, d + .5, .055, .04, marks); for (const e of [-.67, .67]) ribbon(.1, LENGTH, .045, .04, marks, e); strip(marks, line);
  // the stretch of road up to a shipped stop turns gold
  const gold = Array.from({ length: 12 }, (_, i) => { const m = strip(ribbon(i ? stopAt(i - 1) : .1, stopAt(i), 1.22, .044), skin(std({ color: '#f0ae1c', roughness: .6 }), 'road')); m.visible = false; return m; });

  /* the drive from the street to the gate, and the wall round the campus */
  const [GX, GZ] = GATE, drive0 = X0 + .15, street = -46, long = drive0 - street, mid = (drive0 + street) / 2;
  flat(long, 2.1, mid, .018, GZ, stone.clone()); flat(long, 1.5, mid, .03, GZ, skin(std({ color: '#4b4e52', roughness: .94 }), 'road')); for (const q of [-.67, .67]) flat(long, .045, mid, .04, GZ + q, line); for (let x = street + .4; x < drive0 - .5; x += 1.15) flat(.5, .055, x, .04, GZ, line);
  const wall = new Kit(), [WX, EX, NZ, SZ] = YARD, rail = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.3)), w = Math.abs(x1 - x0) || .07, d = Math.abs(z1 - z0) || .07; wall.box(w, .16, d + (w > .1 ? .06 : 0), '#b9ada0', (x0 + x1) / 2, 0, (z0 + z1) / 2); for (const y of [.28, .52]) wall.box(Math.max(w - (w > .1 ? 0 : .045), .025), .025, Math.max(d - (d > .1 ? 0 : .045), .025), '#39434a', (x0 + x1) / 2, y, (z0 + z1) / 2); for (let i = 0; i <= n; i++) wall.box(.1, .6, .1, '#c9beb0', x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n).box(.13, .035, .13, '#a99e8f', x0 + (x1 - x0) * i / n, .6, z0 + (z1 - z0) * i / n); const m = Math.round(len / .13); for (let i = 1; i < m; i++) wall.add(new T.CylinderGeometry(.007, .007, .44, 6, 1, true), '#39434a', x0 + (x1 - x0) * i / m, .36, z0 + (z1 - z0) * i / m); };
  rail(WX, NZ, EX, NZ); rail(WX, SZ, EX, SZ); rail(EX, NZ, EX, SZ); rail(WX, NZ, WX, GZ - 2.8); rail(WX, GZ + 2.8, WX, SZ);
  scene.add(wall.mesh(mat)); flat(3.4, 6.6, GX, .014, GZ, stone);
  /* the grand arch, with its name in gold on both faces */
  const grand = arch().mesh(walls); grand.position.set(GX, 0, GZ); scene.add(grand);
  const gateSign = new T.MeshBasicMaterial({ toneMapped: false, map: paint(2048, 350, (q, W, H) => { q.fillStyle = '#12324d'; q.fillRect(0, 0, W, H); const g = q.createLinearGradient(0, 90, 0, 270); [[0, '#fff0c2'], [.5, '#eebf4d'], [1, '#c98f22']].forEach(v => g.addColorStop(...v)); q.fillStyle = g; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 182px "Baloo 2", sans-serif'; q.fillText('Zen-AI-Studio Campus', W / 2, H / 2 + 16, W - 110); }) });
  for (const q of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(3.5, .6), gateSign); m.position.set(GX + q * .5, 3.96, GZ); m.rotation.y = q * Math.PI / 2; scene.add(m); }
  const dome = skyDome(); scene.add(dome);

  /* the pond in the park beside the learner's firm */
  const pond = new T.Vector3(PX * .5, 0, -RZ), shore = new T.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = 1 + Math.sin(a * 3 + 1) * .1 + Math.sin(a * 2) * .08; shore[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 2.5 * q, Math.sin(a) * 1.15 * q); }
  const bank = new T.Mesh(new T.ShapeGeometry(shore).rotateX(-Math.PI / 2).scale(1.08, 1, 1.14), stone); bank.position.set(pond.x, .014, pond.z); bank.receiveShadow = true;
  const water = new T.Mesh(new T.ShapeGeometry(shore).rotateX(-Math.PI / 2), std({ color: '#2c5a63', roughness: .07, metalness: .55 })); water.position.set(pond.x, .022, pond.z); scene.add(bank, water);
  const o3 = new T.Object3D(), many = (g, m, list, shadow = true) => { const q = new T.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, a, sx, sy = sx, sz = sx, c], i) => { o3.position.set(x, y, z); o3.rotation.set(0, a, 0); o3.scale.set(sx, sy, sz); o3.updateMatrix(); q.setMatrixAt(i, o3.matrix); if (c) q.setColorAt(i, c); }); q.castShadow = shadow; q.receiveShadow = true; q.frustumCulled = false; scene.add(q); return q; };
  const extra = random(71); many(rock(), std({ color: '#8d8a82', roughness: .9 }), Array.from({ length: 34 }, (_, i) => { const a = i / 34 * 6.283 + extra() * .1, q = (1 + Math.sin(a * 3 + 1) * .1 + Math.sin(a * 2) * .08) * 1.05, s = .45 + extra() * .8; return [pond.x + Math.cos(a) * 2.5 * q, .01, pond.z - Math.sin(a) * 1.15 * q, extra() * 6, s, s * (.7 + extra() * .5), s]; }));

  /* trees: full crowns in natural greens, thick around the campus and never on the road */
  const taken = []; for (let d = 0; d < LENGTH; d += 1) taken.push([...route(d), 1.75]); for (let i = 0; i < 12; i++) taken.push([...spotOf(i), 0, 2.2]); for (let x = street; x < drive0; x += 1) taken.push([x, GZ, 0, 1.75]); for (let a = 0; a <= 1; a += .02) taken.push([WX, NZ + (SZ - NZ) * a, 0, .7], [EX, NZ + (SZ - NZ) * a, 0, .7], [WX + (EX - WX) * a, NZ, 0, .7], [WX + (EX - WX) * a, SZ, 0, .7]); taken.push([GX, GZ - 1.9, 0, 2.1], [GX, GZ + 1.9, 0, 2.1], [GX - 3, GZ - 2, 0, 1.6], [GX - 3, GZ + 2, 0, 1.6], [2 * PX, -RZ, 0, 2.2], [pond.x, pond.z, 0, 2.2], [pond.x - 1.4, pond.z, 0, 1.7], [pond.x + 1.4, pond.z, 0, 1.7], [-11.25, RZ, 0, 1.9], [11.25, 0, 0, 1.9], [-11.25, -RZ, 0, 1.9]);
  const trees = [], plant = (x, z, s) => { if (taken.every(([a, b, , g]) => Math.hypot(a - x, b - z) > g) && trees.every(t => Math.hypot(t[0] - x, t[1] - z) > .75)) trees.push([x, z, s, r()]); };
  for (const z of [RZ, 0, -RZ]) for (const x of [-1.5, -.5, .5, 1.5]) { const q = trees.length; plant(x * PX, z - .9, .8 + r() * .3); if (trees.length === q) plant(x * PX, z - 1.5, .7); }
  for (let i = 0; i < 620 && trees.length < 165; i++) plant((r() - .5) * 46, -RZ - 5 + r() * (RZ * 2 + 19), .75 + r() * .75);
  const kinds = [tree(3, 0), tree(8, .7)].map(g => Object.fromEntries(['near', 'far'].map(d => { const m = new T.InstancedMesh(g[d], leafy, trees.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, new T.Color()); scene.add(m); return [d, m]; })));
  trees.forEach(t => { t.kind = t[3] > .62 ? 1 : 0; t.tint = new T.Color().setHSL(.19 + t[3] * .08, .22, .76 + t[3] * .22); });
  /* trees lean in the wind; the ones close to someone on foot get every leaf */
  let plain = false, grass = null; const sway = t => {
    const count = kinds.map(() => ({ near: 0, far: 0 })), walk = !plain && camera.fov > 40;
    trees.forEach((q, i) => { const [x, z, s, v] = q, a = t * .9 + i * 1.7, d = walk && Math.hypot(camera.position.x - x, camera.position.z - z) < 7.5 ? 'near' : 'far', m = kinds[q.kind][d], n = count[q.kind][d]++; o3.position.set(x, 0, z); o3.rotation.set(Math.cos(a) * .012, v * 6.3, Math.sin(a) * .018); o3.scale.set(s, s * (.9 + v * .35), s); o3.updateMatrix(); m.setMatrixAt(n, o3.matrix); m.setColorAt(n, q.tint); });
    kinds.forEach((k, i) => { for (const d of ['near', 'far']) { k[d].count = count[i][d]; k[d].instanceMatrix.needsUpdate = k[d].instanceColor.needsUpdate = true; } }); if (grass) grass.visible = walk;
  };
  sway(0);
  /* grass for someone on foot, and clipped shrubs beside the offices */
  { const road = []; for (let d = 0; d <= LENGTH; d += .4) road.push(route(d)); const spots = [], bare = (x, z) => road.some(q => Math.abs(q[0] - x) < 1.14 && Math.hypot(q[0] - x, q[1] - z) < 1.14) || (x < drive0 + .5 && Math.abs(z - GZ) < 1.14) || Math.abs(x - WX) < .12 || (Math.abs(x - GX) < 1.75 && Math.abs(z - GZ) < 3.35) || ((x - pond.x) / 2.95) ** 2 + ((z - pond.z) / 1.5) ** 2 < 1 || Array.from({ length: 13 }, (_, i) => i < 12 ? spotOf(i) : [2 * PX, -RZ]).some(([a, b]) => Math.abs(a - x) < 1.6 && z > b - 1.55 && z < b + 2.15);
    const hue = new T.Color('#b9b596'), lush = new T.Color('#ffffff'); for (let i = 0; i < 10400; i++) { const out = i > 9300, x = out ? WX - extra() * 12 : WX + extra() * (EX - WX), z = out ? GZ + (extra() - .5) * 9 : NZ + extra() * (SZ - NZ); if (!bare(x, z)) { const s = .75 + extra() * .6; spots.push([x, .002, z, extra() * 6.28, s, s, s, hue.clone().lerp(lush, extra())]); } }
    grass = many(tuft(), leafy, spots, false); grass.visible = false;
    const pots = [], green = []; for (let i = 0; i < 13; i++) { const [x, z] = i < 12 ? spotOf(i) : [2 * PX, -RZ]; for (const q of [-1, 1]) { pots.push([x + q * 1.5, .012, z + 1.33, 0, 1]); green.push([x + q * 1.5, .15, z + 1.33, extra() * 6, .8, .9, .8]); if (i < 12) for (const b of [-.9, -.45, 0, .45, .9]) green.push([x + q * 1.74, 0, z + b, extra() * 6, 1 + extra() * .3]); } }
    many(shrub(), leafy, green); many(new Kit().box(.27, .2, .27, '#b9b2a6').box(.3, .035, .3, '#cfc8bc', 0, .18).box(.22, .01, .22, '#3b2d22', 0, .212).mesh(null).geometry, mat, pots); }

  /* the city around the campus */
  const blocks = []; for (let z = -RZ - 7; z > -40; z -= 3.4) for (let x = -40; x <= 40; x += 3.3) if (r() > .2) blocks.push([x + r() * .6, z - r() * .6, 1.7 + r() * .7, 1.7 + r() * .6, 1.6 + r() * r() * 6.5]);
  for (const side of [-1, 1]) for (let x = 21; x < 44; x += 3.3) for (let z = -RZ - 3; z < 18; z += 3.4) if (r() > .35 && !(side < 0 && Math.abs(z - GATE[1]) < 6)) blocks.push([side * (x + r() * .7), z, 1.7 + r() * .6, 1.6 + r() * .6, 1.2 + r() * r() * 4]);
  for (let x = -44; x <= 44; x += 3.4) for (const z of [27, 31]) if (r() > .25) blocks.push([x + r() * .6, z + r(), 1.7 + r() * .8, 1.7 + r() * .6, 1.4 + r() * r() * 4.5]);
  const city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), skin(std({ roughness: .85 }), 'tower'), blocks.length), shades = ['#b9b4a8', '#a7a9a8', '#c4bdb0', '#8f969b', '#b0a08f', '#9aa3a8']; city.castShadow = city.receiveShadow = true; scene.add(city);
  blocks.forEach(([x, z, w, d, h], i) => { o3.position.set(x, h / 2, z); o3.rotation.set(0, 0, 0); o3.scale.set(w, h, d); o3.updateMatrix(); city.setMatrixAt(i, o3.matrix); city.setColorAt(i, new T.Color(shades[i % 6])); });
  { const k = new Kit(), c = '#b4b3ac'; for (const q of [-.485, .485]) k.add(new T.BoxGeometry(1, .16, .03), c, 0, .08, q).add(new T.BoxGeometry(.03, .16, 1), c, q, .08, 0); k.add(new T.BoxGeometry(.26, .34, .3), '#9ea09c', -.2, .17, -.18).add(new T.CylinderGeometry(.09, .09, .26, 16), '#30343a', .22, .2, -.2).add(new T.BoxGeometry(.2, .14, .16), '#8f979b', .2, .07, .2).add(new T.BoxGeometry(.2, .14, .16), '#8f979b', -.12, .07, .24).add(new T.CylinderGeometry(.006, .006, .8, 6), '#6b7278', -.2, .6, -.18);
    many(k.mesh(null).geometry, mat, blocks.map(([x, z, w, d, h]) => [x, h, z, 0, w, 1, d]), false); }
  const yard = flat(96, 34, 0, .006, -RZ - 4.8 - 17, stone); yard.receiveShadow = true;

  /* street lamps along the road */
  const lamps = new Kit(), heads = []; for (let d = 2.2; d < LENGTH; d += 4.2) { const [x, z, a] = route(d), s = .9, px = x - Math.sin(a) * s, pz = z - Math.cos(a) * s; lamp(lamps, px, pz, a); heads.push([px + Math.sin(a) * .28, 1.052, pz + Math.cos(a) * .28, a]); }
  scene.add(lamps.mesh(mat)); const bulb = new T.MeshBasicMaterial({ color: '#d9dcd8' }), glow = new T.InstancedMesh(new T.BoxGeometry(.07, .025, .16), bulb, heads.length); heads.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set(0, a, 0); o3.scale.setScalar(1); o3.updateMatrix(); glow.setMatrixAt(i, o3.matrix); }); scene.add(glow);
  const lit = new T.InstancedMesh(new T.SphereGeometry(.055, 24, 16).scale(1, 1.25, 1), bulb, LANTERNS.length); LANTERNS.forEach(([x, y, z], i) => { o3.position.set(GX + x, y, GZ + z); o3.rotation.set(0, 0, 0); o3.scale.setScalar(1); o3.updateMatrix(); lit.setMatrixAt(i, o3.matrix); }); scene.add(lit);
  const moving = (kit, host = scene, m = mat) => { const q = kit.mesh(m); q.castShadow = false; q.receiveShadow = false; host.add(q); return q; };

  /* a signboard where each part of the roadmap begins */
  for (const [x, z, a, b, c] of [[-11.25, RZ + .1, 'Day 1', 'Foundations', '#0b5d3b'], [11.25, .1, 'Day 2', 'Agents', '#0b4f86'], [-11.25, -RZ + .1, 'Extra', 'RAG labs', '#6b4a1c']]) {
    scene.add(new Kit().box(.1, 1.3, .1, '#6b7a88', x - .75, 0, z).box(.1, 1.3, .1, '#6b7a88', x + .75, 0, z).box(2.1, 1.2, .1, c, x, 1.05, z).mesh(mat));
    const m = new T.Mesh(new T.PlaneGeometry(2, 1.1), new T.MeshBasicMaterial({ toneMapped: false, map: paint(320, 176, (q, W, H) => { q.fillStyle = c; q.fillRect(0, 0, W, H); q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = '600 88px "Baloo 2", sans-serif'; q.fillText(a, W / 2, 92); q.font = '600 42px "Baloo 2", sans-serif'; q.fillText(b, W / 2, 148); }) })); m.position.set(x, 1.65, z + .06); scene.add(m);
  }

  /* a numbered disc on the road at each stop, repainted as the learner progresses */
  const discs = Array.from({ length: 12 }, (_, i) => {
    const [x, z] = route(stopAt(i)), c = document.createElement('canvas'); c.width = c.height = 512; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const m = new T.Mesh(new T.CircleGeometry(.6, 72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ toneMapped: false, map, transparent: true })); m.position.set(x, .05, z); scene.add(m);
    return { m, set(state, on) { const q = c.getContext('2d'); q.setTransform(4, 0, 0, 4, 0, 0); q.clearRect(0, 0, 128, 128); q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fillStyle = '#fff'; q.fill(); q.beginPath(); q.arc(64, 64, 52, 0, 7); q.fillStyle = on ? '#ffcf3f' : state === 'lit' ? '#0a7337' : state === 'locked' ? '#b9c6cf' : '#17324d'; q.fill(); q.fillStyle = on ? '#17324d' : state === 'locked' ? '#3c5368' : '#fff'; q.font = '700 66px "Baloo 2", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(state === 'lit' && !on ? '✓' : i + 1, 64, 70); map.needsUpdate = true; } };
  });

  /* the learner's car and some traffic, with proper bodies, glass and wheels */
  const me = moving(car('#0a8f46'), scene, paint2); me.scale.setScalar(1.25);
  const drivers = [[scooter(), 1.25, .1], [van(), .9, .4], [car('#c9ced2'), 1.1, .62], [car('#8c1c1c'), 1, .85]].map(([k, v, at]) => ({ m: moving(k, scene, paint2), v, s: at * LENGTH, lane: -.36 }));
  const you = { x: GX - 10.4, z: GZ, h: 0, p: .17, bob: 0, path: null, speed: 0, then: null }; let walking = false;
  const trip = { s: 0, goal: 0, from: 0, u: 1 };
  const travel = (to, now) => { if (now) { trip.s = trip.goal = to; trip.u = 1; } else if (to !== trip.goal) { trip.from = trip.s; trip.goal = to; trip.u = 0; trip.time = clamp(Math.abs(to - trip.s) / 14, .7, 2.6); } };
  const ride = (m, s, lane, y, flip) => { const [x, z, r] = route(clamp(s, 0, LENGTH)); m.position.set(x + Math.sin(r) * lane, y, z + Math.cos(r) * lane); m.rotation.y = r + (flip ? Math.PI : 0); };
  const drive = (t, dt) => {
    if (trip.u < 1) { trip.u = calm ? 1 : Math.min(1, trip.u + dt / trip.time); const u = trip.u, e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); trip.s = trip.from + (trip.goal - trip.from) * e; }
    ride(me, trip.s - 1.15, .3, .04, trip.u < 1 && trip.goal < trip.from);
    drivers.forEach(d => {
      const [x, , a] = route(clamp(d.s, 0, LENGTH)), z = route(clamp(d.s, 0, LENGTH))[1], fx = -Math.cos(a), fz = Math.sin(a), px = you.x - x - Math.sin(a) * d.lane, pz = you.z - z - Math.cos(a) * d.lane, ahead = px * fx + pz * fz;
      if (!(walking && ahead > -.2 && ahead < 1.5 && Math.abs(px * fz - pz * fx) < .45)) d.s -= dt * d.v * (calm ? 0 : 1); if (d.s < 0) d.s += LENGTH;   // traffic waits for someone in the road
      ride(d.m, d.s, d.lane, .04, true); d.m.scale.setScalar(clamp(Math.min(d.s, LENGTH - d.s), .001, 1));
    });
  };

  /* ---------- offices ---------- */
  const spots = new Map(), hits = [], pane = () => skin(std({ color: '#6f8b9c', metalness: .82, roughness: .09, emissive: WARM, emissiveIntensity: 0 }), 'glass');
  const puffMap = paint(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const office = (k, glass, host) => { host.add(k.mesh(walls)); const p = k.panes(glass); if (p) { for (let i = 0; i < p.count; i++) p.setColorAt(i, new T.Color().setScalar(.5 + r() * .6)); p.receiveShadow = true; host.add(p); const f = k.frames(mat); f.castShadow = false; host.add(f); } };
  function place(id, x, z, stop = -1) {
    const root = new T.Group(), body = new T.Group(), g = new T.Group(); root.position.set(x, .012, z); root.add(body); body.add(g); scene.add(root);
    const k = new Kit(), glass = pane(), signs = [], o = { id, root, body, g, glass, signs, state: 'open', wake: 0, want: 0, hop: 0, phase: x * .31 + z * .33, stop };
    const face = (map, s) => { const m = new T.Mesh(new T.PlaneGeometry(s.w, s.h), new T.MeshBasicMaterial({ map, toneMapped: false })); m.position.set(s.x, s.y, s.z); g.add(m); signs.push(m.material); return m; };
    const tools = {
      k, g, mat, steam: () => new T.Sprite(new T.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, opacity: .7 })),
      sign(s) { k.box(s.w + .07, s.h + .07, .06, s.bg === '#ffffff' ? '#d4dde4' : '#ffffff', s.x, s.y - s.h / 2 - .035, s.z - .035); if (s.stand) k.box(.06, .5, .06, '#8a96a3', s.x - s.w * .4, s.y - .5, s.z - .04).box(.06, .5, .06, '#8a96a3', s.x + s.w * .4, s.y - .5, s.z - .04); return face(signFace(s), s); },
      screen(s) { return face(paint(176, 292, (x, W, H) => { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#002e6e'; x.fillRect(0, 0, W, 54); x.fillStyle = '#fff'; x.font = '700 24px "IBM Plex Sans", sans-serif'; x.textAlign = 'center'; x.fillText('Scan to pay', W / 2, 36);
        // a pattern that looks like a code but holds nothing to scan
        x.fillStyle = '#0b1526'; for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) if ((i * 7 + j * 13 + i * j * 3) % 5 < 2) x.fillRect(33 + i * 10, 84 + j * 10, 10, 10); for (const [a, b] of [[33, 84], [113, 84], [33, 164]]) { x.fillStyle = '#0b1526'; x.fillRect(a, b, 30, 30); x.fillStyle = '#fff'; x.fillRect(a + 6, b + 6, 18, 18); x.fillStyle = '#00baf2'; x.fillRect(a + 11, b + 11, 8, 8); }
        x.fillStyle = '#00baf2'; x.fillRect(24, 226, W - 48, 42); x.fillStyle = '#fff'; x.fillText('Pay', W / 2, 256); }), s); },
      ticker(s) {
        const t = paint(1024, 64, (x, W, H) => { x.fillStyle = '#062b19'; x.fillRect(0, 0, W, H); x.font = '700 40px "IBM Plex Mono", monospace'; x.textBaseline = 'middle'; let at = 10; for (const [a, c] of [['MARKETS', '#ffffff'], ['▲', '#52e08b'], ['NEWS', '#ffffff'], ['●', '#f7a823'], ['FUNDS', '#ffffff'], ['▲', '#52e08b'], ['ECONOMY', '#ffffff'], ['▼', '#ff8b7e']]) { x.fillStyle = c; x.fillText(a, at, H / 2 + 2); at += x.measureText(a).width + 24; } });
        t.wrapS = T.RepeatWrapping; const material = new T.MeshBasicMaterial({ map: t, toneMapped: false }); signs.push(material);
        for (const [len, x, z, ry] of [[s.w, 0, s.d / 2 + .01, 0], [s.d, s.w / 2 + .01, 0, Math.PI / 2], [s.w, 0, -s.d / 2 - .01, Math.PI], [s.d, -s.w / 2 - .01, 0, -Math.PI / 2]]) { const m = new T.Mesh(new T.PlaneGeometry(len, s.h), material); m.position.set(x, s.y, z); m.rotation.y = ry; const uv = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * len / 4.6); g.add(m); }
        return u => { t.offset.x = u % 1; };
      }
    };
    const made = makers[id](tools); o.h = made.h; o.tick = made.tick;
    office(k, glass, body);
    const hit = new T.Mesh(new T.BoxGeometry(2.6, made.h, 2.6), new T.MeshBasicMaterial({ visible: false })); hit.position.y = made.h / 2; hit.userData.id = id; root.add(hit); hits.push(hit);
    spots.set(id, o); return o;
  }

  /* Bosses that are still locked are building sites: poles, planks, barriers and a working crane. */
  function site(o) {
    const k = new Kit(), g = new T.Group(), y = '#ffc83d', H = Math.min(o.h, 2.6);
    for (const x of [-1.36, -.45, .45, 1.36]) for (const z of [-1.3, 1.3]) if (z < 0 || Math.abs(x) > 1) k.cyl(.03, H, '#8a96a3', x, 0, z, .03, 6);
    for (const x of [1.36]) for (const z of [-.45, .45]) k.cyl(.03, H, '#8a96a3', x, 0, z, .03, 6);
    for (let h = .85; h < H; h += .85) k.box(.16, .04, 2.6, '#c9a26b', 1.4, h, 0).box(2.8, .04, .16, '#c9a26b', 0, h, -1.36);
    for (const x of [-.95, -.32, .32, .95]) [0, 1, 2, 3, 4].forEach(i => k.box(.1, .2, .045, i % 2 ? '#ffffff' : '#ff7a1a', x - .2 + i * .1, .16, 1.46)), k.box(.04, .2, .04, '#5d6b78', x - .2, 0, 1.46).box(.04, .2, .04, '#5d6b78', x + .2, 0, 1.46);
    k.box(.15, o.h + 1, .15, y, -1.35, 0, -1.3); g.add(k.mesh(mat));
    const jib = moving(new Kit().box(2.7, .12, .12, y, .85).box(.36, .28, .26, '#5d6b78', -.55, -.12).box(.22, .26, .22, '#ffffff', 0, -.2).box(.02, .9, .02, '#42505d', 1.75, -.9).box(.34, .16, .22, '#ff7a1a', 1.75, -1.05), g); jib.position.set(-1.35, o.h + 1, -1.3);
    o.root.add(g); o.site = g; o.jib = jib;
  }

  /* The learner's own firm: one floor for each rank, with the Zen-Ai-Studio diamond on top. */
  const hq = (() => {
    const root = new T.Group(); root.position.set(2 * PX, .012, -RZ); scene.add(root);
    const lights = pane(); lights.emissiveIntensity = .5;
    const floors = [0, 1, 2, 3, 4, 5].map(i => { const f = new T.Group(), k = new Kit(), c = '#' + new T.Color('#0bb24a').lerp(new T.Color('#0067b1'), i / 5).getHexString(), w = 2.1 - i * .08; k.box(w - .05, .5, w - .15, '#dfe2e2').box(w + .06, .07, w - .04, c, 0, .49); k.windows(w - .05, .5, w - .15, 0, 0, 0, { gap: 1, size: [.335, .4] }); office(k, lights, f); f.position.y = i * .56; root.add(f); return f; });
    const gem = moving(new Kit().add(new T.OctahedronGeometry(.3), (x, y) => new T.Color('#0bb24a').lerp(new T.Color('#0067b1'), clamp(x + .5, 0, 1))), root, paint2);
    const hit = new T.Mesh(new T.BoxGeometry(2.4, 4, 2.4), new T.MeshBasicMaterial({ visible: false })); hit.position.y = 2; hit.userData.id = 'hq'; root.add(hit); hits.push(hit);
    const o = { id: 'hq', root, body: root, h: 1, n: 0, stop: -1, wake: 0, want: 0, hop: 0, phase: 2, state: 'lit', lights, set(n) { floors.forEach((f, i) => { f.visible = i < n; }); o.h = n * .56 + .9; o.n = n; }, tick(t, e) { gem.rotation.y = t * (.8 + e * 3); gem.position.y = o.n * .56 + .42; } };
    spots.set('hq', o); return o;
  })();
  [...STUDIO.board].forEach((e, i) => place(e.mission, ...spotOf(i), i));
  const ring = new T.Mesh(new T.RingGeometry(1.53, 1.6, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffc21f', toneMapped: false })); ring.position.y = .03; ring.scale.set(1.42, 1, 1.38); scene.add(ring);

  /* paper confetti when an office is switched on */
  const bits = new T.InstancedMesh(new T.PlaneGeometry(.13, .08), new T.MeshBasicMaterial({ side: T.DoubleSide }), 90); bits.visible = false; bits.frustumCulled = false; scene.add(bits);
  let party = null;
  function celebrate(o) { party = { at: clock, x: o.root.position.x, z: o.root.position.z, y: o.h, v: Array.from({ length: 90 }, () => [(Math.random() - .5) * 3.4, 2.4 + Math.random() * 3, (Math.random() - .5) * 3.4, Math.random() * 6]) }; const cs = ['#0bb24a', '#0067b1', '#ffc83d', '#ff6f61', '#ffffff']; party.v.forEach((_, i) => bits.setColorAt(i, new T.Color(cs[i % 5]))); bits.instanceColor.needsUpdate = true; bits.visible = true; }

  /* ---------- camera ---------- */
  const look = { az: HOME.az, el: HOME.el, zoom: 1, x: -2.1, y: 0, z: .5 }, goal = { ...look }; let base = 40;
  const pad = { left: 0, bottom: 0 };
  const MAP = Math.tan(26 * Math.PI / 360); let eye = 0, wide = 62;   // eye: 0 is the map, 1 is standing on the ground
  function fit() {
    const W = stage.clientWidth, H = stage.clientHeight, w = W - pad.left, h = H - pad.bottom;
    camera.aspect = W / H; camera.setViewOffset(W, H, -pad.left / 2, pad.bottom / 2, W, H); stage.style.setProperty('--left', pad.left + 'px'); stage.style.setProperty('--bottom', pad.bottom + 'px');
    base = Math.max(17 / (MAP * w / H), 10 / (MAP * h / H)); wide = W < H ? 74 : 62;
  }
  const from = new T.Vector3(), to = new T.Vector3(), foot = new T.Vector3(), ahead = new T.Vector3();
  function aim(t) {
    const az = look.az + (calm ? 0 : Math.sin(t * .22) * .045), d = base / look.zoom, u = eye * eye * (3 - 2 * eye);
    from.set(look.x + Math.sin(az) * Math.cos(look.el) * d, look.y + Math.sin(look.el) * d, look.z + Math.cos(az) * Math.cos(look.el) * d); to.set(look.x, look.y, look.z);
    if (u > 0) {
      foot.set(you.x, EYE + (calm ? 0 : Math.abs(Math.sin(you.bob * 4.4)) * .018), you.z); ahead.set(foot.x + Math.cos(you.h) * Math.cos(you.p) * 6, foot.y + Math.sin(you.p) * 6, foot.z - Math.sin(you.h) * Math.cos(you.p) * 6);
      from.lerp(foot, u); to.lerp(ahead, u);
    }
    const fov = 26 + (wide - 26) * u, near = u > .02 ? .06 : 1; if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    scene.fog.near = d * 1.05 * (1 - u) + 16 * u; scene.fog.far = d * 1.95 * (1 - u) + 78 * u;
    camera.position.copy(from); camera.lookAt(to); camera.updateMatrixWorld(); dome.position.set(from.x, -3, from.z); dome.visible = u > 0;
  }

  /* ---------- the stage on the page ---------- */
  const stage = document.createElement('div'); stage.className = 'world';
  stage.append(canvas);
  const tags = document.createElement('div'); tags.className = 'world-tags'; stage.append(tags);
  const bar = document.createElement('div'); bar.className = 'world-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Campus view');
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, ICON = { in: 'M12 5v14M5 12h14', out: 'M5 12h14', all: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', left: 'M4 5v5h5M4.5 10a8 8 0 1 1-.5 4', right: 'M20 5v5h-5M19.500 10a8 8 0 1 0 .5 4', night: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z', day: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5', pause: 'M9 5v14M15 5v14', play: 'M8 5l11 7-11 7Z' };
  const setButton = (b, d, name) => { b.innerHTML = icon(ICON[d]); b.title = name; b.setAttribute('aria-label', name); };
  for (const [d, name] of [['all', 'Show the whole roadmap'], ['in', 'Zoom in'], ['out', 'Zoom out'], ['left', 'Turn left'], ['right', 'Turn right'], ['night', 'Switch to night'], ['pause', 'Pause animations']]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.do = d; setButton(b, d, name); bar.append(b); }
  stage.append(bar);
  const motionButton = bar.querySelector('[data-do=pause]'), sayMotion = () => { setButton(motionButton, calm ? 'play' : 'pause', calm ? 'Play animations' : 'Pause animations'); if (calm) motionButton.insertAdjacentHTML('beforeend', '<span>Play</span>'); motionButton.classList.toggle('call', calm); }; motionButton.removeAttribute('aria-pressed'); sayMotion();
  let on = {}, hold = 0, travelled = false, clock = 0, last = 0, shown = false, seen = true, night = 0, nightGoal = 0, rise = calm ? 9 : 0, picked = null, pointed = null, raf = 0, busyUntil = 0, flying = null;
  const busy = (s = 1.2) => { busyUntil = performance.now() + s * 1000; wake(); };

  function tagFor(o, html, label, kind) {
    const b = document.createElement('button'); b.type = 'button'; b.className = `tag3d ${kind}`; b.dataset.id = o.id; b.innerHTML = html; b.setAttribute('aria-label', label); tags.append(b); o.tag = b;
    b.onmouseenter = b.onfocus = () => point(o.id); b.onmouseleave = b.onblur = () => point(null); b.onclick = () => act(o.id);
  }
  function point(id) { if (pointed === id) return; pointed = id; canvas.style.cursor = id ? 'pointer' : 'grab'; for (const o of spots.values()) { o.want = o.id === id ? 1 : o.id === picked ? .45 : 0; o.tag?.classList.toggle('near', o.id === id); } busy(); }
  function act(id) { const o = spots.get(id); o.hop = 1; busy(1.6); if (id === 'hq') { if (walking) walkTo('hq'); else { travel(FIRM); focus('hq'); } return; } on.choose(id); if (walking) walkTo(id); else focus(id); }
  function focus(id) { const o = spots.get(id), p = o.root.position; Object.assign(goal, { x: p.x * .92, y: .6, z: p.z + .6, zoom: Math.max(goal.zoom, stage.clientWidth < 720 ? 2.5 : 1.7) }); busy(1.8); }
  function overview() { Object.assign(goal, { x: -2.1, y: 0, z: .5, zoom: 1, el: HOME.el, az: HOME.az }); busy(1.8); }
  bar.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset.do;
    if (walking && (d === 'left' || d === 'right')) { you.path = null; you.turn = (you.turn ?? you.h) + (d === 'left' ? .7 : -.7); busy(1); return; } if (d === 'left') goal.az = turn(goal.az - .5); if (d === 'right') goal.az = turn(goal.az + .5);
    if (d === 'in') goal.zoom = clamp(goal.zoom * 1.3, 1, 3.2); if (d === 'out') { goal.zoom = clamp(goal.zoom / 1.3, 1, 3.2); if (goal.zoom < 1.05) Object.assign(goal, { x: 0, y: 0, z: .2 }); }
    if (d === 'all') overview();
    if (d === 'night') { nightGoal = 1 - nightGoal; setButton(b, nightGoal ? 'day' : 'night', nightGoal ? 'Switch to day' : 'Switch to night'); stage.classList.toggle('night', !!nightGoal); }
    if (d === 'pause') { calm = !calm; try { localStorage.setItem(MOTION, calm ? 'off' : 'on'); } catch {} sayMotion(); if (!calm) rise = 0; }
    busy(1.8);
  };

  /* ---------- on foot ---------- */
  const keys = new Set(), stick = { x: 0, y: 0 }, blocked = (x, z) => {
    if (inArch(x - GX, z - GZ)) return true; if (x < WX - 11 || x > EX - .25 || z < NZ + .25 || z > SZ - .25) return true;
    if (x < WX + .25 && Math.abs(z - GZ) > (x > WX - .4 ? 2.7 : 3.2)) return true;
    for (const o of spots.values()) { const p = o.root.position, g = o.site?.visible ? 1.6 : 1.48; if (Math.abs(x - p.x) < g && Math.abs(z - p.z) < g) return true; }
    if (((x - pond.x) / 2.9) ** 2 + ((z - pond.z) / 1.5) ** 2 < 1) return true;
    return trees.some(t => Math.abs(t[0] - x) < .2 && Math.abs(t[1] - z) < .2);
  };
  const step = (dx, dz) => { let went = false; if (dx && !blocked(you.x + dx, you.z)) { you.x += dx; went = true; } if (dz && !blocked(you.x, you.z + dz)) { you.z += dz; went = true; } return went; };
  const around = a => Math.atan2(Math.sin(a), Math.cos(a));
  const spotFor = id => { const p = spots.get(id).root.position; return [p.x, p.z + 3.35]; };
  const stand = id => { const [x, z] = spotFor(id); Object.assign(you, { x, z, h: Math.PI / 2, p: .21, path: null, then: null }); near = id; };
  const along = () => { let best = 0, gap = 1e9; for (let d = 0; d < LENGTH; d += .25) { const [x, z] = route(d), g = Math.hypot(x - you.x, z - you.z); if (g < gap) { gap = g; best = d; } } return best; };
  /* follow the road to an office and turn to face it */
  function walkTo(id, then) {
    const o = spots.get(id), end = id === 'hq' ? FIRM : stopAt(o.stop); if (calm) { stand(id); busy(1); then?.(); return; }
    const path = []; let d = you.x < X0 ? 0 : along(); if (you.x < GX + .3) path.push([GX + .6, GZ]); const dir = Math.sign(end - d) || 1; for (; (end - d) * dir > .4; d += dir * .5) { const [x, z, a] = route(d); path.push([x + Math.sin(a) * .42, z + Math.cos(a) * .42]); }
    path.push(spotFor(id)); let len = 0, x = you.x, z = you.z; for (const q of path) { len += Math.hypot(q[0] - x, q[1] - z); [x, z] = q; }
    help.hidden = true; Object.assign(you, { path, speed: Math.max(2.4, len / 6.5), face: Math.PI / 2, then, free: true }); busy(2);
  }
  function walk(dt) {
    const k = c => keys.has(c) ? 1 : 0, run = k('shift') ? 1.9 : 1;
    const go = clamp(k('w') + k('arrowup') - k('s') - k('arrowdown') - stick.y, -1, 1), side = clamp(k('d') - k('a'), -1, 1), spin = clamp(k('arrowleft') + k('q') - k('arrowright') - stick.x, -1, 1);
    if (go || side || spin) {
      you.path = null; you.then = null; you.h += spin * dt * 1.9; const v = 2 * run * dt, n = Math.max(1, Math.hypot(go, side)), c = Math.cos(you.h), q = Math.sin(you.h);
      if ((go || side) && step((c * go + q * side) / n * v, (-q * go + c * side) / n * v)) you.bob += v; busy(.4);
    } else if (you.path) {
      busy(.4); let v = you.speed * dt; const [tx, tz] = you.path[0], dx = tx - you.x, dz = tz - you.z, far = Math.hypot(dx, dz), last = you.path.length === 1, want = last && you.face != null && far < 1.2 ? you.face : Math.atan2(-dz, dx);
      you.h += around(want - you.h) * Math.min(1, dt * 5); you.p += ((last ? .21 : .04) - you.p) * Math.min(1, dt * 3); v = Math.min(v, last ? Math.max(.4, far * 3) * dt + .002 : v); you.bob += Math.min(v, .05);
      if (far <= Math.max(v, .03)) { you.path.shift(); if (you.free) { you.x = tx; you.z = tz; } if (!you.path.length) { you.path = null; you.turn = you.face; const f = you.then; you.then = null; f?.(); } }
      else if (you.free) { you.x += dx / far * v; you.z += dz / far * v; } else if (!step(dx / far * v, dz / far * v)) you.path = null;
    } else if (you.turn != null) { const a = around(you.turn - you.h); you.h += a * Math.min(1, dt * 5); if (Math.abs(a) < .01) you.turn = null; else busy(.4); }
    // the office you are standing in front of becomes the chosen job
    let now = null, gap = 2.9; for (const o of spots.values()) { const p = o.root.position, g = Math.hypot(you.x - p.x, (you.z - p.z - 1.5) * (you.z < p.z ? 3 : 1)); if (g < gap) { gap = g; now = o.id; } }
    if (now !== near) { near = now; if (near && near !== 'hq' && near !== picked && !you.path) on.choose(near); } else if (near && near !== 'hq' && near !== picked && near !== skip && !you.path && !hushed) on.choose(near);
    if (!near) skip = null; hushed = false; say();
  }
  let near = null, skip = null, hushed = false, said = '';
  const ask = document.createElement('div'); ask.className = 'world-ask'; ask.setAttribute('role', 'status'); stage.append(ask);
  function say() {
    const o = spots.get(picked); if (!o) return; const here = !walking || near === picked, state = walking && you.path ? 'going' : here ? o.state : 'far', key = `${walking}|${picked}|${state}`; if (key === said) return; said = key;
    ask.hidden = state === 'going'; if (ask.hidden) return; const name = o.name;
    ask.innerHTML = state === 'locked' ? `<p>${o.needs}</p>` : here ? `<button type="button">${state === 'lit' ? 'Visit' : 'Enter'} ${name}${touch ? '' : '<kbd>E</kbd>'}</button>` : `<button type="button" class="go">Walk to ${name}</button>`;
    const b = ask.querySelector('button'); if (b) b.onclick = () => here ? on.enter() : walkTo(picked);
  }
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  const VIEW = 'aistudio.view', mode = document.createElement('div'); mode.className = 'world-mode'; mode.setAttribute('role', 'group'); mode.setAttribute('aria-label', 'View');
  mode.innerHTML = '<button type="button" data-view="walk">Walk</button><button type="button" data-view="map">Map</button>'; stage.append(mode);
  const help = document.createElement('p'); help.className = 'world-help'; help.innerHTML = touch ? 'Use the stick to walk. Swipe sideways to look.' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows to walk, drag to look, click the ground to go there'; stage.append(help);
  const pad0 = document.createElement('div'); pad0.className = 'world-stick'; pad0.innerHTML = '<i></i>'; pad0.setAttribute('aria-hidden', 'true'); if (touch) stage.append(pad0);
  const push = e => { const b = pad0.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1, n = Math.max(1, Math.hypot(x, y)); stick.x = Math.abs(x) < .2 ? 0 : x / n; stick.y = Math.abs(y) < .15 ? 0 : y / n; pad0.firstChild.style.transform = `translate(${x / n * 30}px, ${y / n * 30}px)`; help.hidden = true; busy(); };
  pad0.onpointerdown = e => { pad0.setPointerCapture(e.pointerId); push(e); pad0.onpointermove = push; }; pad0.onpointerup = pad0.onpointercancel = () => { stick.x = stick.y = 0; pad0.onpointermove = null; pad0.firstChild.style.transform = ''; };
  function setView(v, keep) {
    const next = v === 'walk'; if (next && !walking && placed && picked) stand(picked); walking = next; placed = true; stage.classList.toggle('walking', walking); me.visible = !walking; ring.material.opacity = 1; you.path = null; keys.clear(); said = '';
    mode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); if (!walking) { overview(); if (picked) travel(stopAt(spots.get(picked).stop), true); } if (keep) try { localStorage.setItem(VIEW, v); } catch {}
    help.hidden = !walking; say(); busy(2.5);
  }
  let placed = false, back = null; mode.onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.view, true); };
  const WALK = ['w', 'a', 's', 'd', 'q', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'];
  addEventListener('keydown', e => {
    if (!shown || !seen || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || stage.getBoundingClientRect().bottom < innerHeight * .4) return; const k = e.key.toLowerCase();
    if (k === 'm') return setView(walking ? 'map' : 'walk', true); if (k === 'e' && picked && (!walking || near === picked) && !e.repeat) return on.enter();
    if (!walking) return;
    if (WALK.includes(k)) { if (k !== 'shift') { e.preventDefault(); help.hidden = true; } keys.add(k); busy(); }
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  /* drag turns the campus; a press without a drag picks an office */
  const ray = new T.Raycaster(), at = new T.Vector2(), fingers = new Map(); let drag = null, pinch = 0;
  const under = e => { const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(at, camera); return ray.intersectObjects(hits)[0]?.object.userData.id || null; };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.onpointerdown = e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { pinch = spread(); drag = null; } else drag = { x: e.clientX, y: e.clientY, az: goal.az, el: goal.el, h: you.h, p: you.p, moved: false }; };
  canvas.onpointermove = e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2 && pinch && !walking) { const s = spread(); goal.zoom = clamp(goal.zoom * s / pinch, 1, 3.2); pinch = s; busy(); return; }
    if (!drag) { if (e.pointerType === 'mouse') point(under(e)); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; try { canvas.setPointerCapture(e.pointerId); } catch {} canvas.style.cursor = 'grabbing'; point(null); }
    if (drag.moved && walking) { you.path = null; you.turn = null; you.h = drag.h + dx * .0042; if (e.pointerType === 'mouse') you.p = clamp(drag.p + dy * .003, -.5, .8); busy(); return; }
    if (drag.moved) { goal.az = turn(drag.az - dx * .006); if (e.pointerType === 'mouse') goal.el = clamp(drag.el + dy * .004, .3, 1.15); busy(); }
  };
  const lift = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; if (drag && !drag.moved && e.type === 'pointerup') { const id = under(e); if (id) act(id); else if (walking) { const g = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()); if (g && g.distanceTo(camera.position) < 24) { Object.assign(you, { path: [[g.x, g.z]], speed: 2.6, face: null, then: null, free: false }); help.hidden = true; busy(); } } } drag = null; canvas.style.cursor = 'grab'; };
  canvas.onpointerup = lift; canvas.onpointercancel = lift; canvas.onpointerleave = () => { if (!drag) point(null); };
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); goal.zoom = clamp(goal.zoom * Math.exp(-e.deltaY * .01), 1, 3.2); busy(); }, { passive: false });   // a plain scroll still scrolls the page

  /* for a slow computer: fewer pixels, no grass, and trees with a quarter fewer leaves */
  const lighten = () => { sharp.low = plain = true; renderer.setPixelRatio(1); renderer.setSize(stage.clientWidth, stage.clientHeight, false); kinds.forEach(k => { const g = k.far.geometry; g.setDrawRange(0, g.attributes.position.count - 170 * 6); }); busy(.5); };
  const sharp = { n: 0, t: 0, at: 0, low: false }, v3 = new T.Vector3(), white = new T.Color('#ffffff');
  function frame(now) {
    raf = 0; if (!shown || !seen) return;
    const hot = now < busyUntil || rise < 2.4 || party || flying || trip.u < 1 || you.path || Math.abs(eye - (walking ? 1 : 0)) > .001, still = calm;
    if (hot || !still) raf = requestAnimationFrame(frame);
    if (!hot && now - last < 31) return;
    const dt = Math.min(.06, (now - last) / 1000 || .016); last = now; if (!still) clock += dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 5.5); for (const q in look) look[q] += (goal[q] - look[q]) * k;
    if (Math.abs(night - nightGoal) > .001 || calm) {
      night += (nightGoal - night) * k; dusk.value = night; scene.environmentIntensity = 1.15 - night * .95; sun.intensity = 3.9 - night * 3.3; sun.color.set('#ffedd2').lerp(new T.Color('#8fa9e6'), night); scene.fog.color.set('#c3d0d6').lerp(new T.Color('#121b2b'), night); dome.material.color.set('#ffffff').lerp(new T.Color('#16233f'), night); bulb.color.set('#d9dcd8').lerp(new T.Color('#ffdf9e'), night); hq.lights.emissiveIntensity = .5 + night * .9;
    }
    const there = walking ? 1 : 0; eye = calm ? there : eye + clamp(there - eye, -dt / 1.7, dt / 1.7); if (walking && eye > .6) walk(dt);
    if (rise < 2.4) { rise += dt; renderer.shadowMap.needsUpdate = true; }
    for (const o of spots.values()) {
      o.wake += (o.want - o.wake) * Math.min(1, dt * 8); o.hop = Math.max(0, o.hop - dt * 1.6);
      const i = [...spots.keys()].indexOf(o.id), u = clamp((rise - i * .07) / .8, 0, 1), up = Math.max(.001, ease(u)), grow = 1 + o.wake * .03;
      o.root.scale.set(grow, up * grow, grow);
      o.t = (o.t ?? o.phase) + (still ? 0 : dt * (1 + o.wake * .6)); o.tick(o.t, calm ? 0 : o.wake);
      if (o.jib) o.jib.rotation.y = Math.sin(clock * .35 + o.phase) * 1.1 - .5;
      if (o.glass) {
        let lit = o.state === 'lit' ? 1 : 0; if (o.flick != null) { o.flick += dt; lit = o.flick > 1.5 ? 1 : Math.sin(o.flick * 31) + Math.sin(o.flick * 13) > .4 - o.flick ? 1 : 0; if (o.flick > 1.5) o.flick = null; }
        o.glass.emissiveIntensity = lit * (.75 + night * .9); o.signs.forEach(s => s.color.copy(white).multiplyScalar(lit ? 1 : 1 - night * .62));
      }
    }
    drive(clock, dt); sway(clock);
    if (party) { const s = clock - party.at; party.v.forEach((q, i) => { o3.position.set(party.x + q[0] * s * .7, party.y + q[1] * s - 2.3 * s * s, party.z + q[2] * s * .7); o3.rotation.set(q[3] + s * 5, q[3] * 2 + s * 4, 0); o3.scale.setScalar(clamp(3 - s, 0.001, 1)); o3.updateMatrix(); bits.setMatrixAt(i, o3.matrix); }); bits.instanceMatrix.needsUpdate = true; if (s > 3) { party = null; bits.visible = false; } }
    const p = spots.get(picked); ring.visible = !!p && !walking; if (p) { ring.position.x = p.root.position.x; ring.position.z = p.root.position.z; const q = still ? 0 : Math.sin(clock * 3) * .02; ring.scale.set(1.42 + q, 1, 1.38 + q); }
    if (flying) { flying.u += dt / .7; if (flying.u >= 1) { const f = flying; flying = null; f.done(); return; } }
    if (hot && rise > 2.4 && !sharp.low) { sharp.n++; sharp.t += now - sharp.at > 200 ? 16 : now - sharp.at; if (sharp.n === 50) { if (sharp.t / 50 > 30) lighten(); sharp.n = sharp.t = 0; } } sharp.at = now;   // a slow computer draws fewer pixels
    aim(clock); renderer.render(scene, camera); label();
  }
  // on the ground, an office behind another office keeps its label to itself
  const sight = new T.Raycaster(), aimAt = new T.Vector3();
  const hiddenBy = o => { aimAt.set(o.root.position.x, o.h * .75, o.root.position.z).sub(camera.position); const far = aimAt.length(); sight.set(camera.position, aimAt.normalize()); sight.far = far; const first = sight.intersectObjects(hits)[0]; return !!first && first.object.userData.id !== o.id; };
  function label() {
    const W = stage.clientWidth, H = stage.clientHeight, small = W < 620, ground = eye > .5;
    for (const o of spots.values()) {
      v3.set(o.root.position.x, o.h * Math.min(1, rise) + .45 + (o.id === 'acko' || o.id === 'zerodha' ? .5 : .15), o.root.position.z); const far = v3.distanceTo(camera.position); v3.project(camera);
      const x = (v3.x + 1) / 2 * W, y0 = (1 - v3.y) / 2 * H, y = ground ? Math.max(y0, 96) : y0, out = v3.z > 1 || x < 12 || x > W - 12 || y < 14 || y > H + 10 || (ground && (far > 13 || far < 2.6) && o.id !== picked) || (ground && o.id === near) || (ground && hiddenBy(o));
      o.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; o.tag.style.zIndex = o.id === pointed ? 999 : o.id === picked ? 998 : Math.round(500 - far * 5);
      o.tag.classList.toggle('mini', small && !ground && o.id !== picked && o.id !== pointed); o.tag.classList.toggle('out', out);
    }
  }
  const wake = () => { if (!raf && shown && seen) { raf = requestAnimationFrame(frame); } };
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; pad.left = on.inset?.().left || 0; pad.bottom = on.inset?.().bottom || 0; renderer.setSize(w, h, false); fit(); busy(.3); }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { last = performance.now(); wake(); } }, { rootMargin: '40px' }).observe(stage);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); shown = false; on.lost?.(); });

  return {
    el: stage,
    /* put the campus on the page with the learner's current progress */
    show(host, { offices, floors, fresh, choose, enter, lost, inset }) {
      on = { choose, enter, lost, inset }; host.replaceChildren(stage); shown = true; seen = true; tags.replaceChildren();
      for (const f of offices) {
        const o = spots.get(f.id); o.state = f.state; o.name = f.name; o.needs = f.needs; if (f.state === 'locked' && !o.site) site(o); if (o.site) o.site.visible = f.state === 'locked'; if (f.state !== 'locked') o.jib = null;
        tagFor(o, `<i>${f.state === 'lit' ? '✓' : o.stop + 1}</i><b>${f.name}</b>${f.state === 'lit' ? `<em>${'★'.repeat(f.stars)}</em>` : f.state === 'locked' ? '<svg class="lock" viewBox="0 0 16 16"><path d="M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0v2"/></svg>' : ''}`, `Stop ${o.stop + 1}, ${f.name}: ${f.state === 'lit' ? `shipped, ${f.stars} of 3 stars` : f.state === 'open' ? 'ready to fix' : 'locked'}`, f.state);
        gold[o.stop].visible = f.state === 'lit';
      }
      hq.set(floors); tagFor(hq, '<b>Your firm</b>', `Your firm, ${floors} of 6 floors`, 'mine');
      Object.assign(look, { x: 0, y: 0, z: .2, zoom: 1, el: HOME.el }); Object.assign(goal, look); renderer.shadowMap.needsUpdate = true; last = performance.now();
      if (fresh && spots.has(fresh) && !calm) { const o = spots.get(fresh); o.flick = 0; o.hop = 1; focus(fresh); travel(stopAt(o.stop), true); hold = 2.6; celebrate(o); const x = goal.x, z = goal.zoom, az = goal.az; setTimeout(() => { if (shown && !walking && goal.x === x && goal.zoom === z && goal.az === az) overview(); }, 3600); }   // unless the learner has moved on
      if (!placed) { let v = 'walk'; try { v = localStorage.getItem(VIEW) || v; } catch {} setView(v); eye = 0; }   // the first visit starts above the campus and comes down to the gate
      if (walking && fresh && spots.has(fresh)) { stand(fresh); skip = fresh; } else if (walking && back) { stand(back); } back = null; said = '';
      resize(); busy(2.6);
    },
    pick(id, move) {
      picked = id; const p = spots.get(id);
      for (const o of spots.values()) { o.want = o.id === pointed ? 1 : o.id === id ? .45 : 0; o.tag?.classList.toggle('on', o.id === id); if (o.stop >= 0) discs[o.stop].set(o.state, o.id === id); }
      if (hold) { const h = hold; hold = 0; setTimeout(() => { if (picked === id) { travel(stopAt(p.stop)); busy(3); } }, h * 1000); } else travel(stopAt(p.stop), !travelled);
      travelled = true; hushed = true; if (move && walking) { skip = near; walkTo(id); } else if (!walking && (move || stage.clientWidth < 720)) focus(id); said = ''; say(); busy(3);
    },
    /* fly to the front door, then go in */
    lighten,
    enter(id, done) {
      back = id; if (calm || !shown || !seen) return done(); const p = spots.get(id).root.position;
      if (walking) { if (near !== id) return done(); Object.assign(you, { path: [[p.x, p.z + 1.5]], speed: 2.8, face: Math.PI / 2, free: true, then: null }); said = ''; } else Object.assign(goal, { x: p.x, y: 1, z: p.z, zoom: 5.5, el: .34 });
      flying = { u: 0, done }; wake();
    },
    hide() { shown = false; keys.clear(); you.path = null; flying = null; party = null; bits.visible = false; },
    get stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, you: [you.x, you.z, you.h].map(v => +v.toFixed(2)), near, walking, textures: renderer.info.memory.textures, running: !!raf }; }
  };
}

let world = null;
export async function start() { if (!world) { await document.fonts?.ready; world = makeWorld(); } return world; }
