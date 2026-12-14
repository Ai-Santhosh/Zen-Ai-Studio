/* Mission kind: semantic search. The similarity maths is real (cosine, dot product,
   Euclidean, normalising). Each product's "true meaning" is a small concept vector; an
   embedding model sees that meaning with some noise, simulated per model. Database
   speeds, HNSW recall and prices are simulated figures, stated as such on screen. */
(function (root) {
  const S = root.STUDIO;
  const SEARCHES_A_MONTH = 30e6, QUERY_TOKENS = 8, LOCAL_SERVER = 6000;
  const EMBED = { keywords: [0, 0], minilm: [4, 0], nomic: [12, 0], 'oai-small': [28, 1.7], 'oai-large': [38, 11], gemini: [30, 12.6] }; // [ms a query, ₹ per 1M tokens]
  const RECALL = { 10: 0.7, 20: 0.85, 40: 0.96, 80: 0.99, 160: 1, 320: 1 };
  const STOP = new Set('a an the for to of and with in on my me some something your'.split(' '));

  const rand = seed => { let a = Math.imul(seed + 1, 0x9E3779B1) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const vec = (m, c) => m.dims.map(d => c[d] || 0);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const len = a => Math.sqrt(dot(a, a));
  const unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
  const cos = (a, b) => dot(a, b) / ((len(a) * len(b)) || 1);

  // What a model "sees": the true meaning plus noise. Models that don't normalise give
  // longer texts longer vectors, as real ones often do.
  function embed(m, modelId, key, c, text) {
    const model = m.models[modelId], r = rand(hash(modelId + key));
    const v = unit(vec(m, c)).map(x => x + (r() - 0.5) * 2 * model.noise);
    const u = unit(v);
    const l = (text.length / 45) ** 2 * (0.7 + r() * 0.6);
    return model.unit ? u : u.map(x => x * l);
  }
  const words = t => t.toLowerCase().match(/[a-z]+/g).filter(w => !STOP.has(w)).map(w => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, ''));

  function relevant(m, p, q) { return cos(vec(m, p.c), vec(m, q.c)) >= 0.75 && (!q.filter || p.gender === q.filter || p.gender === 'unisex'); }

  function search(m, cfg, qi) {
    const q = m.queries[qi], db = m.dbs[cfg.db];
    const pool = m.products.filter(p => !q.filter || !db.filters || p.gender === q.filter || p.gender === 'unisex');
    let scored;
    if (cfg.model === 'keywords') {
      const docs = m.products.map(p => new Set(words(p.name + ' ' + p.desc))), qw = words(q.text);
      const idf = w => Math.log(1 + m.products.length / (1 + docs.filter(d => d.has(w)).length));
      scored = pool.map(p => ({ p, s: qw.reduce((s, w) => s + (docs[p.id - 1].has(w) ? idf(w) : 0), 0) })).filter(x => x.s > 0);
    } else {
      let qv = embed(m, cfg.model, 'q' + qi, q.c, q.text);
      if (cfg.normalize) qv = unit(qv);
      scored = pool.map(p => {
        let pv = embed(m, cfg.model, 'p' + p.id, p.c, p.name + ' ' + p.desc);
        if (cfg.normalize) pv = unit(pv);
        const s = cfg.metric === 'cosine' ? cos(qv, pv) : cfg.metric === 'dot' ? dot(qv, pv) : -Math.sqrt(pv.reduce((a, x, i) => a + (x - qv[i]) ** 2, 0));
        return { p, s };
      });
    }
    scored.sort((a, b) => b.s - a.s || a.p.id - b.p.id);
    // HNSW is approximate: with a small ef_search it sometimes skips the true best match.
    const lost = cfg.model !== 'keywords' && ((qi * 37) % 10) / 10 >= RECALL[cfg.ef] && scored.length > 3;
    const top = (lost ? scored.slice(1) : scored).slice(0, 4);
    const need = Math.min(3, m.products.filter(p => relevant(m, p, q)).length);
    const good = top.slice(0, need).filter(x => relevant(m, x.p, q)).length;
    return { q, top, lost, pass: top.length >= need && good === need, good, need };
  }

  function evaluate(m, cfg) {
    const results = m.queries.map((_, i) => search(m, cfg, i)), db = m.dbs[cfg.db], e = EMBED[cfg.model];
    const latency = Math.round((e[0] + db.ms + (cfg.model === 'keywords' ? 0 : cfg.ef * 0.06)) * 10) / 10;
    const cost = Math.round(db.cost + SEARCHES_A_MONTH * QUERY_TOKENS * e[1] / 1e6 + (['minilm', 'nomic'].includes(cfg.model) ? LOCAL_SERVER : 0));
    return { results, good: results.filter(r => r.pass).length, latency, cost, ours: db.ours };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc, rupees } = S.ui;
  const price = p => 499 + ((p.id * 7919) % 46) * 100;
  const HUE = { ethnic: 18, western: 215, festive: 330, formal: 230, casual: 160, sport: 120, winter: 200, rain: 190, footwear: 30 };
  const hue = p => HUE[Object.entries(p.c).sort((a, b) => b[1] - a[1])[0][0]];

  S.kinds.search = {
    runLabel: m => `Run the ${m.queries.length} shopper searches`,
    targets: m => [
      { id: 'good', text: `At least ${m.sla.good} of ${m.queries.length} searches show the right products` },
      { id: 'latency', text: `Search answers within ${m.sla.latency} ms` },
      { id: 'ours', text: 'Vectors stay on our own servers' }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Embedding model</span><select id="s-model">${Object.entries(m.models).map(([k, x]) => `<option value="${k}">${esc(x.name)}</option>`).join('')}</select><p class="model-info" id="s-model-info"></p></li>
      <li class="stage"><span class="st">2 Similarity</span><div class="seg" role="radiogroup" aria-label="Similarity">${[['cosine', 'Cosine'], ['dot', 'Dot product'], ['euclid', 'Euclidean']].map(([k, n]) => `<button type="button" role="radio" data-metric="${k}">${n}</button>`).join('')}</div>
        <label class="check"><input type="checkbox" id="s-norm"> Normalise vectors to length 1</label></li>
      <li class="stage"><span class="st">3 Vector database</span><select id="s-db">${Object.entries(m.dbs).map(([k, x]) => `<option value="${k}">${esc(x.name)}</option>`).join('')}</select><p class="model-info" id="s-db-info"></p></li>
      <li class="stage"><span class="st">4 HNSW ef_search</span><input type="range" id="s-ef" min="0" max="5" step="1"><p><output id="s-ef-o"></output></p></li></ol>`,
    bind(m, cfg, changed) {
      const EF = [10, 20, 40, 80, 160, 320];
      $('#s-model').onchange = e => { cfg.model = e.target.value; changed(); };
      $('#s-db').onchange = e => { cfg.db = e.target.value; changed(); };
      $('#s-norm').onchange = e => { cfg.normalize = e.target.checked; changed(); };
      $('#s-ef').oninput = e => { cfg.ef = EF[+e.target.value]; changed(); };
      $$('[data-metric]').forEach(b => { b.onclick = () => { cfg.metric = b.dataset.metric; changed(); }; });
    },
    show(m, cfg) {
      const x = m.models[cfg.model], d = m.dbs[cfg.db], kw = cfg.model === 'keywords';
      $('#s-model').value = cfg.model; $('#s-db').value = cfg.db; $('#s-norm').checked = cfg.normalize;
      $('#s-ef').value = [10, 20, 40, 80, 160, 320].indexOf(cfg.ef);
      $('#s-ef-o').textContent = `${cfg.ef}: finds about ${Math.round(RECALL[cfg.ef] * 100)}% of the true nearest products`;
      $('#s-model-info').textContent = kw ? `${x.via}. Matches words only.` : `${x.via}. ${x.dims} dimensions. ${x.unit ? 'Returns unit-length vectors.' : 'Vectors are not unit length.'}`;
      $('#s-db-info').textContent = `${d.note} About ${d.ms} ms at 2M products, ${rupees(d.cost)} a month (simulated figures).`;
      $$('[data-metric]').forEach(b => { b.setAttribute('aria-checked', b.dataset.metric === cfg.metric); b.disabled = kw; });
      $('#s-norm').disabled = kw; $('#s-ef').disabled = kw;
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.queries.length;
      return {
        raw: r,
        targets: { good: [r.good >= m.sla.good, `${r.good} of ${N}`], latency: [r.latency <= m.sla.latency, `${r.latency} ms`], ours: [r.ours, r.ours ? 'yes' : 'no'] },
        figures: [['Right results', `${r.good} of ${N}`, 'good'], ['Search time', `${r.latency} ms`, 'latency'], ['On our servers', r.ours ? 'Yes' : 'No', 'ours'], ['Cost a month', rupees(r.cost)]],
        summary: `${r.good} of ${N} searches right, ${r.latency} ms, ${rupees(r.cost)} a month`,
        lean: { pass: r.cost <= m.lean.cost, text: `Lean: ${rupees(m.lean.cost)} a month or less`, now: rupees(r.cost) },
        rows: r.results.map(x => ({
          tone: x.pass ? 'good' : 'bad', label: x.pass ? 'Right products' : x.top.length ? 'Wrong products' : 'No results',
          title: `"${x.q.text}"${x.q.filter ? ` in ${x.q.filter[0].toUpperCase() + x.q.filter.slice(1)}` : ''}`,
          body: `<ol class="hits">${x.top.map(h => `<li class="${relevant(m, h.p, x.q) ? 'good' : 'bad'}"><b>${esc(h.p.name)}</b> <span>${h.p.gender}</span> <em>${h.s.toFixed(3)}</em></li>`).join('') || '<li class="bad">Nothing found</li>'}</ol>
            <p class="why">${esc(why(m, cfg, x))}</p>`
        }))
      };
    },
    cases: m => m.queries.length,
    phone(m, cfg, pick) {
      const x = search(m, cfg, pick);
      return `<div class="app shop">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'Myntra')}</span><span class="search-box">${esc(x.q.text)}</span></div>
        ${x.q.filter ? `<p class="filter-chip">${x.q.filter[0].toUpperCase() + x.q.filter.slice(1)}</p>` : ''}
        ${x.top.length ? `<div class="grid">${x.top.map(h => `<div class="card ${relevant(m, h.p, x.q) ? '' : 'off'}"><i style="--h:${hue(h.p)}"></i><b>${esc(h.p.name)}</b><span>₹${price(h.p).toLocaleString('en-IN')}</span></div>`).join('')}</div>`
          : '<p class="empty">No results found.<br>Try a different search.</p>'}
        <p class="lab-tag ${x.pass ? 'good' : 'bad'}">${x.pass ? 'Lab check: the right products' : x.top.length ? `Lab check: ${x.need - x.good} wrong in the top ${x.need}` : 'Lab check: the shopper leaves'}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const qi = focus !== null && focus < m.queries.length ? focus : 0, x = search(m, cfg, qi), shown = new Set(x.top.map(h => h.p.id));
      // A fixed 2D view of meaning: traditional to western, and everyday to occasion.
      const xy = c => [((c.ethnic || 0) - (c.western || 0) - (c.sport || 0) * 0.6 + 1.2) / 2.4, ((c.festive || 0) + (c.formal || 0) * 0.7 - (c.casual || 0) * 0.6 - (c.sport || 0) * 0.5 + (c.winter || 0) * 0.3 - (c.rain || 0) * 0.3 + 1) / 2.4];
      const pt = c => { const [a, b] = xy(c); return [20 + a * 280, 200 - b * 180]; };
      const jit = p => [((p.id * 13) % 23 - 11) * 1.3, ((p.id * 7) % 19 - 9) * 1.3];
      return {
        title: 'Meaning map',
        note: `Products placed by meaning. Ringed: what "${x.q.text}" returned. Green fill: products that truly match.`,
        body: `<svg class="map" viewBox="0 0 320 220" role="img" aria-label="Products placed by meaning">
          <text x="20" y="214">Western</text><text x="300" y="214" text-anchor="end">Traditional</text><text x="6" y="16">Occasion</text>
          ${m.products.map(p => { const [a, b] = pt(p.c), [j, k] = jit(p), rel = relevant(m, p, x.q); return `<circle cx="${a + j}" cy="${b + k}" r="${shown.has(p.id) ? 6 : 4}" class="${rel ? 'rel' : ''} ${shown.has(p.id) ? 'hit' : ''}"><title>${esc(p.name)}</title></circle>`; }).join('')}
          ${(() => { const [a, b] = pt(x.q.c); return `<path d="M${a - 7} ${b}h14M${a} ${b - 7}v14" class="q"/>`; })()}</svg>`
      };
    },
    python(m, cfg) {
      const md = m.models[cfg.model];
      const emb = {
        keywords: ['from sklearn.feature_extraction.text import TfidfVectorizer', 'vec = TfidfVectorizer().fit(texts)', 'embed = lambda t: vec.transform(t).toarray()'],
        minilm: ['from sentence_transformers import SentenceTransformer', 'model = SentenceTransformer("all-MiniLM-L6-v2")', `embed = lambda t: model.encode(t${cfg.normalize ? ', normalize_embeddings=True' : ''})`],
        nomic: ['import ollama', `embed = lambda t: ollama.embed(model="nomic-embed-text", input=t)["embeddings"]${cfg.normalize ? '  # then normalise to length 1' : ''}`],
        'oai-small': ['from openai import OpenAI', 'client = OpenAI()', 'embed = lambda t: [d.embedding for d in client.embeddings.create(model="text-embedding-3-small", input=t).data]'],
        'oai-large': ['from openai import OpenAI', 'client = OpenAI()', 'embed = lambda t: [d.embedding for d in client.embeddings.create(model="text-embedding-3-large", input=t).data]'],
        gemini: ['from google import genai', 'client = genai.Client()', 'embed = lambda t: [e.values for e in client.models.embed_content(model="gemini-embedding-001", contents=t, config={"output_dimensionality": 768}).embeddings]']
      }[cfg.model];
      const space = { cosine: 'cosine', dot: 'ip', euclid: 'l2' }[cfg.metric];
      const db = {
        chroma: ['import chromadb', `col = chromadb.PersistentClient("db").create_collection("products", metadata={"hnsw:space": "${space}", "hnsw:search_ef": ${cfg.ef}})`, 'col.add(ids=ids, embeddings=embed(texts), metadatas=[{"gender": g} for g in genders])', 'hits = col.query(query_embeddings=embed([query]), n_results=4, where={"gender": gender})'],
        faiss: ['import faiss, numpy as np', `index = faiss.IndexHNSWFlat(${md.dims || 384}, 32${cfg.metric === 'euclid' ? '' : ', faiss.METRIC_INNER_PRODUCT'})`, `index.hnsw.efSearch = ${cfg.ef}`, 'index.add(np.array(embed(texts), dtype="float32"))', 'scores, rows = index.search(np.array(embed([query]), dtype="float32"), 4)', '# FAISS has no metadata filter: you must filter by gender yourself'],
        milvus: ['from pymilvus import MilvusClient', 'db = MilvusClient("http://milvus.internal:19530")', `db.create_collection("products", dimension=${md.dims || 384}, metric_type="${{ cosine: 'COSINE', dot: 'IP', euclid: 'L2' }[cfg.metric]}")`, 'db.insert("products", rows)', `hits = db.search("products", embed([query]), limit=4, filter=f'gender == "{gender}"', search_params={"params": {"ef": ${cfg.ef}}})`],
        qdrant: ['from qdrant_client import QdrantClient, models', 'db = QdrantClient("http://qdrant.internal:6333")', `db.create_collection("products", vectors_config=models.VectorParams(size=${md.dims || 384}, distance=models.Distance.${{ cosine: 'COSINE', dot: 'DOT', euclid: 'EUCLID' }[cfg.metric]}))`, 'db.upsert("products", points)', `hits = db.query_points("products", query=embed([query])[0], limit=4, query_filter=models.Filter(must=[models.FieldCondition(key="gender", match=models.MatchValue(value=gender))]), search_params=models.SearchParams(hnsw_ef=${cfg.ef}))`],
        pgvector: ['import psycopg', 'db = psycopg.connect("postgresql://catalog.internal/myntra")', `db.execute("CREATE INDEX ON products USING hnsw (embedding ${{ cosine: 'vector_cosine_ops', dot: 'vector_ip_ops', euclid: 'vector_l2_ops' }[cfg.metric]})")`, `db.execute("SET hnsw.ef_search = ${cfg.ef}")`, `hits = db.execute("SELECT name FROM products WHERE gender = %s ORDER BY embedding ${{ cosine: '<=>', dot: '<#>', euclid: '<->' }[cfg.metric]} %s LIMIT 4", (gender, str(embed([query])[0]))).fetchall()`],
        pinecone: ['from pinecone import Pinecone', 'index = Pinecone().Index("products")  # hosted in Pinecone\'s cloud', 'index.upsert(vectors)', 'hits = index.query(vector=embed([query])[0], top_k=4, filter={"gender": gender})']
      }[cfg.db];
      return [...emb, '', ...(cfg.model === 'keywords' ? ['# Keyword search: no vector database needed', 'scores = embed([query]) @ embed(texts).T'] : db)].join('\n');
    },
    lab: (m, cfg, pick) => ({ title: `Myntra search ${pick + 1}`, system: 'You help Myntra\'s search. Rewrite the shopper\'s words into the product attributes they mean: category, occasion, season, gender. Reply in one short line.', user: m.queries[pick].text, temperature: 0, top_p: 1, max_tokens: 80 })
  };

  function why(m, cfg, x) {
    if (x.pass) return x.lost ? 'Right, even though HNSW skipped the best match.' : 'The top results match what the shopper meant.';
    if (cfg.model === 'keywords') return x.top.length ? 'Keyword search matched the words, not the meaning.' : 'No product uses these words, so keyword search finds nothing.';
    const wrongGender = x.top.some(h => x.q.filter && h.p.gender !== x.q.filter && h.p.gender !== 'unisex');
    if (wrongGender) return `${m.dbs[cfg.db].name} did not apply the ${x.q.filter} filter, so other products crowd in.`;
    if (!m.models[cfg.model].unit && !cfg.normalize && cfg.metric !== 'cosine') return 'These vectors are not unit length, so long descriptions score high whatever they mean. Use cosine, or normalise.';
    if (x.lost) return `ef_search ${cfg.ef} is low: HNSW skipped the best match.`;
    return `${m.models[cfg.model].name} places these products too close together in meaning. A stronger model separates them.`;
  }
  S.search = { evaluate, search, embed, cos };
})(typeof window !== 'undefined' ? window : globalThis);
