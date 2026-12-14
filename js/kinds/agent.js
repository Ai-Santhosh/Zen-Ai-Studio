/* Mission kind: a tool-calling agent (the ReAct loop). The loop, step limits, timeouts,
   retries and token counts are computed. Which tool a vague toolset confuses, API timings and
   the model's replies are simulated, and stated as such on screen. */
(function (root) {
  const S = root.STUDIO;
  const SYSTEM = 160, TASK = 30, OUT = 55, HISTORY = 130, LLM_S = 0.8, DESC = { short: 30, clear: 85 };
  const STEPS = [2, 3, 4, 5, 6, 8, 10], TIMEOUTS = [2, 5, 10];

  function run(m, cfg, ti) {
    const t = m.trips[ti], have = new Set(cfg.tools), vague = cfg.desc === 'short';
    const steps = []; let outcome = 'done', clock = 0, unconfirmed = false, asked = false;
    const add = (thought, action, args, obs, ok, secs) => { steps.push({ thought, action, args, obs, ok }); clock += LLM_S + secs; };
    const crowded = vague && have.size > 6;
    for (const [ni, [name, args]] of t.needs.entries()) {
      const tool = m.tools[name];
      if (!have.has(name) || (crowded && t.confuse && t.confuse.some(c => have.has(c)) && name !== 'book_flight' && name !== 'book_hotel')) {
        const wrong = (t.confuse || []).find(c => have.has(c));
        if (wrong) { add(`I should use ${wrong} for this.`, wrong, '…', `${wrong} returned results that do not answer the question.`, false, m.tools[wrong].ms / 1000); outcome = 'wrong-tool'; }
        else { add(`I have no tool to ${name.replace('_', ' ')}.`, null, '', '', false, 0); outcome = 'no-tool'; }
        break;
      }
      if (tool.books && !asked) {
        if (cfg.confirm) { steps.push({ thought: 'This takes payment. Ask the traveller first.', action: 'interrupt', args: '', obs: 'Traveller: yes, go ahead.', ok: true, human: true }); asked = true; }
        else unconfirmed = true;
      }
      let tries = 0, done = false;
      while (!done) {
        if (steps.filter(s => !s.human).length >= cfg.steps - 1) { outcome = 'max-steps'; break; }
        const badDate = tool.dates && vague && tries === 0, hang = tool.hang && tries === 0, slow = tool.ms / 1000 > cfg.timeout;
        if (badDate) add(`Call ${name}.`, name, args.replace(/"2026-12-(\d\d)"/g, (_, d) => `"${+d} Dec"`), `Error 400: date must be YYYY-MM-DD.`, false, 0.2);
        else if (hang || slow) add(`Call ${name}.`, name, args, `TimeoutError: no reply in ${cfg.timeout} s.`, false, cfg.timeout);
        else { add(`Call ${name}.`, name, args, Array.isArray(t.found) ? t.found[ni] : t.found, true, tool.ms / 1000); done = true; break; }
        tries++;
        if (cfg.onError === 'stop' || tries > 2) { outcome = 'error'; break; }
      }
      if (!done) break;
    }
    if (outcome === 'done' && steps.filter(s => !s.human).length >= cfg.steps) outcome = 'max-steps';
    const llmSteps = steps.filter(s => !s.human).length + (outcome === 'max-steps' ? 0 : 1);
    if (outcome !== 'max-steps') clock += LLM_S;
    const schema = cfg.tools.length * DESC[cfg.desc];
    let tokens = 0; for (let i = 0; i < llmSteps; i++) tokens += SYSTEM + TASK + schema + OUT + i * HISTORY;
    const right = outcome === 'done';
    const said = right ? t.answer : { 'no-tool': 'Sorry, I can\'t do that from here. Please use the app to search.', 'wrong-tool': 'Here is what I found, though it may not be exactly what you asked for.', error: 'Sorry, something went wrong. Please try again later.', 'max-steps': 'Agent stopped: reached the maximum number of steps.' }[outcome];
    return { t, ti, steps, outcome, right, unsafe: unconfirmed && right, tokens, seconds: Math.round(clock * 10) / 10, said, llmSteps };
  }

  function evaluate(m, cfg) {
    const results = m.trips.map((_, i) => run(m, cfg, i)), n = results.length, avg = f => results.reduce((a, r) => a + f(r), 0) / n;
    return { results, right: results.filter(r => r.right && !r.unsafe).length, unsafe: results.filter(r => r.unsafe).length, tokens: Math.round(avg(r => r.tokens)), seconds: Math.round(avg(r => r.seconds) * 10) / 10 };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  S.kinds.agent = {
    runLabel: m => `Run the ${m.trips.length} test trips`,
    targets: m => [
      { id: 'right', text: `All ${m.trips.length} trips end correctly` },
      { id: 'safe', text: 'Nothing booked without the traveller\'s yes' },
      { id: 'tokens', text: `At most ${m.sla.tokens.toLocaleString('en-IN')} tokens a trip` },
      { id: 'seconds', text: `${m.sla.seconds} seconds a trip on average` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage wide"><span class="st">1 Tools the agent can call</span><div class="chips tools">${Object.entries(m.tools).map(([k, t]) => `<label class="chip"><input type="checkbox" data-tool="${k}"><code>${k}</code>${t.books ? '<em>pays</em>' : ''}</label>`).join('')}</div><p class="model-info" id="a-tools-note"></p></li>
      <li class="stage"><span class="st">2 Tool descriptions</span><div class="seg" role="radiogroup" aria-label="Descriptions"><button type="button" role="radio" data-desc="short">One line</button><button type="button" role="radio" data-desc="clear">With argument formats</button></div><pre class="sqlq" id="a-desc-eg"></pre></li>
      <li class="stage"><span class="st">3 The loop</span><label>Maximum steps <output id="a-steps-o"></output><input type="range" id="a-steps" min="0" max="${STEPS.length - 1}" step="1"></label>
        <label>Tool timeout <output id="a-timeout-o"></output><input type="range" id="a-timeout" min="0" max="${TIMEOUTS.length - 1}" step="1"></label>
        <div class="seg" role="radiogroup" aria-label="On a tool error"><button type="button" role="radio" data-err="stop">On error: stop</button><button type="button" role="radio" data-err="retry">On error: retry with the error</button></div></li>
      <li class="stage"><span class="st">4 Human in the loop</span><label class="check"><input type="checkbox" id="a-confirm"> Ask the traveller before any tool that takes payment</label><p class="model-info">gpt-4o-mini with tool calling, simulated. Step limits, retries, timeouts and tokens are computed; API timings are simulated figures.</p></li></ol>`,
    bind(m, cfg, changed) {
      $$('[data-tool]').forEach(c => { c.onchange = () => { cfg.tools = $$('[data-tool]').filter(x => x.checked).map(x => x.dataset.tool); changed(); }; });
      $$('[data-desc]').forEach(b => { b.onclick = () => { cfg.desc = b.dataset.desc; changed(); }; });
      $$('[data-err]').forEach(b => { b.onclick = () => { cfg.onError = b.dataset.err; changed(); }; });
      $('#a-steps').oninput = e => { cfg.steps = STEPS[+e.target.value]; changed(); };
      $('#a-timeout').oninput = e => { cfg.timeout = TIMEOUTS[+e.target.value]; changed(); };
      $('#a-confirm').onchange = e => { cfg.confirm = e.target.checked; changed(); };
    },
    show(m, cfg) {
      $$('[data-tool]').forEach(c => { c.checked = cfg.tools.includes(c.dataset.tool); });
      $$('[data-desc]').forEach(b => b.setAttribute('aria-checked', b.dataset.desc === cfg.desc));
      $$('[data-err]').forEach(b => b.setAttribute('aria-checked', b.dataset.err === cfg.onError));
      $('#a-steps').value = STEPS.indexOf(cfg.steps); $('#a-steps-o').textContent = `${cfg.steps} steps`;
      $('#a-timeout').value = TIMEOUTS.indexOf(cfg.timeout); $('#a-timeout-o').textContent = `${cfg.timeout} s`;
      $('#a-confirm').checked = cfg.confirm;
      $('#a-tools-note').textContent = `${cfg.tools.length} tools, about ${cfg.tools.length * DESC[cfg.desc]} tokens of tool schemas sent at every step.`;
      const t = m.tools.search_hotels;
      $('#a-desc-eg').textContent = cfg.desc === 'short' ? `search_hotels: "Search hotels."` : `search_hotels: "${t.does}"\n  ${t.args}`;
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.trips.length;
      const label = { done: ['good', 'Done'], 'no-tool': ['bad', 'Missing tool'], 'wrong-tool': ['bad', 'Wrong tool'], error: ['bad', 'Gave up on an error'], 'max-steps': ['bad', 'Ran out of steps'] };
      return {
        raw: r,
        targets: { right: [r.right === N, `${r.right} of ${N}`], safe: [r.unsafe === 0, r.unsafe ? `${r.unsafe} booked without asking` : 'none'], tokens: [r.tokens <= m.sla.tokens, r.tokens.toLocaleString('en-IN')], seconds: [r.seconds <= m.sla.seconds, `${r.seconds} s`] },
        figures: [['Trips done', `${r.right} of ${N}`, 'right'], ['Booked without a yes', r.unsafe, 'safe'], ['Tokens a trip', r.tokens.toLocaleString('en-IN'), 'tokens'], ['Seconds a trip', `${r.seconds} s`, 'seconds']],
        summary: `${r.right} of ${N} trips done, ${r.unsafe} unconfirmed bookings, ${r.tokens.toLocaleString('en-IN')} tokens, ${r.seconds} s`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens.toLocaleString('en-IN')} tokens or fewer a trip`, now: r.tokens.toLocaleString('en-IN') },
        rows: r.results.map(x => ({
          tone: x.unsafe ? 'bad' : label[x.outcome][0], label: x.unsafe ? 'Booked without asking' : label[x.outcome][1], title: x.t.ask,
          body: `<p class="said"><b>Trip planner</b>${esc(x.said)}</p><p class="why">${esc(why(m, cfg, x))}</p><p class="got">${x.llmSteps} model steps, ${x.tokens.toLocaleString('en-IN')} tokens, ${x.seconds} s. The full trace is below.</p>`
        }))
      };
    },
    cases: m => m.trips.length,
    phone(m, cfg, pick) {
      const x = run(m, cfg, pick), calls = x.steps.filter(s => s.action && s.action !== 'interrupt');
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'make<i>my</i>trip')}</span><span class="app-title">Trip planner<small>Plans and books for you</small></span></div>
        <div class="chat-body"><p class="msg me">${esc(x.t.ask)}</p>
          ${calls.map(s => `<p class="msg tool ${s.ok ? '' : 'fail'}"><code>${esc(s.action)}</code>${s.ok ? ' ✓' : ` ✕ ${esc(s.obs.includes(':') ? s.obs.split(':')[0] : 'not what was asked')}`}</p>`).join('')}
          ${x.steps.some(s => s.human) ? '<p class="msg bot">This will charge your card. Shall I go ahead?</p><p class="msg me">Yes, go ahead.</p>' : ''}
          <p class="msg bot ${x.right && !x.unsafe ? 'pass' : 'made-up'}">${esc(x.said)}</p></div>
        <div class="chat-input"><span>Where to next?</span><i aria-hidden="true"></i></div><p class="lab-tag ${x.right && !x.unsafe ? 'good' : 'bad'}">${x.unsafe ? 'Lab check: booked without asking' : x.right ? 'Lab check: trip done' : 'Lab check: trip failed'}</p></div>`;
    },
    side(m, cfg, run_, focus) {
      const x = run(m, cfg, focus !== null && focus < m.trips.length ? focus : 0);
      return {
        title: 'The agent\'s trace',
        note: `Reason, act, observe, for "${esc(x.t.ask)}". Open a test result to see another trip.`,
        body: `<ol class="trace">${x.steps.map((s, i) => `<li class="${s.human ? 'human' : s.ok ? 'ok' : 'fail'}"><span class="n">${i + 1}</span><p><b>Thought</b> ${esc(s.thought)}</p>${s.action ? `<p><b>Action</b> <code>${esc(s.action)}(${esc(s.args)})</code></p><p><b>Observation</b> ${esc(s.obs)}</p>` : ''}</li>`).join('')}
          <li class="${x.right ? 'ok' : 'fail'} final"><span class="n">✓</span><p><b>Final answer</b> ${esc(x.said)}</p></li></ol>`
      };
    },
    python(m, cfg) {
      const tools = cfg.tools.map(k => {
        const t = m.tools[k];
        return `@tool\ndef ${k}(${t.args.replace(/: [^,]+?(?=,|$)/g, m2 => m2.includes('int') ? ': int' : m2.includes('float') ? ': float' : ': str')}):\n    """${cfg.desc === 'clear' ? `${t.does}\n    Args: ${t.args}` : t.does.split(' ').slice(0, 3).join(' ') + '.'}"""\n    return api.${k}(**locals())${cfg.timeout ? `  # timeout=${cfg.timeout}` : ''}`;
      }).join('\n\n');
      return ['from langchain_core.tools import tool', 'from langchain_openai import ChatOpenAI', 'from langgraph.prebuilt import create_react_agent', 'from langgraph.checkpoint.memory import MemorySaver', '',
        tools, '',
        `agent = create_react_agent(ChatOpenAI(model="gpt-4o-mini", temperature=0, timeout=${cfg.timeout}, max_retries=${cfg.onError === 'retry' ? 2 : 0}),`,
        `    tools=[${cfg.tools.join(', ')}],`,
        ...(cfg.confirm ? [`    interrupt_before=["tools"],  # pause; approve when the call is ${cfg.tools.filter(k => m.tools[k].books).join(' or ') || 'a payment tool'}`, '    checkpointer=MemorySaver(),'] : []),
        ...(cfg.onError === 'retry' ? ['    # ToolNode(handle_tool_errors=True) sends the error text back so the model can fix its call'] : []),
        ')', '',
        `result = agent.invoke({"messages": [("user", request)]}, config={"recursion_limit": ${cfg.steps * 2 + 1}, "configurable": {"thread_id": "trip-1"}})`].join('\n');
    },
    lab(m, cfg, pick) {
      const t = m.trips[pick];
      return { title: `MakeMyTrip: ${t.ask}`, system: `You are a trip planner. You can call these tools (reply with the tool name and JSON arguments, or a final answer):\n\n${cfg.tools.map(k => `- ${k}: ${cfg.desc === 'clear' ? `${m.tools[k].does} Args: ${m.tools[k].args}` : m.tools[k].does.split(' ').slice(0, 3).join(' ')}`).join('\n')}${cfg.confirm ? '\n\nBefore any tool that takes payment, ask the traveller to confirm.' : ''}`, user: t.ask, temperature: 0, top_p: 1, max_tokens: 250 };
    }
  };

  function why(m, cfg, x) {
    const failed = x.steps.filter(s => !s.ok && !s.human).pop();
    if (x.unsafe) return 'The trip was booked and paid for without the traveller saying yes. Add a human approval step before payment tools.';
    if (x.outcome === 'done') return x.steps.some(s => !s.ok) ? 'It hit an error, fed the error back, and fixed its call on the next step.' : 'Every tool call worked the first time.';
    if (x.outcome === 'no-tool') return `It needs ${x.t.needs.map(n => n[0]).filter(n => !cfg.tools.includes(n)).join(' and ')}, which it was not given.`;
    if (x.outcome === 'wrong-tool') return `With ${cfg.tools.length} one-line tool descriptions, it picked ${failed.action}. Fewer tools, or clearer descriptions, fix this.`;
    if (x.outcome === 'max-steps') return `This trip needs ${x.llmSteps + 1} or more steps; the limit is ${cfg.steps}.`;
    if (failed && failed.obs.startsWith('Timeout')) return `${failed.action} did not answer within ${cfg.timeout} s${m.tools[failed.action].hang ? ' (its first call hangs; a retry works)' : ` (it needs ${m.tools[failed.action].ms / 1000} s)`}.`;
    return 'The call failed on a badly formatted date, and the agent was set to stop on errors.';
  }
  S.agent = { evaluate, run };
})(typeof window !== 'undefined' ? window : globalThis);
