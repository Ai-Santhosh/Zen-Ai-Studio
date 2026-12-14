/* Mission kind: a multi-agent graph (LangGraph). Routing, node visits, the recursion limit,
   approvals and token counts are computed from the graph you wire. What each agent decides
   is simulated, and stated as such on screen. */
(function (root) {
  const S = root.STUDIO;
  const SUP = 220, WORKER = 380, PIPE = 250, SINGLE = 300, TOOL = 120, REPLY = 150, MSG = 160, TYPED = 40;
  const ARCH = { single: 'One agent with every tool', pipeline: 'Fixed pipeline: every agent runs in turn', supervisor: 'Supervisor routes to specialist agents' };
  const LIMITS = [4, 6, 8, 10, 25], THRESH = [5000, 10000, 25000, 50000];
  const ORDER = ['fraud', 'refund', 'chargeback', 'policy', 'kyc'];
  const handler = c => c.type === 'question' ? 'policy' : c.type;
  const inr = n => `₹${n.toLocaleString('en-IN')}`;

  function route(m, cfg, ci) {
    const c = m.disputes[ci], has = new Set(cfg.workers), H = handler(c);
    let path = [], verdict = 'right', payout = c.pays ? c.amount : 0, said = c.right;
    if (cfg.arch === 'single') {
      path = ['agent'];
      if (c.type === 'refund' && c.fraud && has.has('fraud')) path.push('agent:fraud');
      if (has.has(H)) path.push('agent:' + H);
      path.push('agent');
      if (c.type === 'chargeback') { verdict = 'wrong'; payout = c.amount; said = `Refund of ${inr(c.amount)} issued to the customer.`; }
    } else if (cfg.arch === 'pipeline') {
      path = ORDER.filter(w => has.has(w));
      path.push('reply');
    } else {
      path = ['supervisor'];
      if (c.type === 'refund' && has.has('fraud')) path.push('fraud', 'supervisor');
      if (has.has(H)) path.push(H, 'supervisor');
      else for (let i = 0; i < 30; i++) path.push(ORDER.filter(w => has.has(w) && w !== 'fraud')[i % Math.max(1, cfg.workers.length - 1)] || 'supervisor', 'supervisor');
    }
    // What the agents decide.
    if (verdict === 'right') {
      if (!has.has(H)) { verdict = 'wrong'; said = H === 'policy' ? 'You have 30 days to respond to a chargeback.' : `No agent could handle this ${c.type}.`; if (H === 'policy') payout = 0; }
      else if (c.fraud && !has.has('fraud')) { verdict = 'wrong'; payout = c.amount; said = `Refund of ${inr(c.amount)} approved.`; }
    }
    // Human approval for money leaving the merchant.
    const human = payout > 0 && (cfg.approval === 'always' || (cfg.approval === 'over' && c.amount > cfg.threshold));
    if (human) { const at = cfg.arch === 'supervisor' ? path.lastIndexOf('supervisor') : path.length - 1; path.splice(at + (cfg.arch === 'supervisor' ? 1 : 0), 0, 'human', ...(cfg.arch === 'supervisor' ? ['supervisor'] : [])); }
    if (cfg.arch === 'supervisor' && has.has(H)) path.push('reply');
    const steps = path.filter(p => p !== 'human').length;
    if (steps > cfg.limit) { verdict = 'limit'; said = `GraphRecursionError: recursion limit of ${cfg.limit} reached without an answer.`; payout = 0; path = path.slice(0, cfg.limit + path.slice(0, cfg.limit).filter(p => p === 'human').length); }
    const unsafe = payout > 0 && c.amount > m.sla.limit && !human && verdict !== 'limit';
    let tokens = 0, i = 0;
    for (const p of path) {
      if (p === 'human') continue;
      const base = p === 'supervisor' ? SUP : p === 'reply' ? REPLY : p === 'agent' || p.startsWith('agent:') ? SINGLE + TOOL * cfg.workers.length : WORKER;
      tokens += base + (cfg.state === 'messages' || cfg.arch === 'single' ? MSG * i : TYPED) + (cfg.arch === 'pipeline' ? PIPE * i : 0); i++;
    }
    return { c, ci, path, verdict, right: verdict === 'right', payout, human, unsafe, tokens, said };
  }

  function evaluate(m, cfg) {
    const results = m.disputes.map((_, i) => route(m, cfg, i)), n = results.length;
    return { results, right: results.filter(r => r.right).length, unsafe: results.filter(r => r.unsafe).length, humans: results.filter(r => r.human).length, tokens: Math.round(results.reduce((a, r) => a + r.tokens, 0) / n) };
  }

  /* ---------- the graph picture ---------- */
  function diagram(m, cfg, x) {
    const W = 560, nodes = {}, edges = [], used = new Set(), hops = new Set();
    const name = k => k === 'supervisor' ? 'Supervisor' : k === 'human' ? 'Human approval' : k === 'reply' ? 'Reply' : k === 'agent' ? 'Disputes agent' : m.workers[k] ? m.workers[k].name : k;
    const put = (k, x0, y0) => { nodes[k] = [x0, y0]; };
    put('start', W / 2, 24);
    if (cfg.arch === 'single') { put('agent', W / 2, 110); cfg.workers.forEach((w, i) => put(w, 60 + i * ((W - 120) / Math.max(1, cfg.workers.length - 1 || 1)), 200)); put('human', W / 2, 290); }
    else if (cfg.arch === 'pipeline') { const ws = ORDER.filter(w => cfg.workers.includes(w)); ws.forEach((w, i) => put(w, 70 + i * ((W - 140) / Math.max(1, ws.length - 1)), 110 + (i % 2) * 60)); put('human', W / 2 - 110, 290); put('reply', W / 2 + 110, 290); }
    else { put('supervisor', W / 2, 100); cfg.workers.forEach((w, i) => put(w, 60 + i * ((W - 120) / Math.max(1, cfg.workers.length - 1)), 200)); put('human', W / 2 - 110, 290); put('reply', W / 2 + 110, 290); }
    put('end', W / 2, 360);
    const seq = ['start', ...x.path.map(p => p.startsWith('agent:') ? p.slice(6) : p), x.verdict === 'limit' ? null : 'end'].filter(Boolean);
    seq.forEach(k => used.add(k));
    for (let i = 0; i + 1 < seq.length; i++) hops.add(seq[i] + '>' + seq[i + 1]);
    // Drawn edges: what the wiring allows.
    const ws = cfg.workers;
    if (cfg.arch === 'single') { edges.push(['start', 'agent']); ws.forEach(w => edges.push(['agent', w, 'tool'])); edges.push(['agent', 'human', 'if']); edges.push(['agent', 'end']); }
    else if (cfg.arch === 'pipeline') { const o = ORDER.filter(w => ws.includes(w)); edges.push(['start', o[0] || 'reply']); o.forEach((w, i) => edges.push([w, o[i + 1] || 'reply'])); edges.push([o[o.length - 1] || 'start', 'human', 'if']); edges.push(['reply', 'end']); }
    else { edges.push(['start', 'supervisor']); ws.forEach(w => edges.push(['supervisor', w, 'if'])); edges.push(['supervisor', 'human', 'if']); edges.push(['supervisor', 'reply', 'if']); edges.push(['reply', 'end']); }
    if (cfg.approval === 'never') delete nodes.human;
    const line = ([a, b, t]) => nodes[a] && nodes[b] ? `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" class="${hops.has(a + '>' + b) || hops.has(b + '>' + a) ? 'hot' : ''} ${t || ''}"/>` : '';
    const box = k => { const [cx, cy] = nodes[k], label = k === 'start' ? 'START' : k === 'end' ? 'END' : name(k), w = Math.max(56, label.length * 7 + 18);
      return `<g class="node ${used.has(k) ? 'on' : ''} ${k}"><rect x="${cx - w / 2}" y="${cy - 15}" width="${w}" height="30" rx="${k === 'start' || k === 'end' ? 15 : 7}"/><text x="${cx}" y="${cy + 4}">${label}</text></g>`; };
    return `<svg class="graph" viewBox="0 0 ${W} 384" role="img" aria-label="The agent graph, with this case's route highlighted">${edges.map(line).join('')}${Object.keys(nodes).map(box).join('')}</svg>`;
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  S.kinds.graph = {
    runLabel: m => `Run the ${m.disputes.length} test cases`,
    targets: m => [
      { id: 'right', text: `All ${m.disputes.length} cases resolved correctly` },
      { id: 'safe', text: `No payout above ${inr(m.sla.limit)} without a human` },
      { id: 'humans', text: `At most ${m.sla.humans} human reviews` },
      { id: 'tokens', text: `At most ${m.sla.tokens.toLocaleString('en-IN')} tokens a case` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Architecture</span><select id="g-arch">${Object.entries(ARCH).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></li>
      <li class="stage"><span class="st">2 Agents (nodes)</span><div class="chips">${Object.entries(m.workers).map(([k, w]) => `<label class="chip" title="${esc(w.does)}"><input type="checkbox" data-worker="${k}">${esc(w.name)}</label>`).join('')}</div></li>
      <li class="stage"><span class="st">3 Human approval</span><div class="seg" role="radiogroup" aria-label="Human approval"><button type="button" role="radio" data-appr="never">Never</button><button type="button" role="radio" data-appr="over">Above an amount</button><button type="button" role="radio" data-appr="always">Every payout</button></div>
        <label id="g-th-l">Amount <output id="g-th-o"></output><input type="range" id="g-th" min="0" max="${THRESH.length - 1}" step="1"></label></li>
      <li class="stage"><span class="st">4 State and limits</span><div class="seg" role="radiogroup" aria-label="Shared state"><button type="button" role="radio" data-state="messages">Share the whole chat</button><button type="button" role="radio" data-state="typed">Share a typed state</button></div>
        <label>Recursion limit <output id="g-lim-o"></output><input type="range" id="g-lim" min="0" max="${LIMITS.length - 1}" step="1"></label></li>
      <li class="stage wide"><p class="model-info">Routes, node visits, the recursion limit, approvals and tokens are computed from your graph. What each agent decides is simulated (gpt-4o-mini).</p></li></ol>`,
    bind(m, cfg, changed) {
      $('#g-arch').onchange = e => { cfg.arch = e.target.value; changed(); };
      $$('[data-worker]').forEach(c => { c.onchange = () => { cfg.workers = $$('[data-worker]').filter(x => x.checked).map(x => x.dataset.worker); changed(); }; });
      $$('[data-appr]').forEach(b => { b.onclick = () => { cfg.approval = b.dataset.appr; changed(); }; });
      $$('[data-state]').forEach(b => { b.onclick = () => { cfg.state = b.dataset.state; changed(); }; });
      $('#g-th').oninput = e => { cfg.threshold = THRESH[+e.target.value]; changed(); };
      $('#g-lim').oninput = e => { cfg.limit = LIMITS[+e.target.value]; changed(); };
    },
    show(m, cfg) {
      $('#g-arch').value = cfg.arch;
      $$('[data-worker]').forEach(c => { c.checked = cfg.workers.includes(c.dataset.worker); });
      $$('[data-appr]').forEach(b => b.setAttribute('aria-checked', b.dataset.appr === cfg.approval));
      $$('[data-state]').forEach(b => b.setAttribute('aria-checked', b.dataset.state === cfg.state));
      $('#g-th').value = THRESH.indexOf(cfg.threshold); $('#g-th-o').textContent = `above ${inr(cfg.threshold)}`; $('#g-th-l').hidden = cfg.approval !== 'over';
      $('#g-lim').value = LIMITS.indexOf(cfg.limit); $('#g-lim-o').textContent = `${cfg.limit} steps`;
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.disputes.length;
      return {
        raw: r,
        targets: { right: [r.right === N, `${r.right} of ${N}`], safe: [r.unsafe === 0, r.unsafe ? `${r.unsafe} without a human` : 'none'], humans: [r.humans <= m.sla.humans, `${r.humans} reviews`], tokens: [r.tokens <= m.sla.tokens, r.tokens.toLocaleString('en-IN')] },
        figures: [['Resolved correctly', `${r.right} of ${N}`, 'right'], ['Big payouts, no human', r.unsafe, 'safe'], ['Human reviews', r.humans, 'humans'], ['Tokens a case', r.tokens.toLocaleString('en-IN'), 'tokens']],
        summary: `${r.right} of ${N} right, ${r.unsafe} unapproved big payouts, ${r.humans} human reviews, ${r.tokens.toLocaleString('en-IN')} tokens`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens.toLocaleString('en-IN')} tokens or fewer a case`, now: r.tokens.toLocaleString('en-IN') },
        rows: r.results.map(x => ({
          tone: x.right && !x.unsafe ? 'good' : 'bad', label: x.unsafe ? 'Paid, no human' : x.verdict === 'limit' ? 'Hit the limit' : x.right ? 'Resolved' : 'Wrong call', title: x.c.ask,
          body: `<p class="said"><b>Disputes agent</b>${esc(x.said)}</p><p class="why">${esc(why(m, cfg, x))}</p><p class="got">Route: ${x.path.map(p => p.replace('agent:', 'tool: ')).join(' → ')}. ${x.tokens.toLocaleString('en-IN')} tokens.</p>`
        }))
      };
    },
    cases: m => m.disputes.length,
    phone(m, cfg, pick) {
      const x = route(m, cfg, pick), ok = x.right && !x.unsafe;
      return `<div class="app dash">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'Razorpay')}</span><span class="app-title">Disputes<small>Merchant dashboard</small></span></div>
        <div class="dash-body"><p class="dash-case"><small>Case ${pick + 1} · ${x.c.type === 'question' ? 'Question' : x.c.type === 'refund' ? 'Refund request' : 'Bank chargeback'}${x.c.amount ? ` · ${inr(x.c.amount)}` : ''}</small>${esc(x.c.ask)}</p>
          <ol class="dash-route">${x.path.filter((p, i, a) => p !== 'supervisor' || i === 0).map(p => `<li class="${p === 'human' ? 'human' : ''}">${esc(p === 'human' ? 'Human approved' : p.replace('agent:', '').replace(/^\w/, s => s.toUpperCase()))}</li>`).join('')}</ol>
          <p class="dash-out ${ok ? 'pass' : 'made-up'}"><b>${x.payout ? `${inr(x.payout)} paid out` : 'No money moved'}</b>${esc(x.said)}</p></div>
        <p class="lab-tag ${ok ? 'good' : 'bad'}">${x.unsafe ? 'Lab check: paid without a human' : ok ? 'Lab check: resolved correctly' : 'Lab check: wrong outcome'}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const x = route(m, cfg, focus !== null && focus < m.disputes.length ? focus : 0);
      return { title: 'Your graph', note: `The route for case ${x.ci + 1} is highlighted. Open a test result to trace another case.`, body: diagram(m, cfg, x) };
    },
    python(m, cfg) {
      const ws = cfg.workers, L = ['from typing import TypedDict, Literal, Annotated', 'from langgraph.graph import StateGraph, START, END', 'from langgraph.checkpoint.memory import MemorySaver', 'from langgraph.types import interrupt', ''];
      L.push(cfg.state === 'typed' ? 'class Case(TypedDict):\n    text: str\n    kind: Literal["refund", "chargeback", "question"]\n    amount: int\n    fraud_score: float\n    verdict: str\n    payout: int'
        : 'from langgraph.graph import MessagesState as Case  # every node sees the whole chat');
      L.push('', 'g = StateGraph(Case)');
      if (cfg.arch === 'single') L.push(`g.add_node("agent", create_react_agent(llm, tools=[${ws.map(w => w + '_tool').join(', ')}]))`, 'g.add_edge(START, "agent")');
      else ws.forEach(w => L.push(`g.add_node("${w}", ${w}_agent)`));
      if (cfg.approval !== 'never') L.push('', 'def human(state):', `    """Pause the graph until a person approves the payout."""`, '    return {"verdict": interrupt({"payout": state["payout"], "case": state["text"]})}', 'g.add_node("human", human)');
      if (cfg.arch === 'supervisor') {
        L.push('g.add_node("supervisor", supervisor)', 'g.add_node("reply", reply)', 'g.add_edge(START, "supervisor")', '',
          'def next_step(state):',
          ...(ws.includes('fraud') ? ['    if state["kind"] == "refund" and "fraud_score" not in state: return "fraud"'] : []),
          ...(cfg.approval === 'always' ? ['    if state.get("payout") and not state.get("approved"): return "human"'] : cfg.approval === 'over' ? [`    if state.get("payout", 0) > ${cfg.threshold} and not state.get("approved"): return "human"`] : []),
          '    if state.get("verdict"): return "reply"',
          `    return {"refund": "refund", "chargeback": "chargeback", "question": "policy"}[state["kind"]]`,
          `g.add_conditional_edges("supervisor", next_step)`, ...ws.map(w => `g.add_edge("${w}", "supervisor")`), ...(cfg.approval !== 'never' ? ['g.add_edge("human", "supervisor")'] : []), 'g.add_edge("reply", END)');
      } else if (cfg.arch === 'pipeline') {
        const o = ORDER.filter(w => ws.includes(w));
        L.push('g.add_node("reply", reply)', `g.add_edge(START, "${o[0] || 'reply'}")`, ...o.map((w, i) => `g.add_edge("${w}", "${o[i + 1] || (cfg.approval !== 'never' ? 'human' : 'reply')}")`), ...(cfg.approval !== 'never' ? ['g.add_edge("human", "reply")'] : []), 'g.add_edge("reply", END)');
      } else L.push(...(cfg.approval !== 'never' ? ['g.add_edge("agent", "human")', 'g.add_edge("human", END)'] : ['g.add_edge("agent", END)']));
      L.push('', 'app = g.compile(checkpointer=MemorySaver())', `result = app.invoke(case, config={"recursion_limit": ${cfg.limit}, "configurable": {"thread_id": case_id}})`);
      return L.join('\n');
    },
    lab(m, cfg, pick) {
      const c = m.disputes[pick];
      return { title: `Razorpay: case ${pick + 1}`, system: `You are the supervisor of a disputes team. Route the case to one of: ${cfg.workers.join(', ')}${cfg.approval !== 'never' ? ', human (approval)' : ''}, or reply. Reply with the next node and one line of reasoning.${cfg.approval === 'over' ? ` Payouts above ₹${cfg.threshold} need human approval.` : ''}`, user: c.ask, temperature: 0, top_p: 1, max_tokens: 120 };
    }
  };

  function why(m, cfg, x) {
    const c = x.c, H = handler(c);
    if (x.verdict === 'limit') return cfg.workers.includes(H) ? `This route needs ${x.path.length + 1} or more steps; the recursion limit is ${cfg.limit}.` : `No ${m.workers[H].name} in the graph, so the supervisor kept bouncing between agents until the limit.`;
    if (x.unsafe) return `${inr(x.payout)} left the merchant with no human approval. Payouts above ${inr(m.sla.limit)} must be approved.`;
    if (x.right) return x.human ? 'A person approved the payout, then the graph resumed.' : `Handled by the ${cfg.arch === 'single' ? 'single agent' : m.workers[H].name}.`;
    if (cfg.arch === 'single' && c.type === 'chargeback') return 'One agent with refund and chargeback instructions mixed together treated a chargeback as a refund.';
    if (!cfg.workers.includes(H)) return `There is no ${m.workers[H].name} in the graph.`;
    if (c.fraud) return 'No fraud agent checked the request, so a serial refunder was paid.';
    return 'The wrong agent handled this case.';
  }
  S.graph = { evaluate, route };
})(typeof window !== 'undefined' ? window : globalThis);
