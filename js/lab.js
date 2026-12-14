/* Model Lab: send the same prompt to real models (OpenAI, Gemini, Claude, Ollama) and
   compare answers, speed, tokens and cost. Keys stay in this browser and go only to
   the provider they belong to. Nothing here is needed to play the missions. */
(function () {
  const { $, $$, esc, rupees } = STUDIO.ui;
  const KEY = 'aistudio.lab';

  const PROVIDERS = [
    { id: 'openai', name: 'ChatGPT (OpenAI)', model: 'gpt-4o-mini', base: 'https://api.openai.com/v1', key: true, price: [13, 50],
      models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-4o'], note: 'Also works with OpenAI-compatible servers (Groq, LM Studio, vLLM): change the address.' },
    { id: 'gemini', name: 'Gemini (Google)', model: 'gemini-2.5-flash', base: 'https://generativelanguage.googleapis.com/v1beta', key: true, price: [25, 210],
      models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-2.0-flash'], note: 'Get a key at aistudio.google.com.' },
    { id: 'claude', name: 'Claude (Anthropic)', model: 'claude-haiku-4-5', base: 'https://api.anthropic.com/v1', key: true, price: [85, 420],
      models: ['claude-haiku-4-5', 'claude-sonnet-4-5'], note: 'Newer Claude models accept temperature or top-p, not both. Leave top-p at 1.' },
    { id: 'ollama', name: 'Ollama (on your laptop)', model: 'llama3.2', base: 'http://localhost:11434', key: false, price: [0, 0],
      models: ['llama3.2', 'llama3.1:8b', 'qwen2.5:7b', 'gemma3', 'mistral'], note: 'Free and offline. Start it so this page may call it: OLLAMA_ORIGINS="*" ollama serve' }
  ];

  // Settings: models, addresses and prices always kept; keys only if the learner asks.
  let set = { remember: false, providers: {} };
  try { set = { ...set, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const keys = (() => { try { return JSON.parse((set.remember ? localStorage : sessionStorage).getItem(KEY + '.keys') || '{}'); } catch { return {}; } })();
  const conf = id => (set.providers[id] = set.providers[id] || { on: id === 'ollama', model: PROVIDERS.find(p => p.id === id).model, base: PROVIDERS.find(p => p.id === id).base, price: [...PROVIDERS.find(p => p.id === id).price] });
  function store() {
    localStorage.setItem(KEY, JSON.stringify(set));
    const k = JSON.stringify(keys);
    if (set.remember) { localStorage.setItem(KEY + '.keys', k); sessionStorage.removeItem(KEY + '.keys'); }
    else { sessionStorage.setItem(KEY + '.keys', k); localStorage.removeItem(KEY + '.keys'); }
  }

  /* ---------- one call to one provider ---------- */
  async function call(p, c, key, q, signal) {
    const base = c.base.replace(/\/+$/, ''), t0 = performance.now();
    let res, body;
    if (p.id === 'openai') {
      res = await fetch(`${base}/chat/completions`, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: c.model, temperature: q.temperature, top_p: q.top_p, max_completion_tokens: q.max_tokens,
          messages: [...(q.system ? [{ role: 'system', content: q.system }] : []), { role: 'user', content: q.user }] }) });
      body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error?.message || `HTTP ${res.status}`);
      return { text: body.choices?.[0]?.message?.content ?? '', in: body.usage?.prompt_tokens, out: body.usage?.completion_tokens, ms: performance.now() - t0 };
    }
    if (p.id === 'gemini') {
      res = await fetch(`${base}/models/${encodeURIComponent(c.model)}:generateContent`, { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ ...(q.system ? { systemInstruction: { parts: [{ text: q.system }] } } : {}), contents: [{ role: 'user', parts: [{ text: q.user }] }],
          generationConfig: { temperature: q.temperature, topP: q.top_p, maxOutputTokens: q.max_tokens } }) });
      body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error?.message || `HTTP ${res.status}`);
      const parts = body.candidates?.[0]?.content?.parts || [];
      return { text: parts.map(x => x.text || '').join('') || `(no text: ${body.candidates?.[0]?.finishReason || 'empty reply'})`, in: body.usageMetadata?.promptTokenCount, out: body.usageMetadata?.candidatesTokenCount, ms: performance.now() - t0 };
    }
    if (p.id === 'claude') {
      res = await fetch(`${base}/messages`, { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: c.model, max_tokens: q.max_tokens, temperature: q.temperature, ...(q.top_p < 1 ? { top_p: q.top_p } : {}),
          ...(q.system ? { system: q.system } : {}), messages: [{ role: 'user', content: q.user }] }) });
      body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error?.message || `HTTP ${res.status}`);
      return { text: (body.content || []).filter(x => x.type === 'text').map(x => x.text).join(''), in: body.usage?.input_tokens, out: body.usage?.output_tokens, ms: performance.now() - t0 };
    }
    res = await fetch(`${base}/api/chat`, { method: 'POST', signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: c.model, stream: false, options: { temperature: q.temperature, top_p: q.top_p, num_predict: q.max_tokens },
        messages: [...(q.system ? [{ role: 'system', content: q.system }] : []), { role: 'user', content: q.user }] }) });
    body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    return { text: body.message?.content ?? '', in: body.prompt_eval_count, out: body.eval_count, ms: performance.now() - t0 };
  }

  const hint = (p, e) => e.name === 'AbortError' ? 'Took longer than 60 seconds.'
    : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? (p.id === 'ollama' ? 'Could not reach Ollama. Is it running, started with OLLAMA_ORIGINS="*"?' : 'Could not reach the provider. Check the address and your internet connection.')
    : e.message;

  /* ---------- the lab dialog ---------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'labdlg';
  document.body.append(dlg);
  const SAMPLE = { title: 'A blank prompt', system: 'You are a support assistant for an Indian food delivery app. Reply in two short sentences.', user: 'My biryani arrived cold after 70 minutes. What can you do?', temperature: 0.7, top_p: 1, max_tokens: 200 };

  function open(preset) {
    const q = { ...SAMPLE, ...(preset || {}) };
    dlg.innerHTML = `<form method="dialog" class="lab">
      <div class="lab-top"><div><h2>Model Lab</h2><p>Send the same prompt to real models and compare. ${preset ? `Loaded from the mission: <b>${esc(q.title)}</b>` : 'Open it from a mission to load that mission\'s prompt.'}</p></div><button class="btn small ghost" value="close">Close</button></div>
      <details class="lab-providers"${Object.values(set.providers).some(c => c.on) ? '' : ' open'}><summary><h3>Models</h3><span id="lab-on"></span></summary>
        <div class="prov-grid">${PROVIDERS.map(p => { const c = conf(p.id); return `<fieldset class="prov" data-p="${p.id}"><legend><label><input type="checkbox" data-f="on" ${c.on ? 'checked' : ''}> ${esc(p.name)}</label></legend>
          <label>Model<input data-f="model" list="m-${p.id}" value="${esc(c.model)}" spellcheck="false"><datalist id="m-${p.id}">${p.models.map(x => `<option value="${x}">`).join('')}</datalist></label>
          ${p.key ? `<label>API key<input data-f="key" type="password" autocomplete="off" value="${esc(keys[p.id] || '')}" placeholder="Paste your key"></label>` : ''}
          <details><summary>Address and price</summary><label>Address<input data-f="base" value="${esc(c.base)}" spellcheck="false"></label>
            <div class="two"><label>₹ per 1M input tokens<input data-f="pin" type="number" min="0" step="any" value="${c.price[0]}"></label><label>₹ per 1M output tokens<input data-f="pout" type="number" min="0" step="any" value="${c.price[1]}"></label></div></details>
          <p class="note">${esc(p.note)}</p></fieldset>`; }).join('')}</div>
        <label class="check"><input type="checkbox" id="remember" ${set.remember ? 'checked' : ''}> Remember my keys on this computer. Otherwise they are forgotten when you close the tab.</label>
        <p class="note">Keys stay in this browser and are sent only to their own provider. Prices are estimates: edit them to match today's price lists.</p></details>
      <div class="lab-prompt">
        <label>System prompt<textarea id="l-sys" rows="6">${esc(q.system)}</textarea></label>
        <label>User message<textarea id="l-user" rows="6">${esc(q.user)}</textarea></label>
        <div class="lab-knobs">
          <label>Temperature <output id="o-lt">${q.temperature}</output><input type="range" id="l-t" min="0" max="2" step="0.1" value="${q.temperature}"></label>
          <label>Top-p <output id="o-lp">${q.top_p}</output><input type="range" id="l-p" min="0.05" max="1" step="0.05" value="${q.top_p}"></label>
          <label>Max output tokens<input type="number" id="l-max" min="16" max="4096" value="${q.max_tokens}"></label>
          <label>Ask each model<select id="l-rep"><option value="1">once</option><option value="3">3 times (to see how much answers change)</option></select></label>
          <button class="btn" value="" id="l-send">Send</button></div>
      </div>
      <div id="lab-out" class="lab-out" aria-live="polite"></div></form>`;

    const onCount = () => { const n = PROVIDERS.filter(p => conf(p.id).on).length; $('#lab-on', dlg).textContent = `${n} ${n === 1 ? 'model' : 'models'} selected`; $('#l-send', dlg).textContent = `Send to ${n} ${n === 1 ? 'model' : 'models'}`; $('#l-send', dlg).disabled = !n; };
    $$('.prov', dlg).forEach(fs => {
      const id = fs.dataset.p, c = conf(id);
      fs.oninput = e => {
        const f = e.target.dataset.f;
        if (f === 'on') c.on = e.target.checked; else if (f === 'model') c.model = e.target.value.trim(); else if (f === 'base') c.base = e.target.value.trim();
        else if (f === 'pin') c.price[0] = +e.target.value || 0; else if (f === 'pout') c.price[1] = +e.target.value || 0; else if (f === 'key') keys[id] = e.target.value.trim();
        store(); onCount();
      };
    });
    $('#remember', dlg).onchange = e => { set.remember = e.target.checked; store(); };
    $('#l-t', dlg).oninput = e => { $('#o-lt', dlg).textContent = e.target.value; };
    $('#l-p', dlg).oninput = e => { $('#o-lp', dlg).textContent = e.target.value; };
    $('#l-send', dlg).onclick = e => { e.preventDefault(); send(); };
    onCount();
    dlg.showModal();
  }

  let busy = null;
  async function send() {
    if (busy) busy.abort();
    const ctl = busy = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
    const q = { system: $('#l-sys', dlg).value, user: $('#l-user', dlg).value, temperature: +$('#l-t', dlg).value, top_p: +$('#l-p', dlg).value, max_tokens: Math.max(16, +$('#l-max', dlg).value || 200) };
    const reps = +$('#l-rep', dlg).value, on = PROVIDERS.filter(p => conf(p.id).on);
    const out = $('#lab-out', dlg);
    out.innerHTML = `<div class="lab-cols" style="--n:${on.length}">${on.map(p => `<section class="lab-col" id="col-${p.id}"><h4>${esc(p.name)}<small>${esc(conf(p.id).model)}</small></h4><div class="ans"><p class="soft">Waiting…</p></div></section>`).join('')}</div>`;
    await Promise.all(on.map(async p => {
      const c = conf(p.id), box = $(`#col-${p.id} .ans`, dlg), runs = [];
      if (p.key && !keys[p.id]) { box.innerHTML = '<p class="err">Add an API key for this provider, or untick it.</p>'; return; }
      for (let i = 0; i < reps; i++) {
        try { runs.push(await call(p, c, keys[p.id], q, ctl.signal)); }
        catch (e) { runs.push({ error: hint(p, e) }); }
        box.innerHTML = runs.map((r, j) => r.error ? `<p class="err">${esc(r.error)}</p>`
          : `<div class="one">${reps > 1 ? `<b class="n">Answer ${j + 1}</b>` : ''}<p class="text">${esc(r.text)}</p><p class="meta">${(r.ms / 1000).toFixed(1)} s · ${r.in ?? '?'} in, ${r.out ?? '?'} out · ${rupees(((r.in || 0) * c.price[0] + (r.out || 0) * c.price[1]) / 1e6)}</p></div>`).join('')
          + (reps > 1 && runs.length === reps && runs.every(r => !r.error) ? `<p class="same">${new Set(runs.map(r => r.text.trim())).size === 1 ? 'All 3 answers were identical.' : `${new Set(runs.map(r => r.text.trim())).size} different answers out of 3.`}</p>` : '');
      }
    }));
    clearTimeout(timer);
  }

  STUDIO.lab = { open, call, PROVIDERS };
})();
