/* The twelve client offices as original designs in each company's brand colours. A still shape goes into one merged mesh (Kit); only moving parts are separate.
   Each maker returns { h, tick(t, e) }: h is the height, t the time, e how "awake" it is (0 idle, 1 pointed at). */
import * as T from '../vendor/three.module.min.js';

const WHITE = '#ffffff', GLASS = '#4a6475', GOLD = '#d9a520';
const tint = c => new T.Color(c);

/* a box with softly rounded edges, the way real walls and metal catch the light */
export function rounded(w, h, d, R, s = 2) {
  const g = new T.BoxGeometry(1, 1, 1, 2 * s + 1, 2 * s + 1, 2 * s + 1), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = new T.Vector3(), cut = u => { const i = Math.round((u + .5) * (2 * s + 1)), low = i <= s; return [low ? -1 : 1, low ? 1 - i / s : (i - s - 1) / s]; };
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)].map(cut), t = c.map(([q, u]) => q * Math.tan(u * Math.PI / 4)); v.set(...t).normalize();
    p.setXYZ(i, ...c.map(([q], j) => q * (half[j] - R) + v.getComponent(j) * R)); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; }
  /* colour: one colour, or a function of a triangle's centre for stripes and gradients */
  add(geo, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shear = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
    g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal, f = typeof colour === 'function' ? colour : null, k = f ? null : tint(colour);
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      for (let j = i; j < i + 3; j++) {
        const c = f ? f(f.smooth ? p.getX(j) : cx, f.smooth ? p.getY(j) : cy, f.smooth ? p.getZ(j) : cz) : k;
        this.p.push(p.getX(j) + x + shear * (p.getY(j) + y), p.getY(j) + y, p.getZ(j) + z); this.n.push(n.getX(j), n.getY(j), n.getZ(j)); this.c.push(c.r, c.g, c.b);
      }
    }
    return this;
  }
  box(w, h, d, c, x = 0, y = 0, z = 0, shear = 0, edge = 0) { const t = Math.min(w, h, d), R = edge || Math.min(.028, t * .2); return this.add(t < .03 ? new T.BoxGeometry(w, h, d) : rounded(w, h, d, R, t < .09 ? 1 : 2), c, x, y + h / 2, z, 0, 0, 0, shear); }
  cyl(r, h, c, x = 0, y = 0, z = 0, r2 = r, seg = 40) { return this.add(new T.CylinderGeometry(r2, r, h, seg), c, x, y + h / 2, z); }
  /* a run of tall panes: shop fronts and entrances */
  front(w, h, x, y, z, ry = 0) { const n = Math.max(1, Math.round(w / .4)); for (let i = 0; i < n; i++) { const a = -w / 2 + w / n * (i + .5); this.w.push([x + Math.cos(ry) * a, y + h / 2, z - Math.sin(ry) * a, ry, w / n - .03, h, 1]); } return this; }
  /* a parapet, two cooling units and a pipe run on a flat roof */
  roof(w, d, x, y, z) {
    const c = '#cfd3d4', m = '#a9b1b5';
    this.box(w, .11, .06, c, x, y, z + d / 2 - .03).box(w, .11, .06, c, x, y, z - d / 2 + .03).box(.06, .11, d - .12, c, x + w / 2 - .03, y, z).box(.06, .11, d - .12, c, x - w / 2 + .03, y, z);
    for (const [a, b] of [[.22, -.2], [-.12, -.24]]) {
      const X = x + w * a, Z = z + d * b; this.box(.28, .18, .24, m, X, y + .03, Z).cyl(.088, .014, '#2b3136', X, y + .21, Z, .088, 28).add(new T.TorusGeometry(.088, .007, 8, 32), '#dfe3e5', X, y + .228, Z, Math.PI / 2);
      for (let i = 0; i < 6; i++) this.add(new T.BoxGeometry(.07, .004, .026).rotateX(.35).translate(.044, 0, 0), '#8a949a', X, y + .229, Z, 0, i / 6 * Math.PI * 2); this.cyl(.018, .014, '#dfe3e5', X, y + .226, Z, .018, 14);
      for (let i = 0; i < 5; i++) this.add(new T.BoxGeometry(.22, .01, .012), '#6f7a80', X, y + .065 + i * .026, Z + .122); for (const q of [-.1, .1]) this.add(new T.BoxGeometry(.03, .03, .24), '#59636a', X + q, y + .015, Z);
    }
    this.cyl(.11, .2, '#2f6fa8', x + w * .3, y + .05, z + d * .22, .1, 32).cyl(.06, .03, '#25567f', x + w * .3, y + .25, z + d * .22, .04, 24).cyl(.012, .34, '#c8ced1', x - w * .38, y, z - d * .36, .004, 10);
    return this.add(new T.CylinderGeometry(.016, .016, w * .5, 14), '#8d969b', x - w * .12, y + .055, z + d * .08, 0, 0, Math.PI / 2).box(.16, .2, .16, '#b9bfc2', x - w * .3, y, z + d * .18);
  }
  /* rows of windows on the four walls of a box */
  windows(w, h, d, x = 0, y = 0, z = 0, { shear = 0, gap = .42, only = 'nsew', size = [.325, .3] } = {}) {
    const rows = Math.max(1, Math.floor((h - .16) / gap)), pad = (h - (rows - 1) * gap) / 2;
    for (const [side, len, nx, nz, ry] of [['s', w, 0, 1, 0], ['n', w, 0, -1, 0], ['e', d, 1, 0, Math.PI / 2], ['w', d, -1, 0, Math.PI / 2]]) {
      if (!only.includes(side)) continue;
      const cols = Math.max(1, Math.floor((len - .12) / .36)), off = (len - (cols - 1) * .36) / 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const a = -len / 2 + off + c * .36, yy = y + pad + r * gap;
        this.w.push([x + (nx ? nx * w / 2 : a) + shear * yy, yy, z + (nz ? nz * d / 2 : a), ry, ...size]);
        if (side !== 's' && gap < 1 && !shear && (r * 5 + c * 3 + cols) % 7 === 2) this.cooler(x + (nx ? nx * (w / 2 + .06) : a), yy - .24, z + (nz ? nz * (d / 2 + .06) : a), ry + (nx < 0 || nz < 0 ? Math.PI : 0) * (nx ? 0 : 1));
      }
    }
    return this;
  }
  /* a small cooling unit on brackets, under a window */
  cooler(x, y, z, ry) {
    const out = [Math.sin(ry), Math.cos(ry)], put = (g, c, u, v, e) => this.add(g, c, x + Math.cos(ry) * u + out[0] * e, y + v, z - Math.sin(ry) * u + out[1] * e, 0, ry);
    put(rounded(.2, .13, .08, .012, 1), '#e4e7e8', 0, 0, 0); put(new T.CylinderGeometry(.048, .048, .008, 24).rotateX(Math.PI / 2), '#3a4248', -.03, 0, .04); put(new T.TorusGeometry(.048, .004, 6, 24), '#cdd3d6', -.03, 0, .045);
    for (let i = 0; i < 4; i++) put(new T.BoxGeometry(.09, .003, .003).rotateZ(i * Math.PI / 4), '#b9c0c4', -.03, 0, .047); return this;
  }
  /* frames, centre bars, sills and door handles for every window */
  frames(material, light = '#e9ecec') {
    if (!this.w.length) return null; const k = new Kit(), bar = (x, y, z, ry, u, v, w, h, d, c, e = 0) => k.add(new T.BoxGeometry(w, h, d), c, x + Math.cos(ry) * u + Math.sin(ry) * e, y + v, z - Math.sin(ry) * u + Math.cos(ry) * e, 0, ry), dark = '#333c43';
    this.w.forEach(([x, y, z, ry, w, h, door], i) => {
      const c = door ? dark : light, t = door ? .02 : .024; for (const q of [-1, 1]) { bar(x, y, z, ry, q * (w / 2), 0, t, h + t, .075, c); bar(x, y, z, ry, 0, q * (h / 2), w, t, .075, c); }
      if (door) { bar(x, y, z, ry, 0, h * .26, w, .012, .06, c); if (h > .4) for (const e of [-.05, .05]) bar(x, y, z, ry, (i % 2 ? -1 : 1) * (w / 2 - .035), -h * .08, .01, h * .34, .012, '#d5dadd', e); }
      else { bar(x, y, z, ry, 0, 0, .014, h, .06, c); bar(x, y, z, ry, 0, h * .17, w, .011, .058, c); bar(x, y, z, ry, 0, -h / 2 - .022, w + .05, .022, .11, '#d5d3cc'); }
    });
    return k.mesh(material);
  }
  mesh(material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }
  panes(material) {
    if (!this.w.length) return null;
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, .04), material, this.w.length), o = new T.Object3D();
    this.w.forEach(([x, y, z, ry, w, h], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.set(w, h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    return m;
  }
}

const gradient = (stops, axis, from, to) => {
  const s = stops.map(tint), f = (x, y, z) => { const v = Math.min(.9999, Math.max(0, ((axis === 'x' ? x - z * .6 : y) - from) / (to - from))) * (s.length - 1), i = Math.floor(v); return s[i].clone().lerp(s[i + 1], v - i); };
  f.smooth = true; return f;
};
const inside = geo => { const g = geo.toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) [p[i + 3 + j], p[i + 6 + j]] = [p[i + 6 + j], p[i + 3 + j]]; for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; };
/* half of an aeroplane's swept wing */
const wing = (e = 1) => { const q = new T.Shape(); q.moveTo(0, .16); q.lineTo(0, -.13); q.lineTo(.56 * e, -.24); q.lineTo(.58 * e, -.17); q.lineTo(0, .16); return new T.ExtrudeGeometry(q, { depth: .016, bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 3 }).rotateX(Math.PI / 2); };
const part = (kit, mat, g, x = 0, y = 0, z = 0) => { const m = kit.mesh(mat); m.castShadow = m.receiveShadow = false; m.position.set(x, y, z); g.add(m); return m; };
/* a flared dress with soft pleats, on a shop mannequin */
const gown = () => {
  const side = new T.SplineCurve([[.33, .04], [.27, .2], [.17, .42], [.085, .58], [.1, .68], [.125, .77], [.09, .83], [.03, .85]].map(q => new T.Vector2(...q))).getPoints(40), g = new T.LatheGeometry(side, 96), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(Math.atan2(z, x) * 14) * .07 * Math.max(0, 1 - y / .56); p.setXYZ(i, x * k, y, z * k * (y > .56 ? .8 : 1)); } g.computeVertexNormals(); return g;
};
/* the curved cloth of an umbrella */
const canopy = R => { const g = new T.SphereGeometry(1, 96, 16, 0, Math.PI * 2, 0, 1.1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .891, z = p.getZ(i) / .891, q = Math.hypot(x, z), dip = Math.abs(Math.sin(Math.atan2(z, x) * 4)) * .05 * q * q; p.setXYZ(i, x * R, (p.getY(i) - .4536) * .769 - .21 + dip, z * R); } g.computeVertexNormals(); return g; };
/* striped slabs that slope down and away from a wall facing ry */
const awning = (k, colours, w, x, y, z, ry = 0, n = 8) => {
  for (let i = 0; i < n; i++) { const a = -w / 2 + w / n * (i + .5); k.add(rounded(w / n + .002, .028, .5, .012, 1).rotateX(.5), colours[i % colours.length], x + Math.cos(ry) * a, y, z - Math.sin(ry) * a, 0, ry);
    // the scalloped edge that hangs from the front
    k.add(new T.CylinderGeometry(w / n / 2, w / n / 2, .014, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, .38, 1), colours[i % colours.length], x + Math.cos(ry) * a + Math.sin(ry) * .225, y - .125, z - Math.sin(ry) * a + Math.cos(ry) * .225, 0, ry); }
};

