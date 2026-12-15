/* The teacher dashboard: who is where, live. Needs the teacher key, kept only until this tab closes. */
(function () {
  const { board, ranks, ui, accountTools } = STUDIO, { $, $$, esc, rupees } = ui;
  const view = $('#t'), dialog = $('#dialog'), KEY = 'aistudio.teacher';
  const STUCK = 8, ACTIVE = 10 * 60e3, EVERY = 15000;
  const LEVELS = [['One by one', 'Each company opens when the one before it is shipped. Day 2 opens at 9:00 am the day after a student starts, once Day 1 is shipped.'], ['Day 2 open now', 'Students can start Day 2 today, even with Day 1 unfinished. Companies still open one by one.'], ['All 12 open', 'Students can open any company, in any order.']];
  const clock = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  let key = '', data = null, find = '', sort = 'done', timer = 0, asking = 0;
  try { key = sessionStorage.getItem(KEY) || ''; sessionStorage.removeItem('aistudio.mentor'); } catch {}

  async function call(method = 'GET', query = '', body) {
    try {
      const r = await fetch(`api/teacher${query}`, { method, cache: 'no-store', headers: { authorization: `Bearer ${encodeURIComponent(key)}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, ...(await r.json()) };
    } catch { return { status: 0, error: 'No connection, or the server did not answer.' }; }
  }

  const ago = t => { const m = Math.floor((data.now - t) / 60e3); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
  const shipped = s => Object.keys(s.done).length, stars = s => Object.values(s.done).reduce((t, d) => t + d.stars, 0);
  const rank = s => ranks.filter(([min]) => s.balance >= min).pop()[1];
  // where one student is on one engagement
  const state = (s, id) => {
    const d = s.done[id], w = s.work[id];
    if (d) return { is: 'done', short: '★'.repeat(d.stars), long: `Shipped with ${d.stars} of 3 stars${d.runs ? `, ${d.runs} test run${d.runs > 1 ? 's' : ''}` : ''}${d.advice ? `, ${d.advice} advice` : ''}` };
    if (w && w.runs) return { is: w.runs >= STUCK ? 'stuck' : 'work', short: `${w.runs} run${w.runs > 1 ? 's' : ''}`, long: `${w.runs >= STUCK ? 'May need help' : 'Working'}: ${w.runs} test run${w.runs > 1 ? 's' : ''}, not shipped${w.advice ? `, ${w.advice} advice` : ''}` };
    if (w) return { is: 'work', short: 'Open', long: 'Opened, no test run yet' };
    return { is: 'none', short: '', long: 'Not started' };
  };
  const stuck = s => board.filter(e => state(s, e.mission).is === 'stuck');

  function door(note = '') {
    clearTimeout(timer); data = null; $('#t-top').innerHTML = '';
    view.className = 't-door';
    view.innerHTML = `<section class="door-card"><h1>Class progress</h1><p class="hint">For the mentor. Type the teacher key you set in Cloudflare.</p>
      <form id="door"><label>Teacher key<input name="key" type="password" autocomplete="off" required></label><p class="door-note" role="alert">${esc(note)}</p><button class="btn" type="submit">Open the dashboard</button></form></section>`;
    $('#door').onsubmit = ev => { ev.preventDefault(); key = ev.target.key.value.trim(); load(true); };
  }

  async function load(first) {
    clearTimeout(timer);
    const mine = ++asking, r = await call();
    if (mine !== asking) return;
    if (r.students) {
      data = r; try { sessionStorage.setItem(KEY, key); } catch {}
      if (!$('#grid')) frame();
      paint(); $('#t-note').textContent = '';
    } else if (r.status === 401 || r.status === 503 || !data) { try { sessionStorage.removeItem(KEY); } catch {} return door(r.error); }
    else $('#t-note').textContent = `${r.error} Showing the last update.`;
    timer = setTimeout(load, EVERY);
  }

  function frame() {
    $('#t-top').innerHTML = '<button type="button" class="btn ghost small" id="lock">Lock</button>';
    $('#lock').onclick = () => { asking++; key = ''; try { sessionStorage.removeItem(KEY); } catch {} door(); };
    view.className = 't-page';
    view.innerHTML = `<h1>Class progress</h1><p class="t-sub" role="status"><span id="t-live"></span> <span id="t-note" class="bad"></span></p>
      <dl class="t-tiles" id="tiles"></dl>
      <section class="t-panel"><div class="t-head"><h2>What students can open</h2><button type="button" class="btn ghost small" id="look">Open all 12 companies myself</button></div>
        <div class="t-levels" role="group" aria-label="What the whole class can open">${LEVELS.map(([a], i) => `<button type="button" data-level="${i}">${a}</button>`).join('')}</div><p class="hint" id="level-note" role="status"></p></section>
      <section class="t-panel"><div class="t-head"><h2>Where the class is</h2><ul class="t-key"><li class="done">Shipped</li><li class="work">Working on it</li><li class="none">Not started</li></ul></div><ol class="t-bars" id="bars"></ol></section>
      <section class="t-panel"><div class="t-head"><h2>Students</h2><div class="t-tools"><label class="t-find"><span>Find</span><input id="find" type="search" placeholder="Name or username"></label>
        <label class="t-find"><span>Sort by</span><select id="sort"><option value="done">Most shipped</option><option value="help">May need help</option><option value="name">Name</option><option value="seen">Last active</option></select></label>
        <button type="button" class="btn ghost small" id="csv">Download CSV</button></div></div>
        <p class="hint">Click a name for details or to reset a password. Amber means ${STUCK} or more test runs without shipping.</p>
        <div class="t-scroll" tabindex="0" role="region" aria-label="Students and engagements"><table id="grid"><thead><tr><th scope="col">Student</th><th scope="col" class="n">Shipped</th><th scope="col" class="n">Stars</th><th scope="col" class="n">Earned</th><th scope="col">Last active</th>${board.map(e => `<th scope="col" class="e">${esc(e.company)}</th>`).join('')}</tr></thead><tbody id="rows"></tbody></table></div></section>`;
    $('#find').oninput = ev => { find = ev.target.value.trim().toLowerCase(); paint(); };
    $('#sort').value = sort; $('#sort').onchange = ev => { sort = ev.target.value; paint(); };
    $('#csv').onclick = csv;
    $('#look').onclick = () => { try { sessionStorage.setItem('aistudio.mentor', '1'); } catch {} location.href = './'; };
    $$('[data-level]').forEach(b => { b.onclick = async () => {
      const level = +b.dataset.level; $$('[data-level]').forEach(x => { x.disabled = true; });
      const r = await call('PUT', '', { username: '*', level });
      $$('[data-level]').forEach(x => { x.disabled = false; });
      if (r.ok) { data.level = level; levels(); load(); } else $('#level-note').textContent = r.error;
    }; });
  }

  function levels() { $$('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === data.level)); $('#level-note').textContent = `For the whole class. ${LEVELS[data.level][1]}`; }

  function paint() {
    levels();
    const all = data.students, n = all.length, done = all.reduce((t, s) => t + shipped(s), 0), help = all.filter(s => stuck(s).length).length, live = all.filter(s => data.now - s.updated < ACTIVE).length;
    $('#t-live').textContent = `Updates every ${EVERY / 1000} seconds. Last update ${new Date(data.now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}.`;
    $('#tiles').innerHTML = [['Students', n], ['Active in the last 10 minutes', live], ['Engagements shipped', `${done}<small> of ${n * board.length}</small>`], ['May need help', help]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('#bars').innerHTML = board.map(e => {
      const c = { done: 0, work: 0, none: 0 };
      for (const s of all) { const i = state(s, e.mission).is; c[i === 'stuck' ? 'work' : i]++; }
      const text = `${c.done} shipped, ${c.work} working, ${c.none} not started`;
      return `<li title="${esc(e.company)}: ${text}"><span class="co">${esc(e.company)}</span><span class="bar" role="img" aria-label="${text}">${['done', 'work', 'none'].filter(k => c[k]).map(k => `<i class="${k}" style="flex-grow:${c[k]}"></i>`).join('')}</span><span class="num">${c.done} of ${n}</span></li>`;
    }).join('');
    const by = { name: (a, b) => a.name.localeCompare(b.name), seen: (a, b) => b.updated - a.updated, done: (a, b) => shipped(b) - shipped(a) || stars(b) - stars(a) || b.balance - a.balance, help: (a, b) => stuck(b).length - stuck(a).length || shipped(a) - shipped(b) };
    const list = all.filter(s => !find || s.name.toLowerCase().includes(find) || s.username.includes(find)).sort((a, b) => by[sort](a, b) || by.name(a, b));
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.user : '';
    $('#rows').innerHTML = list.map(s => `<tr><th scope="row"><button type="button" data-user="${esc(s.username)}">${esc(s.name)}<small>${esc(s.username)}</small></button></th><td class="n">${shipped(s)}</td><td class="n">${stars(s)}</td><td class="n">${rupees(s.balance)}</td><td>${ago(s.updated)}</td>${board.map(e => { const x = state(s, e.mission); return `<td class="e"><span class="${x.is}" title="${esc(e.company)}: ${x.long}">${x.short || '<span class="sr">Not started</span>'}</span></td>`; }).join('')}</tr>`).join('')
      || `<tr><td class="t-none" colspan="${5 + board.length}">${n ? 'No student matches that.' : 'No students yet. They appear here as soon as they sign up.'}</td></tr>`;
    $$('[data-user]').forEach(b => { b.onclick = () => student(b.dataset.user); if (b.dataset.user === focus) b.focus({ preventScroll: true }); });
  }

  function student(username) {
    const s = data.students.find(x => x.username === username);
    if (!s) return;
    dialog.innerHTML = `<div class="debrief t-one"><h2>${esc(s.name)}</h2><p class="hint">${esc(s.username)}. ${rank(s)}, ${rupees(s.balance)} earned. Joined ${new Date(s.created).toLocaleDateString()}, last active ${ago(s.updated).toLowerCase()}.</p>
      <ul>${board.map(e => { const x = state(s, e.mission); return `<li><b>${esc(e.company)}</b><span class="${x.is}">${x.long}</span></li>`; }).join('')}</ul>
      <label class="t-find">This student can open <select id="one-level">${LEVELS.map(([a], i) => `<option value="${i}" ${i === s.level ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
      <p class="hint" id="one-when"></p><p id="one-note" role="status"></p>
      <div class="actions"><button type="button" class="btn" id="one-close">Close</button><button type="button" class="btn ghost small" id="one-reset">Reset password</button><button type="button" class="btn ghost small bad" id="one-gone">Remove student</button></div></div>`;
    const note = $('#one-note');
    const when = () => { $('#one-when').textContent = data.level > s.level ? `The whole class is set to "${LEVELS[data.level][0]}", so this student has that too.` : s.level ? LEVELS[s.level][1] : s.day2At ? `${data.now < s.day2At ? 'Day 2 opens' : 'Day 2 has been available since'} ${clock(s.day2At)}, once Day 1 is shipped.` : 'Not started yet. Day 2 opens at 9:00 am the day after they start.'; };
    when();
    $('#one-level').onchange = async ev => {
      const level = +ev.target.value, r = await call('PUT', '', { username, level });
      if (r.ok) { s.level = level; note.textContent = 'Saved. They see it within a minute.'; when(); load(); } else { ev.target.value = s.level; note.textContent = r.error; }
    };
    // both ask once more on the button itself before doing anything
    const twice = (btn, ask, act) => { let sure = false; btn.onclick = async () => { if (!sure) { sure = true; btn.textContent = ask; return; } btn.disabled = true; await act(); }; };
    $('#one-close').onclick = () => dialog.close();
    twice($('#one-reset'), 'Yes, give a new password', async () => {
      const letters = 'abcdefghjkmnpqrstuvwxyz23456789', pass = [...crypto.getRandomValues(new Uint8Array(12))].map(b => letters[b % letters.length]).join('').replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3');
      const r = await call('POST', '', { username, key: await accountTools.stretch(username, pass) });
      note.innerHTML = r.ok ? `New password for ${esc(s.name)}: <code>${pass}</code><br>Tell only this student. It is shown once, and they are signed out everywhere.` : esc(r.error);
      $('#one-reset').hidden = !!r.ok; $('#one-reset').disabled = false;
    });
    twice($('#one-gone'), 'Yes, delete for good', async () => {
      const r = await call('DELETE', `?username=${encodeURIComponent(username)}`);
      if (r.ok) { dialog.close(); load(); } else { note.textContent = r.error; $('#one-gone').disabled = false; }
    });
    dialog.showModal();
  }

  function csv() {
    // a cell that starts like a formula is made plain text, so Excel does not run it
    const cell = v => { let t = String(v); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
    const rows = [['Name', 'Username', 'Shipped', 'Stars', 'Earned (Rs)', 'Rank', 'Last active', ...board.map(e => e.company)],
      ...data.students.map(s => [s.name, s.username, shipped(s), stars(s), s.balance, rank(s), new Date(s.updated).toLocaleString(), ...board.map(e => state(s, e.mission).long)])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `zen-ai-studio-class-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  if (key) load(true); else door();
})();
