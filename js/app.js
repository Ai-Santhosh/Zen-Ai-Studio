/* Zen-Ai-Studio: the campus (home) and the mission lab. Each mission kind
   (js/kinds) supplies its controls, its tests, the live phone and the Python. */
(function () {
  const { missions, board, ranks, kinds, ui } = STUDIO;
  const { $, $$, esc, rupees } = ui;
  const view = $('#view'), top = $('#top'), dialog = $('#dialog');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the firm, saved in this browser ---------- */
  // a file can be cut off on a busy network: if a mission or its engine did not arrive, load the page again, once
  const whole = board.every(e => missions[e.mission] && kinds[missions[e.mission].kind]);
  try { if (whole) sessionStorage.removeItem('aistudio.retry'); else if (!sessionStorage.getItem('aistudio.retry')) { sessionStorage.setItem('aistudio.retry', '1'); location.reload(); return; } } catch {}

  const KEY = 'aistudio.v1';
  let firm = { balance: 0, done: {}, work: {} };
  try { firm = { ...firm, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  // the Model Lab is gone: do not leave saved API keys behind in the browser
  try { for (const k of ['aistudio.lab', 'aistudio.lab.keys']) { localStorage.removeItem(k); sessionStorage.removeItem(k); } } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(firm)); } catch {} };
  const rank = () => ranks.filter(([min]) => firm.balance >= min).pop()[1];
  const unlockAll = new URLSearchParams(location.search).has('unlock');
  const open = e => !!e.mission && !!missions[e.mission] && (!e.boss || unlockAll || board.filter(x => x.day === e.day && !x.boss && x.mission).every(x => firm.done[x.mission]));

  function header(m) {
    top.innerHTML = m
      ? `<a class="back" href="#/">← Campus</a><span class="client" style="--co:${m.colour}">${STUDIO.logo(m.id, esc(m.company))}</span><span class="crumb">${esc(m.title)}</span><span class="firm"><span>${rank()}</span><b>${rupees(firm.balance)}</b></span>`
      : `<a class="partner" href="#/" aria-label="HCL GUVI"><img src="assets/hcl-guvi.png" alt="HCL GUVI"></a><a class="brand" href="#/"><span class="mark" aria-hidden="true"></span><span>Zen-<em>Ai</em>-Studio</span></a><span class="crumb"></span><span class="firm"><span>${rank()}</span><b>${rupees(firm.balance)}</b></span>`;
  }

  /* ---------- the campus: one office for each engagement ---------- */
  let chosen = null, fresh = null, world = null, flat = false;
  const dayName = e => e.day === 'extra' ? 'Extra lab' : `Day ${e.day}${e.boss ? (e.n === 10 ? ' capstone' : ' boss') : ''}`;
  const stateOf = e => firm.done[e.mission] ? 'lit' : open(e) ? 'open' : 'locked';
  function home() {
    document.body.dataset.brand = '';
    header();
    const lit = board.filter(e => firm.done[e.mission]).length, at = ranks.findIndex(r => r[1] === rank()), next = ranks[at + 1];
    const todo = board.find(e => stateOf(e) === 'open') || board[0];
    if (!chosen || (fresh && chosen === fresh)) chosen = todo.mission;
    const no = e => board.indexOf(e) + 1, DAYS = [[1, 'Day 1', 'LLM foundations, vector search and RAG'], [2, 'Day 2', 'Advanced RAG, agents and deployment'], ['extra', 'Extra labs', 'Web RAG and SQL RAG']];
    const status = e => { const s = stateOf(e), d = firm.done[e.mission]; return s === 'lit' ? `shipped, ${d.stars} of 3 stars` : s === 'locked' ? 'locked' : e === todo ? 'next on your road' : 'open'; };
    const badge = e => stateOf(e) === 'lit' ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500 6.500 12 13 4.500"/></svg>' : stateOf(e) === 'locked' ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 7.500h9v6h-9zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500"/></svg>' : no(e);
    const stop = e => `<li class="${stateOf(e)}${e === todo ? ' todo' : ''}"><button type="button" data-id="${e.mission}" aria-label="Stop ${no(e)}, ${esc(e.company)}: ${status(e)}"><i>${badge(e)}</i><span>${esc(e.company)}</span></button></li>`;
    const row = e => { const s = stateOf(e), d = firm.done[e.mission];
      return `<li class="${s}"><button type="button" class="dir" data-id="${e.mission}"><i aria-hidden="true">${badge(e)}</i><span><b>${esc(e.company)}</b>${esc(e.title)}</span><em>${s === 'lit' ? `<span aria-label="${d.stars} of 3 stars">${'★'.repeat(d.stars)}</span>` : s === 'locked' ? 'Locked' : e === todo ? 'Next' : 'Open'}</em></button></li>`; };
    view.className = 'home';
    view.innerHTML = `<section class="stage-map" aria-label="Your roadmap">
        <div class="map-scroll" id="map"><p class="loading">Building the roadmap</p></div>
        <h1 class="unseen">Zen-AI-Studio Campus</h1><div class="flat-go" id="go"></div>
        <nav class="route" id="route" aria-label="Roadmap stops">${DAYS.map(([d, h]) => `<section><h2>${h}</h2><ol>${board.filter(e => e.day === d).map(stop).join('')}</ol></section>`).join('')}
          <div class="lights"><p><b>${lit} of ${board.length}</b> shipped</p><p class="next">${next ? `${rupees(next[0] - firm.balance)} more to become ${/^[AEIOU]/.test(next[1]) ? 'an' : 'a'} ${next[1]}` : 'You reached the top rank'}</p></div></nav>
      </section>
      <div class="below"><section class="how"><h2>What you do at each stop</h2><ol class="steps">${[['Read the brief', 'What broke, and the targets the client will check.'], ['Work the bench', 'Set models, prompts, indexes and tools. The app changes live.'], ['Run the tests', 'Every run costs money. Read why each answer failed.'], ['Ship and get paid', 'Keep what you don\'t spend, and take the Python to the lab.']].map(([a, b], i) => `<li><i>${i + 1}</i><p><b>${a}</b>${b}</p></li>`).join('')}</ol></section>
      <section class="directory" aria-label="The full roadmap">${DAYS.map(([d, h, sub]) => `<div><h2>${h}</h2><p>${sub}</p><ol>${board.filter(e => e.day === d).map(row).join('')}</ol></div>`).join('')}</section></div>`;
    const lately = fresh; fresh = null;

    const map = $('#map');
    const needs = e => { const left = board.filter(x => x.day === e.day && !x.boss && !firm.done[x.mission]).map(x => x.company); return `${e.company} is locked. First ship ${left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left.at(-1) : left[0]}.`; };
    const offices = () => board.map(e => ({ id: e.mission, name: e.company, colour: e.colour, state: stateOf(e), stars: firm.done[e.mission]?.stars || 0, needs: stateOf(e) === 'locked' ? needs(e) : '' }));
    const enter = () => { const id = chosen; if (stateOf(board.find(x => x.mission === id)) !== 'locked') world.enter(id, () => { location.hash = `#/m/${id}`; }); };
    const choose = (id, scroll) => {
      chosen = id;
      if (flat) { const e = board.find(x => x.mission === id); $('#go').innerHTML = stateOf(e) === 'locked' ? `<p>${esc(needs(e))}</p>` : `<a class="btn" href="#/m/${id}">${firm.done[id] ? 'Visit' : 'Enter'} ${esc(e.company)}</a>`; }
      $$('.office[data-id]', map).forEach(g => { g.classList.toggle('on', g.dataset.id === id); g.setAttribute('aria-pressed', g.dataset.id === id); });
      $$('.tags [data-for]', map).forEach(g => g.classList.toggle('on', g.dataset.for === id));
      const tag = $(`.tags [data-for="${id}"]`, map); if (tag) tag.parentNode.append(tag);   // the chosen name sits on top
      $$('.dir, .route button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
      const strip = $('#route'), here = $(`.route button[data-id="${id}"]`);
      if (strip.scrollWidth > strip.clientWidth) { const a = here.getBoundingClientRect(), b = strip.getBoundingClientRect(); strip.scrollTo({ left: strip.scrollLeft + a.left + a.width / 2 - b.left - b.width / 2, behavior: scroll && !calm ? 'smooth' : 'auto' }); }
      if (world && map.contains(world.el)) world.pick(id, scroll);
      else if ($('.office', map) && map.scrollWidth > map.clientWidth) { const r = $(`.office[data-id="${id}"]`, map).getBoundingClientRect(), box = map.getBoundingClientRect(); map.scrollTo({ left: map.scrollLeft + r.left + r.width / 2 - box.left - box.width / 2, behavior: scroll && !calm ? 'smooth' : 'auto' }); }
    };
    const act = id => choose(id, true);
    map.onclick = ev => { if (map.classList.contains('has-world')) return; const g = ev.target.closest('[data-id], [data-for]'); if (g) act(g.dataset.id || g.dataset.for); };
    map.onkeydown = ev => { if (map.classList.contains('has-world')) return; const g = ev.target.closest('.office'); if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); act(g.dataset.id); } };
    $$('.dir').forEach(b => { b.onclick = () => { choose(b.dataset.id, true); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); ($('.world-ask button, #go a') || $(`.route button[data-id="${b.dataset.id}"]`)).focus({ preventScroll: true }); }; });
    $$('.route button').forEach(b => { b.onclick = () => choose(b.dataset.id, true); });
    const flatMap = () => { flat = true; map.innerHTML = STUDIO.campus.draw({ offices: offices(), floors: at + 1, fresh: lately, calm }); choose(chosen); };
    if (flat) flatMap(); else choose(chosen);

    /* the 3D roadmap; the flat map is drawn only if 3D cannot run */
    const raise = w => {
      if (!map.isConnected) return;
      world = w; map.classList.add('has-world');
      w.show(map, { offices: offices(), floors: at + 1, fresh: lately,
        choose: id => choose(id), enter, inset, lost: () => { flat = true; world = null; if (map.isConnected) home(); } });
      w.pick(chosen);
    };
    // the roadmap bar covers the bottom of the world, so the camera frames the part that stays visible
    const inset = () => { const bar = $('#route'); return { left: 0, bottom: getComputedStyle(bar).position === 'absolute' ? $('.stage-map').getBoundingClientRect().bottom - bar.getBoundingClientRect().top : 0 }; };
    if (world) raise(world);
    else if (!flat) import('./campus3d.js?v=arch3').then(c => c.start()).then(raise).catch(() => { flat = true; if (map.isConnected) flatMap(); });   // no WebGL, or opened as a file
  }

  /* ---------- mission lab ---------- */
  function mission(m) {
    const kind = kinds[m.kind];
    if (world) world.hide();
    document.body.dataset.brand = m.id;
    const w = firm.work[m.id] = firm.work[m.id] || { cfg: structuredClone(m.start), runs: 0, advice: 0, spent: 0 };
    const cfg = w.cfg;
    let run = null, stale = false, focus = null, pick = 0;
    header(m);
    const targets = kind.targets(m);
    view.className = 'mission';
    view.innerHTML = `
      <aside class="brief">
        <div class="mail"><p class="from"><b>${esc(m.from.name)}</b>${esc(m.from.role)}</p><h1>${esc(m.title)}</h1>${m.email.map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="incident"><h2>What happened</h2>${m.incident.map(([who, text]) => `<p class="say ${who}">${who === 'note' ? '' : `<b>${who === 'bot' ? esc(m.botName || 'Bot') : esc(m.userName || 'Customer')}</b>`}${esc(text)}</p>`).join('')}</div>
        <div class="sla"><h2>To ship, you need</h2><ul>${targets.map(t => `<li id="t-${t.id}">${esc(t.text)}</li>`).join('')}</ul>
          <p class="purse">Fee ${rupees(m.fee)}. Each test run costs ${rupees(m.runCost)}. Spent so far: <b id="spent">${rupees(w.spent)}</b></p></div>
        <div class="advice"><h2>Senior consultant</h2><div id="tips"></div><button class="btn ghost small" type="button" id="ask"></button></div>
      </aside>
      <div class="bench">
        <section class="pipe"><div class="bench-head"><h2>Lab bench</h2><p>${esc(m.skill)}</p></div>${kind.controls(m)}</section>
        <section class="runbar"><button class="btn" type="button" id="run">${esc(kind.runLabel(m))}, ${rupees(m.runCost)}</button><button class="btn ship" type="button" id="ship" disabled>Ship to ${esc(m.company)}</button><p id="run-note" role="status"></p></section>
        <section class="score" id="score" hidden></section>
        <section class="results" id="results" hidden><h2>Test results</h2><ol id="rows"></ol></section>
        <details class="side" id="side" open hidden><summary><h2 id="side-h"></h2><span id="side-note"></span></summary><div id="side-body"></div></details>
        <details class="py"><summary><h2>Your setup in Python</h2><span>The same settings as code for the hands-on lab</span></summary><pre id="code"></pre><button class="btn ghost small" type="button" id="copy">Copy the code</button></details>
      </div>
      <div class="device-col"><div class="device" aria-label="${esc(m.company)} app, updating live"><div class="notch"></div><div class="screen" id="phone"></div></div>
        <div class="pick"><button type="button" class="link" id="prev" aria-label="Previous case">‹</button><span id="pick-n"></span><button type="button" class="link" id="next" aria-label="Next case">›</button></div>
        <p class="device-note">The ${esc(m.company)} app with your current settings. It changes as you work.</p></div>`;

    const cases = kind.cases(m);
    const phone = () => {
      $('#phone').innerHTML = kind.phone(m, cfg, pick);
      $('#pick-n').textContent = `${m.caseName || 'Case'} ${pick + 1} of ${cases}`;
    };
    $('#prev').onclick = () => { pick = (pick + cases - 1) % cases; phone(); };
    $('#next').onclick = () => { pick = (pick + 1) % cases; phone(); };

    const side = () => {
      const s = kind.side && kind.side(m, cfg, stale ? null : run, focus);
      $('#side').hidden = !s;
      if (s) { $('#side-h').textContent = s.title; $('#side-note').innerHTML = s.note || ''; $('#side-body').innerHTML = s.body; }
    };
    const refresh = () => { kind.show(m, cfg); side(); phone(); $('#code').textContent = kind.python(m, cfg); save(); };
    const changed = () => {
      if (run && !stale) { stale = true; $('#results').classList.add('stale'); $('#run-note').textContent = 'Settings changed. Run the tests again to see the effect.'; $('#ship').disabled = true; }
      refresh();
    };
    kind.bind(m, cfg, changed);
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText($('#code').textContent); $('#copy').textContent = 'Copied'; } catch { $('#copy').textContent = 'Select the code and copy it'; } };

    const tips = () => {
      $('#tips').innerHTML = m.advice.slice(0, w.advice).map(t => `<p>${esc(t)}</p>`).join('') || '<p class="soft">Stuck? A senior consultant will point you the right way, for a fee.</p>';
      $('#ask').hidden = w.advice >= m.advice.length;
      $('#ask').textContent = `Ask for advice, ${rupees(m.adviceCost)}`;
    };
    $('#ask').onclick = () => { w.advice++; w.spent += m.adviceCost; $('#spent').textContent = rupees(w.spent); tips(); save(); };
    tips();

    $('#run').onclick = () => {
      w.runs++; w.spent += m.runCost; $('#spent').textContent = rupees(w.spent);
      run = kind.evaluate(m, cfg); stale = false; focus = null;
      $('#results').classList.remove('stale');
      const ok = targets.every(t => run.targets[t.id][0]);
      for (const t of targets) { const li = $(`#t-${t.id}`); li.className = run.targets[t.id][0] ? 'met' : 'unmet'; li.dataset.now = run.targets[t.id][1]; }
      $('#score').hidden = false;
      $('#score').innerHTML = `<dl>${run.figures.map(([a, b, id]) => `<div class="${id ? (run.targets[id][0] ? 'met' : 'unmet') : ''}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
      $('#run-note').textContent = ok ? `Run ${w.runs}: every target is met. You can ship.` : `Run ${w.runs}: ${run.summary}. Open a result to see why.`;
      $('#ship').disabled = !ok;
      $('#results').hidden = false;
      $('#rows').innerHTML = run.rows.map((r, i) => `<li class="row ${r.tone}" style="--i:${i}"><button type="button" class="row-head" aria-expanded="false" data-i="${i}"><span class="verdict">${esc(r.label)}</span><span class="ask">${esc(r.title)}</span></button><div class="row-body" hidden>${r.body}</div></li>`).join('');
      $$('.row-head').forEach(b => {
        b.onclick = () => {
          const opening = b.getAttribute('aria-expanded') !== 'true';
          $$('.row-head').forEach(x => { x.setAttribute('aria-expanded', 'false'); x.nextElementSibling.hidden = true; });
          b.setAttribute('aria-expanded', opening); b.nextElementSibling.hidden = !opening;
          focus = opening ? +b.dataset.i : null;
          if (opening && +b.dataset.i < cases) { pick = +b.dataset.i; phone(); }
          side();
        };
      });
      if (!calm) $('#rows').classList.add('enter');
      side(); save();
      $('#score').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    };

    $('#ship').onclick = () => {
      const lean = run.lean.pass, sharp = w.advice === 0 && w.runs <= (m.sharpRuns || 4);
      const stars = 1 + lean + sharp, bonus = lean ? m.leanBonus || 25000 : 0, pay = Math.max(0, m.fee - w.spent + bonus);
      const before = firm.done[m.id];
      if (!before) { firm.balance += pay; fresh = m.id; }   // a client pays once
      firm.done[m.id] = { stars: Math.max(stars, before ? before.stars : 0), pay: before ? before.pay : pay };
      const code = kind.python(m, cfg);
      delete firm.work[m.id];
      save(); header(m);
      dialog.innerHTML = `<form method="dialog" class="debrief" style="--co:${m.colour}"><p class="from"><b>${esc(m.from.name)}</b>${esc(m.from.role)}</p>
        <h2>${esc(m.shipped)}</h2>
        <p class="stars" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p>
        <ul class="rate"><li class="met">Met every target</li><li class="${lean ? 'met' : 'unmet'}">${esc(run.lean.text)}${lean ? `, bonus ${rupees(bonus)}` : ` (yours: ${esc(run.lean.now)})`}</li><li class="${sharp ? 'met' : 'unmet'}">Sharp: shipped in ${m.sharpRuns || 4} runs or fewer, with no advice</li></ul>
        <dl class="bill"><div><dt>Fee</dt><dd>${rupees(m.fee)}</dd></div><div><dt>Test runs and advice</dt><dd>−${rupees(w.spent)}</dd></div>${bonus ? `<div><dt>Lean bonus</dt><dd>+${rupees(bonus)}</dd></div>` : ''}<div class="total"><dt>${before ? 'Already paid' : 'Paid to your firm'}</dt><dd>${rupees(before ? before.pay : pay)}</dd></div></dl>
        <h3>What this engagement taught</h3><ul class="lessons">${m.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        <h3>Take it to the lab</h3><p>Your setup as Python. Run it in the hands-on session with real models.</p><pre>${esc(code)}</pre>
        <div class="actions"><button class="btn" value="board">Back to the campus</button></div></form>`;
      dialog.showModal();
      dialog.onclose = () => { location.hash = '#/'; };
    };

    refresh();
  }

  /* ---------- routes ---------- */
  function route() {
    if (dialog.open) { dialog.onclose = null; dialog.close(); }
    const [, page, id] = location.hash.split('/');
    const e = board.find(x => x.mission === id);
    if (page === 'm' && missions[id] && e && open(e)) mission(missions[id]); else home();
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', () => { route(); view.focus({ preventScroll: true }); });
  STUDIO.route = route;
  route();
})();
