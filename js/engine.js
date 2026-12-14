/* The engine behind a RAG mission. Chunking and search are real: the policy is
   split exactly as the learner sets it, and chunks are ranked by TF-IDF cosine
   similarity. Only the language model is simulated: it answers from the facts
   it was given, and makes something up when it was not given them. */
(function (root) {
  const STOP = new Set('a an the is are was were be been to of in on for and or with my i me do does did can could what how much many it its this that these those after before at by from as your you our we will would per any if am so has have had there their when which who why while about into than then them they only such some'.split(' '));
  // A few meanings an embedding model would know and word counting does not.
  const MEANS = {
    dog: ['pet'], cat: ['pet'], vet: ['pet'], animal: ['pet'],
    diabetes: ['pre', 'existing', 'disease'], asthma: ['pre', 'existing', 'disease'], bp: ['pre', 'existing', 'disease'],
    nose: ['cosmetic'], delivery: ['maternity'], pregnancy: ['maternity'], baby: ['newborn'],
    medicines: ['medicine', 'prescribed'], tell: ['inform'], early: ['before'], limit: ['up']
  };
  const stem = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y'
    : w.length > 4 && /(s|x|ch|sh)es$/.test(w) ? w.slice(0, -2)
    : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1)
    : w.length > 5 && w.endsWith('ed') ? w.slice(0, -2)
    : w;
  function words(text) {
    const out = [];
    for (const raw of (text.toLowerCase().match(/[a-z0-9]+/g) || [])) {
      if (STOP.has(raw)) continue;
      const w = stem(raw);
      out.push(w, ...(MEANS[raw] || MEANS[w] || []));
    }
    return out;
  }

  /* ---------- chunking ---------- */
  // Fixed size: cut every N characters, sentences or not.
  function fixed(text, size, overlap) {
    const out = [], step = Math.max(1, size - overlap);
    for (let s = 0; s < text.length; s += step) {
      out.push([s, Math.min(text.length, s + size)]);
      if (s + size >= text.length) break;
    }
    return out;
  }
  // Recursive: keep sections, then sentences, together, and pack them up to N characters.
  function recursive(text, size, overlap) {
    const units = [], re = /[^\n]+?(?:[.!?](?=\s)|\n|$)/g;
    let m;
    while ((m = re.exec(text))) {
      const s = m.index + (m[0].length - m[0].trimStart().length), e = m.index + m[0].trimEnd().length;
      if (e > s) units.push([s, e]);
      if (re.lastIndex === m.index) re.lastIndex++;
    }
    // A unit longer than the chunk size is cut like fixed size.
    const parts = units.flatMap(([s, e]) => e - s <= size ? [[s, e]] : fixed(text.slice(s, e), size, 0).map(([a, b]) => [s + a, s + b]));
    // A heading never ends a chunk on its own: it stays with the text under it.
    const heading = ([s, e]) => text[e - 1] !== '.' && e - s < 60;
    const out = [];
    let i = 0;
    while (i < parts.length) {
      let j = i, end = parts[i][1];
      while (j + 1 < parts.length && parts[j + 1][1] - parts[i][0] <= size) { j++; end = parts[j][1]; }
      while (j > i && heading(parts[j]) && j + 1 < parts.length) j--, end = parts[j][1];
      out.push([parts[i][0], end]);
      if (j + 1 >= parts.length) break;
      // Overlap: start the next chunk with the last sentences that fit in the overlap.
      let k = j + 1;
      while (k - 1 > i && parts[j][1] - parts[k - 1][0] <= overlap) k--;
      i = k;
    }
    return out;
  }
  const chunk = (text, how, size, overlap) => (how === 'recursive' ? recursive : fixed)(text, size, Math.min(overlap, size - 1))
    .map(([s, e], i) => ({ id: i + 1, start: s, end: e, text: text.slice(s, e) }));

  /* ---------- search ---------- */
  // The section a chunk starts in, such as "Zerodha Support > 3. Payouts".
  function headings(doc, chunks) {
    const title = doc.split('\n')[0], heads = [...doc.matchAll(/^\d+\.\s.+$/gm)].map(h => [h.index, h[0]]);
    return chunks.map(c => {
      const h = heads.filter(([at]) => at <= c.start).pop() || heads.find(([at]) => at < c.end);
      return { ...c, head: `${title} > ${h ? h[1] : ''}` };
    });
  }

  function index(chunks) {
    const docs = chunks.map(c => words((c.head ? c.head + ' ' : '') + c.text)), df = new Map();
    docs.forEach(d => new Set(d).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
    const idf = w => Math.log((1 + docs.length) / (1 + (df.get(w) || 0))) + 1;
    const vec = list => { const v = new Map(); list.forEach(w => v.set(w, (v.get(w) || 0) + 1)); for (const [w, n] of v) v.set(w, n * idf(w)); return v; };
    const norm = v => Math.sqrt([...v.values()].reduce((a, x) => a + x * x, 0)) || 1;
    const vecs = docs.map(vec), norms = vecs.map(norm);
    return {
      search(q, k) {
        const qv = vec(words(q)), qn = norm(qv);
        return vecs.map((v, i) => {
          let dot = 0;
          for (const [w, x] of qv) dot += x * (v.get(w) || 0);
          return { chunk: chunks[i], score: dot / (qn * norms[i]) };
        }).sort((a, b) => b.score - a.score || a.chunk.id - b.chunk.id).slice(0, k);
      }
    };
  }

  /* ---------- the model, and the test ---------- */
  const tokens = text => Math.ceil(text.length / 4);
  // A fact the loader mangled (page footer, lost line) is not in the text at all: it can never be found.
  const spanOf = (doc, fact) => { const s = doc.indexOf(fact); return s < 0 ? [-1, -1] : [s, s + fact.length]; };

  function evaluate(mission, cfg) {
    const doc = mission.doc, raw = chunk(doc, cfg.splitter, cfg.size, cfg.overlap);
    const chunks = cfg.headers ? headings(doc, raw) : raw, ix = index(chunks);
    const chunkTokens = c => tokens(c.text) + (c.head ? tokens(c.head) + 1 : 0);
    const prompt = mission.prompts[cfg.prompt];
    const results = mission.questions.map(q => {
      const hits = prompt.context ? ix.search(q.ask, cfg.k) : [];
      const spans = q.facts.map(f => spanOf(doc, f));
      // A fact reaches the model only when one retrieved chunk holds the whole sentence.
      const found = spans.map(([s, e]) => s >= 0 && hits.some(h => h.chunk.start <= s && h.chunk.end >= e));
      const cut = spans.map(([s, e]) => s >= 0 && !chunks.some(c => c.start <= s && c.end >= e));
      const lost = spans.map(([s]) => s < 0);
      const all = found.length > 0 && found.every(Boolean);
      let kind, answer;
      if (!q.facts.length) {   // not in the policy at all
        if (prompt.refuse) { kind = 'pass'; answer = mission.refusal; } else { kind = 'made-up'; answer = q.wrong; }
      } else if (all) { kind = 'pass'; answer = q.answer; }
      else if (prompt.refuse) { kind = 'miss'; answer = mission.refusal; }
      else { kind = 'made-up'; answer = q.wrong; }
      const context = hits.reduce((n, h) => n + chunkTokens(h.chunk), 0);
      return { q, hits, found, cut, lost, kind, answer, tokens: tokens(prompt.text) + tokens(q.ask) + context, context };
    });
    const facts = results.flatMap(r => r.found), inScope = results.filter(r => r.q.facts.length);
    const avg = results.reduce((n, r) => n + r.tokens, 0) / results.length;
    return {
      chunks, results,
      correct: results.filter(r => r.kind === 'pass').length, total: results.length,
      madeUp: results.filter(r => r.kind === 'made-up').length,
      recall: facts.length ? facts.filter(Boolean).length / facts.length : 0,
      cutFacts: inScope.flatMap(r => r.q.facts.filter((_, i) => r.cut[i])).length,
      tokens: Math.round(avg),
      rupeesPer1000: Math.round(avg * 1000 * mission.rupeesPerMillionTokens / 1e6 * 100) / 100
    };
  }

  function python(mission, cfg) {
    const p = mission.prompts[cfg.prompt];
    const split = cfg.splitter === 'recursive'
      ? `RecursiveCharacterTextSplitter(chunk_size=${cfg.size}, chunk_overlap=${cfg.overlap})`
      : `CharacterTextSplitter(separator="", chunk_size=${cfg.size}, chunk_overlap=${cfg.overlap})`;
    const lines = [
      `from langchain_community.document_loaders import PyPDFLoader`,
      `from langchain_text_splitters import ${cfg.splitter === 'recursive' ? 'RecursiveCharacterTextSplitter' : 'CharacterTextSplitter'}`,
      `from langchain_openai import OpenAIEmbeddings, ChatOpenAI`,
      `from langchain_chroma import Chroma`,
      ``,
      `docs = PyPDFLoader("${mission.file}").load()`,
      `chunks = ${split}.split_documents(docs)`,
      ...(cfg.headers ? [`for c in chunks:  # put the section title in front, so search can find it`, `    c.page_content = f"{c.metadata['section']}\n{c.page_content}"`] : []),
      `store = Chroma.from_documents(chunks, OpenAIEmbeddings(model="text-embedding-3-small"))`,
      `retriever = store.as_retriever(search_kwargs={"k": ${cfg.k}})`,
      ``,
      `SYSTEM = """${p.text}"""`,
      `llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)`,
      ``,
      `def answer(question: str) -> str:`,
      ...(p.context ? [
        `    context = "\\n\\n".join(d.page_content for d in retriever.invoke(question))`,
        `    return llm.invoke([("system", SYSTEM.format(context=context)), ("human", question)]).content`
      ] : [
        `    # This prompt never looks at the policy: the model answers from memory.`,
        `    return llm.invoke([("system", SYSTEM), ("human", question)]).content`
      ])
    ];
    return lines.join('\n');
  }

  root.STUDIO = Object.assign(root.STUDIO || {}, { engine: { words, chunk, headings, index, evaluate, python, tokens } });
})(typeof window !== 'undefined' ? window : globalThis);
