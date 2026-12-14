/* Mission kind: RAG pipeline (splitter, retriever, prompt). Used by ACKO and Zerodha. */
(function () {
  const { engine, ui } = STUDIO;
  const { esc, $, $$ } = ui;

  // The document as the chosen loader reads it (Zerodha offers several formats).
  const view = (m, cfg) => m.formats ? { ...m, doc: m.formats[cfg.format].load(m.doc) } : m;

  STUDIO.kinds.rag = {
    runLabel: m => `Run the ${m.questions.length} test questions`,
    targets: m => [
      { id: 'correct', text: `All ${m.sla.correct} test questions right` },
      { id: 'made', text: `${m.sla.madeUp} made-up answers` },
      { id: 'tokens', text: `At most ${m.sla.tokens} tokens a question` }
    ],

    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Documents</span>${m.formats ? `<select id="format" aria-label="Document format and loader">${Object.entries(m.formats).map(([k, f]) => `<option value="${k}">${esc(f.name)}</option>`).join('')}</select><p id="format-note"></p>` : `<b>${esc(m.file)}</b><p>${(m.doc.match(/^\d+\.\s/gm) || []).length} sections, ${m.doc.length.toLocaleString('en-IN')} characters</p>`}</li>
      <li class="stage"><span class="st">2 Splitter</span>
        <div class="seg" role="radiogroup" aria-label="Splitter"><button type="button" role="radio" data-split="fixed">Fixed size</button><button type="button" role="radio" data-split="recursive">Recursive</button></div>
        <label>Chunk size <output id="o-size"></output><input type="range" id="size" min="100" max="1000" step="50"></label>
        <label>Overlap <output id="o-overlap"></output><input type="range" id="overlap" min="0" max="300" step="25"></label>
        ${m.headers ? '<label class="check"><input type="checkbox" id="headers"> Put the section title in front of each chunk</label>' : ''}
        <p id="n-chunks"></p></li>
      <li class="stage" id="st-ret"><span class="st">3 Retriever</span>
        <label>Top k <output id="o-k"></output><input type="range" id="k" min="1" max="6" step="1"></label>
        <p>Ranks chunks by TF-IDF cosine similarity. In the lab you use real embeddings.</p><p class="off">Not used: this prompt never reads the documents.</p></li>
      <li class="stage wide"><span class="st">4 System prompt</span><div class="prompts">${m.prompts.map((p, i) => `<label><input type="radio" name="prompt" value="${i}"><b>${esc(p.name)}</b><code>${esc(p.text)}</code></label>`).join('')}</div></li>
      <li class="stage"><span class="st">5 Model</span><b>gpt-4o-mini</b><p>Temperature 0. Simulated here: it answers from the facts it is given, and guesses when it is not.</p></li></ol>`,

    bind(m, cfg, changed) {
      const size = $('#size'), overlap = $('#overlap'), k = $('#k');
      $$('[data-split]').forEach(b => { b.onclick = () => { cfg.splitter = b.dataset.split; changed(); }; });
      size.oninput = () => { cfg.size = +size.value; changed(); };
      overlap.oninput = () => { cfg.overlap = +overlap.value; changed(); };
      k.oninput = () => { cfg.k = +k.value; changed(); };
      $$('[name=prompt]').forEach(r => { r.onchange = () => { cfg.prompt = +r.value; changed(); }; });
      if ($('#headers')) $('#headers').onchange = e => { cfg.headers = e.target.checked; changed(); };
      if ($('#format')) $('#format').onchange = e => { cfg.format = e.target.value; changed(); };
    },

    show(m, cfg) {
      if (m.formats) { $('#format').value = cfg.format; const d = view(m, cfg).doc; $('#format-note').textContent = `${m.formats[cfg.format].loader}. ${d.length.toLocaleString('en-IN')} characters.`; }
      m = view(m, cfg);
      cfg.overlap = Math.min(cfg.overlap, cfg.size - 50);
      $('#size').value = cfg.size; $('#overlap').max = Math.min(300, cfg.size - 50); $('#overlap').value = cfg.overlap; $('#k').value = cfg.k;
      $('#o-size').textContent = `${cfg.size} characters`; $('#o-overlap').textContent = `${cfg.overlap} characters`; $('#o-k').textContent = `${cfg.k} ${cfg.k === 1 ? 'chunk' : 'chunks'}`;
      $$('[data-split]').forEach(b => b.setAttribute('aria-checked', b.dataset.split === cfg.splitter));
      $$('[name=prompt]').forEach(r => { r.checked = +r.value === cfg.prompt; });
      if ($('#headers')) $('#headers').checked = !!cfg.headers;
      $('#st-ret').classList.toggle('unused', !m.prompts[cfg.prompt].context);
      $('#n-chunks').textContent = `${engine.chunk(m.doc, cfg.splitter, cfg.size, cfg.overlap).length} chunks`;
    },

    evaluate(m, cfg) {
      m = view(m, cfg);
      const r = engine.evaluate(m, cfg);
      const label = { pass: ['good', 'Right'], 'made-up': ['bad', 'Made up'], miss: ['warn', 'Said "I don\'t know"'] };
      return {
        raw: r,
        targets: {
          correct: [r.correct === m.sla.correct, `${r.correct} of ${r.total}`],
          made: [r.madeUp <= m.sla.madeUp, `${r.madeUp}`],
          tokens: [r.tokens <= m.sla.tokens, `${r.tokens}`]
        },
        figures: [['Right answers', `${r.correct} of ${r.total}`, 'correct'], ['Made-up answers', r.madeUp, 'made'], ['Tokens a question', r.tokens, 'tokens'],
          ['Facts retrieved', `${Math.round(r.recall * 100)}%`], ['Cost per 1,000 questions', ui.rupees(r.rupeesPer1000)]],
        summary: `${r.correct} of ${r.total} right, ${r.madeUp} made up, ${r.tokens} tokens a question`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens} tokens or fewer a question`, now: r.tokens },
        rows: r.results.map(x => ({
          tone: label[x.kind][0], label: label[x.kind][1], title: x.q.ask,
          body: `<p class="said"><b>Bot</b>${esc(x.answer)}</p><p class="why">${esc(why(m, cfg, x))}</p>
            ${x.hits.length ? `<p class="got">Retrieved: ${x.hits.map(h => `chunk ${h.chunk.id} (similarity ${h.score.toFixed(2)})`).join(', ')}. ${x.tokens} tokens.</p>` : '<p class="got">Nothing retrieved: the prompt does not use the documents.</p>'}`
        }))
      };
    },

    side(m, cfg, run, focus) {
      m = view(m, cfg);
      const list = engine.chunk(m.doc, cfg.splitter, cfg.size, cfg.overlap);
      const heads = cfg.headers ? engine.headings(m.doc, list) : list;
      const all = [...new Set(m.questions.flatMap(q => q.facts))], lostN = all.filter(f => m.doc.indexOf(f) < 0).length;
      const facts = all.map(f => { const s = m.doc.indexOf(f); return [s, s + f.length]; }).filter(([s]) => s >= 0);
      const cut = facts.filter(([s, e]) => !list.some(c => c.start <= s && c.end >= e)).length;
      const picked = run && focus !== null ? run.raw.results[focus].hits.map(h => h.chunk.id) : [];
      const cards = heads.map(c => {
        let html = '', at = c.start;
        for (const [s, e] of facts.filter(([s, e]) => s < c.end && e > c.start).sort((a, b) => a[0] - b[0])) {
          const a = Math.max(s, c.start), b = Math.min(e, c.end);
          if (a < at) continue;
          html += esc(m.doc.slice(at, a)) + `<mark class="${s >= c.start && e <= c.end ? 'whole' : 'cut'}">${esc(m.doc.slice(a, b))}</mark>`;
          at = b;
        }
        html += esc(m.doc.slice(at, c.end));
        const tok = engine.tokens(c.text) + (c.head ? engine.tokens(c.head) + 1 : 0);
        return `<li class="${picked.includes(c.id) ? 'picked' : ''}"><span>Chunk ${c.id}, ${c.text.length} characters, about ${tok} tokens</span>${c.head ? `<em class="head">${esc(c.head)}</em>` : ''}<p>${html}</p></li>`;
      }).join('');
      return {
        title: 'What the splitter made',
        note: `${list.length} chunks. ${lostN ? `<b class="bad">${lostN} ${lostN === 1 ? 'fact was' : 'facts were'} broken by the loader.</b> ` : ''}${cut ? `<b class="bad">${cut} ${cut === 1 ? 'fact is' : 'facts are'} cut in two</b>, so no search can find ${cut === 1 ? 'it' : 'them'} whole.` : 'Every fact the tests need sits whole inside a chunk.'}${picked.length ? ` Showing the chunks retrieved for question ${focus + 1}.` : ''}`,
        body: `<ol class="chunk-list">${cards}</ol>`
      };
    },

    python: (m, cfg) => (m.formats ? m.formats[cfg.format].python + '\n' : '') + engine.python(view(m, cfg), cfg),
    cases: m => m.questions.length,

    // The client's chat app, answering one customer with the current settings.
    phone(m, cfg, pick) {
      m = view(m, cfg);
      const r = engine.evaluate(m, cfg).results[pick], app = m.app;
      const tag = { pass: ['good', 'Lab check: right, from the documents'], 'made-up': ['bad', 'Lab check: made up'], miss: ['warn', 'Lab check: safe hand-over, no answer'] }[r.kind];
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${STUDIO.logo(m.id, esc(m.company))}</span><span class="app-title">${esc(app.title)}<small>${esc(app.sub)}</small></span></div>
        <div class="chat-body">
          <p class="msg bot">${esc(app.hello)}</p>
          <p class="msg me">${esc(r.q.ask)}</p>
          <p class="msg bot ${r.kind}">${esc(r.answer)}${r.kind === 'pass' && r.hits.length ? `<small>Source: ${esc(m.app.source)}</small>` : ''}</p>
        </div>
        <div class="chat-input"><span>Type a message</span><i aria-hidden="true"></i></div>
        <p class="lab-tag ${tag[0]}">${tag[1]}</p></div>`;
    },

    // What the Model Lab sends to real models: this prompt, with the chunks this pipeline retrieves.
    lab(m, cfg, pick) {
      m = view(m, cfg);
      const p = m.prompts[cfg.prompt], q = m.questions[pick];
      const r = engine.evaluate(m, cfg).results[pick];
      const context = r.hits.map(h => (h.chunk.head ? h.chunk.head + '\n' : '') + h.chunk.text).join('\n\n');
      return { title: `${m.company}: ${q.ask}`, system: p.context ? p.text.replace('{context}', context) : p.text, user: q.ask, temperature: 0, top_p: 1, max_tokens: 300 };
    }
  };

  function why(m, cfg, r) {
    const q = r.q, p = m.prompts[cfg.prompt];
    if (!q.facts.length) return r.kind === 'pass' ? 'The documents say nothing about this, and the prompt let the bot say so.' : 'The documents say nothing about this. The prompt never allows "I don\'t know", so the model filled the gap.';
    if (!p.context) return 'The prompt does not give the model the documents, so it answered from memory.';
    if (r.kind === 'pass') return `The retrieved ${r.hits.length === 1 ? 'chunk held' : 'chunks held'} every fact this answer needs.`;
    const missing = q.facts.filter((_, i) => !r.found[i]).length, cut = r.cut.some(Boolean);
    const reason = r.lost && r.lost.some(Boolean) ? 'The loader broke this fact: a page footer or lost line sits in the middle of it, so it is no longer in the text.'
      : cut ? 'A fact it needs is cut across two chunks, so no chunk holds it whole.'
      : missing < q.facts.length ? `It needs ${q.facts.length} facts from different sections, and only ${q.facts.length - missing} came back. Top k may be too small.`
      : `The chunk that holds the fact was not among the top ${cfg.k}.${m.headers && !cfg.headers ? ' The words in the question may only appear in the section title.' : ''}`;
    return `${reason} ${r.kind === 'miss' ? 'The prompt let the bot say it did not know, which is safe, but still not an answer.' : 'With no fact to go on, the model made one up.'}`;
  }
})();
