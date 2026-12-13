/* AI Studio: the engagement board and the mission screen. */
(function () {
  const { engine, missions, board, ranks } = STUDIO;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const view = $('#view'), top = $('#top'), dialog = $('#dialog');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupees = n => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the firm, saved in this browser ---------- */
  const KEY = 'aistudio.v1';
  let firm = { balance: 0, done: {}, work: {} };
  try { firm = { ...firm, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(firm)); } catch {} };
  const rank = () => ranks.filter(([min]) => firm.balance >= min).pop()[1];

  function header(m) {
    top.innerHTML = `<a class="brand" href="#/"><span class="mark" aria-hidden="true"></span>AI Studio</a>
      ${m ? `<span class="crumb">Engagement ${m.number}: <b>${esc(m.company)}</b></span>` : '<span class="crumb">Your consultancy</span>'}
      <span class="firm"><span>${rank()}</span><b>${rupees(firm.balance)}</b></span>`;
  }

  /* ---------- engagement board ---------- */
  function home() {
    header();
    const card = e => {
      const done = e.mission && firm.done[e.mission];
      return `<li class="eng ${e.mission ? 'live' : ''} ${e.boss ? 'boss' : ''}" style="--co:${e.colour}">
        <div class="eng-top"><span class="num">${String(e.n).padStart(2, '0')}</span><span class="co">${esc(e.company)}</span>${e.boss ? '<span class="tag">Boss</span>' : ''}</div>
        <h3>${esc(e.title)}</h3><p class="skill">${esc(e.skill)}</p><p class="play">${esc(e.play)}</p>
        ${e.mission ? `<a class="btn" href="#/m/${e.mission}">${done ? `Shipped, ${'★'.repeat(done.stars)}. Play again` : 'Take the engagement'}</a>` : '<span class="soon">In the full build</span>'}</li>`;
    };
    view.className = 'home';
    view.innerHTML = `<section class="intro"><h1>You run an AI consultancy. Companies bring you AI systems that fail their customers.</h1>
        <p>Each engagement is a real kind of business problem. Build the fix with the same parts you use in Python, test it against the client's questions, and ship it inside their budget. You get paid what you don't spend.</p>
        <ol class="loop">${[['Read the brief', 'What broke, and the targets the client will check.'], ['Build the pipeline', 'Set each part: splitter, retriever, prompt, model, tools.'], ['Run the tests', 'Every test run costs money. Read why each answer failed.'], ['Ship and get paid', 'Hit the targets to ship. Then take the Python code to the lab.']]
          .map(([a, b], i) => `<li><i>${i + 1}</i><b>${a}</b><span>${b}</span></li>`).join('')}</ol></section>
      ${[1, 2].map(d => `<section class="day"><h2>Day ${d}: ${d === 1 ? 'LLM foundations, vector search and RAG' : 'Advanced RAG, agents and deployment'}</h2><ol class="engs">${board.filter(e => e.day === d).map(card).join('')}</ol></section>`).join('')}`;
  }

  /* ---------- mission ---------- */
  function mission(m) {
    header(m);
    const w = firm.work[m.id] = firm.work[m.id] || { cfg: { ...m.start }, runs: 0, advice: 0, spent: 0 };
    const cfg = w.cfg;
    let last = null, stale = false, focus = null;
    view.className = 'mission';
    view.style.setProperty('--co', m.colour);
    view.innerHTML = `
      <aside class="brief">
        <div class="mail"><p class="from"><b>${esc(m.from.name)}</b>${esc(m.from.role)}</p><h1>${esc(m.title)}</h1>${m.email.map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="incident"><h2>What happened</h2>${m.incident.map(([who, text]) => `<p class="say ${who}">${who === 'note' ? '' : `<b>${who === 'bot' ? 'Claims bot' : 'Customer'}</b>`}${esc(text)}</p>`).join('')}</div>
        <div class="sla"><h2>To ship, you need</h2><ul>
          <li id="sla-correct">All ${m.sla.correct} test questions right</li>
          <li id="sla-made">${m.sla.madeUp} made-up answers</li>
          <li id="sla-tokens">At most ${m.sla.tokens} tokens a question</li></ul>
          <p class="purse">Fee ${rupees(m.fee)}. Each test run costs ${rupees(m.runCost)}. Spent so far: <b id="spent">${rupees(w.spent)}</b></p></div>
        <div class="advice"><h2>Senior consultant</h2><div id="tips"></div><button class="btn ghost small" id="ask"></button></div>
      </aside>
      <div class="desk">
        <section class="pipe" aria-labelledby="pipe-h"><h2 id="pipe-h">Your pipeline</h2><ol class="stages">
          <li class="stage"><span class="st">1 Document</span><b>${esc(m.file)}</b><p>${m.doc.split('\n\n').length - 1} sections, ${m.doc.length.toLocaleString('en-IN')} characters</p></li>
          <li class="stage" id="st-split"><span class="st">2 Splitter</span>
            <div class="seg" role="radiogroup" aria-label="Splitter"><button role="radio" data-split="fixed">Fixed size</button><button role="radio" data-split="recursive">Recursive</button></div>
            <label>Chunk size <output id="o-size"></output><input type="range" id="size" min="100" max="1000" step="50"></label>
            <label>Overlap <output id="o-overlap"></output><input type="range" id="overlap" min="0" max="300" step="25"></label>
            <p id="n-chunks"></p></li>
          <li class="stage" id="st-ret"><span class="st">3 Retriever</span>
            <label>Top k <output id="o-k"></output><input type="range" id="k" min="1" max="6" step="1"></label>
            <p>Ranks chunks by TF-IDF cosine similarity. In the lab you use real embeddings.</p><p class="off">Not used: this prompt never reads the policy.</p></li>
          <li class="stage wide" id="st-prompt"><span class="st">4 System prompt</span><div class="prompts">${m.prompts.map((p, i) => `<label><input type="radio" name="prompt" value="${i}"><b>${esc(p.name)}</b><code>${esc(p.text)}</code></label>`).join('')}</div></li>
          <li class="stage"><span class="st">5 Model</span><b>gpt-4o-mini</b><p>Temperature 0. Simulated here: it answers from the facts it is given, and guesses when it is not.</p></li>
        </ol></section>
        <section class="runbar"><button class="btn" id="run">Run the ${m.questions.length} test questions, ${rupees(m.runCost)}</button><button class="btn ship" id="ship" disabled>Ship to ${esc(m.company)}</button><p id="run-note" role="status"></p></section>
        <section class="score" id="score" hidden></section>
        <section class="results" id="results" hidden aria-labelledby="res-h"><h2 id="res-h">Test questions</h2><ol id="qs"></ol></section>
        <details class="chunks" open><summary><h2>What the splitter made</h2><span id="chunk-note"></span></summary><ol id="chunk-list"></ol></details>
        <details class="py"><summary><h2>Your pipeline in Python</h2><span>The same settings, as LangChain code for the lab</span></summary><pre id="code"></pre><button class="btn ghost small" id="copy">Copy the code</button></details>
      </div>`;

    // Controls
    const size = $('#size'), overlap = $('#overlap'), k = $('#k');
    const sync = () => {
      cfg.overlap = Math.min(cfg.overlap, cfg.size - 50);
      size.value = cfg.size; overlap.value = cfg.overlap; overlap.max = Math.min(300, cfg.size - 50); k.value = cfg.k;
      $('#o-size').textContent = `${cfg.size} characters`; $('#o-overlap').textContent = `${cfg.overlap} characters`; $('#o-k').textContent = `${cfg.k} ${cfg.k === 1 ? 'chunk' : 'chunks'}`;
      $$('[data-split]').forEach(b => b.setAttribute('aria-checked', b.dataset.split === cfg.splitter));
      $$('[name=prompt]').forEach(r => { r.checked = +r.value === cfg.prompt; });
      $('#st-ret').classList.toggle('unused', !m.prompts[cfg.prompt].context);
      chunks();
      $('#code').textContent = engine.python(m, cfg);
      save();
    };
    const changed = () => { if (last) { stale = true; $('#results').classList.add('stale'); $('#run-note').textContent = 'Settings changed. Run the tests again to see the effect.'; $('#ship').disabled = true; } sync(); };
    $$('[data-split]').forEach(b => { b.onclick = () => { cfg.splitter = b.dataset.split; changed(); }; });
    size.oninput = () => { cfg.size = +size.value; changed(); };
    overlap.oninput = () => { cfg.overlap = +overlap.value; changed(); };
    k.oninput = () => { cfg.k = +k.value; changed(); };
    $$('[name=prompt]').forEach(r => { r.onchange = () => { cfg.prompt = +r.value; changed(); }; });

    // Chunks, with each fact shown whole or cut
    function chunks() {
      const list = engine.chunk(m.doc, cfg.splitter, cfg.size, cfg.overlap);
      const facts = [...new Set(m.questions.flatMap(q => q.facts))].map(f => { const s = m.doc.indexOf(f); return [s, s + f.length]; });
      const cut = facts.filter(([s, e]) => !list.some(c => c.start <= s && c.end >= e)).length;
      const picked = focus && last && !stale ? last.results[focus].hits.map(h => h.chunk.id) : [];
      $('#n-chunks').textContent = `${list.length} chunks`;
      $('#chunk-note').innerHTML = `${list.length} chunks. ${cut ? `<b class="bad">${cut} ${cut === 1 ? 'fact is' : 'facts are'} cut in two</b>, so no search can find ${cut === 1 ? 'it' : 'them'} whole.` : 'Every fact the tests need sits whole inside a chunk.'}${picked.length ? ` Showing the chunks retrieved for question ${focus + 1}.` : ''}`;
      $('#chunk-list').innerHTML = list.map(c => {
        // Mark each fact: green when this chunk holds it whole, red where it is cut.
        let html = '', at = c.start;
        const marks = facts.filter(([s, e]) => s < c.end && e > c.start).sort((a, b) => a[0] - b[0]);
        for (const [s, e] of marks) {
          const a = Math.max(s, c.start), b = Math.min(e, c.end);
          if (a < at) continue;
          html += esc(m.doc.slice(at, a)) + `<mark class="${s >= c.start && e <= c.end ? 'whole' : 'cut'}">${esc(m.doc.slice(a, b))}</mark>`;
          at = b;
        }
        html += esc(m.doc.slice(at, c.end));
        return `<li class="${picked.includes(c.id) ? 'picked' : ''}"><span>Chunk ${c.id}, ${c.text.length} characters, about ${engine.tokens(c.text)} tokens</span><p>${html}</p></li>`;
      }).join('');
    }

    // Senior consultant advice costs money
    const tips = () => {
      $('#tips').innerHTML = m.advice.slice(0, w.advice).map(t => `<p>${esc(t)}</p>`).join('') || '<p class="soft">Stuck? A senior consultant will point you the right way, for a fee.</p>';
      const b = $('#ask');
      b.hidden = w.advice >= m.advice.length;
      b.textContent = `Ask for advice, ${rupees(m.adviceCost)}`;
    };
    $('#ask').onclick = () => { w.advice++; w.spent += m.adviceCost; $('#spent').textContent = rupees(w.spent); tips(); save(); };
    tips();

    // Run the tests
    $('#run').onclick = () => {
      w.runs++; w.spent += m.runCost; $('#spent').textContent = rupees(w.spent);
      last = engine.evaluate(m, cfg); stale = false; focus = null;
      $('#results').classList.remove('stale');
      const ok = last.correct === m.sla.correct && last.madeUp <= m.sla.madeUp && last.tokens <= m.sla.tokens;
      const tick = (id, pass, text) => { const li = $(id); li.className = pass ? 'met' : 'unmet'; li.dataset.now = text; };
      tick('#sla-correct', last.correct === m.sla.correct, `${last.correct} of ${last.total}`);
      tick('#sla-made', last.madeUp <= m.sla.madeUp, `${last.madeUp}`);
      tick('#sla-tokens', last.tokens <= m.sla.tokens, `${last.tokens}`);
      const box = $('#score');
      box.hidden = false;
      box.innerHTML = `<dl>${[
        ['Right answers', `${last.correct} of ${last.total}`, last.correct === m.sla.correct],
        ['Made-up answers', last.madeUp, last.madeUp <= m.sla.madeUp],
        ['Tokens a question', last.tokens, last.tokens <= m.sla.tokens],
        ['Facts retrieved', `${Math.round(last.recall * 100)}%`, null],
        ['Cost per 1,000 questions', rupees(last.rupeesPer1000), null]
      ].map(([a, b, pass]) => `<div class="${pass === null ? '' : pass ? 'met' : 'unmet'}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
      $('#run-note').textContent = ok ? `Run ${w.runs}: every target is met. You can ship.` : `Run ${w.runs}: ${last.correct} of ${last.total} right, ${last.madeUp} made up, ${last.tokens} tokens a question. Open a question to see why.`;
      $('#ship').disabled = !ok;
      const label = { pass: 'Right', 'made-up': 'Made up', miss: 'Said "I don\'t know"' };
      $('#results').hidden = false;
      $('#qs').innerHTML = last.results.map((r, i) => `<li class="q ${r.kind}" style="--i:${i}">
        <button class="q-head" aria-expanded="false" data-q="${i}"><span class="verdict">${label[r.kind]}</span><span class="ask">${esc(r.q.ask)}</span></button>
        <div class="q-body" hidden><p class="said"><b>Bot</b>${esc(r.answer)}</p>
          <p class="why">${esc(why(r))}</p>
          ${r.hits.length ? `<p class="got">Retrieved: ${r.hits.map(h => `chunk ${h.chunk.id} (similarity ${h.score.toFixed(2)})`).join(', ')}. ${r.tokens} tokens.</p>` : '<p class="got">Nothing retrieved: the prompt does not use the policy.</p>'}</div></li>`).join('');
      $$('.q-head').forEach(b => {
        b.onclick = () => {
          const open = b.getAttribute('aria-expanded') !== 'true';
          $$('.q-head').forEach(x => { x.setAttribute('aria-expanded', 'false'); x.nextElementSibling.hidden = true; });
          b.setAttribute('aria-expanded', open); b.nextElementSibling.hidden = !open;
          focus = open ? +b.dataset.q : null; chunks();
        };
      });
      if (!calm) $('#qs').classList.add('enter');
      save();
      box.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    };

    function why(r) {
      const q = r.q, p = m.prompts[cfg.prompt];
      if (!q.facts.length) return r.kind === 'pass' ? 'The policy says nothing about this, and the prompt let the bot say so.' : 'The policy says nothing about this. The prompt never allows "I don\'t know", so the model filled the gap.';
      if (!p.context) return 'The prompt does not give the model the policy, so it answered from memory.';
      if (r.kind === 'pass') return `The retrieved ${r.hits.length === 1 ? 'chunk held' : 'chunks held'} every fact this answer needs.`;
      const missing = q.facts.filter((_, i) => !r.found[i]).length, cut = r.cut.some(Boolean);
      const reason = cut ? 'A fact it needs is cut across two chunks, so no chunk holds it whole.'
        : missing < q.facts.length ? `It needs ${q.facts.length} facts from different sections, and only ${q.facts.length - missing} came back. Top k may be too small.`
        : 'The chunk that holds the fact was not among the top results.';
      return `${reason} ${r.kind === 'miss' ? 'The prompt let the bot say it did not know, which is safe, but still not an answer.' : 'With no fact to go on, the model made one up.'}`;
    }

    // Ship
    $('#ship').onclick = () => {
      const lean = last.tokens <= 200, sharp = w.advice === 0 && w.runs <= 4;
      const stars = 1 + lean + sharp, bonus = lean ? 25000 : 0, pay = Math.max(0, m.fee - w.spent + bonus);
      const before = firm.done[m.id];
      firm.balance += before ? 0 : pay;   // a client pays once
      firm.done[m.id] = { stars: Math.max(stars, before ? before.stars : 0), pay: before ? before.pay : pay };
      delete firm.work[m.id];
      save(); header(m);
      dialog.innerHTML = `<form method="dialog" class="debrief"><p class="from"><b>${esc(m.from.name)}</b>${esc(m.from.role)}</p>
        <h2>Shipped. The claims bot is back live.</h2>
        <p class="stars" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p>
        <ul class="rate"><li class="met">Met every target</li><li class="${lean ? 'met' : 'unmet'}">Lean: 200 tokens or fewer a question${lean ? `, bonus ${rupees(bonus)}` : ` (yours: ${last.tokens})`}</li><li class="${sharp ? 'met' : 'unmet'}">Sharp: shipped in 4 runs or fewer, with no advice</li></ul>
        <dl class="bill"><div><dt>Fee</dt><dd>${rupees(m.fee)}</dd></div><div><dt>Test runs and advice</dt><dd>−${rupees(w.spent)}</dd></div>${bonus ? `<div><dt>Lean bonus</dt><dd>+${rupees(bonus)}</dd></div>` : ''}<div class="total"><dt>${before ? 'Already paid' : 'Paid to your firm'}</dt><dd>${rupees(before ? before.pay : pay)}</dd></div></dl>
        <h3>What this engagement taught</h3><ul class="lessons">${m.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        <h3>Take it to the lab</h3><p>This is your pipeline as Python. Run it in the hands-on session with a real PDF and real embeddings.</p><pre>${esc(engine.python(m, cfg))}</pre>
        <div class="actions"><button class="btn" value="board">Back to the engagement board</button></div></form>`;
      dialog.showModal();
      dialog.onclose = () => { location.hash = '#/'; };
    };

    sync();
  }

  /* ---------- routes ---------- */
  function route() {
    if (dialog.open) { dialog.onclose = null; dialog.close(); }
    const [, page, id] = location.hash.split('/');
    view.removeAttribute('style');
    if (page === 'm' && missions[id]) mission(missions[id]); else home();
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', () => { route(); view.focus({ preventScroll: true }); });
  route();
})();
