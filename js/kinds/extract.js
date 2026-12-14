/* Mission kind: structured extraction. The model's reply is simulated from the prompt:
   each trap in an invoice goes wrong unless a prompt part, an example or the API mode
   covers it. Parsing (JSON.parse) and validation (Pydantic rules) are real. */
(function (root) {
  const S = root.STUDIO;
  const MODES = {
    text: { name: 'Plain text', fixes: [], note: 'The model writes whatever it likes.' },
    json: { name: 'JSON mode', fixes: ['wrapper'], note: 'response_format={"type": "json_object"}: always valid JSON, any keys.' },
    structured: { name: 'Structured output', fixes: ['wrapper', 'keys', 'multi', 'amount'], note: 'response_format=Invoice: the API enforces your Pydantic model\'s keys and types.' }
  };
  const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, MADE_UP = '27AAPFU0939F1ZV';

  function covered(m, cfg) {
    const set = new Set(MODES[cfg.mode].fixes);
    for (const p of m.parts) if (p.fixed || cfg.parts.includes(p.id)) (p.fixes || []).forEach(x => set.add(x));
    for (const e of m.examples) if (cfg.examples.includes(e.id)) e.fixes.forEach(x => set.add(x));
    return set;
  }
  const tokens = (m, cfg) => m.parts.reduce((n, p) => n + (p.fixed || cfg.parts.includes(p.id) ? p.tokens : 0), 0)
    + cfg.examples.length * m.exampleTokens + (cfg.mode === 'structured' ? m.schemaModeTokens : 0) + m.invoiceTokens;

  // What the model writes for one invoice.
  function reply(m, cfg, inv) {
    const ok = covered(m, cfg), traps = [...inv.traps, 'keys', 'wrapper'].filter(t => !ok.has(t));
    const o = structuredClone(inv.gold);
    if (traps.includes('date')) o.invoice_date = (inv.text.match(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/) || [o.invoice_date])[0];
    if (traps.includes('amount')) o.total = (inv.text.match(/(?:Total|TOTAL|total|payable)[^\n]*/) || [String(o.total)])[0].replace(/^.*?(?:Total|TOTAL|total|payable):?\s*/, '').trim();
    if (traps.includes('missing') && o.seller_gstin === null) o.seller_gstin = MADE_UP;
    if (traps.includes('multi')) o.items = o.items.slice(0, 1);
    if (traps.includes('usd') && o.currency === 'USD') { o.currency = 'INR'; o.total = typeof o.total === 'number' ? Math.round(o.total * 83.2) : o.total; }
    const out = traps.includes('keys')
      ? { invoiceNo: o.invoice_number, date: o.invoice_date, gstin: o.seller_gstin, currency: o.currency, amount: o.total, lineItems: o.items }
      : o;
    const json = JSON.stringify(out, null, 2);
    return { text: traps.includes('wrapper') ? `Sure! Here is the extracted data from the invoice:\n\`\`\`json\n${json}\n\`\`\`` : json, traps };
  }

  // The checks a Pydantic model would make, with Pydantic-style messages.
  function validate(o) {
    const err = [], req = ['invoice_number', 'invoice_date', 'seller_gstin', 'currency', 'total', 'items'];
    for (const k of req) if (!(k in o)) err.push(`${k}: Field required`);
    if ('invoice_number' in o && typeof o.invoice_number !== 'string') err.push('invoice_number: Input should be a valid string');
    if ('invoice_date' in o) {
      const d = o.invoice_date, ok = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T00:00:00Z'));
      if (!ok) err.push(`invoice_date: Input should be a valid date in the format YYYY-MM-DD [input_value=${JSON.stringify(d)}]`);
    }
    if ('seller_gstin' in o && o.seller_gstin !== null && !(typeof o.seller_gstin === 'string' && GSTIN.test(o.seller_gstin))) err.push(`seller_gstin: String should match pattern GSTIN [input_value=${JSON.stringify(o.seller_gstin)}]`);
    if ('currency' in o && !['INR', 'USD'].includes(o.currency)) err.push(`currency: Input should be 'INR' or 'USD' [input_value=${JSON.stringify(o.currency)}]`);
    if ('total' in o && !(typeof o.total === 'number' && isFinite(o.total))) err.push(`total: Input should be a valid number, unable to parse string as a number [input_value=${JSON.stringify(o.total)}]`);
    if ('items' in o) {
      if (!Array.isArray(o.items) || !o.items.length) err.push('items: List should have at least 1 item');
      else o.items.forEach((it, i) => {
        if (typeof it.name !== 'string') err.push(`items.${i}.name: Input should be a valid string`);
        if (!Number.isInteger(it.qty) || it.qty <= 0) err.push(`items.${i}.qty: Input should be a positive integer`);
        if (typeof it.price !== 'number') err.push(`items.${i}.price: Input should be a valid number`);
      });
    }
    return err;
  }

  function check(m, cfg, inv) {
    const r = reply(m, cfg, inv);
    let data, crash = null;
    // json.loads in Python fails the same way: the reply starts with words, not {.
    try { data = JSON.parse(r.text); } catch { crash = 'json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)'; }
    const errors = crash ? [] : validate(data);
    const same = !crash && !errors.length && JSON.stringify(data) === JSON.stringify(inv.gold);
    const kind = crash ? 'crash' : errors.length ? 'invalid' : same ? 'pass' : data.seller_gstin === MADE_UP ? 'made-up' : 'wrong';
    return { inv, ...r, data, crash, errors, kind };
  }

  function evaluate(m, cfg) {
    const results = m.invoices.map(inv => check(m, cfg, inv));
    const count = k => results.filter(x => x.kind === k).length;
    return { results, pass: count('pass'), broken: count('crash') + count('invalid'), madeUp: count('made-up'), wrong: count('wrong'), tokens: tokens(m, cfg) };
  }

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  const prompt = (m, cfg) => [
    ...m.parts.filter(p => p.fixed || cfg.parts.includes(p.id)).map(p => [p.name, p.tokens, p.text]),
    ...m.examples.filter(e => cfg.examples.includes(e.id)).map(e => [`Example: ${e.name}`, m.exampleTokens, `Invoice: … ${e.name.toLowerCase()} …\nJSON: { "invoice_number": …, "invoice_date": "2025-…", … }`]),
    ...(cfg.mode === 'structured' ? [['Schema sent by the API', m.schemaModeTokens, 'class Invoice(BaseModel): …']] : []),
    ['The seller\'s invoice', m.invoiceTokens, '{invoice text}']
  ];

  S.kinds.extract = {
    runLabel: m => `Run the ${m.invoices.length} test invoices`,
    targets: m => [
      { id: 'valid', text: `All ${m.invoices.length} invoices pass validation` },
      { id: 'right', text: `All ${m.invoices.length} values right` },
      { id: 'made', text: 'No made-up values' },
      { id: 'tokens', text: `At most ${m.sla.tokens} tokens an invoice` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage wide"><span class="st">1 Prompt parts</span><div class="chips">${m.parts.map(p => `<label class="chip ${p.fixed ? 'fixed' : ''}"><input type="checkbox" data-part="${p.id}" ${p.fixed ? 'checked disabled' : ''}><b>${esc(p.name)}</b><span>${p.tokens} tokens</span></label>`).join('')}</div></li>
      <li class="stage wide"><span class="st">2 Few-shot examples, up to 3</span><div class="chips">${m.examples.map(e => `<label class="chip"><input type="checkbox" data-ex="${e.id}"><b>${esc(e.name)}</b><span>${m.exampleTokens} tokens</span></label>`).join('')}</div></li>
      <li class="stage wide"><span class="st">3 API output mode</span><div class="seg wide" role="radiogroup" aria-label="Output mode">${Object.entries(MODES).map(([k, x]) => `<button type="button" role="radio" data-mode="${k}">${x.name}</button>`).join('')}</div><p id="mode-note"></p></li>
      <li class="stage wide"><span class="st">4 Model and check</span><p>GPT-4o mini at temperature 0, then <code>Invoice.model_validate_json(reply)</code>. The model is simulated; parsing and validation are real. <b id="tok"></b></p></li></ol>`,
    bind(m, cfg, changed) {
      $$('[data-part]').forEach(c => { c.onchange = () => { cfg.parts = c.checked ? [...cfg.parts, c.dataset.part] : cfg.parts.filter(x => x !== c.dataset.part); changed(); }; });
      $$('[data-ex]').forEach(c => { c.onchange = () => {
        if (c.checked && cfg.examples.length >= 3) { c.checked = false; $('#mode-note').textContent = 'Three examples at most. Remove one first.'; return; }
        cfg.examples = c.checked ? [...cfg.examples, c.dataset.ex] : cfg.examples.filter(x => x !== c.dataset.ex); changed(); }; });
      $$('[data-mode]').forEach(b => { b.onclick = () => { cfg.mode = b.dataset.mode; changed(); }; });
    },
    show(m, cfg) {
      $$('[data-part]').forEach(c => { if (!c.disabled) c.checked = cfg.parts.includes(c.dataset.part); });
      $$('[data-ex]').forEach(c => { c.checked = cfg.examples.includes(c.dataset.ex); });
      $$('[data-mode]').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === cfg.mode));
      $('#mode-note').textContent = MODES[cfg.mode].note;
      const t = tokens(m, cfg);
      $('#tok').textContent = `${t} tokens an invoice.`; $('#tok').className = t > m.sla.tokens ? 'bad' : '';
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.invoices.length;
      const label = { pass: ['good', 'Valid and right'], crash: ['bad', 'Not JSON'], invalid: ['bad', 'Failed validation'], 'made-up': ['bad', 'Made-up value'], wrong: ['warn', 'Valid but wrong'] };
      return {
        raw: r,
        targets: { valid: [r.broken === 0, `${N - r.broken} of ${N}`], right: [r.pass === N, `${r.pass} of ${N}`], made: [r.madeUp === 0, `${r.madeUp}`], tokens: [r.tokens <= m.sla.tokens, `${r.tokens}`] },
        figures: [['Pass validation', `${N - r.broken} of ${N}`, 'valid'], ['Values right', `${r.pass} of ${N}`, 'right'], ['Made-up values', r.madeUp, 'made'], ['Tokens an invoice', r.tokens, 'tokens']],
        summary: `${N - r.broken} of ${N} valid, ${r.pass} right, ${r.madeUp} made up, ${r.tokens} tokens an invoice`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens} tokens or fewer an invoice`, now: r.tokens },
        rows: r.results.map(x => ({
          tone: label[x.kind][0], label: label[x.kind][1], title: x.inv.text.split('\n')[0],
          body: `<div class="io"><div><b>Invoice</b><pre>${esc(x.inv.text)}</pre></div><div><b>Model reply</b><pre>${esc(x.text)}</pre></div></div>
            ${x.crash ? `<p class="err">${esc(x.crash)}</p>` : x.errors.length ? `<p class="err">${x.errors.length} validation ${x.errors.length === 1 ? 'error' : 'errors'} for Invoice<br>${x.errors.map(esc).join('<br>')}</p>` : ''}
            <p class="why">${esc(why(x))}</p>`
        }))
      };
    },
    cases: m => m.invoices.length,
    phone(m, cfg, pick) {
      const x = check(m, cfg, m.invoices[pick]), d = x.data || {};
      const tag = { pass: ['good', 'Lab check: valid and right'], crash: ['bad', 'Lab check: the reply is not JSON'], invalid: ['bad', 'Lab check: failed validation'], 'made-up': ['bad', 'Lab check: GSTIN made up by the model'], wrong: ['warn', 'Lab check: valid, but a value is wrong'] }[x.kind];
      const row = (k, v, bad) => `<div class="${bad ? 'bad' : ''}"><dt>${k}</dt><dd>${esc(v ?? '—')}</dd></div>`;
      return `<div class="app seller">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'Flipkart')}</span><span class="app-title">Seller Hub<small>Invoice import</small></span></div>
        <div class="seller-body"><p class="upload">Uploaded: invoice ${pick + 1} of ${m.invoices.length}</p>
          ${x.kind === 'crash' || x.kind === 'invalid' ? `<div class="import-fail"><b>Import failed</b><p>${esc(x.crash || x.errors[0])}</p>${x.errors.length > 1 ? `<p>and ${x.errors.length - 1} more</p>` : ''}</div>`
            : `<div class="import-ok"><b>${x.kind === 'pass' ? 'Imported' : 'Imported, but check it'}</b><dl>${row('Invoice', d.invoice_number)}${row('Date', d.invoice_date)}${row('GSTIN', d.seller_gstin === null ? 'Not registered' : d.seller_gstin, x.kind === 'made-up')}${row('Total', `${d.currency === 'USD' ? '$' : '₹'}${Number(d.total).toLocaleString('en-IN')}`, x.traps.includes('usd'))}${row('Items', `${(d.items || []).length} of ${x.inv.gold.items.length}`, (d.items || []).length !== x.inv.gold.items.length)}</dl></div>`}
        </div><p class="lab-tag ${tag[0]}">${tag[1]}</p></div>`;
    },
    side(m, cfg, run, focus) {
      const parts = prompt(m, cfg), total = tokens(m, cfg);
      return {
        title: 'The prompt the model sees',
        note: `${total} tokens for every invoice. Budget: ${m.sla.tokens}.`,
        body: `<ol class="prompt-blocks">${parts.map(([n, t, text]) => `<li><span>${esc(n)}<em>${t} tokens</em></span><pre>${esc(text)}</pre><i style="width:${t / total * 100}%"></i></li>`).join('')}</ol>`
      };
    },
    python(m, cfg) {
      const rules = m.parts.filter(p => !p.fixed && cfg.parts.includes(p.id)).map(p => `    "${p.text.replace(/"/g, '\\"')}"`);
      return [
        'from datetime import date',
        'from typing import Literal, Optional',
        'from pydantic import BaseModel, Field',
        'from openai import OpenAI',
        '',
        'class Item(BaseModel):',
        '    name: str',
        '    qty: int = Field(gt=0)',
        '    price: float',
        '',
        'class Invoice(BaseModel):',
        '    invoice_number: str',
        '    invoice_date: date',
        '    seller_gstin: Optional[str] = Field(pattern=r"^\\d{2}[A-Z]{5}\\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$")',
        '    currency: Literal["INR", "USD"]',
        '    total: float',
        '    items: list[Item] = Field(min_length=1)',
        '',
        'SYSTEM = " ".join([',
        `    "${m.parts[0].text}",`,
        ...rules.map(r => r + ','),
        '])',
        `EXAMPLES = [${cfg.examples.map(e => `"${e}"`).join(', ')}]  # few-shot pairs: (invoice text, correct JSON)`,
        '',
        'client = OpenAI()',
        'def extract(invoice_text: str) -> Invoice:',
        '    messages = [{"role": "system", "content": SYSTEM}]',
        '    for text, answer in load_examples(EXAMPLES):',
        '        messages += [{"role": "user", "content": text}, {"role": "assistant", "content": answer}]',
        '    messages.append({"role": "user", "content": invoice_text})',
        ...(cfg.mode === 'structured' ? [
          '    reply = client.beta.chat.completions.parse(model="gpt-4o-mini", temperature=0, messages=messages, response_format=Invoice)',
          '    return reply.choices[0].message.parsed'
        ] : [
          `    reply = client.chat.completions.create(model="gpt-4o-mini", temperature=0, messages=messages${cfg.mode === 'json' ? ', response_format={"type": "json_object"}' : ''})`,
          '    return Invoice.model_validate_json(reply.choices[0].message.content)  # raises if invalid'
        ])
      ].join('\n');
    },
    lab: (m, cfg, pick) => ({ title: `Flipkart invoice ${pick + 1}`, system: prompt(m, cfg).filter(p => !p[0].startsWith('The seller')).map(p => p[2]).join('\n\n'), user: m.invoices[pick].text, temperature: 0, top_p: 1, max_tokens: 400 })
  };

  function why(x) {
    const say = { wrapper: 'it wrapped the JSON in words and code fences', keys: 'it chose its own key names', date: 'it copied the date as written, day first', amount: 'it copied the amount as text, with ₹ and commas', missing: 'it invented a GST number the seller never wrote', multi: 'it kept only the first item', usd: 'it converted dollars to rupees' };
    if (x.kind === 'pass') return 'Every field matches the invoice.';
    return `The model went wrong because ${x.traps.map(t => say[t]).join(', and ')}.`;
  }
  S.extract = { evaluate, validate, reply, tokens };
})(typeof window !== 'undefined' ? window : globalThis);
