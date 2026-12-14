/* Mission kind: deploy and run launch day. Capacity, queueing, error rates, cost and cache
   savings are computed hour by hour from the traffic. Model speeds, prices, rate limits and
   quality scores are simulated figures, stated as such on screen. */
(function (root) {
  const S = root.STUDIO;
  const FRONT = { streamlit: ['Streamlit app', 6, 0.3], gradio: ['Gradio app', 10, 0.15], fastapi: ['FastAPI service behind the 1mg app', 60, 0] };   // [name, requests a second a replica, extra seconds]
  const CACHE = { none: ['No cache', 0, 0, 0], exact: ['Exact-match cache (Redis)', 0.06, 0, 800], sem95: ['Semantic cache, similarity 0.95', 0.3, 0.5, 2500], sem85: ['Semantic cache, similarity 0.85', 0.45, 5, 2500] }; // [name, hit rate, quality lost, ₹ a day]
  const REPLICAS = [1, 2, 3, 4, 6, 8];
  const inr = n => `₹${Math.round(n).toLocaleString('en-IN')}`;

  function day(m, cfg) {
    const md = m.models[cfg.model], f = FRONT[cfg.front], [, hit, qLoss, cacheDay] = CACHE[cfg.cache], self = !!md.rps;
    const serverCap = cfg.replicas * f[1], modelCap = self ? cfg.replicas * md.rps : md.limit;
    let users = 0, failed = 0, cost = 0, worst = 0;
    const hours = m.traffic.map((u, h) => {
      const bots = cfg.ratelimit ? 0 : m.bots, load = u + bots;
      const served = Math.min(load, serverCap), toModel = served * (1 - hit), modelOk = Math.min(toModel, modelCap);
      const lost = (load - served) + (toModel - modelOk), errRate = load ? lost / load : 0;
      const rho = Math.min(0.99, Math.max(toModel / modelCap, served / serverCap));
      const over = lost > 0.0001;
      const first = over ? 30 : ((cfg.stream ? md.ttft : md.total) * (1 + 3 * rho ** 4) + f[2] + 0.08);
      users += u * 3600; failed += u * errRate * 3600;
      cost += (self ? 0 : modelOk * 3600 * md.perRequest) + (cfg.cache.startsWith('sem') ? served * 3600 * 0.002 : 0);
      worst = Math.max(worst, first);
      return { h, u, bots, load, served, toModel, modelOk, serverCap, modelCap, cap: Math.min(serverCap, modelCap / (1 - hit || 1)), errRate, rho, first: Math.round(first * 100) / 100, over };
    });
    cost += cfg.replicas * 24 * md.hour + cacheDay;
    const quality = Math.round((md.quality - qLoss) * 10) / 10;
    return { hours, quality, errors: Math.round(failed / users * 1000) / 10, p95: Math.round(worst * 100) / 100, cost: Math.round(cost), md, hit };
  }

  /* ---------- the launch-day chart: one axis, requests a second ---------- */
  function chart(m, cfg, d) {
    const W = 560, H = 220, L = 34, B = 26, T = 12, max = Math.max(...d.hours.map(x => x.load), Math.min(d.hours[0].cap, 400)) * 1.1;
    const y = v => T + (H - T - B) * (1 - Math.min(v, max) / max), bw = (W - L - 8) / 24;
    const ticks = [0, 50, 100, 150, 200, 250, 300].filter(t => t <= max);
    const cap = d.hours[0].cap;
    return `<svg class="traffic" viewBox="0 0 ${W} ${H}" role="img" aria-label="Requests a second through launch day against capacity">
      ${ticks.map(t => `<line class="grid" x1="${L}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${L - 6}" y="${y(t) + 3}">${t}</text>`).join('')}
      ${d.hours.map((x, i) => `<g><title>${String(i).padStart(2, '0')}:00 · ${Math.round(x.load)} req/s${x.bots ? ` (${x.bots} bots)` : ''} · ${x.over ? `${(x.errRate * 100).toFixed(1)}% failed` : `first words ${x.first} s`}</title>
        <rect class="bar ${x.over ? 'over' : ''}" x="${L + i * bw + 1}" y="${y(x.load)}" width="${bw - 2}" height="${Math.max(0, y(0) - y(x.load))}" rx="2"/>
        ${x.bots ? `<rect class="bots" x="${L + i * bw + 1}" y="${y(x.load)}" width="${bw - 2}" height="${Math.max(0, y(0) - y(x.bots))}" rx="2"/>` : ''}</g>`).join('')}
      ${cap < max ? `<line class="cap" x1="${L}" x2="${W - 8}" y1="${y(cap)}" y2="${y(cap)}"/><text class="cap-l" x="${W - 10}" y="${y(cap) - 5}">capacity ${Math.round(cap)} req/s</text>` : `<text class="cap-l" x="${W - 10}" y="${T + 10}">capacity above ${Math.round(max)} req/s</text>`}
      ${[0, 6, 12, 18, 20, 23].map(i => `<text class="tick x" x="${L + i * bw + bw / 2}" y="${H - 8}">${i === 20 ? '8 pm' : `${String(i).padStart(2, '0')}:00`}</text>`).join('')}
    </svg><p class="legend"><span class="k user"></span>Users <span class="k bots"></span>Bots <span class="k over"></span>Hours with failed requests <span class="k cap"></span>Capacity</p>`;
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  S.kinds.deploy = {
    runLabel: () => 'Run launch day (24 hours)',
    targets: m => [
      { id: 'quality', text: `Quality at least ${m.sla.quality}% on the medicine eval` },
      { id: 'errors', text: `At most ${m.sla.errors}% failed requests` },
      { id: 'p95', text: `First words within ${m.sla.p95} s (p95, worst hour)` },
      { id: 'cost', text: `At most ${inr(m.sla.cost)} a day` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Model</span><select id="d-model">${Object.entries(m.models).map(([k, x]) => `<option value="${k}">${esc(x.name)}</option>`).join('')}</select><p class="model-info" id="d-model-note"></p></li>
      <li class="stage"><span class="st">2 Serving</span><select id="d-front">${Object.entries(FRONT).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select>
        <label>Replicas <output id="d-rep-o"></output><input type="range" id="d-rep" min="0" max="${REPLICAS.length - 1}" step="1"></label></li>
      <li class="stage"><span class="st">3 Cache</span><select id="d-cache">${Object.entries(CACHE).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select><p class="model-info" id="d-cache-note"></p></li>
      <li class="stage"><span class="st">4 Experience and abuse</span><label class="check"><input type="checkbox" id="d-stream"> Stream the answer token by token</label><label class="check"><input type="checkbox" id="d-rate"> Rate limit: 10 questions a minute per user</label></li>
      <li class="stage wide"><p class="model-info">Capacity, queueing, failed requests, cache savings and cost are computed hour by hour from the traffic. Model speeds, prices, rate limits and eval scores are simulated figures.</p></li></ol>`,
    bind(m, cfg, changed) {
      for (const [id, f] of [['d-model', 'model'], ['d-front', 'front'], ['d-cache', 'cache']]) $('#' + id).onchange = e => { cfg[f] = e.target.value; changed(); };
      $('#d-rep').oninput = e => { cfg.replicas = REPLICAS[+e.target.value]; changed(); };
      $('#d-stream').onchange = e => { cfg.stream = e.target.checked; changed(); };
      $('#d-rate').onchange = e => { cfg.ratelimit = e.target.checked; changed(); };
    },
    show(m, cfg) {
      const md = m.models[cfg.model];
      $('#d-model').value = cfg.model; $('#d-front').value = cfg.front; $('#d-cache').value = cfg.cache; $('#d-stream').checked = cfg.stream; $('#d-rate').checked = cfg.ratelimit;
      $('#d-rep').value = REPLICAS.indexOf(cfg.replicas); $('#d-rep-o').textContent = `${cfg.replicas} × ₹${md.hour} an hour`;
      $('#d-model-note').textContent = `Eval ${md.quality}%. First token ${md.ttft} s, full answer ${md.total} s. ${md.rps ? `Self-hosted: ${md.rps} requests a second a replica.` : `₹${md.perRequest} a request; rate limit ${md.limit} requests a second.`}`;
      const c = CACHE[cfg.cache];
      $('#d-cache-note').textContent = cfg.cache === 'none' ? 'Every question goes to the model.' : `About ${Math.round(c[1] * 100)}% of questions answered from the cache.${cfg.cache === 'sem85' ? ' Loose: similar but different questions get the cached answer.' : ''}`;
    },
    evaluate(m, cfg) {
      const d = day(m, cfg), s = m.sla;
      const win = [0, 4, 8, 12, 16, 20].map(a => d.hours.slice(a, a + 4));
      return {
        raw: d,
        targets: { quality: [d.quality >= s.quality, `${d.quality}%`], errors: [d.errors <= s.errors, `${d.errors}%`], p95: [d.p95 <= s.p95, d.p95 >= 30 ? 'timeouts' : `${d.p95} s`], cost: [d.cost <= s.cost, inr(d.cost)] },
        figures: [['Eval quality', `${d.quality}%`, 'quality'], ['Failed requests', `${d.errors}%`, 'errors'], ['First words, p95', d.p95 >= 30 ? 'timeouts' : `${d.p95} s`, 'p95'], ['Cost a day', inr(d.cost), 'cost']],
        summary: `quality ${d.quality}%, ${d.errors}% failed, first words ${d.p95 >= 30 ? 'timing out' : d.p95 + ' s'}, ${inr(d.cost)} a day`,
        lean: { pass: d.cost <= m.lean.cost, text: `Lean: ${inr(m.lean.cost)} a day or less`, now: inr(d.cost) },
        rows: win.map(w => {
          const bad = w.some(x => x.over || x.first > s.p95), peak = w.reduce((a, x) => x.load > a.load ? x : a);
          const errs = w.reduce((a, x) => a + x.errRate * x.load, 0) / w.reduce((a, x) => a + x.load, 0) * 100;
          return { tone: bad ? 'bad' : 'good', label: bad ? (w.some(x => x.over) ? 'Requests failed' : 'Too slow') : 'Smooth', title: `${String(w[0].h).padStart(2, '0')}:00 to ${String(w[3].h + 1).padStart(2, '0')}:00${w[0].h === 20 ? ', the launch push' : ''}`,
            body: `<p class="why">${esc(why(m, cfg, d, peak))}</p><p class="got">Peak ${Math.round(peak.load)} requests a second${peak.bots ? ` (${peak.bots} from bots)` : ''}; ${Math.round(peak.toModel)} reach the model. Server capacity ${Math.round(peak.serverCap)}, model capacity ${Math.round(peak.modelCap)}. ${errs.toFixed(1)}% failed. First words ${peak.first >= 30 ? 'timed out' : peak.first + ' s'}.</p>` };
        })
      };
    },
    cases: m => m.questions.length,
    phone(m, cfg, pick) {
      const d = day(m, cfg), q = m.questions[pick], peak = d.hours[20], wrong = q.near !== undefined && cfg.cache === 'sem85';
      const reply = peak.over ? null : wrong ? m.questions[q.near].answer : q.answer;
      const ok = !peak.over && !wrong && d.quality >= m.sla.quality && peak.first <= m.sla.p95;
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${S.logo('tata', 'TATA 1mg')}</span><span class="app-title">Ask 1mg<small>Answers from verified drug data · 8 pm</small></span></div>
        <div class="chat-body"><p class="msg me">${esc(q.ask)}</p>
          ${reply ? `<p class="msg bot ${ok ? 'pass' : 'made-up'}">${esc(reply)}<span class="cite">${wrong || (cfg.cache !== 'none' && pick % 3 === 1) ? 'From cache · ' : ''}first words in ${peak.first} s${cfg.stream ? ', streamed' : ''}</span></p>` : '<p class="msg bot made-up err-msg">Error 503: the service is busy. Please try again.</p>'}</div>
        <div class="chat-input"><span>Ask about a medicine</span><i aria-hidden="true"></i></div><p class="lab-tag ${ok ? 'good' : 'bad'}">${peak.over ? 'Lab check: failing at 8 pm' : wrong ? 'Lab check: cached answer to a different question' : ok ? 'Lab check: fast and correct at peak' : d.quality < m.sla.quality ? 'Lab check: below the quality bar' : 'Lab check: too slow at peak'}</p></div>`;
    },
    side(m, cfg) {
      const d = day(m, cfg);
      return { title: 'Launch day', note: 'Requests a second, hour by hour, against what your setup can serve. Hover a bar for the hour.', body: chart(m, cfg, d) };
    },
    python(m, cfg) {
      const md = m.models[cfg.model], self = !!md.rps;
      const client = self ? `client = AsyncOpenAI(base_url="http://localhost:${cfg.model === 'llama-gpu' ? '8000/v1' : '8080/v1'}", api_key="local")  # ${cfg.model === 'llama-gpu' ? 'vllm serve meta-llama/Llama-3.1-8B-Instruct' : 'llama-server -m llama-3.1-8b-instruct-q4_k_m.gguf'}`
        : cfg.model.startsWith('gemini') ? 'client = AsyncOpenAI(base_url="https://generativelanguage.googleapis.com/v1beta/openai/", api_key=os.environ["GEMINI_API_KEY"])' : 'client = AsyncOpenAI()';
      const model = { 'gpt-4o': 'gpt-4o', 'gpt-4o-mini': 'gpt-4o-mini', 'gemini-flash': 'gemini-2.0-flash', 'llama-gpu': 'meta-llama/Llama-3.1-8B-Instruct', 'llama-cpu': 'llama-3.1-8b-instruct' }[cfg.model];
      if (cfg.front !== 'fastapi') return [`import ${cfg.front}${cfg.front === 'streamlit' ? ' as st' : ' as gr'}`, 'from openai import OpenAI', '', `client = ${client.replace('Async', '').replace('client = ', '')}`, '',
        cfg.front === 'streamlit' ? `question = st.chat_input("Ask about a medicine")\nif question:\n    ${cfg.stream ? `st.write_stream(client.chat.completions.create(model="${model}", messages=prompt(question), stream=True))` : `st.write(client.chat.completions.create(model="${model}", messages=prompt(question)).choices[0].message.content)`}`
          : `gr.ChatInterface(lambda q, h: client.chat.completions.create(model="${model}", messages=prompt(q)).choices[0].message.content).launch()`,
        '', '# A demo server: one Python process, rerun on every message. Fine for a pilot, not for launch day.'].join('\n');
      return ['import os', 'from fastapi import FastAPI, Request', 'from fastapi.responses import StreamingResponse', 'from openai import AsyncOpenAI',
        ...(cfg.ratelimit ? ['from slowapi import Limiter', 'from slowapi.util import get_remote_address'] : []),
        ...(cfg.cache.startsWith('sem') ? ['from redisvl.extensions.llmcache import SemanticCache'] : cfg.cache === 'exact' ? ['import redis, hashlib'] : []), '',
        client, 'app = FastAPI()',
        ...(cfg.ratelimit ? ['limiter = Limiter(key_func=get_remote_address)', 'app.state.limiter = limiter'] : []),
        ...(cfg.cache.startsWith('sem') ? [`cache = SemanticCache(name="ask1mg", redis_url=os.environ["REDIS_URL"], distance_threshold=${cfg.cache === 'sem95' ? '0.05' : '0.15'})  # similarity ${cfg.cache === 'sem95' ? '0.95' : '0.85'}`] : cfg.cache === 'exact' ? ['cache = redis.Redis.from_url(os.environ["REDIS_URL"])'] : []), '',
        '@app.post("/ask")', ...(cfg.ratelimit ? ['@limiter.limit("10/minute")'] : []),
        'async def ask(request: Request, body: dict):',
        '    question = body["question"]',
        ...(cfg.cache.startsWith('sem') ? ['    if hit := cache.check(prompt=question):', '        return {"answer": hit[0]["response"], "cached": True}'] : cfg.cache === 'exact' ? ['    key = hashlib.sha256(question.lower().strip().encode()).hexdigest()', '    if hit := cache.get(key):', '        return {"answer": hit.decode(), "cached": True}'] : []),
        ...(cfg.stream ? [`    stream = await client.chat.completions.create(model="${model}", messages=prompt(question), stream=True)`, '    async def tokens():', '        async for chunk in stream:', '            yield chunk.choices[0].delta.content or ""', '    return StreamingResponse(tokens(), media_type="text/plain")']
          : [`    reply = await client.chat.completions.create(model="${model}", messages=prompt(question))`, '    answer = reply.choices[0].message.content', ...(cfg.cache.startsWith('sem') ? ['    cache.store(prompt=question, response=answer)'] : cfg.cache === 'exact' ? ['    cache.set(key, answer, ex=86400)'] : []), '    return {"answer": answer}']),
        '', `# Run: uvicorn app:app --workers 4, with ${cfg.replicas} ${cfg.replicas === 1 ? 'replica' : 'replicas'} behind a load balancer.`].join('\n');
    },
    lab(m, cfg, pick) {
      const q = m.questions[pick];
      return { title: `Tata 1mg: ${q.ask}`, system: 'You are Ask 1mg. Answer questions about medicines briefly and accurately, from verified drug information. Say when the user should check with a doctor. Never diagnose.', user: q.ask, temperature: 0.2, top_p: 1, max_tokens: 220 };
    }
  };

  function why(m, cfg, d, x) {
    if (x.load > x.serverCap) return cfg.front !== 'fastapi' ? `${FRONT[cfg.front][0]} serves about ${FRONT[cfg.front][1]} requests a second a replica. It is a demo server; launch traffic needs an API service.` : `${cfg.replicas} ${cfg.replicas === 1 ? 'replica serves' : 'replicas serve'} ${x.serverCap} requests a second; this hour brings ${Math.round(x.load)}. Add replicas.`;
    if (x.toModel > x.modelCap) return d.md.rps ? `Each replica runs the model at ${d.md.rps} requests a second; ${Math.round(x.toModel)} arrive. Add replicas.` : `The provider's rate limit is ${d.md.limit} requests a second, and ${Math.round(x.toModel)} reach the model.${x.bots ? ' Bots are part of that load.' : ''}${cfg.cache === 'none' ? ' Nothing is cached.' : ''}`;
    if (x.first > m.sla.p95) return cfg.stream ? `The model is busy (${Math.round(x.rho * 100)}% of capacity), so even the first token is slow.` : `Without streaming, users wait for the whole answer: ${x.first} s.`;
    return `Load ${Math.round(x.load)} requests a second, ${Math.round(x.rho * 100)}% of capacity. First words in ${x.first} s.`;
  }
  S.deploy = { day };
})(typeof window !== 'undefined' ? window : globalThis);
