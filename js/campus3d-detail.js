/* The fine shapes of the campus: trees made of leaves, grass, shrubs, rocks, lamps, and smooth cars.
   All of it is worked out in code when the campus opens, so there are no model files to download. */
import * as T from '../vendor/three.module.min.js';
import { Kit } from './campus3d-buildings.js?v=arch3';
import { random } from './campus3d-look.js?v=arch3';

const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
/* a tapered round limb between two points */
export function limb(k, a, b, r1, r2, colour, seg = 8) {
  const d = b.clone().sub(a), g = new T.CylinderGeometry(r2, r1, d.length(), seg, 1, true).translate(0, d.length() / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return k.add(g, colour, a.x, a.y, a.z);
}
/* leaves keep the soft light of the whole crown, whichever way each one faces */
export function foliage(o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: T.DoubleSide, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;'); };
  m.customProgramCacheKey = () => 'leaf'; return m;
}
const ball = r => { const a = r() * Math.PI * 2, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); return V(Math.cos(a) * q, y, Math.sin(a) * q); };
function leaves(k, r, clumps, middle, count, size, low, high) {
  const [dark, light] = [new T.Color('#2f4a1f'), new T.Color('#8fb355')], sum = clumps.reduce((n, c) => n + c[3] * c[3], 0), c = new T.Color();
  for (let i = 0, tries = 0; i < count && tries < count * 4; tries++) {
    let pick = r() * sum, at = 0; while ((pick -= clumps[at][3] ** 2) > 0 && at < clumps.length - 1) at++;
    const [x, y, z, R] = clumps[at], d = ball(r), far = .8 + r() * .32, p = V(x + d.x * R * far, y + d.y * R * far * .9, z + d.z * R * far);
    if (clumps.some((q, j) => j !== at && Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) < q[3] * .74)) continue; i++;
    const n = p.clone().sub(middle).normalize().lerp(d, .45).normalize(), flat = d.clone().add(ball(r).multiplyScalar(.9)).normalize(), along = ball(r).cross(flat).normalize(); along.y -= .35; along.normalize();
    const side = along.clone().cross(flat).normalize(), L = size * (.7 + r() * .6), w = L * .3, tip = p.clone().addScaledVector(along, L), m = p.clone().addScaledVector(along, L * .45);
    c.copy(dark).lerp(light, Math.min(1, Math.max(0, (p.y - low) / (high - low) * .62 + (far - .8) * .7 + (r() - .5) * .3)));
    for (const q of [p, m.clone().addScaledVector(side, w), tip, p, tip, m.clone().addScaledVector(side, -w)]) { k.p.push(q.x, q.y, q.z); k.n.push(n.x, n.y, n.z); k.c.push(c.r, c.g, c.b); }
  }
}
const core = (k, [x, y, z, R], detail, size) => k.add(new T.IcosahedronGeometry(R * size, detail).scale(1, .9, 1), '#2b421d', x, y, z);