/* A maker gets: k the still Kit, g the group for moving parts, mat the shared material, sign(...) to hang a brand sign. */
export const makers = {
  /* A cloud kitchen: orange blocks, striped awnings, steaming chimneys. */
  swiggy({ k, g, sign, steam }) {
    const o = '#fc8019', d = '#ff5200';
    k.box(2.4, .95, 2.2, o).box(2.5, .1, 2.3, WHITE, 0, .95).box(1.6, 1.25, 1.5, o, -.3, 1.05, -.25).box(1.7, .1, 1.6, WHITE, -.3, 2.3, -.25).box(.84, .035, .12, '#8a3d08', .55, .6, 1.12).front(.74, .56, .55, .02, 1.1).front(.8, .4, -.45, .2, 1.1);
    awning(k, [WHITE, d], 2.4, 0, .82, 1.28); awning(k, [WHITE, d], 2.2, 1.38, .82, 0, Math.PI / 2);
    k.windows(1.6, .5, 1.5, -.3, 1.08, -.25, { only: 'new' }).windows(2.4, .6, 2.2, 0, .15, 0, { only: 'nw' }).cyl(.13, .5, '#f4f4f4', .8, 1.05, -.5).cyl(.13, .7, '#f4f4f4', .8, 1.05, -.85).cyl(.16, .08, d, .8, 1.55, -.5).cyl(.16, .08, d, .8, 1.75, -.85);
    k.roof(1.7, 1.6, -.3, 2.4, -.25);
    sign({ w: 1.5, h: .62, x: -.3, y: 1.72, z: .52, bg: WHITE, fg: o, mark: 'swiggy', text: 'Swiggy' });
    const puffs = [0, 1, 2, 3].map(i => { const p = steam(); p.position.z = i % 2 ? -.85 : -.5; g.add(p); return p; });
    return { h: 2.5, tick(t, e) { puffs.forEach((p, i) => { const u = (t * (.28 + e * .3) + i / 4) % 1; p.position.y = 1.7 + u * 1.3; p.position.x = .8 + Math.sin(u * 5 + i) * .1; p.scale.setScalar(Math.sin(u * Math.PI) * (.8 + u * .7) + .001); }); } };
  },
  /* A blue warehouse: yellow parcels on a conveyor, a yellow shopping bag on the roof. */
  flipkart({ k, g, mat, sign }) {
    const b = '#2874f0', y = '#ffe11b';
    k.box(2.5, 1.25, 2.1, b, 0, 0, -.1).box(2.56, .12, 2.16, y, 0, .98, -.1).box(1.2, .75, 1.2, b, -.6, 1.25, -.45).box(1.26, .08, 1.26, y, -.6, 2, -.45);
    for (const x of [-.8, 0, .8]) { k.box(.56, .6, .06, '#e9eef5', x, 0, .95).box(.56, .05, .08, y, x, .6, .96); for (let i = 0; i < 9; i++) k.box(.5, .03, .02, '#d3dae1', x, .05 + i * .06, .982); }
    k.box(2.7, .14, .34, '#3a4656', 0, .1, 1.28).windows(1.2, .75, 1.2, -.6, 1.25, -.45).windows(2.5, 1, 2.1, 0, .05, -.1, { only: 'new' });
    k.roof(1.26, 1.26, -.6, 2.08, -.45);
    sign({ w: 1.5, h: .34, x: 0, y: .83, z: .97, bg: b, fg: WHITE, mark: 'flipkart', text: 'Flipkart' });
    const bag = part(new Kit().box(.62, .62, .3, y).add(new T.TorusGeometry(.16, .03, 14, 36, Math.PI), b, 0, .62, .1).add(new T.TorusGeometry(.16, .03, 14, 36, Math.PI), b, 0, .62, -.1), mat, g, .6, 1.3, -.3);
    const boxes = [0, 1, 2, 3].map(i => part(new Kit().box(.26, .22, .26, i % 2 ? y : '#f5c400').box(.07, .225, .265, b), mat, g, 0, .24, 1.28));
    return { h: 2.1, tick(t, e) { bag.rotation.y = t * (.5 + e * 2.5); boxes.forEach((p, i) => { const u = (t * (.1 + e * .16) + i / 4) % 1; p.position.x = -1.3 + u * 2.6; p.scale.setScalar(Math.min(1, u * 12, (1 - u) * 12) + .001); }); } };
  },
  /* A fashion house in the orange-to-pink gradient, with a dress turning on a plinth. */
  myntra({ k, g, mat, sign }) {
    const s = ['#ff905a', '#ff3f6c', '#f13ab1'];
    k.box(2.4, .85, 2.2, gradient(s, 'x', -1.8, 1.8)).box(2.46, .08, 2.26, WHITE, 0, .85).box(1.35, 2, 1.35, gradient(s, 'y', -1, 1), -.45, .93, -.4).box(1.42, .08, 1.42, WHITE, -.45, 2.93, -.4);
    k.front(1.7, .55, 0, .14, 1.1).front(1.5, .55, 1.2, .14, 0, Math.PI / 2).windows(1.35, 1.1, 1.35, -.45, 1, -.4).cyl(.36, .1, WHITE, .65, .93, .45);
    k.roof(1.42, 1.42, -.45, 3.01, -.4);
    sign({ w: 1.3, h: .46, x: -.45, y: 2.5, z: .29, bg: WHITE, grad: s, text: 'Myntra', weight: 800 });
    const dress = part(new Kit().add(gown(), gradient([s[1], s[1], s[2]], 'y', .05, .85)).add(new T.CapsuleGeometry(.028, .05, 8, 20), '#e9dccb', 0, .87, 0).add(new T.SphereGeometry(.07, 28, 20).scale(.86, 1.15, .95), '#e9dccb', 0, .97, 0).cyl(.012, .1, '#8a96a3', 0, 0, 0, .012, 12).add(new T.TorusGeometry(.083, .012, 10, 36).scale(1, .8, 1), WHITE, 0, .6, 0, Math.PI / 2), mat, g, .65, 1.03, .45);
    return { h: 3, tick(t, e) { dress.rotation.y = t * (.7 + e * 4);  } };
  },
  /* Insurance: a round purple tower under a green umbrella that opens when you point at it. */
  acko({ k, g, mat, sign }) {
    const p = '#582ce4', gr = '#1fc195';
    k.box(2.3, .4, 2.1, '#3a1a9e').box(2.36, .07, 2.16, gr, 0, .4).cyl(.95, 1.75, p, 0, .47, 0, .95, 72).cyl(1, .08, '#8a63ff', 0, 1.05, 0, 1, 72).cyl(1, .08, '#8a63ff', 0, 1.62, 0, 1, 72).cyl(1.02, .1, WHITE, 0, 2.2, 0, 1.02, 72);
    for (const y of [.8, 1.36, 1.92]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (y < .9 && Math.cos(a - .7) > .6) continue; k.w.push([Math.sin(a) * .95, y, Math.cos(a) * .95, a, .4, .34]); }
    sign({ w: 1.15, h: .46, x: 0, y: .42, z: 1.12, bg: p, fg: WHITE, text: 'ACKO', weight: 800, lower: true });
    const seg = (x, y, z) => tint(Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 2 ? gr : WHITE);
    const top = new T.Group(); top.position.set(0, 2.3, 0); g.add(top);
    part(new Kit().cyl(.035, .95, '#2b1775'), mat, top);
    const hood = part(new Kit().add(canopy(1), seg).add(inside(canopy(.99)), '#12886a', 0, -.006, 0).add(new T.SphereGeometry(.03, 16, 12), WHITE, 0, .22, 0), mat, top, 0, .85, 0);
    return { h: 3.5, tick(t, e) { top.rotation.y = t * (.25 + e * .9); const o = .72 + Math.sin(t * .8) * .04 + e * .5; hood.scale.set(o, 1.35 - e * .4, o); } };
  },
  /* A trading tower: candlesticks move on the terrace and a kite flies above. */
  zerodha({ k, g, mat, sign }) {
    const b = '#387ed1', o = '#ff5722';
    k.box(2.4, 1, 2.2, b).box(2.46, .08, 2.26, WHITE, 0, 1).box(1.25, 2.1, 1.25, WHITE, -.5, 1.08, -.4).box(1.3, .12, 1.3, b, -.5, 3.18, -.4).box(.14, 2.1, 1.27, b, .1, 1.08, -.4);
    k.windows(2.4, .95, 2.2, 0, .03, 0, { only: 'new' }).windows(1.25, 2, 1.25, -.5, 1.1, -.4);
    k.roof(1.3, 1.3, -.5, 3.3, -.4);
    sign({ w: 1.7, h: .46, x: 0, y: .52, z: 1.12, bg: WHITE, fg: b, mark: 'zerodha', text: 'Zerodha', ink: '#444444' });
    const bars = [0, 1, 2, 3, 4].map(i => part(new Kit().box(.16, 1, .16, i % 2 ? o : b).box(.03, 1.35, .03, '#444', 0, -.15), mat, g, .25 + i * .22, 1.1, .75));
    const kite = part(new Kit().add(new T.OctahedronGeometry(.3).scale(.8, 1.15, .06), (x, y) => tint(x * y > 0 ? o : b)), mat, g);
    const line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-.5, 3.3, -.4), new T.Vector3()]), new T.LineBasicMaterial({ color: '#5a6b7c' })); g.add(line);
    return { h: 3.4, tick(t, e) {
      bars.forEach((p, i) => { p.scale.y = .35 + (Math.sin(t * (1.1 + e * 2.2) + i * 1.7) + 1) * .24; });
      kite.position.set(.35 + Math.sin(t * .7) * .4, 4.2 + Math.sin(t * 1.1) * .16 + e * .35, -.2 + Math.cos(t * .6) * .25); kite.rotation.set(.2, .6, Math.sin(t * 1.3) * .25);
      const q = line.geometry.attributes.position; q.setXYZ(1, kite.position.x, kite.position.y - .3, kite.position.z); q.needsUpdate = true;
    } };
  },
  /* A bank with steps, white columns and a navy pediment. */
  hdfcbank({ k, g, mat, sign }) {
    const n = '#004c8f', r = '#ed232a';
    k.box(2.6, .12, 2.5, '#dfe6ee').box(2.45, .12, 2.3, '#eef2f6', 0, .12).box(2, 1.45, 1.75, n, 0, .24, -.12).box(2.4, .2, 2.2, WHITE, 0, 1.69).box(2.42, .09, 2.22, r, 0, 1.89);
    for (const x of [-1, -.5, 0, .5, 1]) k.cyl(.11, 1.45, WHITE, x, .24, .92, .09, 40); for (const z of [-.7, -.2, .35]) k.cyl(.11, 1.45, WHITE, 1.1, .24, z, .09, 40);
    for (const [x, z] of [[-1, .92], [-.5, .92], [0, .92], [.5, .92], [1, .92], [1.1, -.7], [1.1, -.2], [1.1, .35]]) { k.box(.27, .05, .27, WHITE, x, .24, z).box(.25, .05, .25, WHITE, x, 1.64, z).add(new T.TorusGeometry(.11, .022, 12, 40), WHITE, x, .31, z, Math.PI / 2).add(new T.TorusGeometry(.094, .018, 12, 40), WHITE, x, 1.61, z, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.add(new T.CylinderGeometry(.0075, .009, 1.24, 6), '#eceff1', x + Math.sin(a) * .1, .96, z + Math.cos(a) * .1); } }
    const tri = new T.Shape(); tri.moveTo(-1.2, 0); tri.lineTo(1.2, 0); tri.lineTo(0, .62); k.add(new T.ExtrudeGeometry(tri, { depth: 2.1, bevelEnabled: false }), n, 0, 1.98, -1.05);
    k.windows(2, 1.3, 1.75, 0, .3, -.12, { only: 'nwe' }).front(.62, .95, 0, .26, .76).box(.74, .05, .1, WHITE, 0, 1.22, .78);
    sign({ w: 1.75, h: .34, x: 0, y: 1.8, z: 1.125, bg: WHITE, fg: n, mark: 'hdfcbank', text: 'HDFC BANK', markInk: r });
    const coin = part(new Kit().add(new T.CylinderGeometry(.27, .27, .06, 72), GOLD, 0, 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.2, .2, .075, 64), '#b98512', 0, 0, 0, Math.PI / 2), mat, g, 0, 2.98, 0); k.cyl(.03, .45, '#8a96a3', 0, 2.35, 0, .03, 8);
    return { h: 2.9, tick(t, e) { coin.rotation.y = t * (1 + e * 5);  } };
  },
  /* An airport: curved blue terminal, control tower, and a plane circling overhead. */
  makemytrip({ k, g, mat, sign }) {
    const b = '#065af3', l = '#53b2fe', r = '#eb2026';
    k.box(2.5, .75, 1.7, WHITE, 0, 0, .2).front(2.2, .42, 0, .12, 1.06).add(new T.CylinderGeometry(.86, .86, 2.5, 72, 1, false, 0, Math.PI), gradient([b, l], 'y', -.2, .9), 0, .75, .2, 0, 0, Math.PI / 2);
    k.box(2.56, .06, 1.76, r, 0, .72, .2).cyl(.2, 2.1, WHITE, -.85, 0, -.9, .16).cyl(.3, .12, b, -.85, 2.05, -.9, .42).cyl(.4, .3, GLASS, -.85, 2.17, -.9, .46).cyl(.46, .1, b, -.85, 2.47, -.9, .3).windows(2.5, .7, 1.7, 0, 0, .2, { only: 'ew' });
    sign({ w: 1.9, h: .4, x: 0, y: .95, z: 1.14, bg: WHITE, runs: [['make', '#000000'], ['my', r], ['trip', '#000000']], weight: 800, tiltBack: 0 });
    const lamp = part(new Kit().add(new T.SphereGeometry(.07, 20, 14), r), mat, g, -.85, 2.64, -.9);
    const plane = new T.Group(); g.add(plane);
    part(new Kit().add(new T.CapsuleGeometry(.115, .66, 14, 32), WHITE, 0, 0, 0, Math.PI / 2).add(wing(), b, 0, -.03, .02).add(wing(-1), b, 0, -.03, .02).add(new T.SphereGeometry(.06, 20, 14).scale(1, .55, 1), '#16212b', 0, .07, .36).add(new T.CapsuleGeometry(.045, .12, 10, 24).rotateX(Math.PI / 2), '#e8ecef', .26, -.08, .06).add(new T.CapsuleGeometry(.045, .12, 10, 24).rotateX(Math.PI / 2), '#e8ecef', -.26, -.08, .06).box(.4, .03, .13, b, 0, .04, -.37).box(.035, .24, .17, r, 0, .06, -.38), mat, plane);
    return { h: 2.7, tick(t, e) { const a = t * (.55 + e * .8), R = 1.75 - e * .2; plane.position.set(Math.sin(a) * R, 3.35 + Math.sin(t) * .1 + e * .25, Math.cos(a) * R); plane.rotation.set(0, a + Math.PI / 2, 0); plane.children[0].rotation.z = -.35; lamp.scale.setScalar(.7 + Math.max(0, Math.sin(t * 4)) * .9); } };
  },
  /* Two leaning navy and blue slabs, with payments racing up the edge. */
  razorpay({ k, g, mat, sign }) {
    const n = '#0c2451', b = '#3395ff', s = .2;
    k.box(2.5, .3, 2.2, '#1b3f84').box(2.56, .06, 2.26, b, 0, .3).box(1.15, 2.5, 1.35, n, -.55, .36, -.25, s).box(.6, 1.55, 1.1, b, .32, .36, -.1, s).windows(1.15, 1.7, 1.35, -.55, .4, -.25, { shear: s, only: 'nsw' });
    k.windows(.6, 1.4, 1.1, .32, .42, -.1, { shear: s, only: 'ens' });
    k.roof(1.15, 1.35, .02, 2.86, -.25);
    sign({ w: 1.12, h: .36, x: -.55 + s * 2.5, y: 2.5, z: .44, bg: n, fg: WHITE, mark: 'razorpay', text: 'Razorpay', markInk: b });
    sign({ w: 1.5, h: .4, x: .1, y: .62, z: 1.02, bg: WHITE, fg: n, mark: 'razorpay', text: 'Razorpay', markInk: b });
    const bits = [0, 1, 2, 3, 4].map(() => part(new Kit().box(.1, .26, .1, '#7cc0ff', 0, 0, 0, s), mat, g));
    return { h: 2.95, tick(t, e) { bits.forEach((p, i) => { const u = (t * (.22 + e * .6) + i / 5) % 1, y = .4 + u * 2.4; p.position.set(.06 + s * y, y, .46); p.scale.setScalar(Math.min(1, (1 - u) * 6) + .001); }); } };
  },
  /* Navy and cyan towers, a giant phone with a pay screen, and a sound box that pings. */
  paytm({ k, g, mat, sign, screen }) {
    const n = '#002e6e', c = '#00baf2';
    k.box(2.5, .3, 2.2, n).box(1, 2.3, 1.15, n, -.65, .3, -.4).box(1.06, .1, 1.21, c, -.65, 2.6, -.4).box(1, 1.55, 1.15, c, .5, .3, -.4).box(1.06, .1, 1.21, n, .5, 1.85, -.4);
    k.windows(1, 1.6, 1.15, -.65, .35, -.4).windows(1, 1.45, 1.15, .5, .35, -.4).box(.8, 1.3, .1, '#0b1526', .5, .3, .62);
    k.roof(1.06, 1.21, -.65, 2.7, -.4);
    sign({ w: .94, h: .42, x: -.65, y: 2.28, z: .19, bg: WHITE, two: [n, c], mark: 'paytm' });
    const pay = screen({ w: .7, h: 1.16, x: .5, y: .95, z: .68 });
    const beam = part(new Kit().box(.62, .035, .02, c), mat, g, .5, .9, .7);
    part(new Kit().box(.5, .34, .34, c).cyl(.13, .02, WHITE, 0, .34), mat, g, .5, 1.95, -.4);
    part(new Kit().cyl(.02, .7, '#8a96a3').add(new T.SphereGeometry(.05, 20, 14), '#d63b3b', 0, .72, 0), mat, g, .62, 2.3, -.5);
    return { h: 2.75, tick(t, e) { beam.position.y = .95 + Math.sin(t * (1.6 + e * 3)) * .38; } };
  },
  /* A white and coral clinic with a turning health sign and a capsule on the roof. */
  tata1mg({ k, g, mat, sign }) {
    const c = '#ff6f61', d = '#e8554a';
    k.box(2.5, 1.1, 2.2, WHITE).box(2.56, .16, 2.26, c, 0, 1.1).box(1.5, 1.05, 1.4, c, -.4, 1.26, -.3).box(1.56, .1, 1.46, WHITE, -.4, 2.31, -.3).front(.7, .62, .6, 0, 1.1).box(.9, .08, .4, c, .6, .66, 1.25);
    k.windows(2.5, 1, 2.2, 0, .05, 0, { only: 'new' }).windows(1.5, 1, 1.4, -.4, 1.28, -.3, { only: 'new' });
    k.roof(1.56, 1.46, -.4, 2.41, -.3);
    sign({ w: 1.35, h: .46, x: -.4, y: 1.82, z: .42, bg: WHITE, fg: c, mark: 'tata1mg', text: 'TATA 1mg', markInk: c });
    const plus = part(new Kit().box(.22, .7, .16, WHITE, 0, -.35).box(.7, .22, .16, WHITE, 0, -.11).cyl(.04, .45, '#8a96a3', 0, -.8), mat, g, .85, 2.05, .6);
    const pill = part(new Kit().add(new T.CapsuleGeometry(.15, .42, 16, 40), (x, y) => tint(y > 0 ? d : WHITE), 0, 0, 0, 0, 0, Math.PI / 2), mat, g, -.5, 2.68, .05);
    return { h: 2.95, tick(t, e) { plus.rotation.y = t * (.8 + e * 3); pill.rotation.y = .5 + Math.sin(t * .7) * .25; } };
  },
  /* A green newsroom with a running ticker and a satellite dish. */
  moneycontrol({ k, g, mat, sign, ticker }) {
    const m = '#0a6e3c', l = '#12884c', y = '#f7a823';
    k.box(2.4, 1.45, 2.1, m).box(2.46, .1, 2.16, y, 0, 1.45).box(1.3, .85, 1.2, l, -.5, 1.55, -.35).box(1.36, .08, 1.26, WHITE, -.5, 2.4, -.35).windows(2.4, .8, 2.1, 0, .05).windows(1.3, .8, 1.2, -.5, 1.57, -.35, { only: 'new' });
    k.roof(1.36, 1.26, -.5, 2.48, -.35);
    sign({ w: 1.75, h: .4, x: 0, y: 1.83, z: .84, bg: WHITE, fg: m, text: 'moneycontrol', weight: 700, stand: true });
    const run = ticker({ w: 2.42, d: 2.12, y: 1.13, h: .3 });
    part(new Kit().cyl(.05, .4, '#c8d2da'), mat, g, .75, 1.55, -.5);
    const bowl = () => new T.LatheGeometry(Array.from({ length: 17 }, (_, i) => new T.Vector2(.42 * i / 16 + .001, .2 * (i / 16) ** 2 - .1)), 64);
    const dish = part(new Kit().add(bowl(), '#eef3f6').add(inside(bowl()), '#cfdae2').add(new T.CylinderGeometry(.02, .02, .34, 6), y, 0, .1, 0), mat, g, .75, 2.08, -.5);
    return { h: 2.5, tick(t, e) { dish.rotation.set(.8, t * (.4 + e * 2), 0, 'YXZ'); run(t * (.05 + e * .08)); } };
  },
  /* A seller's market: magenta block, pink stalls, and bags swinging outside. */
  meesho({ k, g, mat, sign }) {
    const p = '#9f2089', h = '#f43397', d = '#570a57', y = '#ffc83d';
    k.box(2.4, 1.6, 1.2, gradient([d, p, h], 'x', -1.6, 1.6), 0, 0, -.5).box(2.46, .1, 1.26, WHITE, 0, 1.6, -.5).windows(2.4, .7, 1.2, 0, .85, -.5, { only: 'new' });
    for (const [x, c] of [[-.82, h], [0, y], [.82, p]]) { k.box(.7, .3, .5, WHITE, x, 0, .62).box(.6, .12, .4, c, x, .3, .62).cyl(.025, .85, '#7a5a78', x - .34, 0, .95, .025, 18).cyl(.025, .85, '#7a5a78', x + .34, 0, .95, .025, 18); awning(k, [WHITE, c], .78, x, .9, .7, 0, 6); }
    k.roof(2.46, 1.26, 0, 1.7, -.5);
    sign({ w: 1.5, h: .46, x: 0, y: 1.28, z: .13, bg: WHITE, fg: p, text: 'meesho', weight: 800 });
    const bags = [-.7, 0, .7].map((x, i) => part(new Kit().box(.34, .36, .16, [h, y, p][i], 0, -.5).add(new T.TorusGeometry(.1, .018, 12, 32, Math.PI), d, 0, -.14), mat, g, x, 2.22, -.5));
    part(new Kit().box(2, .04, .04, d, 0, 2.16, -.5).box(.05, .5, .05, d, -1, 1.7, -.5).box(.05, .5, .05, d, 1, 1.7, -.5), mat, g);
    return { h: 2.3, tick(t, e) { bags.forEach((b, i) => { b.rotation.z = Math.sin(t * 2 + i) * (.12 + e * .4); }); } };
  }
};
