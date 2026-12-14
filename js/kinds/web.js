/* Mission kind: web RAG (search, fetch, clean, freshness, citations). Filtering, ranking,
   token counts and the answer rule are computed; the search ranking, page texts and timings
   are made-up figures, stated as simulated on screen. */
(function (root) {
  const S = root.STUDIO;
  const BOILERPLATE = 2400, PROMPT = 150, CITE = 30, ASK = 20, ANSWER = 60;
  const WINDOW = { any: Infinity, week: 168, day: 24, newest: Infinity };
  const SEARCH = { memory: 'Model memory only (no search)', web: 'Web search API, any site', trusted: 'Web search API, trusted sites only' };
  const FETCH = {
    raw: ['Plain fetch, raw HTML', 'requests.get: the whole page, menus and ads included. JavaScript pages come back empty.'],
    clean: ['Plain fetch + readability', 'Keeps only the article text. JavaScript pages come back empty.'],
    browser: ['Headless browser for every page', 'Playwright renders every page, JavaScript included. About 3 seconds a page.'],
    fallback: ['Readability, browser only if empty', 'Fetch and clean; render in Playwright only when the text comes back empty.']
  };
  const FRESH = { any: 'Any time, best match first', week: 'Past week only', day: 'Past 24 hours only', newest: 'Any time, newest first' };
  const ago = h => h < 48 ? `${h} hours ago` : h < 24 * 60 ? `${Math.round(h / 24)} days ago` : `${Math.round(h / 720)} months ago`;

  function ask(m, cfg, qi) {
    const q = m.questions[qi];
    let found = [], dropped = [];
    if (cfg.search !== 'memory') {
      const all = m.pages.filter(p => p.q === qi || p.q === 99);
      for (const p of all) {
        const why = cfg.search === 'trusted' && !m.trusted.includes(p.site) ? 'not a trusted site' : p.age > WINDOW[cfg.fresh] ? 'too old for the filter' : null;
        (why ? dropped : found).push({ p, why });
      }
      found.sort((a, b) => cfg.fresh === 'newest' ? a.p.age - b.p.age || b.p.rel - a.p.rel : b.p.rel - a.p.rel);
    }
    const top = found.slice(0, cfg.k).map(({ p }) => {
      const empty = p.js && (cfg.fetch === 'raw' || cfg.fetch === 'clean');
      const browser = cfg.fetch === 'browser' || (cfg.fetch === 'fallback' && p.js);
      return { p, empty, browser, tokens: empty ? 20 : p.tokens + (cfg.fetch === 'raw' ? BOILERPLATE : 0) };
    });
    const used = top.find(x => !x.empty && x.p.q === qi);
    const kind = used ? (used.p.ok ? 'pass' : used.p.site.endsWith('.example') ? 'forum' : 'old') : 'memory';
    const tokens = PROMPT + (cfg.cite ? CITE : 0) + ASK + ANSWER + top.reduce((n, x) => n + x.tokens, 0);
    const seconds = (cfg.search === 'memory' ? 0 : 0.8) + Math.max(0, ...top.map(x => x.browser ? 3 : 0.6)) + 0.4 + tokens / 1000 * 0.5;
    return { q, qi, found, dropped, top, used, kind, cited: !!used && cfg.cite, tokens, seconds, answer: used ? used.p.fact : q.memory };
  }

  function evaluate(m, cfg) {
    const results = m.questions.map((_, i) => ask(m, cfg, i)), n = results.length;
    const avg = f => results.reduce((a, r) => a + f(r), 0) / n;
    return { results, right: results.filter(r => r.kind === 'pass').length, cited: results.filter(r => r.cited).length, tokens: Math.round(avg(r => r.tokens)), seconds: Math.round(avg(r => r.seconds) * 10) / 10 };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  const select = (id, opts) => `<select id="${id}">${Object.entries(opts).map(([k, v]) => `<option value="${k}">${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('')}</select>`;
  S.kinds.web = {
    runLabel: m => `Ask the ${m.questions.length} test questions`,
    targets: m => [
      { id: 'right', text: `All ${m.questions.length} answers right and current` },
      { id: 'cited', text: 'Every answer cites its source' },
      { id: 'tokens', text: `At most ${m.sla.tokens.toLocaleString('en-IN')} tokens a question` },
      { id: 'seconds', text: `Replies in ${m.sla.seconds} seconds on average` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Search</span>${select('w-search', SEARCH)}<p class="model-info">Trusted: ${m.trusted.join(', ')}</p></li>
      <li class="stage"><span class="st">2 Freshness</span>${select('w-fresh', FRESH)}</li>
      <li class="stage"><span class="st">3 Fetch and clean</span>${select('w-fetch', FETCH)}<p class="model-info" id="w-fetch-note"></p></li>
      <li class="stage"><span class="st">4 Pages to read</span><label>Top k <output id="w-k-o"></output><input type="range" id="w-k" min="1" max="5" step="1"></label></li>
      <li class="stage wide"><span class="st">5 Prompt</span><label class="check"><input type="checkbox" id="w-cite"> Cite the site and date for every fact, and answer only from the pages</label>
        <p class="model-info">gpt-4o-mini at temperature 0, simulated: it answers from the first page that covers the question, so page order matters. Search ranks and timings are simulated figures.</p></li></ol>`,
    bind(m, cfg, changed) {
      for (const [id, f] of [['w-search', 'search'], ['w-fresh', 'fresh'], ['w-fetch', 'fetch']]) $('#' + id).onchange = e => { cfg[f] = e.target.value; changed(); };
      $('#w-k').oninput = e => { cfg.k = +e.target.value; changed(); };
      $('#w-cite').onchange = e => { cfg.cite = e.target.checked; changed(); };
    },
    show(m, cfg) {
      $('#w-search').value = cfg.search; $('#w-fresh').value = cfg.fresh; $('#w-fetch').value = cfg.fetch; $('#w-k').value = cfg.k; $('#w-cite').checked = cfg.cite;
      $('#w-k-o').textContent = `${cfg.k} ${cfg.k === 1 ? 'page' : 'pages'}`; $('#w-fetch-note').textContent = FETCH[cfg.fetch][1];
      const off = cfg.search === 'memory';
      ['#w-fresh', '#w-fetch', '#w-k'].forEach(s => { $(s).disabled = off; $(s).closest('.stage').classList.toggle('unused', off); });
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.questions.length;
      const label = { pass: ['good', 'Right, current'], old: ['bad', 'Out of date'], forum: ['bad', 'Unreliable source'], memory: ['bad', 'From memory'] };
      return {
        raw: r,
        targets: { right: [r.right === N, `${r.right} of ${N}`], cited: [r.cited === N, `${r.cited} of ${N}`], tokens: [r.tokens <= m.sla.tokens, r.tokens.toLocaleString('en-IN')], seconds: [r.seconds <= m.sla.seconds, `${r.seconds} s`] },
        figures: [['Right answers', `${r.right} of ${N}`, 'right'], ['With a source', `${r.cited} of ${N}`, 'cited'], ['Tokens a question', r.tokens.toLocaleString('en-IN'), 'tokens'], ['Average reply', `${r.seconds} s`, 'seconds']],
        summary: `${r.right} of ${N} right, ${r.cited} cited, ${r.tokens} tokens, ${r.seconds} s`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens.toLocaleString('en-IN')} tokens or fewer a question`, now: r.tokens.toLocaleString('en-IN') },
        rows: r.results.map(x => ({
          tone: label[x.kind][0], label: label[x.kind][1], title: x.q.ask,
          body: `<p class="said"><b>Ask Markets</b>${esc(x.answer)}${x.cited ? ` <small>Source: ${esc(x.used.p.site)}, ${ago(x.used.p.age)}</small>` : ''}</p><p class="why">${esc(why(m, cfg, x))}</p>
            <p class="got">${x.top.length ? x.top.map(t => `${t.p.site} (${ago(t.p.age)})${t.empty ? ' came back empty' : ''}`).join(' · ') : 'No pages read.'} ${x.tokens.toLocaleString('en-IN')} tokens, ${x.seconds.toFixed(1)} s.</p>`
        }))
      };
    },
    cases: m => m.questions.length,
    phone(m, cfg, pick) {
      const x = ask(m, cfg, pick);
      const tag = x.kind === 'pass' ? (x.cited ? ['good', 'Lab check: right, current, with a source'] : ['warn', 'Lab check: right, but no source']) : ['bad', { old: 'Lab check: out of date', forum: 'Lab check: from an anonymous forum', memory: 'Lab check: from the model\'s memory' }[x.kind]];
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'moneycontrol')}</span><span class="app-title">Ask Markets<small>Live answers from the web</small></span></div>
        <div class="chat-body"><p class="msg me">${esc(x.q.ask)}</p>
          <p class="msg bot ${x.kind === 'pass' ? 'pass' : 'made-up'}">${esc(x.answer)}${x.cited ? `<span class="cite">${esc(x.used.p.site)} · ${ago(x.used.p.age)}</span>` : ''}</p></div>
        <div class="chat-input"><span>Ask about markets</span><i aria-hidden="true"></i></div><p class="lab-tag ${tag[0]}">${tag[1]}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const x = ask(m, cfg, focus !== null && focus < m.questions.length ? focus : 0);
      const row = (p, state, cls) => `<li class="${cls}"><span class="site">${esc(p.site)}<em>${ago(p.age)}${p.js ? ', needs JavaScript' : ''}</em></span><b>${esc(p.title)}</b><span class="state">${state}</span></li>`;
      const inTop = new Set(x.top.map(t => t.p.id));
      return {
        title: 'What the search returned',
        note: `For "${esc(x.q.ask)}", in the order the model reads them. Open a test result to see another question.`,
        body: cfg.search === 'memory' ? '<p class="soft">No search: the model answers from what it learned in training.</p>'
          : `<ol class="serp">${x.found.map(({ p }) => { const t = x.top.find(y => y.p.id === p.id);
              return inTop.has(p.id) ? row(p, t.empty ? 'Read: came back empty' : x.used && x.used.p.id === p.id ? `Used for the answer, ${t.tokens.toLocaleString('en-IN')} tokens` : `Read, ${t.tokens.toLocaleString('en-IN')} tokens`, x.used && x.used.p.id === p.id ? (p.ok ? 'used good' : 'used bad') : t.empty ? 'empty' : '')
                : row(p, `Not read: below top ${cfg.k}`, 'skipped'); }).join('')}
            ${x.dropped.map(({ p, why }) => row(p, `Filtered out: ${why}`, 'skipped')).join('')}</ol>`
      };
    },
    python(m, cfg) {
      if (cfg.search === 'memory') return 'from openai import OpenAI\n\nanswer = OpenAI().chat.completions.create(model="gpt-4o-mini", temperature=0,\n    messages=[{"role": "user", "content": question}]).choices[0].message.content  # memory only';
      const fetchLines = {
        raw: ['def fetch(url):', '    return httpx.get(url, timeout=10).text  # raw HTML, menus and all'],
        clean: ['def fetch(url):', '    return trafilatura.extract(httpx.get(url, timeout=10).text) or ""'],
        browser: ['async def fetch(url):', '    async with async_playwright() as p:', '        page = await (await p.chromium.launch()).new_page()', '        await page.goto(url, wait_until="networkidle")', '        return trafilatura.extract(await page.content()) or ""'],
        fallback: ['async def fetch(url):', '    text = trafilatura.extract(httpx.get(url, timeout=10).text) or ""', '    if len(text) > 200:', '        return text', '    async with async_playwright() as p:  # only for pages that need JavaScript', '        page = await (await p.chromium.launch()).new_page()', '        await page.goto(url, wait_until="networkidle")', '        return trafilatura.extract(await page.content()) or ""']
      }[cfg.fetch];
      const opts = [`max_results=${cfg.k}`, cfg.search === 'trusted' ? `include_domains=${JSON.stringify(m.trusted)}` : null, cfg.fresh === 'day' ? 'days=1' : cfg.fresh === 'week' ? 'days=7' : null, 'topic="news"'].filter(Boolean).join(', ');
      return ['import httpx, trafilatura', 'from tavily import TavilyClient', ...(cfg.fetch === 'browser' || cfg.fetch === 'fallback' ? ['from playwright.async_api import async_playwright'] : []), 'from openai import OpenAI', '',
        ...fetchLines, '',
        `hits = TavilyClient().search(question, ${opts})["results"]`,
        ...(cfg.fresh === 'newest' ? ['hits.sort(key=lambda h: h.get("published_date", ""), reverse=True)  # newest first'] : []),
        'pages = [(h["url"], h.get("published_date"), await fetch(h["url"])) for h in hits]',
        'context = "\\n\\n".join(f"[{url} | {date}]\\n{text}" for url, date, text in pages)',
        `system = ${cfg.cite ? '"Answer only from the pages below. Cite the site and date for every fact. If the pages do not say, say so."' : '"Use these pages to answer."'}`,
        'answer = OpenAI().chat.completions.create(model="gpt-4o-mini", temperature=0,',
        '    messages=[{"role": "system", "content": system + "\\n\\n" + context}, {"role": "user", "content": question}]).choices[0].message.content'].join('\n');
    },
    lab(m, cfg, pick) {
      const x = ask(m, cfg, pick);
      const ctx = x.top.map(t => `[${t.p.site} | ${ago(t.p.age)}]\n${t.empty ? '(empty: page needs JavaScript)' : `${t.p.title}. ${t.p.fact}`}`).join('\n\n');
      return { title: `Moneycontrol: ${x.q.ask}`, system: (cfg.cite ? 'Answer only from the pages below. Cite the site and date for every fact. If the pages do not say, say so.' : 'Use these pages to answer.') + (ctx ? `\n\n${ctx}` : ''), user: x.q.ask, temperature: 0, top_p: 1, max_tokens: 200 };
    }
  };

  function why(m, cfg, x) {
    if (cfg.search === 'memory') return 'No search: the model answered from its training data, which is months old.';
    if (x.kind === 'pass') return x.cited ? 'The first page that covers this question is current, and the answer names it.' : 'Right, but the prompt never asked for a source, so readers cannot check it.';
    const emptyGood = x.top.find(t => t.empty && t.p.q === x.qi && t.p.ok);
    if (emptyGood) return `${emptyGood.p.site} has the answer, but the page needs JavaScript and a plain fetch got nothing.`;
    if (x.kind === 'forum') return 'The top result is an anonymous forum post. Search trusted sites only.';
    if (x.kind === 'old') return `The page the model read first is ${ago(x.used.p.age)}. A newer page exists: rank by date, or filter old pages.`;
    const filtered = x.dropped.find(d => d.p.q === x.qi && d.p.ok);
    if (filtered) return `The page with the answer was ${filtered.why === 'too old for the filter' ? `filtered out as too old (${ago(filtered.p.age)}), though the fact has not changed` : 'not on the trusted list'}.`;
    return `No page among the top ${cfg.k} covers this question. Read more pages.`;
  }
  S.web = { evaluate, ask };
})(typeof window !== 'undefined' ? window : globalThis);