/* A tree in two versions of the same shape: near has every leaf, far has fewer and larger ones. */
export function tree(seed, tall) {
  const make = near => {
    const r = random(seed), k = new Kit(), clumps = [[0, 1 + tall * .25, 0, .34]], bark = '#5d4a39', n = 9;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 * 2 + r() * .6, u = i / n, q = (.34 - u * .16) * (1 - tall * .35); clumps.push([Math.cos(a) * q, .74 + u * (.5 + tall * .5) + r() * .06, Math.sin(a) * q, .2 + r() * .09 - u * .03]); }
    const seg = near ? 12 : 6, bends = [V(0, 0, 0), V(.012, .18, .008), V(-.008, .4, .014), V(.01, .66, 0), V(0, 1, 0)], wide = [.062, .042, .036, .028, .014]; for (let i = 0; i < 4; i++) limb(k, bends[i], bends[i + 1], wide[i], wide[i + 1], bark, seg);
    if (near) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + .4; limb(k, V(Math.cos(a) * .03, .09, Math.sin(a) * .03), V(Math.cos(a) * .12, -.01, Math.sin(a) * .12), .026, .008, bark, 6); }
    clumps.slice(1, near ? 9 : 5).forEach(c => limb(k, V(0, Math.max(.36, c[1] - .34), 0), V(c[0] * .85, c[1], c[2] * .85), .02, .006, bark, near ? 7 : 4));
    clumps.forEach(c => core(k, c, near ? 2 : 1, .8)); leaves(k, r, clumps, V(0, .9, 0), near ? 3600 : 760, near ? .066 : .12, .5, 1.35 + tall * .4);
    return k.mesh(null).geometry;
  };
  return { near: make(true), far: make(false) };
}
export function shrub() {
  const r = random(5), k = new Kit(), clumps = [[0, .14, 0, .15], [.09, .11, .05, .1], [-.09, .12, -.03, .11], [.01, .11, -.09, .1], [-.03, .1, .09, .1]];
  clumps.forEach(c => core(k, c, 1, .84)); leaves(k, r, clumps, V(0, .06, 0), 420, .05, .02, .3); return k.mesh(null).geometry;
}
/* a tuft of grass blades, each one tapered and bent */
export function tuft() {
  const r = random(9), p = [], n = [], c = [], low = new T.Color('#3b5220'), high = new T.Color('#8ba452');
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * .17, x = Math.cos(a) * q, z = Math.sin(a) * q, b = r() * 6.28, w = .005 + r() * .004, h = .035 + r() * .05, lean = h * (.2 + r() * .6), t = r() * 6.28;
    p.push(x - Math.cos(b) * w, 0, z - Math.sin(b) * w, x + Math.cos(b) * w, 0, z + Math.sin(b) * w, x + Math.cos(t) * lean, h, z + Math.sin(t) * lean); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); c.push(low.r, low.g, low.b, low.r, low.g, low.b, high.r, high.g, high.b);
  }
  const g = new T.BufferGeometry(); [['position', p], ['normal', n], ['color', c]].forEach(([name, v]) => g.setAttribute(name, new T.Float32BufferAttribute(v, 3))); return g;
}
export function rock() {
  const g = new T.IcosahedronGeometry(.16, 6), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + Math.sin(x * 19 + y * 11) * .12 + Math.sin(z * 25 - y * 17) * .09 + Math.sin(x * 47 + z * 41) * .03; q.setXYZ(i, x * k, y * k * .62, z * k); }
  g.deleteAttribute('uv'); return smooth(g);
}
/* shared corners, so light runs smoothly over the surface */
function smooth(g) {
  const p = g.attributes.position, sums = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; g.computeVertexNormals(); const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i)) || sums.set(key(i), V(0, 0, 0)).get(key(i)); s.add(V(n.getX(i), n.getY(i), n.getZ(i))); }
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i)).clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); } return g;
}
/* a street lamp: a footing, a tapered pole, a curved arm and a lamp head */
export function lamp(k, x, z, a) {
  const c = '#59636a', to = u => V(x + Math.sin(a) * u, 0, z + Math.cos(a) * u), at = (u, y) => to(u).setY(y); k.cyl(.045, .05, c, x, 0, z, .04, 16).cyl(.03, .1, c, x, .05, z, .022, 16).cyl(.02, .86, c, x, .13, z, .014, 14);
  const pts = [at(0, .98), at(.015, 1.04), at(.06, 1.08), at(.13, 1.095), at(.2, 1.085)]; for (let i = 0; i < 4; i++) limb(k, pts[i], pts[i + 1], .013, .012, c, 10);
  return k.add(new T.SphereGeometry(1, 18, 10).scale(.045, .022, .11), '#3f484e', at(.28, 0).x, 1.072, at(.28, 0).z, 0, a);
}

