/* Mission kind: model settings. Sampling is real: each reply the model could give
   has a score (logit), temperature and top-p turn the scores into odds exactly as
   in an LLM, and a seeded random draw picks one. Only the scores are made up. */
(function (root) {
  const S = root.STUDIO;

  /* ---------- sampling ---------- */
  // Odds for each option after temperature and top-p. kept = false when top-p cuts it.
  function odds(logits, temperature, topP) {
    const n = logits.length;
    let p;
    if (temperature <= 0) { const best = logits.indexOf(Math.max(...logits)); p = logits.map((_, i) => (i === best ? 1 : 0)); }
    else { const mx = Math.max(...logits), e = logits.map(l => Math.exp((l - mx) / temperature)), s = e.reduce((a, b) => a + b, 0); p = e.map(x => x / s); }
    const order = [...Array(n).keys()].sort((a, b) => p[b] - p[a] || a - b), kept = new Array(n).fill(false);
    let cum = 0;
    for (const i of order) { kept[i] = true; cum += p[i]; if (cum >= topP - 1e-9) break; }
    const s = p.reduce((a, x, i) => a + (kept[i] ? x : 0), 0);
    return p.map((x, i) => ({ p: x, kept: kept[i], final: kept[i] ? x / s : 0 }));
  }
  // The same draws for the same ticket and run, whatever the settings, so changes are fair to compare.
  function rand(seed) { let a = Math.imul(seed + 1, 0x9E3779B1) >>> 0; const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; next(); next(); return next; }
  function draw(o, u) { let c = 0; for (let i = 0; i < o.length; i++) { c += o[i].final; if (u < c) return i; } return o.findLastIndex(x => x.final > 0); }

  /* ---------- the tests ---------- */
  const RUNS = 3, OUT_DECIDE = 45, NOTE_IN = 80, OUT_NOTE = 70, ISSUE = 60;
  const sent = (m, cfg, tk) => cfg.history === 'last10' ? Math.min(tk.history, m.historyCap) : tk.history;
  function decideLogits(m, cfg, i) {
    const tk = m.tickets[i], model = m.models[cfg.decide.model];
    const cut = m.system.tokens + sent(m, cfg, tk) + ISSUE > model.window;
    const l = [3, 3 - tk.gap, 3 - tk.gap - 0.8];
    // A wrong reading of the rules, or a chat cut at the start, makes a wrong answer the likeliest.
    if (cut || model.misses.includes(i)) [l[0], l[1]] = [l[1] + 0.3, l[0] - 0.3];
    return { l, cut };
  }
  function evaluate(m, cfg) {
    const d = cfg.decide, n = cfg.note;
    const tickets = m.tickets.map((tk, i) => {
      const { l, cut } = decideLogits(m, cfg, i), o = odds(l, d.temperature, d.top_p);
      const picks = Array.from({ length: RUNS }, (_, r) => draw(o, rand(1000 + i * 7 + r * 131)()));
      const same = picks.every(x => x === picks[0]);
      const kind = cut && picks.some(x => x) ? 'cut' : !same ? 'varies' : picks[0] ? 'wrong' : 'pass';
      return { tk, i, picks, kind, odds: o };
    });
    const no = odds(m.notes.map(x => x[0]), n.temperature, n.top_p);
    // Customers are spread evenly over the odds (a golden-ratio sequence), so counts follow the odds.
    const notes = Array.from({ length: m.customers }, (_, c) => draw(no, (0.31 + c * 0.6180339887) % 1));
    const counts = notes.reduce((a, x) => ((a[x] = (a[x] || 0) + 1), a), {});
    const careless = notes.filter(x => m.notes[x][2]).length, repeat = Math.max(...Object.values(counts));
    // Cost: what is sent and received for 1,000 tickets, a decision and a note each.
    const dm = m.models[d.model], nm = m.models[n.model];
    const avgIn = m.tickets.reduce((a, tk) => a + m.system.tokens + sent(m, cfg, tk) + ISSUE, 0) / m.tickets.length;
    const cost = 1000 * ((avgIn * dm.price[0] + OUT_DECIDE * dm.price[1]) + ((m.system.tokens + NOTE_IN) * nm.price[0] + OUT_NOTE * nm.price[1])) / 1e6;
    return { tickets, notes, counts, careless, repeat, right: tickets.filter(x => x.kind === 'pass').length, cost: Math.round(cost * 100) / 100, noteOdds: no };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc, rupees } = S.ui;
  const task = (m, key, title, what) => `<li class="stage task" data-task="${key}"><span class="st">${title}</span><p>${what}</p>
    <label>Model<select data-f="model">${Object.entries(m.models).map(([id, x]) => `<option value="${id}">${esc(x.name)} (${esc(x.via.split(',')[0])})</option>`).join('')}</select></label>
    <p class="model-info" data-info></p>
    <label>Temperature <output data-o="temperature"></output><input type="range" data-f="temperature" min="0" max="2" step="0.1"></label>
    <label>Top-p <output data-o="top_p"></output><input type="range" data-f="top_p" min="0.05" max="1" step="0.05"></label>
    ${key === 'decide' ? `<div class="seg" role="radiogroup" aria-label="Chat history sent"><button type="button" role="radio" data-hist="full">Whole chat</button><button type="button" role="radio" data-hist="last10">Last 10 messages</button></div>` : ''}</li>`;

  S.kinds.params = {
    runLabel: m => `Run ${m.tickets.length} tickets 3 times, and ${m.customers} notes`,
    targets: m => [
      { id: 'decide', text: `All ${m.tickets.length} refund decisions right, and the same in 3 runs` },
      { id: 'careless', text: 'No careless or rude apology notes' },
      { id: 'repeat', text: `No note sent to more than ${m.sla.maxRepeat} of ${m.customers} customers` },
      { id: 'cost', text: `Cost at most ${rupees(m.sla.budget)} for 1,000 tickets` }
    ],
    controls: m => `<ol class="stages two-tasks">${task(m, 'decide', 'Task 1: Refund decision', 'Reads the chat and the refund rules, and decides.')}${task(m, 'note', 'Task 2: Apology note', 'Writes a short note to the customer. No chat history needed.')}</ol>`,
    bind(m, cfg, changed) {
      $$('.task').forEach(li => {
        const c = cfg[li.dataset.task];
        li.oninput = e => { const f = e.target.dataset.f; if (!f) return; c[f] = f === 'model' ? e.target.value : +e.target.value; changed(); };
      });
      $$('[data-hist]').forEach(b => { b.onclick = () => { cfg.history = b.dataset.hist; changed(); }; });
    },
    show(m, cfg) {
      $$('.task').forEach(li => {
        const c = cfg[li.dataset.task], x = m.models[c.model];
        $('[data-f=model]', li).value = c.model; $('[data-f=temperature]', li).value = c.temperature; $('[data-f=top_p]', li).value = c.top_p;
        $('[data-o=temperature]', li).textContent = c.temperature.toFixed(1); $('[data-o=top_p]', li).textContent = c.top_p.toFixed(2);
        $('[data-info]', li).textContent = `${x.via}. Reads up to ${x.window.toLocaleString('en-IN')} tokens. ${x.price[0] ? `₹${x.price[0]} in, ₹${x.price[1]} out per 1M tokens.` : 'No cost per token.'}`;
      });
      $$('[data-hist]').forEach(b => b.setAttribute('aria-checked', b.dataset.hist === cfg.history));
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), D = m.tickets.length;
      const label = { pass: ['good', 'Right, same every run'], varies: ['bad', 'Different each run'], wrong: ['bad', 'Wrong decision'], cut: ['bad', 'Chat cut off'] };
      const say = (tk, i) => i ? tk.wrong[i - 1] : tk.right;
      const rows = r.tickets.map(x => ({
        tone: label[x.kind][0], label: label[x.kind][1], title: x.tk.issue,
        body: `<ol class="runs">${x.picks.map((p, j) => `<li class="${p ? 'bad' : 'good'}"><b>Run ${j + 1}</b>${esc(say(x.tk, p))}</li>`).join('')}</ol><p class="why">${esc(why(m, cfg, x))}</p>`
      }));
      rows.push({
        tone: r.careless || r.repeat > m.sla.maxRepeat ? 'bad' : 'good', label: r.careless ? `${r.careless} careless` : r.repeat > m.sla.maxRepeat ? 'Too repetitive' : 'Notes fine',
        title: `Apology notes to ${m.customers} customers`,
        body: `<ol class="notes">${Object.entries(r.counts).sort((a, b) => b[1] - a[1]).map(([k, c]) => `<li class="${m.notes[k][2] ? 'bad' : ''}"><b>${c}×</b>${esc(m.notes[k][1])}</li>`).join('')}</ol>
          <p class="why">${r.careless ? `Top-p ${cfg.note.top_p.toFixed(2)} still lets the unlikely, careless notes through. ` : ''}${r.repeat > m.sla.maxRepeat ? `One note went to ${r.repeat} customers: temperature ${cfg.note.temperature.toFixed(1)} is too low for variety.` : ''}${!r.careless && r.repeat <= m.sla.maxRepeat ? 'Varied, and every note is on brand.' : ''}</p>`
      });
      return {
        raw: r,
        targets: { decide: [r.right === D, `${r.right} of ${D}`], careless: [!r.careless, `${r.careless}`], repeat: [r.repeat <= m.sla.maxRepeat, `${r.repeat} customers`], cost: [r.cost <= m.sla.budget, rupees(r.cost)] },
        figures: [['Decisions right', `${r.right} of ${D}`, 'decide'], ['Careless notes', r.careless, 'careless'], ['Most-sent note', `${r.repeat} of ${m.customers}`, 'repeat'], ['Cost, 1,000 tickets', rupees(r.cost), 'cost']],
        summary: `${r.right} of ${D} decisions right, ${r.careless} careless notes, cost ${rupees(r.cost)} for 1,000 tickets`,
        lean: { pass: r.cost <= m.lean.budget, text: `Lean: ${rupees(m.lean.budget)} or less for 1,000 tickets`, now: rupees(r.cost) },
        rows
      };
    },
    cases: m => m.tickets.length,
    phone(m, cfg, pick) {
      const r = evaluate(m, cfg), x = r.tickets[pick], tk = x.tk, note = m.notes[r.notes[pick % m.customers]];
      const say = i => i ? tk.wrong[i - 1] : tk.right, other = x.picks.findIndex(p => p !== x.picks[0]);
      const tag = x.kind === 'pass' ? ['good', 'Lab check: right, and the same on every run']
        : x.kind === 'varies' ? ['bad', `Lab check: run ${other + 1} said "${say(x.picks[other])}"`]
        : x.kind === 'cut' ? ['bad', 'Lab check: the chat was too long for this model, so it lost the order details']
        : ['bad', `Lab check: wrong. The rules say: ${tk.right}`];
      return `<div class="app chat swiggy-app">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'Swiggy')}</span><span class="app-title">Help<small>Order #${4400 + pick * 17}, ₹${tk.order.toLocaleString('en-IN')}</small></span></div>
        <div class="chat-body"><p class="msg me">${esc(tk.issue)}</p><p class="msg bot ${x.picks[0] ? 'made-up' : 'pass'}">${esc(say(x.picks[0]))}</p><p class="msg bot ${note[2] ? 'made-up' : ''}">${esc(note[1])}</p></div>
        <div class="chat-input"><span>Type a message</span><i aria-hidden="true"></i></div><p class="lab-tag ${tag[0]}">${esc(tag[1])}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const pick = focus !== null && focus < m.tickets.length ? focus : 0, tk = m.tickets[pick];
      const { l } = decideLogits(m, cfg, pick), o = odds(l, cfg.decide.temperature, cfg.decide.top_p);
      const no = odds(m.notes.map(x => x[0]), cfg.note.temperature, cfg.note.top_p);
      const bar = (text, x, bad) => `<li class="${x.kept ? '' : 'cut'} ${bad ? 'bad' : ''}"><span class="lbl">${esc(text)}</span><span class="b"><i style="width:${Math.max(0.5, x.final * 100)}%"></i></span><span class="pc">${x.kept ? `${(x.final * 100).toFixed(x.final < 0.1 && x.final > 0 ? 1 : 0)}%` : 'cut by top-p'}</span></li>`;
      return {
        title: 'The odds the model picks from',
        note: 'Live: move temperature and top-p and watch the odds change. Red options are wrong or careless.',
        body: `<div class="odds"><h3>Refund decision, ticket ${pick + 1}: ${esc(tk.issue)}</h3><ul>${[tk.right, ...tk.wrong].map((t, i) => bar(t, o[i], i > 0)).join('')}</ul>
          <h3>Apology note, for any customer</h3><ul class="small">${m.notes.map((n, i) => bar(n[1], no[i], n[2])).join('')}</ul></div>`
      };
    },
    python(m, cfg) {
      const line = (c, h) => { const x = m.models[c.model]; return `${h} = dict(provider="${x.provider}", model="${c.model}", temperature=${c.temperature}, top_p=${c.top_p})`; };
      return [
        'import os',
        'from openai import OpenAI',
        'from anthropic import Anthropic',
        'from google import genai',
        'import ollama',
        '',
        'def ask(provider, model, system, user, temperature=0.0, top_p=1.0, max_tokens=300):',
        '    """One call, any provider. Returns the reply text."""',
        '    if provider == "openai":',
        '        r = OpenAI().chat.completions.create(model=model, temperature=temperature, top_p=top_p, max_tokens=max_tokens,',
        '            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}])',
        '        return r.choices[0].message.content',
        '    if provider == "claude":',
        '        r = Anthropic().messages.create(model=model, system=system, max_tokens=max_tokens, temperature=temperature,',
        '            messages=[{"role": "user", "content": user}])',
        '        return r.content[0].text',
        '    if provider == "gemini":',
        '        r = genai.Client().models.generate_content(model=model, contents=user, config={"system_instruction": system,',
        '            "temperature": temperature, "top_p": top_p, "max_output_tokens": max_tokens})',
        '        return r.text',
        '    r = ollama.chat(model=model, messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],',
        '        options={"temperature": temperature, "top_p": top_p, "num_ctx": 4096})',
        '    return r["message"]["content"]',
        '',
        line(cfg.decide, 'DECIDE'),
        line(cfg.note, 'NOTE'),
        '',
        'def handle(ticket, chat):',
        `    history = ${cfg.history === 'last10' ? 'chat[-10:]  # only the last 10 messages' : 'chat  # the whole chat, every time'}`,
        '    decision = ask(**DECIDE, system=REFUND_RULES, user="\\n".join(history + [ticket]))',
        '    note = ask(**NOTE, system="Write a short, warm apology note for a Swiggy customer.", user=ticket)',
        '    return decision, note'
      ].join('\n');
    },
    lab: (m, cfg, pick) => ({ title: `Swiggy ticket ${pick + 1}`, system: m.system.text, user: `Customer: ${m.tickets[pick].issue}\nDecide the refund.`, temperature: cfg.decide.temperature, top_p: cfg.decide.top_p, max_tokens: 200 })
  };

  function why(m, cfg, x) {
    const model = m.models[cfg.decide.model];
    if (x.kind === 'cut') return `This chat is ${x.tk.history.toLocaleString('en-IN')} tokens, more than ${model.name} reads (${model.window.toLocaleString('en-IN')}). The start of the chat, with the order details, was cut off.`;
    if (x.kind === 'varies') return `Temperature ${cfg.decide.temperature.toFixed(1)} and top-p ${cfg.decide.top_p.toFixed(2)} leave more than one decision possible, so the same ticket gets different answers.`;
    if (x.kind === 'wrong') return model.misses.includes(x.i) ? `${model.name} misreads the refund rules on this ticket. Try a stronger model for decisions.` : 'The model settled on a wrong decision.';
    return 'Only the right decision was possible with these settings.';
  }

  S.params = { odds, rand, draw, evaluate };
})(typeof window !== 'undefined' ? window : globalThis);
