/* The home screen's campus: one isometric office for each client and the learner's own firm.
   An office is dark until its mission ships. draw() returns an SVG string; app.js handles the clicks. */
(function () {
  const U = 36, V = 18, OX = 388, OY = 128, W = 990, H = 650;
  const X = (x, y) => +(OX + (x - y) * U).toFixed(1), Y = (x, y, z = 0) => +(OY + (x + y) * V - z).toFixed(1);
  const pt = (x, y, z) => `${X(x, y)},${Y(x, y, z)}`;
  const path = (pts, fill, more = '') => `<path d="M${pts.join('L')}Z" fill="${fill}" ${more}/>`;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v * (1 - k) + q[i] * k).toString(16).padStart(2, '0')).join(''); };
  const flat = (x, y, w, d, fill, more) => path([pt(x, y), pt(x + w, y), pt(x + w, y + d), pt(x, y + d)], fill, more);

  /* Two visible walls and a roof, with rows of windows. */
  function block([x, y, w, d, z, h], c, look) {
    const A = (a, k) => pt(x + a, y + d, z + k), B = (a, k) => pt(x + w, y + d - a, z + k);
    let s = path([A(0, 0), A(w, 0), A(w, h), A(0, h)], mix(c, '#0b1c33', .1)) + path([B(0, 0), B(d, 0), B(d, h), B(0, h)], mix(c, '#0b1c33', .3))
      + path([pt(x, y, z + h), pt(x + w, y, z + h), pt(x + w, y + d, z + h), pt(x, y + d, z + h)], mix(c, '#ffffff', .24));
    const floors = Math.floor((h - 5) / 13);
    for (const [F, len, glass] of [[A, w, look.glass[0]], [B, d, look.glass[1]]]) {
      const n = Math.max(1, Math.round(len / .42)), step = len / n; let p = '';
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const a = step * (i + .22), b = step * (i + .78), k = 6 + f * 13; p += `M${F(a, k)}L${F(b, k)}L${F(b, k + 7)}L${F(a, k + 7)}Z`; }
      s += `<path d="${p}" fill="${glass}"/>`;
    }
    return s;
  }

  /* Each office's shape: boxes of [x, y, width, depth, height], stacked or side by side. */
  const SHAPES = {
    swiggy: [[0, 0, 2, 2, 34], [.4, .4, 1.2, 1.2, 28]], flipkart: [[0, 0, 2, 2, 46], [.2, .2, .8, 1.6, 20]], myntra: [[0, 0, 2, 1, 62], [0, 1, 2, 1, 30]],
    acko: [[0, 0, 2, 2, 22], [.3, .3, 1.4, 1.4, 50]], zerodha: [[0, 0, 2, 2, 34], [.3, .3, 1.4, 1.4, 36], [.6, .6, .8, .8, 30]],
    hdfcbank: [[0, 0, 2, 2, 60]], makemytrip: [[0, 0, 1, 2, 60], [1, 0, 1, 2, 32]], razorpay: [[0, 0, 2, 2, 20], [0, 0, 2, 1, 42]], paytm: [[0, 0, 2, 2, 34], [.8, 0, 1.2, 1.4, 34]],
    tata1mg: [[0, 0, 2, 2, 22], [.3, .3, 1.4, 1.4, 22], [.6, .6, .8, .8, 20]], moneycontrol: [[0, 0, 2, 2, 34], [0, 0, 1, 1, 30]], meesho: [[0, 0, 1, 1, 60], [1, 0, 1, 1, 34], [0, 1, 2, 1, 34]]
  };
  const DARK = ['#33495f', '#2a3d52'], LIT = ['#fff0a6', '#ffe27a'];
  function building(id, colour, state, x, y) {
    const c = state === 'locked' ? '#c9d3da' : state === 'lit' ? colour : mix(colour, '#ffffff', .5);
    const look = { glass: state === 'lit' ? LIT : state === 'locked' ? ['#aab7c1', '#9caab5'] : DARK };
    const tops = []; let s = '';
    SHAPES[id].forEach(([a, b, w, d, h], i, all) => {
      // a box that fits inside an earlier one stands on its roof
      const z = Math.max(0, ...all.slice(0, i).map((q, k) => q[0] <= a && q[1] <= b && q[0] + q[2] >= a + w && q[1] + q[3] >= b + d ? tops[k] : 0));
      tops.push(z + h);
      s += block([x + a, y + b, w, d, z, h], c, look);
    });
    const top = Math.max(...tops);
    return { s, top };
  }

  const tree = (x, y, r = 9) => `<ellipse cx="${X(x, y)}" cy="${Y(x, y)}" rx="${r}" ry="${r / 2.4}" fill="#86bb6e"/><path d="M${X(x, y)} ${Y(x, y)}v${-r}" stroke="#7b5b3a" stroke-width="3"/><circle cx="${X(x, y)}" cy="${Y(x, y) - r * 1.8}" r="${r}" fill="#3f9a5a"/><circle cx="${X(x, y) - r * .3}" cy="${Y(x, y) - r * 2.1}" r="${r * .55}" fill="#5cb573"/>`;

  const wide = t => [...t].reduce((n, ch) => n + (ch === '★' ? 14 : 8.1), 0);   // about how wide a label draws
  function chip(x, y, text, kind, logo) {
    const w = wide(text) + (logo ? 40 : 20), left = -w / 2;
    return `<g class="chip-tag ${kind}" transform="translate(${x} ${y})"><path d="M-6 -2h12l-6 8z"/><rect x="${left}" y="-26" width="${w}" height="26" rx="8"/>${logo || ''}<text x="${logo ? 11 : 0}" y="-8.5" text-anchor="middle">${text}</text></g>`;
  }
  const mark = (id, colour, text) => { const l = STUDIO.logos[id]; return l ? `<svg x="${-(wide(text) + 40) / 2 + 8}" y="-21" width="16" height="16" viewBox="${l[0]}"><path fill="${colour}" d="${l[1]}"/></svg>` : ''; };

  /* offices: [{id, name, colour, state: 'lit' | 'open' | 'locked', stars}], in board order. */
  function draw({ offices, floors, fresh, calm }) {
    const spot = i => i < 10 ? [1 + (i % 5) * 3, 1 + Math.floor(i / 5) * 3] : [1 + (i - 10) * 3, 7];
    let s = `<svg class="campus" viewBox="0 0 ${W} ${H}" role="group" aria-label="Campus map. Choose an office to see its job.">`;
    // ground, with a front edge, then roads between the plots
    const gw = 16, gd = 10, e = 14;
    s += path([pt(0, gd), pt(gw, gd), pt(gw, gd, -e), pt(0, gd, -e)], '#6fae5c') + path([pt(gw, gd), pt(gw, 0), pt(gw, 0, -e), pt(gw, gd, -e)], '#5c9a4c') + flat(0, 0, gw, gd, '#a6d88d');
    const road = '#eef2f4';
    for (const y of [3.3, 6.3]) s += flat(0, y, gw, .6, road);
    for (const x of [3.3, 6.3, 9.3, 12.3]) s += flat(x, 0, .6, gd, road);
    for (const y of [3.6, 6.6]) s += `<path d="M${pt(0, y)}L${pt(gw, y)}" stroke="#c3ccd2" stroke-width="1.4" stroke-dasharray="8 8"/>`;
    const car = (c, y, from, to, dur, delay) => calm ? '' : `<g><path d="M-9 -3 0 -7.500 9 -3 0 1.500Z M-9 -3v-6l9 -4.500 9 4.500v6l-9 4.500Z" fill="${c}"/><path d="M-9 -9 0 -13.500 9 -9 0 -4.500Z" fill="#fff" opacity=".55"/><animateMotion dur="${dur}s" begin="${delay}s" repeatCount="indefinite" path="M${X(from, y)} ${Y(from, y)}L${X(to, y)} ${Y(to, y)}"/></g>`;
    s += car('#0067b1', 3.45, 0.3, 15.7, 26, 0) + car('#e08a00', 6.75, 15.7, .3, 31, -9);

    const things = offices.map((o, i) => { const [x, y] = spot(i); return { at: x + y, o, x, y, i }; });
    const extra = (x, y, html) => things.push({ at: x + y, html });
    // the learner's own firm
    things.push({ at: 20, hq: true, x: 13, y: 7 });
    extra(10.2, 7.4, flat(9.95, 6.95, 2.3, 2.9, '#94cc7b') + `<ellipse cx="${X(11.1, 8.4)}" cy="${Y(11.1, 8.4)}" rx="46" ry="23" fill="#7cc4e8"/><ellipse cx="${X(11, 8.3)}" cy="${Y(11, 8.3)}" rx="26" ry="10" fill="#a5d9f2"/>` + tree(10.2, 7.2) + tree(12, 7.3, 8) + tree(10.3, 9.6, 8) + tree(12, 9.6));
    for (const [x, y] of [[.4, .4], [.4, 2.8], [.4, 5.6], [.4, 8.9], [15.6, .5], [15.6, 2.9], [15.6, 5.7]]) extra(x, y, tree(x, y, 7));

    const labels = [];
    things.sort((a, b) => a.at - b.at).forEach(t => {
      if (t.html) { s += t.html; return; }
      const plot = (k, c) => flat(t.x - .18, t.y - .18, 2.36, 2.36, c, `class="${k}"`);
      const cx = X(t.x + 1, t.y + 1), cy = h => Y(t.x + 1, t.y + 1, h) - 6;
      if (t.o) {
        const { id, name, colour, state, stars } = t.o, b = building(id, colour, state, t.x, t.y);
        const said = state === 'lit' ? `lights on, ${stars} of 3 stars` : state === 'open' ? 'lights off, ready to fix' : 'locked';
        s += `<g class="office ${state} ${fresh === id ? 'fresh' : ''}" data-id="${id}" role="button" tabindex="0" aria-pressed="false" aria-label="${name}: ${said}">${plot('plot', '#dfe7ea')}${b.s}</g>`;
        labels.push(`<g data-for="${id}">${chip(cx, cy(b.top), state === 'lit' ? `${name} ${'★'.repeat(stars)}` : name, state, state === 'locked' ? `<path class="lock" d="M${-(wide(name) + 40) / 2 + 10} -15h12v9h-12zm2.500 0v-3a3.500 3.500 0 0 1 7 0v3" />` : mark(id, colour, state === 'lit' ? `${name} ${'★'.repeat(stars)}` : name))}</g>`);
      } else {
        let z = 0; s += `<g class="hq">${plot('plot', '#dfe7ea')}`;
        for (let f = 0; f < floors; f++) { s += block([t.x + .1, t.y + .1, 1.8, 1.8, z, 18], f % 2 ? '#f4f8fa' : mix('#0bb24a', '#0067b1', f / 5), { glass: LIT }); z += 18; }
        s += '</g>'; labels.push(chip(cx, cy(z), 'Your firm', 'mine'));
      }
    });
    return s + `<g class="tags">${labels.join('')}</g></svg>`;
  }
  STUDIO.campus = { draw, size: [W, H] };
})();
