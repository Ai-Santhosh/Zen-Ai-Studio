/* Mission kind: advanced RAG. BM25, min-max weighting, Reciprocal Rank Fusion, recall@k and
   token counts are real. Vector similarities, reranker scores and timings are simulated
   figures, stated as such on screen. */
(function (root) {
  const S = root.STUDIO;
  const SYSTEM = 110, ASK = 25, ANSWER = 55, CONDENSE = 140, HISTORY = 300, EXPAND = 110, LLM_RERANK = 70;
  const STOP = new Set('a an the is are was were be to of in on for and or with my i me do does did can what how much it its if is there you your will he she they this that at by from any as'.split(' '));
  const MODE = { dense: 'Vector search only', bm25: 'Keyword search only (BM25)', weighted: 'Hybrid: weighted scores', rrf: 'Hybrid: Reciprocal Rank Fusion' };
  const RERANK = { none: 'No reranker', cross: 'Cross-encoder (bge-reranker-base)', llm: 'LLM reranker (gpt-4o-mini)' };
  const MEMORY = { none: 'No memory: each question alone', full: 'Paste the whole chat into the prompt', condense: 'Rewrite the follow-up into a full question, then search' };
  const words = t => (t.toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) || []).filter(w => !STOP.has(w)).map(w => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const toks = t => Math.ceil(t.length / 4);
  const hash = s => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  // Real Okapi BM25 (k1 1.5, b 0.75) over the clauses.
  function bm25(m, query) {
    const docs = m.clauses.map(c => words(c.text)), N = docs.length, avg = docs.reduce((a, d) => a + d.length, 0) / N;
    const q = [...new Set(words(query))];
    return docs.map(d => q.reduce((s, w) => {
      const f = d.filter(x => x === w).length; if (!f) return s;
      const n = docs.filter(x => x.includes(w)).length, idf = Math.log(1 + (N - n + .5) / (n + .5));
      return s + idf * f * 2.5 / (f + 1.5 * (.25 + .75 * d.length / avg));
    }, 0));
  }
  const dense = (m, sims, key) => m.clauses.map(c => sims[c.id] ?? (.18 + ((hash(key + c.id) >>> 0) % 100) / 600));
  const rankOf = scores => { const order = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a] || ((hash('t' + a) >>> 0) % 97) - ((hash('t' + b) >>> 0) % 97)), r = []; order.forEach((i, n) => { r[i] = n + 1; }); return r; };
  const norm = a => { const lo = Math.min(...a), hi = Math.max(...a); return a.map(x => hi > lo ? (x - lo) / (hi - lo) : 0); };

  function retrieve(m, cfg, qi) {
    const q = m.questions[qi], follow = !!q.resolved, rewrite = follow && cfg.memory === 'condense';
    const text = rewrite ? q.resolved : q.ask, key = m.id + qi + (rewrite ? 'r' : '');
    const b = bm25(m, text + (cfg.expand ? ' ' + q.expand : '')), d = dense(m, rewrite ? q.denseResolved : q.dense, key);
    const rb = rankOf(b), rd = rankOf(d);
    const fused = cfg.mode === 'dense' ? d : cfg.mode === 'bm25' ? b
      : cfg.mode === 'weighted' ? (() => { const nb = norm(b), nd = norm(d); return nd.map((x, i) => cfg.alpha * x + (1 - cfg.alpha) * nb[i]); })()
      : rb.map((r, i) => 1 / (60 + r) + 1 / (60 + rd[i]));
    const rf = rankOf(fused);
    let order = m.clauses.map((c, i) => i).sort((x, y) => rf[x] - rf[y]);
    const cand = order.slice(0, cfg.n);
    let ranked = cand;
    if (cfg.rerank !== 'none') {
      const blind = follow && !rewrite, rs = i => (!blind && q.rerank[m.clauses[i].id]) || .05 + ((hash('r' + key + i) >>> 0) % 100) / 500;
      ranked = [...cand].sort((x, y) => rs(y) - rs(x));
    }
    const ctx = ranked.slice(0, cfg.k), gi = m.clauses.findIndex(c => c.id === q.gold);
    const hit = ctx.includes(gi), recalled = cand.includes(gi) || (cfg.rerank === 'none' && hit);
    const knows = !follow || cfg.memory !== 'none';
    // A hard pair: two clauses close in meaning. Without the right one in context the model answers from the top clause.
    const right = hit && knows;
    const chunkTokens = ctx.reduce((n, i) => n + toks(m.clauses[i].text), 0);
    const tokens = SYSTEM + ASK + ANSWER + chunkTokens + (cfg.memory === 'full' ? HISTORY : 0) + (cfg.memory === 'condense' ? CONDENSE : 0) + (cfg.expand ? EXPAND : 0) + (cfg.rerank === 'llm' ? LLM_RERANK * cfg.n : 0);
    const ms = (cfg.mode !== 'bm25' ? 35 : 0) + (cfg.mode !== 'dense' ? 8 : 0) + (cfg.memory === 'condense' ? 420 : 0) + (cfg.expand ? 520 : 0)
      + (cfg.rerank === 'cross' ? 18 * cfg.n : cfg.rerank === 'llm' ? 850 + 12 * cfg.n : 0) + 560 + tokens * 0.45;
    const top = m.clauses[ctx[0]];
    const said = right ? q.answer : !knows ? 'Could you tell me what you are asking about? I don\'t have the earlier messages.'
      : `${top.text.split('. ').slice(1, 2).join('')}. (Clause ${top.code})`;
    return { q, qi, text, rewrite, follow, b, d, rb, rd, rf, cand, ranked, ctx, gi, hit, recalled, knows, right, tokens, ms, said,
      rank: (cfg.rerank === 'none' ? order : ranked).indexOf(gi) + 1 };
  }

  function evaluate(m, cfg) {
    const results = m.questions.map((_, i) => retrieve(m, cfg, i)), n = results.length, avg = f => results.reduce((a, r) => a + f(r), 0) / n;
    const right = results.filter(r => r.right).length, recall = results.filter(r => r.hit).length;
    const mrr = avg(r => r.rank > 0 ? 1 / r.rank : 0);
    return { results, right, recall, mrr: Math.round(mrr * 100) / 100, tokens: Math.round(avg(r => r.tokens)), ms: Math.round(avg(r => r.ms) / 10) * 10 };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  const sel = (id, o) => `<select id="${id}">${Object.entries(o).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>`;
  S.kinds.hybrid = {
    runLabel: m => `Ask the ${m.questions.length} test questions`,
    targets: m => [
      { id: 'right', text: `All ${m.questions.length} answered from the right clause` },
      { id: 'tokens', text: `At most ${m.sla.tokens} tokens a question` },
      { id: 'ms', text: `Replies in ${m.sla.ms / 1000} seconds on average` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 First-stage search</span>${sel('h-mode', MODE)}<label id="h-alpha-l">Weight on vectors <output id="h-alpha-o"></output><input type="range" id="h-alpha" min="0" max="1" step="0.1"></label></li>
      <li class="stage"><span class="st">2 Rerank</span>${sel('h-rerank', RERANK)}<label>Candidates fetched <output id="h-n-o"></output><input type="range" id="h-n" min="2" max="6" step="1"></label></li>
      <li class="stage"><span class="st">3 Chunks in the prompt</span><label>Top k <output id="h-k-o"></output><input type="range" id="h-k" min="1" max="5" step="1"></label><p class="model-info" id="h-k-note"></p></li>
      <li class="stage"><span class="st">4 Follow-up questions</span>${sel('h-memory', MEMORY)}<label class="check"><input type="checkbox" id="h-expand"> Multi-query: ask the model for 3 rewordings and search with all of them</label></li>
      <li class="stage wide"><p class="model-info">BM25, the fusion maths, recall and token counts are computed for real over the ${m.clauses.length} clauses. Vector similarities, reranker scores and timings are simulated figures. The model (gpt-4o-mini, temperature 0) answers from the clauses it is given.</p></li></ol>`,
    bind(m, cfg, changed) {
      for (const [id, f] of [['h-mode', 'mode'], ['h-rerank', 'rerank'], ['h-memory', 'memory']]) $('#' + id).onchange = e => { cfg[f] = e.target.value; changed(); };
      for (const [id, f] of [['h-alpha', 'alpha'], ['h-n', 'n'], ['h-k', 'k']]) $('#' + id).oninput = e => { cfg[f] = +e.target.value; changed(); };
      $('#h-expand').onchange = e => { cfg.expand = e.target.checked; changed(); };
    },
    show(m, cfg) {
      $('#h-mode').value = cfg.mode; $('#h-rerank').value = cfg.rerank; $('#h-memory').value = cfg.memory; $('#h-expand').checked = cfg.expand;
      $('#h-alpha').value = cfg.alpha; $('#h-n').value = cfg.n; $('#h-k').value = cfg.k;
      $('#h-alpha-o').textContent = `${Math.round(cfg.alpha * 100)}% vectors, ${Math.round((1 - cfg.alpha) * 100)}% BM25`;
      $('#h-alpha-l').hidden = cfg.mode !== 'weighted';
      $('#h-n-o').textContent = `${cfg.n} clauses`; $('#h-n').disabled = cfg.rerank === 'none'; $('#h-n').closest('label').classList.toggle('soft', cfg.rerank === 'none');
      $('#h-k-o').textContent = `${cfg.k} ${cfg.k === 1 ? 'clause' : 'clauses'}`;
      const avg = Math.round(m.clauses.reduce((n, c) => n + toks(c.text), 0) / m.clauses.length);
      $('#h-k-note').textContent = `About ${avg} tokens a clause, so about ${avg * cfg.k} tokens of context.`;
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.questions.length;
      return {
        raw: r,
        targets: { right: [r.right === N, `${r.right} of ${N}`], tokens: [r.tokens <= m.sla.tokens, r.tokens], ms: [r.ms <= m.sla.ms, `${(r.ms / 1000).toFixed(2)} s`] },
        figures: [['Right clause', `${r.right} of ${N}`, 'right'], [`Recall@${cfg.k}`, `${r.recall} of ${N}`], ['MRR', r.mrr.toFixed(2)], ['Tokens a question', r.tokens, 'tokens'], ['Average reply', `${(r.ms / 1000).toFixed(2)} s`, 'ms']],
        summary: `${r.right} of ${N} right, recall@${cfg.k} ${r.recall} of ${N}, ${r.tokens} tokens, ${(r.ms / 1000).toFixed(2)} s`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens} tokens or fewer a question`, now: r.tokens },
        rows: r.results.map(x => ({
          tone: x.right ? 'good' : 'bad', label: x.right ? 'Right clause' : !x.knows ? 'Lost the thread' : 'Wrong clause', title: x.q.ask,
          body: `${x.rewrite ? `<p class="got">Rewritten for search: "${esc(x.q.resolved)}"</p>` : ''}<p class="said"><b>Bank assistant</b>${esc(x.said)}</p><p class="why">${esc(why(m, cfg, x))}</p>
            <p class="got">Context: ${x.ctx.map(i => `Clause ${m.clauses[i].code}`).join(', ')}. Right clause: ${m.clauses[x.gi].code}, ranked ${x.rank || 'outside the candidates'}. ${x.tokens} tokens, ${(x.ms / 1000).toFixed(2)} s.</p>`
        }))
      };
    },
    cases: m => m.questions.length,
    phone(m, cfg, pick) {
      const x = retrieve(m, cfg, pick), prev = x.follow ? m.questions[pick - 1] : null;
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'HDFC BANK')}</span><span class="app-title">Ask the bank<small>Savings and Deposit Terms</small></span></div>
        <div class="chat-body">${prev ? `<p class="msg me faded">${esc(prev.ask)}</p><p class="msg bot faded">${esc(prev.answer)}</p>` : ''}<p class="msg me">${esc(x.q.ask)}</p>
          <p class="msg bot ${x.right ? 'pass' : 'made-up'}">${esc(x.said)}${x.right ? `<span class="cite">Clause ${m.clauses[x.gi].code} · ${esc(m.clauses[x.gi].title)}</span>` : ''}</p></div>
        <div class="chat-input"><span>Ask about your account</span><i aria-hidden="true"></i></div><p class="lab-tag ${x.right ? 'good' : 'bad'}">${x.right ? 'Lab check: from the right clause' : 'Lab check: wrong clause'}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const x = retrieve(m, cfg, focus !== null && focus < m.questions.length ? focus : 0);
      const list = cfg.rerank === 'none' ? m.clauses.map((c, i) => i).sort((a, b) => x.rf[a] - x.rf[b]).slice(0, 6) : x.ranked;
      return {
        title: 'How the clauses ranked',
        note: `For "${esc(x.text)}". BM25 and vector ranks, the fused rank${cfg.rerank !== 'none' ? ', then the reranker' : ''}. The right clause is marked.`,
        body: `<table class="ranks"><thead><tr><th>Clause</th><th>BM25</th><th>Vector</th><th>Fused</th><th>${cfg.rerank !== 'none' ? 'After rerank' : 'Sent?'}</th></tr></thead><tbody>
          ${list.map((i, n) => `<tr class="${i === x.gi ? 'gold' : ''} ${x.ctx.includes(i) ? 'sent' : ''}"><td><b>${m.clauses[i].code}</b> ${esc(m.clauses[i].title)}</td><td>${x.rb[i]}</td><td>${x.rd[i]}</td><td>${x.rf[i]}</td><td>${cfg.rerank !== 'none' ? n + 1 : ''}${x.ctx.includes(i) ? ' ✓ sent' : ''}</td></tr>`).join('')}</tbody></table>`
      };
    },
    python(m, cfg) {
      const L = ['from langchain_community.retrievers import BM25Retriever', 'from langchain_community.vectorstores import FAISS', 'from langchain_openai import OpenAIEmbeddings, ChatOpenAI'];
      if (cfg.mode === 'weighted' || cfg.mode === 'rrf') L.push('from langchain.retrievers import EnsembleRetriever');
      if (cfg.rerank === 'cross') L.push('from langchain.retrievers import ContextualCompressionRetriever', 'from langchain.retrievers.document_compressors import CrossEncoderReranker', 'from langchain_community.cross_encoders import HuggingFaceCrossEncoder');
      if (cfg.rerank === 'llm') L.push('from langchain.retrievers import ContextualCompressionRetriever', 'from langchain.retrievers.document_compressors import LLMListwiseRerank');
      if (cfg.expand) L.push('from langchain.retrievers.multi_query import MultiQueryRetriever');
      if (cfg.memory === 'condense') L.push('from langchain.chains import create_history_aware_retriever');
      const first = cfg.rerank === 'none' ? cfg.k : cfg.n;
      L.push('', 'llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)',
        `bm25 = BM25Retriever.from_documents(clauses, k=${first})`,
        `vectors = FAISS.from_documents(clauses, OpenAIEmbeddings(model="text-embedding-3-small")).as_retriever(search_kwargs={"k": ${first}})`);
      L.push(cfg.mode === 'dense' ? 'retriever = vectors' : cfg.mode === 'bm25' ? 'retriever = bm25'
        : cfg.mode === 'weighted' ? `retriever = EnsembleRetriever(retrievers=[vectors, bm25], weights=[${cfg.alpha.toFixed(1)}, ${(1 - cfg.alpha).toFixed(1)}])  # weighted fusion`
        : 'retriever = EnsembleRetriever(retrievers=[vectors, bm25], weights=[0.5, 0.5], c=60)  # Reciprocal Rank Fusion');
      if (cfg.expand) L.push('retriever = MultiQueryRetriever.from_llm(retriever=retriever, llm=llm)  # 3 rewordings');
      if (cfg.rerank === 'cross') L.push(`reranker = CrossEncoderReranker(model=HuggingFaceCrossEncoder(model_name="BAAI/bge-reranker-base"), top_n=${cfg.k})`, 'retriever = ContextualCompressionRetriever(base_compressor=reranker, base_retriever=retriever)');
      if (cfg.rerank === 'llm') L.push(`retriever = ContextualCompressionRetriever(base_compressor=LLMListwiseRerank.from_llm(llm, top_n=${cfg.k}), base_retriever=retriever)`);
      if (cfg.memory === 'condense') L.push('retriever = create_history_aware_retriever(llm, retriever, rewrite_prompt)  # follow-up -> standalone question');
      L.push('', `docs = retriever.invoke(${cfg.memory === 'condense' ? '{"input": question, "chat_history": history}' : 'question'})`,
        'context = "\\n\\n".join(d.page_content for d in docs)',
        `messages = [("system", "Answer only from these clauses and name the clause.\\n\\n" + context)${cfg.memory === 'full' ? ', *history' : ''}, ("user", question)]`,
        'answer = llm.invoke(messages).content');
      return L.join('\n');
    },
    lab(m, cfg, pick) {
      const x = retrieve(m, cfg, pick);
      return { title: `HDFC Bank: ${x.q.ask}`, system: 'Answer only from these clauses and name the clause. If they do not say, say so.\n\n' + x.ctx.map(i => m.clauses[i].text).join('\n\n'), user: x.text, temperature: 0, top_p: 1, max_tokens: 200 };
    }
  };

  function why(m, cfg, x) {
    if (x.right) return x.rewrite ? 'The follow-up was rewritten into a full question, so search found the clause.' : `The right clause was in the ${cfg.k} sent to the model.`;
    if (!x.knows) return 'This is a follow-up. With no memory, the model does not know what "it" or "he" refers to.';
    if (x.follow && cfg.memory === 'full') return 'The chat is in the prompt, but the search used only the short follow-up, so it found the wrong clause.';
    const g = m.clauses[x.gi];
    if (!x.recalled && cfg.rerank !== 'none') return `Clause ${g.code} was not among the ${cfg.n} candidates the reranker saw.`;
    if (x.rd[x.gi] > 3 && x.rb[x.gi] <= 2) return `BM25 ranks clause ${g.code} ${x.rb[x.gi]}, but vectors rank it ${x.rd[x.gi]}: exact words like these need keyword search.`;
    if (x.rb[x.gi] > 3 && x.rd[x.gi] <= 2) return `Vectors rank clause ${g.code} ${x.rd[x.gi]}, but BM25 ranks it ${x.rb[x.gi]}: the customer used different words from the clause.`;
    return `Clause ${g.code} ranked ${x.rank}, below the top ${cfg.k} sent to the model.`;
  }
  S.hybrid = { evaluate, retrieve, bm25 };
})(typeof window !== 'undefined' ? window : globalThis);