/* ---------- vehicles ---------- */
const curve = pts => { const s = new T.SplineCurve(pts.map(q => new T.Vector2(...q))).getPoints(pts.length * 14); return x => { let i = 1; while (i < s.length - 1 && s[i].x < x) i++; const a = s[i - 1], b = s[i], u = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x || 1))); return a.y + (b.y - a.y) * u; }; };
/* a smooth skin stretched over rounded ribs that run from one end to the other */
function loft(x0, x1, rib, n = 44, ring = 36, square = 3.4) {
  const p = [], ix = [], pow = v => Math.sign(v) * Math.abs(v) ** (2 / square);
  for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * (.5 - Math.cos(u * Math.PI) / 2), [w, a, b, lean = 0] = rib(x); for (let j = 0; j < ring; j++) { const t = j / ring * Math.PI * 2, v = pow(Math.sin(t)); p.push(x, (a + b) / 2 + (b - a) / 2 * v, w * pow(Math.cos(t)) * (1 - lean * (v + 1) / 2)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring, c = a + ring, d = b + ring; ix.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const top = Math.floor(n / 2) * ring + ring / 4; if (g.attributes.normal.getY(top) < 0) { g.setIndex(ix.map((v, i) => ix[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i])); g.computeVertexNormals(); } return g;
}
/* two colours with a clean edge between them: triangles that cross the line where f is 0 are cut along it */
function split(k, geo, f, above, below) {
  const g = geo.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, A = new T.Color(above), B = new T.Color(below), mix = (a, b) => { const u = a[6] / (a[6] - b[6]); return a.map((v, i) => i === 6 ? 0 : v + (b[i] - v) * u); };
  const put = (vs, c) => { for (let i = 1; i < vs.length - 1; i++) for (const v of [vs[0], vs[i], vs[i + 1]]) { k.p.push(v[0], v[1], v[2]); k.n.push(v[3], v[4], v[5]); k.c.push(c.r, c.g, c.b); } };
  for (let i = 0; i < p.count; i += 3) {
    const t = [0, 1, 2].map(j => { const q = [p.getX(i + j), p.getY(i + j), p.getZ(i + j)]; return [...q, n.getX(i + j), n.getY(i + j), n.getZ(i + j), f(...q)]; }), over = [], under = [];
    t.forEach((a, j) => { const b = t[(j + 1) % 3]; (a[6] > 0 ? over : under).push(a); if (a[6] > 0 !== b[6] > 0) { const m = mix(a, b); over.push(m); under.push(m); } });
    if (over.length > 2) put(over, A); if (under.length > 2) put(under, B);
  }
  return k;
}
const egg = (k, x, y, z, a, b, c, colour) => k.add(new T.SphereGeometry(1, 18, 12).scale(a, b, c), colour, x, y, z);
function wheel(k, x, z, s = .078, w = 1) {
  const o = Math.sign(z); k.add(new T.TorusGeometry(s * .73, s * .27, 14, 36).scale(1, 1, 1.35 * w), '#16181a', x, s, z).add(new T.CylinderGeometry(s * .56, s * .56, .03 * w, 30), '#565e63', x, s, z, Math.PI / 2).add(new T.TorusGeometry(s * .54, s * .045, 8, 30), '#cfd5d8', x, s, z + o * .02 * w);
  for (let i = 0; i < 5; i++) k.add(new T.BoxGeometry(s * .13, s * .5, .012).translate(0, s * .27, 0), '#cfd5d8', x, s, z + o * .02 * w, 0, 0, i / 5 * Math.PI * 2); return k.add(new T.CylinderGeometry(s * .13, s * .13, .02, 16), '#e3e7e9', x, s, z + o * .022 * w, Math.PI / 2);
}
export function car(paint) {
  const k = new Kit(), GLASS = '#10171d', wide = curve([[-.44, .06], [-.428, .135], [-.37, .176], [-.2, .187], [.1, .187], [.34, .178], [.415, .14], [.44, .06]]), top = curve([[-.44, .165], [-.425, .212], [-.36, .238], [-.2, .25], [.12, .248], [.33, .215], [.41, .185], [.44, .14]]), low = curve([[-.44, .12], [-.41, .078], [-.2, .066], [.2, .066], [.41, .076], [.44, .11]]);
  k.add(loft(-.44, .44, x => [wide(x), low(x), top(x)], 56), paint);
  const roof = curve([[-.36, .235], [-.3, .28], [-.2, .342], [-.1, .366], [.02, .364], [.1, .33], [.19, .275], [.25, .236]]);
  split(k, loft(-.36, .25, x => [.168, .2, roof(x), .24], 72, 48, 3.8), (x, y, z) => Math.max(y - .347, Math.min(.011 - Math.abs(x + .055), Math.abs(z) - .1)), paint, GLASS);
  for (const z of [-1, 1]) {
    for (const x of [-.265, .27]) { k.add(new T.CylinderGeometry(.097, .097, .03, 36), '#0d0f11', x, .084, z * .172, Math.PI / 2).add(new T.TorusGeometry(.098, .0085, 10, 30, Math.PI), paint, x, .082, z * .184); wheel(k, x, z * .178); }
    egg(k, .405, .172, z * .118, .03, .016, .036, '#f4f7f8'); egg(k, -.418, .198, z * .122, .016, .018, .04, '#b01818'); egg(k, .135, .268, z * .2, .02, .015, .024, paint); k.add(new T.BoxGeometry(.012, .008, .03), '#20262b', .135, .26, z * .182);
    for (const x of [.125, -.055, -.21]) k.add(new T.BoxGeometry(.003, .135, .003), '#23282c', x, .165, z * .1875); for (const x of [-.02, -.18]) k.add(new T.CapsuleGeometry(.005, .03, 4, 8).rotateZ(Math.PI / 2), '#d6dadd', x, .213, z * .19);
    k.add(new T.BoxGeometry(.4, .014, .012), '#191c1f', 0, .075, z * .178);
  }
  k.box(.016, .03, .17, '#15191c', .436, .105, 0).box(.018, .022, .075, '#f2f2ee', .442, .08, 0).box(.018, .024, .085, '#f2f2ee', -.438, .13, 0).box(.016, .02, .24, '#1a1e21', -.432, .076, 0).cyl(.0035, .05, '#23282c', -.2, .34, 0, .002, 6); return k;
}
/* the delivery van */
export function van() {
  const k = new Kit(), blue = '#2874f0', yel = '#ffe11b', cab = '#eceff1'; k.box(.62, .36, .36, blue, -.13, .11, 0, 0, .03).box(.624, .045, .366, yel, -.13, .2).box(.86, .05, .3, '#20262b', 0, .075);
  const nose = curve([[.17, .44], [.26, .44], [.33, .4], [.395, .275], [.44, .245], [.465, .15]]); split(k, loft(.17, .465, x => [.168 - Math.max(0, x - .4) * .35, .08, nose(x), .08], 48, 48, 6), (x, y, z) => Math.min(y - .268, .405 - y, Math.max(Math.min(x - .3, .142 - Math.abs(z)), Math.min(x - .205, .29 - x, Math.abs(z) - .12))), '#10171d', cab);
  for (const z of [-1, 1]) { for (const x of [-.3, .31]) { k.add(new T.CylinderGeometry(.092, .092, .03, 32), '#0d0f11', x, .084, z * .164, Math.PI / 2); wheel(k, x, z * .172); } egg(k, .452, .185, z * .115, .016, .022, .03, '#f6f8f8'); k.box(.012, .05, .03, '#b01818', -.445, .16, z * .14).box(.014, .05, .03, '#20262b', .33, .28, z * .2); for (const y of [.16, .3, .42]) k.box(.6, .006, .004, '#1c56b8', -.13, y, z * .181); }
  return k.box(.014, .05, .2, '#15191c', .462, .105).box(.02, .03, .34, '#2a3036', .455, .075).box(.006, .3, .006, '#1c56b8', -.442, .14, 0);
}
/* a delivery rider on a scooter */
export function scooter() {
  const k = new Kit(), o = '#fc8019', j = '#31414f', skinTone = '#9a6a48'; for (const x of [.19, -.17]) { k.add(new T.TorusGeometry(.046, .016, 12, 32), '#15181a', x, .062, 0).add(new T.CylinderGeometry(.034, .034, .02, 24), '#b9c0c4', x, .062, 0, Math.PI / 2); }
  k.add(loft(-.25, .03, x => [.05 - Math.max(0, -x - .18) * .4, .09 + Math.max(0, -x - .15) * .6, .2 - Math.max(0, x + .06) * .6], 24, 24, 2.6), '#c62828').box(.16, .02, .085, '#2a2f34', .07, .085).box(.2, .028, .085, '#17191b', -.1, .195); limb(k, V(.13, .09, 0), V(.175, .28, 0), .028, .02, '#c62828', 16); egg(k, .18, .27, 0, .03, .028, .032, '#c62828'); egg(k, .207, .272, 0, .008, .014, .016, '#fff6da'); limb(k, V(.19, .12, 0), V(.19, .062, 0), .012, .012, '#8d969b', 10); egg(k, .19, .112, 0, .045, .014, .02, '#c62828');
  for (const z of [-1, 1]) { limb(k, V(.17, .295, 0), V(.15, .305, z * .085), .006, .007, '#1b1f23', 8); limb(k, V(.155, .3, z * .07), V(.15, .345, z * .1), .003, .003, '#6f787d', 6); egg(k, .15, .352, z * .102, .006, .012, .016, '#4c565c');
    limb(k, V(-.06, .225, z * .03), V(.055, .215, z * .045), .026, .021, j, 12); limb(k, V(.055, .215, z * .045), V(.06, .105, z * .04), .02, .015, j, 12); egg(k, .075, .1, z * .04, .028, .012, .014, '#16181a'); egg(k, .055, .215, z * .045, .022, .022, .022, j); limb(k, V(-.035, .37, z * .05), V(.05, .31, z * .075), .017, .014, o, 12); limb(k, V(.05, .31, z * .075), V(.145, .308, z * .072), .014, .011, o, 12); egg(k, .148, .308, z * .074, .013, .012, .013, skinTone); egg(k, -.035, .37, z * .05, .02, .02, .02, o); }
  k.add(new T.CapsuleGeometry(.045, .1, 8, 20).scale(.85, 1, 1.15), o, -.05, .305, 0); egg(k, -.03, .42, 0, .02, .022, .02, skinTone); egg(k, -.025, .463, 0, .046, .048, .044, '#f2f4f5'); egg(k, .002, .46, 0, .026, .02, .034, '#14181b'); return k.box(.16, .17, .17, o, -.2, .215, 0, 0, .014).box(.162, .012, .172, '#ffffff', -.2, .3);
}

/* ---------- the grand arch at the entrance ----------
   A stone gateway: a tall middle arch over the road, a small arch for walkers on each side, fluted columns, a carved
   cornice, a name panel, and domes on top. It is modelled facing along x, with its middle on the spot (0, 0, 0). */
const HALF = { main: 1.08, side: .36, at: 1.9 };
function column(k, x, z, c) {
  k.box(.4, .34, .4, c.trim, x, 0, z).box(.34, .06, .34, c.light, x, .34, z).add(new T.TorusGeometry(.14, .03, 14, 48), c.light, x, .43, z, Math.PI / 2).cyl(.125, 2.22, c.light, x, .42, z, .108, 48);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; k.add(new T.CylinderGeometry(.0085, .0105, 2.06, 6), c.light, x + Math.sin(a) * .115, 1.52, z + Math.cos(a) * .115); }
  k.add(new T.TorusGeometry(.115, .022, 12, 48), c.gold, x, 2.6, z, Math.PI / 2).cyl(.115, .13, c.light, x, 2.62, z, .17, 48).box(.4, .07, .4, c.light, x, 2.74, z);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.add(new T.SphereGeometry(1, 12, 10).scale(.03, .055, .03), c.gold, x + Math.sin(a) * .145, 2.68, z + Math.cos(a) * .145); }
  return k.box(.42, .39, .42, c.stone, x, 2.81, z);
}
function dome(k, y, z, r, c) {
  k.cyl(r * 1.1, r * .1, c.light, 0, y, z, r * 1.06, 64).add(new T.TorusGeometry(r * 1.02, r * .05, 12, 72), c.gold, 0, y + r * .13, z, Math.PI / 2);
  const side = new T.SplineCurve([[1, .12], [1.04, .34], [.95, .66], [.72, .95], [.4, 1.14], [.14, 1.27], [.04, 1.4]].map(([a, b]) => new T.Vector2(a * r, b * r))).getPoints(40);
  k.add(new T.LatheGeometry([...side].reverse().map(q => new T.Vector2(q.x, q.y)).reverse(), 72), c.dome, 0, y, z);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let j = 0; j < 36; j += 4) limb(k, V(Math.sin(a) * side[j].x, y + side[j].y, z + Math.cos(a) * side[j].x), V(Math.sin(a) * side[j + 4].x, y + side[j + 4].y, z + Math.cos(a) * side[j + 4].x), r * .018, r * .018, c.gold, 6); }
  egg(k, 0, y + r * 1.42, z, r * .1, r * .08, r * .1, c.gold); egg(k, 0, y + r * 1.58, z, r * .065, r * .09, r * .065, c.gold); return k.add(new T.ConeGeometry(r * .035, r * .34, 16), c.gold, 0, y + r * 1.8, z);
}
/* a small domed pavilion on slim pillars */
function pavilion(k, y, z, c) {
  k.box(.78, .1, .78, c.light, 0, y, z).cyl(.31, .06, c.trim, 0, y + .1, z, .31, 48); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2, x = Math.sin(a) * .25, w = Math.cos(a) * .25; k.cyl(.026, .42, c.light, x, y + .16, z + w, .02, 16).box(.07, .03, .07, c.light, x, y + .56, z + w); }
  k.cyl(.34, .05, c.light, 0, y + .58, z, .38, 48).cyl(.3, .05, c.trim, 0, y + .63, z, .28, 48); return dome(k, y + .67, z, .27, c);
}
export function arch() {
  const k = new Kit(), c = { stone: '#dcc7a0', light: '#f1e6cf', trim: '#c9b084', gold: '#c99a2e', dome: '#f4efe4' }, turned = (g, colour, x = 0, y = 0, z = 0) => k.add(g.rotateY(Math.PI / 2), colour, x, y, z);
  // the body: one slab of stone with three arched openings cut through it
  const q = new T.Shape(), gap = (m, w, spring) => { q.lineTo(m - w, 0); q.lineTo(m - w, spring); q.absarc(m, spring, w, Math.PI, 0, true); q.lineTo(m + w, 0); }; q.moveTo(-2.75, 0); gap(-HALF.at, HALF.side, 1); gap(0, HALF.main, 1.5); gap(HALF.at, HALF.side, 1); q.lineTo(2.75, 0); q.lineTo(2.75, 3.2); q.lineTo(-2.75, 3.2); q.lineTo(-2.75, 0);
  turned(new T.ExtrudeGeometry(q, { depth: .86, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 3, curveSegments: 64 }).translate(0, 0, -.43), c.stone);
  // ribs across the ceiling of the middle arch
  for (const x of [-.3, 0, .3]) turned(new T.TorusGeometry(HALF.main - .005, .028, 10, 72, Math.PI), c.light, x, 1.5, 0);
  for (const e of [-1, 1]) {
    const x = e * .46;
    for (const [m, w, s, t] of [[0, HALF.main, 1.5, .058], [-HALF.at, HALF.side, 1, .035], [HALF.at, HALF.side, 1, .035]]) {
      turned(new T.TorusGeometry(w + t, t, 14, 96, Math.PI), c.light, x, s, m); turned(new T.TorusGeometry(w + t * 2.4, t * .35, 10, 96, Math.PI), c.gold, x, s, m);
      for (const g of [-1, 1]) k.box(.1, s - .06, t * 2, c.light, x, 0, m + g * (w + t)).box(.16, .08, t * 3.2, c.trim, x, s - .07, m + g * (w + t));
      k.box(.16, t * 5.4, t * 3, c.light, x + e * .02, s + w - t * .6, m).box(.17, t * 3.4, t * 1.6, c.gold, x + e * .025, s + w + t * .4, m);
    }
    for (const z of [-2.5, -1.33, 1.33, 2.5]) column(k, e * .66, z, c);
    // a green and a blue roundel beside the arch, and carved panels over the small arches
    for (const [z, colour] of [[-1.9, '#0bb24a'], [1.9, '#0067b1']]) { k.add(new T.CylinderGeometry(.17, .17, .05, 56), colour, x, 2.36, z, 0, 0, Math.PI / 2); turned(new T.TorusGeometry(.18, .025, 12, 64), c.gold, x + e * .02, 2.36, z); turned(new T.TorusGeometry(.1, .01, 8, 48), '#ffffff', x + e * .028, 2.36, z); k.box(.04, .42, .62, c.light, x, 1.62, z).box(.05, .3, .5, c.trim, x, 1.68, z); for (let i = -2; i <= 2; i++) egg(k, x + e * .03, 1.83, z + i * .09, .012, .1, .03, c.light); }
  }
  // the cornice: stepped mouldings with a row of small blocks beneath
  k.box(1.8, .09, 5.86, c.light, 0, 3.2).box(1.94, .07, 6, c.trim, 0, 3.32).box(2.06, .08, 6.12, c.light, 0, 3.39); for (let i = 0; i < 46; i++) for (const e of [-1, 1]) k.box(.07, .07, .07, c.light, e * .86, 3.27, -2.9 + i * 5.8 / 45);
  // the name panel stands above it
  k.box(.92, .98, 4.1, c.stone, 0, 3.47).box(1.02, .07, 4.2, c.light, 0, 3.47).box(1.06, .09, 4.26, c.light, 0, 4.42).box(1.14, .05, 4.34, c.gold, 0, 4.51); for (const e of [-1, 1]) { k.box(.05, .72, 3.6, c.gold, e * .46, 3.6).box(.05, .64, 3.52, '#12324d', e * .472, 3.64); for (const z of [-1.94, 1.94]) k.box(.06, .8, .16, c.light, e * .47, 3.56, z); }
  for (const z of [-2.55, 2.55]) pavilion(k, 3.47, z, c); for (const z of [-1.5, 1.5]) pavilion(k, 4.56, z, c);
  k.cyl(.66, .12, c.light, 0, 4.56, 0, .64, 72).cyl(.56, .3, c.stone, 0, 4.68, 0, .56, 72); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.cyl(.03, .3, c.light, Math.sin(a) * .57, 4.68, Math.cos(a) * .57, .026, 14); } dome(k, 4.98, 0, .56, c);
  // lanterns on chains
  for (const z of [0, -HALF.at, HALF.at]) { const y = z ? 1.06 : 2.08, top = z ? 1.34 : 2.56; limb(k, V(0, y + .1, z), V(0, top, z), .006, .006, '#5a4a2a', 8); k.cyl(.05, .03, c.gold, 0, y + .07, z, .02, 20).cyl(.03, .02, c.gold, 0, y - .075, z, .05, 20); }
  return k;
}
export const LANTERNS = [[0, 2.08, 0], [0, 1.06, -HALF.at], [0, 1.06, HALF.at]];
/* can someone stand here? x and z are measured from the middle of the arch */
export const inArch = (x, z) => Math.abs(x) < .98 && Math.abs(z) < 2.95 && !(Math.abs(z) < .9 || (Math.abs(Math.abs(z) - HALF.at) < .24));
