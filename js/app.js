/* Zen-Ai-Studio: the engagement board and the mission lab. Each mission kind
   (js/kinds) supplies its controls, its tests, the live phone and the Python. */
(function () {
  const { missions, board, ranks, kinds, ui, account } = STUDIO;
  const { $, $$, esc, rupees } = ui;
  const view = $('#view'), top = $('#top'), dialog = $('#dialog');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the firm, saved to the student's account ---------- */
  // a file can be cut off on a busy network: if a mission or its engine did not arrive, load the page again, once
  const whole = board.every(e => missions[e.mission] && kinds[missions[e.mission].kind]);
  try { if (whole) sessionStorage.removeItem('aistudio.retry'); else if (!sessionStorage.getItem('aistudio.retry')) { sessionStorage.setItem('aistudio.retry', '1'); location.reload(); return; } } catch {}

  let firm = null;   // null until someone is signed in
  // the Model Lab is gone: do not leave saved API keys behind in the browser
  try { for (const k of ['aistudio.lab', 'aistudio.lab.keys']) { localStorage.removeItem(k); sessionStorage.removeItem(k); } } catch {}
  const save = now => account.save(firm, now);
  const rank = () => ranks.filter(([min]) => firm.balance >= min).pop()[1];
  // ?unlock opens the boss missions for the teacher, only on their own computer, never on the public site
  const unlockAll = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('unlock');
  const open = e => !!e.mission && !!missions[e.mission] && (!e.boss || unlockAll || board.filter(x => x.day === e.day && !x.boss && x.mission).every(x => firm.done[x.mission]));

  function header(m) {
    top.innerHTML = m
      ? `<a class="back" href="#/">← Engagements</a><span class="client" style="--co:${m.colour}">${STUDIO.logo(m.id, esc(m.company))}</span><span class="crumb">${esc(m.title)}</span><span class="firm"><span>${rank()}</span><b>${rupees(firm.balance)}</b></span>`
      : `<a class="partner" href="#/" aria-label="HCL GUVI"><img src="assets/hcl-guvi.png" alt="HCL GUVI"></a><a class="brand" href="#/"><span class="mark" aria-hidden="true"></span><span>Zen-<em>Ai</em>-Studio</span></a><span class="crumb">Your consultancy</span>${firm ? `<span class="firm"><span>${rank()}</span><b>${rupees(firm.balance)}</b></span>` : ''}${account.user ? `<span class="me"><b>${esc(account.user.name)}</b><button type="button" class="btn ghost small" id="out">Sign out</button></span>` : ''}`;
    if ($('#out')) $('#out').onclick = async () => {
      $('#out').disabled = true; $('#out').textContent = 'Saving…';
      if (await account.signOut()) { firm = null; location.hash = '#/'; route(); }
      else if ($('#out')) { $('#out').disabled = false; $('#out').textContent = 'Sign out'; account.onstate(false); }
    };
  }

  /* ---------- sign up and sign in ---------- */
  function door(tab = 'in', note = '') {
    document.body.dataset.brand = '';
    header();
    const up = tab === 'up';
    document.body.classList.add('at-door');
    view.className = 'door';
    const tabs = `<div class="door-tabs ${up ? 'up' : ''}"><button type="button" data-tab="in" aria-pressed="${!up}">Sign in</button><button type="button" data-tab="up" aria-pressed="${up}">Sign up</button></div>`;
    // changing between sign in and sign up keeps the demo on the left running
    if (!$('#demo')) view.innerHTML = `<section class="door-stage"><p class="door-name"><span class="mark" aria-hidden="true"></span>Zen-Ai-Studio</p><h1>Fix the AI that fails real customers.</h1>${STUDIO.door.html}</section><section class="door-side"><div class="door-card" id="door-card"></div></section>`;
    $('#door-card').innerHTML = `<img class="door-logo" src="assets/hcl-guvi.png" alt="HCL GUVI"><h2>${up ? 'Start your consultancy' : 'Welcome back'}</h2><p class="door-sub">${up ? 'Twelve companies are waiting for your help.' : 'Your studio is just as you left it.'}</p>${tabs}
        <form id="door">${up ? '<label>Your name<input name="name" autocomplete="name" maxlength="40" required minlength="2"></label>' : ''}
          <label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" required ${up ? 'aria-describedby="user-hint"' : ''}></label>
          ${up ? '<p class="hint" id="user-hint">3 to 24 letters, numbers, dots or dashes.</p>' : ''}
          <label for="door-pass">Password</label><div class="door-pass"><input id="door-pass" name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required ${up ? 'minlength="8" aria-describedby="pass-hint"' : ''}><button type="button" id="door-see" aria-pressed="false">Show</button></div>
          ${up ? '<p class="hint" id="pass-hint">8 characters or more. Use one you do not use anywhere else.</p>' : ''}
          <p class="door-note" id="door-note" role="alert">${esc(note)}</p>
          <button class="btn" type="submit">${up ? 'Create my account' : 'Sign in'}</button></form>
        <p class="hint">${up ? 'Your mentor can see your name, username and progress.' : 'Forgot your password? Ask your mentor to reset it.'}</p>`;
    if (!view.dataset.demo) { view.dataset.demo = '1'; STUDIO.door.start(); }
    $('#door-see').onclick = () => { const i = $('#door-pass'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#door-see').textContent = show ? 'Hide' : 'Show'; $('#door-see').setAttribute('aria-pressed', show); };
    $$('[data-tab]').forEach(b => { b.onclick = () => { door(b.dataset.tab); $('#door input').focus(); }; });
    $('#door').onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target, btn = $('button[type=submit]', f), say = t => { $('#door-note').textContent = t; };
      const username = f.username.value.trim().toLowerCase(), password = f.password.value;
      if (up && !/^[a-z0-9][a-z0-9._-]{2,23}$/.test(username)) return say('A username is 3 to 24 letters, numbers, dots or dashes.');
      say(''); btn.disabled = true; btn.textContent = up ? 'Creating your account…' : 'Signing in…';
      const r = up ? await account.signUp(f.name.value.trim(), username, password) : await account.signIn(username, password);
      if (r.firm) { firm = r.firm; route(); view.focus({ preventScroll: true }); return; }
      say(r.error); btn.disabled = false; btn.textContent = up ? 'Create my account' : 'Sign in';
    };
  }

  /* ---------- engagement board ---------- */
  function home() {
    document.body.dataset.brand = '';
    header();
    const card = e => {
      const done = e.mission && firm.done[e.mission], can = open(e), m = missions[e.mission];
      const action = can ? `<a class="btn" href="#/m/${e.mission}">${done ? `Shipped ${'★'.repeat(done.stars)}. Play again` : 'Take the engagement'}</a>`
        : m ? '<span class="soon">Ship the other Day ' + e.day + ' engagements to unlock</span>' : `<span class="soon">${e.extra ? 'Next to be built' : 'In the full build'}</span>`;
      const key = e.mission || e.company.toLowerCase().replace(/[^a-z0-9]/g, '');
      return `<li class="eng ${can ? 'live' : ''} ${e.boss ? 'boss' : ''}" data-key="${key}" style="--co:${e.colour}">
        <div class="eng-top"><span class="num">${String(e.n).padStart(2, '0')}</span><span class="co">${STUDIO.logos[key] ? STUDIO.logo(key, esc(e.company)) : esc(e.company)}</span>${e.boss ? `<span class="tag">${e.n === 10 ? 'Capstone' : 'Boss'}</span>` : ''}${e.extra ? '<span class="tag alt">Extra lab</span>' : ''}</div>
        <h3>${esc(e.title)}</h3><p class="skill">${esc(e.skill)}</p><p class="play">${esc(e.play)}</p>${action}</li>`;
    };
    view.className = 'home';
    view.innerHTML = `<section class="intro"><p class="by"><img src="assets/hcl-guvi.png" alt="HCL GUVI"><span>LLMs with Python, a game-based lab</span></p><h1>You run an AI consultancy. Companies bring you AI systems that fail their customers.</h1>
        <p>Each engagement is a real kind of business problem. Build the fix on the lab bench, watch the client's app change on the phone, test it against their questions, and ship it inside their budget. You keep what you don't spend.</p>
        <ol class="loop">${[['Read the brief', 'What broke, and the targets the client will check.'], ['Work the bench', 'Set models, prompts, splitters, indexes and tools. The app updates live.'], ['Run the tests', 'Every test run costs money. Read why each answer failed.'], ['Ship and get paid', 'Hit the targets to ship. Then take the Python code to the lab.']]
          .map(([a, b], i) => `<li><i>${i + 1}</i><b>${a}</b><span>${b}</span></li>`).join('')}</ol></section>
      ${[[1, 'Day 1: LLM foundations, vector search and RAG'], [2, 'Day 2: Advanced RAG, agents and deployment'], ['extra', 'Extra labs: web RAG and SQL RAG']].map(([d, h]) => `<section class="day"><h2>${h}</h2><ol class="engs">${board.filter(e => e.day === d).map(card).join('')}</ol></section>`).join('')}`;
  }

  /* ---------- mission lab ---------- */
  function mission(m) {
    const kind = kinds[m.kind];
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
      if (!before) firm.balance += pay;   // a client pays once
      firm.done[m.id] = before ? { ...before, stars: Math.max(stars, before.stars) } : { stars, pay, runs: w.runs, advice: w.advice, at: Date.now() };
      const code = kind.python(m, cfg);
      delete firm.work[m.id];
      save(true); header(m);
      dialog.innerHTML = `<form method="dialog" class="debrief" style="--co:${m.colour}"><p class="from"><b>${esc(m.from.name)}</b>${esc(m.from.role)}</p>
        <h2>${esc(m.shipped)}</h2>
        <p class="stars" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p>
        <ul class="rate"><li class="met">Met every target</li><li class="${lean ? 'met' : 'unmet'}">${esc(run.lean.text)}${lean ? `, bonus ${rupees(bonus)}` : ` (yours: ${esc(run.lean.now)})`}</li><li class="${sharp ? 'met' : 'unmet'}">Sharp: shipped in ${m.sharpRuns || 4} runs or fewer, with no advice</li></ul>
        <dl class="bill"><div><dt>Fee</dt><dd>${rupees(m.fee)}</dd></div><div><dt>Test runs and advice</dt><dd>−${rupees(w.spent)}</dd></div>${bonus ? `<div><dt>Lean bonus</dt><dd>+${rupees(bonus)}</dd></div>` : ''}<div class="total"><dt>${before ? 'Already paid' : 'Paid to your firm'}</dt><dd>${rupees(before ? before.pay : pay)}</dd></div></dl>
        <h3>What this engagement taught</h3><ul class="lessons">${m.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        <h3>Take it to the lab</h3><p>Your setup as Python. Run it in the hands-on session with real models.</p><pre>${esc(code)}</pre>
        <div class="actions"><button class="btn" value="board">Back to the engagements</button></div></form>`;
      dialog.showModal();
      dialog.onclose = () => { location.hash = '#/'; };
    };

    refresh();
  }

  /* ---------- routes ---------- */
  function route() {
    if (dialog.open) { dialog.onclose = null; dialog.close(); }
    if (!firm) return door('in', account.problem || '');
    document.body.classList.remove('at-door'); delete view.dataset.demo;
    const [, page, id] = location.hash.split('/');
    const e = board.find(x => x.mission === id);
    if (page === 'm' && missions[id] && e && open(e)) mission(missions[id]); else home();
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', () => { route(); view.focus({ preventScroll: true }); });
  STUDIO.route = route;

  // a small note while progress cannot reach the server; it keeps trying by itself
  account.onstate = ok => { $('#sync').hidden = ok; };
  account.onout = note => { firm = null; door('in', note); };
  account.start().then(f => { firm = f; route(); });
})();
