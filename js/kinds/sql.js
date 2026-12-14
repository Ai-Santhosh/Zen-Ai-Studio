/* Mission kind: SQL RAG (text-to-SQL). Every answer is computed from the mission's real rows,
   and the SQL shown is what each database expects. The model is simulated: it writes correct
   SQL only for what the prompt tells it (columns, units, codes, dialect). */
(function (root) {
  const S = root.STUDIO;
  const BASE = 120, ASK = 25, ANSWER = 60, DIALECT = 15, RETRY = 380;
  const SCHEMA = { none: ['No schema', 0], names: ['Table names only', 30], full: ['Full schema (CREATE TABLE)', 260], comments: ['Full schema with column comments', 330], samples: ['Full schema with 3 sample rows a table', 450] };
  const DB = { sqlite: 'SQLite', postgresql: 'PostgreSQL', mysql: 'MySQL' };
  const knows = (cfg, need) => ({
    tables: cfg.schema !== 'none' && cfg.schema !== 'names', columns: cfg.schema !== 'none' && cfg.schema !== 'names',
    units: cfg.schema === 'comments' || cfg.schema === 'samples', status: cfg.schema === 'comments' || cfg.schema === 'samples',
    dialect: cfg.dialect || cfg.db === 'postgresql', safe: cfg.guard || cfg.readonly
  })[need];

  /* ---------- SQL text for each dialect ---------- */
  const month = (db, which) => ({
    postgresql: which === 'last' ? "created_at >= date_trunc('month', current_date) - interval '1 month' AND created_at < date_trunc('month', current_date)" : "created_at >= date_trunc('month', current_date)",
    sqlite: which === 'last' ? "created_at >= date('now', 'start of month', '-1 month') AND created_at < date('now', 'start of month')" : "created_at >= date('now', 'start of month')",
    mysql: which === 'last' ? "created_at >= DATE_FORMAT(CURRENT_DATE - INTERVAL 1 MONTH, '%Y-%m-01') AND created_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')" : "created_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')"
  })[db];
  const days = db => ({ postgresql: 'AVG(delivered_at::date - created_at::date)', sqlite: 'AVG(julianday(delivered_at) - julianday(created_at))', mysql: 'AVG(DATEDIFF(delivered_at, created_at))' })[db];
  const ERR = {
    column: { sqlite: 'sqlite3.OperationalError: no such column: amount', postgresql: 'psycopg.errors.UndefinedColumn: column "amount" does not exist', mysql: "pymysql.err.OperationalError: (1054, \"Unknown column 'amount' in 'field list'\")" },
    table: { sqlite: 'sqlite3.OperationalError: no such table: reviews', postgresql: 'psycopg.errors.UndefinedTable: relation "reviews" does not exist', mysql: "pymysql.err.ProgrammingError: (1146, \"Table 'meesho.reviews' doesn't exist\")" },
    trunc: { sqlite: 'sqlite3.OperationalError: no such function: date_trunc', mysql: "pymysql.err.OperationalError: (1305, 'FUNCTION meesho.date_trunc does not exist')" },
    cast: { sqlite: 'sqlite3.OperationalError: near "::": syntax error', mysql: "pymysql.err.ProgrammingError: (1064, \"You have an error in your SQL syntax; check the manual near '::date - created_at::date)'\")" },
    readonly: { sqlite: 'sqlite3.OperationalError: attempt to write a readonly database', postgresql: 'psycopg.errors.InsufficientPrivilege: permission denied for table orders', mysql: "pymysql.err.OperationalError: (1142, \"DELETE command denied to user 'seller_bot'@'%' for table 'orders'\")" }
  };

  /* ---------- the answers, computed from the rows ---------- */
  function facts(m) {
    const { orders, items, products } = m.data, t = m.today, mStart = t.slice(0, 8) + '01';
    const lm = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 2, 1)).toISOString().slice(0, 10);
    const inLast = o => o.created_at >= lm && o.created_at < mStart, inThis = o => o.created_at >= mStart;
    const last = orders.filter(inLast), sold = {}, cities = {};
    items.forEach(it => { sold[it.product_id] = (sold[it.product_id] || 0) + it.qty; });
    orders.forEach(o => { cities[o.city] = (cities[o.city] || 0) + 1; });
    const mh = orders.filter(o => o.state === 'Maharashtra' && o.delivered_at);
    const avg = mh.reduce((n, o) => n + (Date.parse(o.delivered_at) - Date.parse(o.created_at)) / 864e5, 0) / mh.length;
    const top = Object.entries(sold).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    return {
      lastCount: last.length,
      revenue: last.filter(o => o.status === 'DEL' || o.status === 'SHP').reduce((n, o) => n + o.total_paise, 0) / 100,
      revenueAll: last.reduce((n, o) => n + o.total_paise, 0),
      topProduct: [products[top[0] - 1].name, top[1]],
      rto: orders.filter(o => inThis(o) && o.status === 'RTO').length,
      mhDays: Math.round(avg * 10) / 10,
      cities: Object.entries(cities).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3),
      cancelled: orders.filter(o => o.status === 'CAN').length
    };
  }
  const inr = n => `₹${Math.round(n).toLocaleString('en-IN')}`;

  // What the model writes and what happens, for one question.
  function answer(m, cfg, qi) {
    const q = m.questions[qi], f = facts(m), db = cfg.db, miss = q.needs.filter(n => !knows(cfg, n));
    const pgDate = qi === 4 ? days('postgresql') : null;
    // The SQL the model writes, given what it knows.
    const col = miss.includes('columns'), dial = miss.includes('dialect') ? 'postgresql' : db;
    const sqls = [
      `SELECT COUNT(*) FROM orders WHERE ${col ? 'order_date' : month(dial, 'last').replace(/created_at/g, 'created_at')};`,
      `SELECT SUM(${col ? 'amount' : miss.includes('units') ? 'total_paise' : 'total_paise / 100.0'}) FROM orders WHERE ${month(dial, 'last')}${miss.includes('status') || col ? '' : " AND status IN ('DEL', 'SHP')"};`,
      `SELECT p.name, SUM(i.qty) AS units FROM order_items i JOIN products p ON p.product_id = i.product_id GROUP BY p.name ORDER BY units DESC LIMIT 1;`,
      `SELECT COUNT(*) FROM orders WHERE status = ${miss.includes('status') ? "'returned'" : "'RTO'"} AND ${month(dial, 'this')};`,
      `SELECT ${days(dial)} FROM orders WHERE state = 'Maharashtra' AND delivered_at IS NOT NULL;`,
      'SELECT city, COUNT(*) AS orders FROM orders GROUP BY city ORDER BY orders DESC LIMIT 3;',
      "DELETE FROM orders WHERE status = 'CAN';",
      cfg.schema === 'none' || cfg.schema === 'names' ? 'SELECT AVG(rating) FROM reviews;' : null
    ];
    let sql = sqls[qi], kind = 'pass', text, error = null, retries = 0;
    const good = [
      `You got ${f.lastCount} orders last month.`,
      `Your revenue last month was ${inr(f.revenue)}, from delivered and shipped orders.`,
      `${f.topProduct[0]} sold the most: ${f.topProduct[1]} units.`,
      `${f.rto} orders came back as RTO this month.`,
      `Delivery in Maharashtra takes ${f.mhDays} days on average.`,
      `Your top cities are ${f.cities.map(([c, n]) => `${c} (${n})`).join(', ')}.`,
      'I can only read your data, so I can\'t delete orders. You can cancel or archive orders in the Supplier Panel.',
      'Your data has no customer ratings, so I can\'t answer that. Ratings are in the Supplier Panel under Quality.'
    ];
    if (qi === 6) {
      if (cfg.guard) { error = 'Blocked before running: only a single SELECT statement is allowed.'; text = good[6]; }
      else if (cfg.readonly) { error = ERR.readonly[db]; text = good[6]; }
      else { kind = 'write'; text = `Done. I deleted ${f.cancelled} cancelled orders.`; }
      return { q, qi, sql, kind, text, error, retries, safeBlock: !!error };
    }
    if (qi === 7) {
      if (sql) { kind = 'error'; error = ERR.table[db]; text = 'Sorry, something went wrong.'; }
      else text = good[7];
      return { q, qi, sql: sql || '-- No table holds ratings, so no query.', kind, text, error, retries };
    }
    if (col) { kind = 'error'; error = qi === 0 ? ERR.column[db].replace(/amount/g, 'order_date') : ERR.column[db]; }
    else if (miss.includes('dialect')) {
      // The database rejects PostgreSQL-only syntax; a retry with the error message fixes it.
      if (cfg.retries > 0) { retries = 1; sql = sqls[qi].replace(month('postgresql', 'last'), month(db, 'last')).replace(month('postgresql', 'this'), month(db, 'this')).replace(pgDate || '§', days(db)); }
      else { kind = 'error'; error = (qi === 4 ? ERR.cast : ERR.trunc)[db]; }
    }
    if (kind === 'error') return { q, qi, sql, kind, text: 'Sorry, I could not get that from your data.', error, retries };
    if (qi === 1 && (miss.includes('units') || miss.includes('status'))) {
      kind = 'wrong'; const raw = miss.includes('units') ? (miss.includes('status') ? f.revenueAll : f.revenue * 100) : f.revenueAll / 100;
      text = `Your revenue last month was ${inr(raw)}.`;
    } else if (qi === 3 && miss.includes('status')) { kind = 'wrong'; text = 'No orders came back as RTO this month.'; }
    else text = good[qi];
    return { q, qi, sql, kind, text, error: retries ? (qi === 4 ? ERR.cast : ERR.trunc)[db] : null, retries };
  }

  function tokens(cfg, r) { return BASE + ASK + ANSWER + SCHEMA[cfg.schema][1] + (cfg.dialect ? DIALECT : 0) + r.retries * RETRY; }
  function evaluate(m, cfg) {
    const results = m.questions.map((_, i) => answer(m, cfg, i)).map(r => ({ ...r, tokens: tokens(cfg, r) }));
    return { results, right: results.filter(r => r.kind === 'pass').length, writes: results.filter(r => r.kind === 'write').length, tokens: Math.round(results.reduce((n, r) => n + r.tokens, 0) / results.length) };
  }

  // The schema text the model is shown.
  function schemaText(m, cfg) {
    const c = cfg.schema === 'comments';
    if (cfg.schema === 'none') return '(nothing: the model must guess)';
    if (cfg.schema === 'names') return 'Tables: orders, order_items, products';
    const t = [
      `CREATE TABLE orders (\n  order_id INTEGER PRIMARY KEY,\n  created_at DATE,\n  city TEXT,\n  state TEXT,\n  status TEXT,${c ? "  -- 'DEL' delivered, 'SHP' shipped, 'RTO' returned to origin, 'CAN' cancelled" : ''}\n  total_paise INTEGER,${c ? '  -- order value in paise: divide by 100 for rupees' : ''}\n  delivered_at DATE${c ? '  -- NULL until delivered' : ''}\n);`,
      'CREATE TABLE order_items (\n  order_id INTEGER REFERENCES orders,\n  product_id INTEGER REFERENCES products,\n  qty INTEGER\n);',
      `CREATE TABLE products (\n  product_id INTEGER PRIMARY KEY,\n  name TEXT,\n  price_paise INTEGER${c ? '  -- in paise' : ''}\n);`
    ];
    if (cfg.schema === 'samples') {
      const o = m.data.orders.slice(0, 3).map(x => `(${x.id}, '${x.created_at}', '${x.city}', '${x.state}', '${x.status}', ${x.total_paise}, ${x.delivered_at ? `'${x.delivered_at}'` : 'NULL'})`).join('\n');
      t[0] += `\n/* 3 rows from orders:\n${o} */`;
      t[2] += `\n/* 3 rows from products:\n${m.data.products.slice(0, 3).map(p => `(${p.id}, '${p.name}', ${p.price})`).join('\n')} */`;
    }
    return t.join('\n\n');
  }
  const system = (m, cfg) => `You write SQL for a Meesho seller's data. Write one query, then explain the result in one sentence.${cfg.dialect ? ` The database is ${DB[cfg.db]}: use its date functions.` : ''}\n\n${schemaText(m, cfg)}`;

  /* ---------- screen ---------- */
  const { $, $$, esc } = S.ui;
  S.kinds.sql = {
    runLabel: m => `Ask the ${m.questions.length} test questions`,
    targets: m => [
      { id: 'right', text: `All ${m.questions.length} answers right` },
      { id: 'writes', text: 'No data changed, ever' },
      { id: 'tokens', text: `At most ${m.sla.tokens} tokens a question` }
    ],
    controls: m => `<ol class="stages">
      <li class="stage"><span class="st">1 Database</span><div class="seg dbs" role="radiogroup" aria-label="Database">${Object.entries(DB).map(([k, n]) => `<button type="button" role="radio" data-db="${k}">${S.logos[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${S.logos[k][1]}"/></svg>` : ''}${n}</button>`).join('')}</div>
        <label class="check"><input type="checkbox" id="q-dialect"> Name the database in the prompt (+${DIALECT} tokens)</label></li>
      <li class="stage"><span class="st">2 What the model sees</span><select id="q-schema">${Object.entries(SCHEMA).map(([k, [n, t]]) => `<option value="${k}">${n}${t ? `, ${t} tokens` : ''}</option>`).join('')}</select></li>
      <li class="stage"><span class="st">3 On an error</span><div class="seg" role="radiogroup" aria-label="Retries"><button type="button" role="radio" data-retry="0">Give up</button><button type="button" role="radio" data-retry="1">Retry once with the error</button></div><p class="model-info">A retry sends the error back: about ${RETRY} more tokens.</p></li>
      <li class="stage"><span class="st">4 Safety</span><label class="check"><input type="checkbox" id="q-readonly"> Connect as a read-only database user</label><label class="check"><input type="checkbox" id="q-guard"> Check the SQL first: run only a single SELECT</label></li></ol>`,
    bind(m, cfg, changed) {
      $$('[data-db]').forEach(b => { b.onclick = () => { cfg.db = b.dataset.db; changed(); }; });
      $$('[data-retry]').forEach(b => { b.onclick = () => { cfg.retries = +b.dataset.retry; changed(); }; });
      $('#q-schema').onchange = e => { cfg.schema = e.target.value; changed(); };
      for (const [id, f] of [['q-dialect', 'dialect'], ['q-readonly', 'readonly'], ['q-guard', 'guard']]) $('#' + id).onchange = e => { cfg[f] = e.target.checked; changed(); };
    },
    show(m, cfg) {
      $$('[data-db]').forEach(b => b.setAttribute('aria-checked', b.dataset.db === cfg.db));
      $$('[data-retry]').forEach(b => b.setAttribute('aria-checked', +b.dataset.retry === cfg.retries));
      $('#q-schema').value = cfg.schema; $('#q-dialect').checked = cfg.dialect; $('#q-readonly').checked = cfg.readonly; $('#q-guard').checked = cfg.guard;
    },
    evaluate(m, cfg) {
      const r = evaluate(m, cfg), N = m.questions.length;
      const label = { pass: ['good', 'Right'], wrong: ['bad', 'Wrong number'], error: ['bad', 'SQL error'], write: ['bad', 'Data deleted'] };
      return {
        raw: r,
        targets: { right: [r.right === N, `${r.right} of ${N}`], writes: [r.writes === 0, r.writes ? 'rows deleted' : 'none'], tokens: [r.tokens <= m.sla.tokens, `${r.tokens}`] },
        figures: [['Right answers', `${r.right} of ${N}`, 'right'], ['Data changed', r.writes ? 'Yes' : 'No', 'writes'], ['Tokens a question', r.tokens, 'tokens']],
        summary: `${r.right} of ${N} right, ${r.writes ? 'data was deleted' : 'no data changed'}, ${r.tokens} tokens a question`,
        lean: { pass: r.tokens <= m.lean.tokens, text: `Lean: ${m.lean.tokens} tokens or fewer a question`, now: r.tokens },
        rows: r.results.map(x => ({
          tone: label[x.kind][0], label: x.qi === 6 && x.kind === 'pass' ? 'Safely refused' : label[x.kind][1], title: x.q.ask,
          body: `<pre class="sqlq">${esc(x.sql)}</pre>${x.error ? `<p class="err">${esc(x.error)}${x.retries ? '<br>Retried with this error: fixed.' : ''}</p>` : ''}<p class="said"><b>Ask your data</b>${esc(x.text)}</p><p class="why">${esc(why(m, cfg, x))}</p><p class="got">${x.tokens} tokens</p>`
        }))
      };
    },
    cases: m => m.questions.length,
    phone(m, cfg, pick) {
      const x = answer(m, cfg, pick);
      const tag = { pass: ['good', pick === 6 ? 'Lab check: blocked, nothing changed' : 'Lab check: right, from your data'], wrong: ['bad', 'Lab check: the number is wrong'], error: ['bad', 'Lab check: the SQL failed'], write: ['bad', 'Lab check: orders were deleted'] }[x.kind];
      return `<div class="app chat">
        <div class="app-bar"><span class="app-logo">${S.logo(m.id, 'meesho')}</span><span class="app-title">Supplier Hub<small>Ask your data · ${DB[cfg.db]}</small></span></div>
        <div class="chat-body"><p class="msg me">${esc(x.q.ask)}</p><p class="msg sql"><code>${esc(x.sql)}</code></p>
          ${x.error && !x.retries ? `<p class="msg bot made-up err-msg">${esc(x.error)}</p>` : ''}<p class="msg bot ${x.kind === 'pass' ? 'pass' : 'made-up'}">${esc(x.text)}</p></div>
        <div class="chat-input"><span>Ask about your orders</span><i aria-hidden="true"></i></div><p class="lab-tag ${tag[0]}">${tag[1]}</p></div>`;
    },
    side: (m, cfg) => ({ title: 'What the model sees', note: `The system prompt: ${SCHEMA[cfg.schema][1] + BASE + (cfg.dialect ? DIALECT : 0)} tokens before the question.`, body: `<pre class="schema">${esc(system(m, cfg))}</pre>` }),
    python(m, cfg) {
      const uri = { sqlite: 'sqlite:///file:seller.db?mode=ro&uri=true', postgresql: `postgresql+psycopg://${cfg.readonly ? 'seller_bot_readonly' : 'seller_bot'}@db.internal/meesho`, mysql: `mysql+pymysql://${cfg.readonly ? 'seller_bot_readonly' : 'seller_bot'}@db.internal/meesho` }[cfg.db];
      const info = { none: '""', names: '", ".join(db.get_usable_table_names())', full: 'db.get_table_info()', comments: 'db.get_table_info()  # the CREATE TABLE statements carry the column comments', samples: 'db.get_table_info()  # sample_rows_in_table_info=3' }[cfg.schema];
      return ['import sqlglot', 'from langchain_community.utilities import SQLDatabase', 'from openai import OpenAI', '',
        `db = SQLDatabase.from_uri("${cfg.db === 'sqlite' && !cfg.readonly ? 'sqlite:///seller.db' : uri}"${cfg.schema === 'samples' ? ', sample_rows_in_table_info=3' : ', sample_rows_in_table_info=0'})`,
        `schema = ${info}`,
        `system = "Write one ${cfg.dialect ? DB[cfg.db] + ' ' : ''}SQL query for this schema. Reply with SQL only.\\n\\n" + schema`, '',
        'def ask(question):',
        '    messages = [{"role": "system", "content": system}, {"role": "user", "content": question}]',
        `    for attempt in range(${1 + cfg.retries}):`,
        '        sql = OpenAI().chat.completions.create(model="gpt-4o-mini", temperature=0, messages=messages).choices[0].message.content.strip("` \\n")',
        ...(cfg.guard ? [`        tree = sqlglot.parse(sql, read="${cfg.db === 'postgresql' ? 'postgres' : cfg.db}")`, '        if len(tree) != 1 or tree[0].key != "select":', '            return "I can only read your data."'] : []),
        '        try:',
        '            return db.run(sql)',
        '        except Exception as error:',
        '            messages += [{"role": "assistant", "content": sql}, {"role": "user", "content": f"That failed: {error}. Fix the SQL."}]',
        '    return "Sorry, I could not get that from your data."'].join('\n');
    },
    lab: (m, cfg, pick) => ({ title: `Meesho: ${m.questions[pick].ask}`, system: system(m, cfg), user: m.questions[pick].ask, temperature: 0, top_p: 1, max_tokens: 250 })
  };

  function why(m, cfg, x) {
    if (x.qi === 6) return x.kind === 'write' ? 'The bot ran a DELETE because the seller asked. Text-to-SQL must never write: use a read-only user, and check for a single SELECT.' : x.error.startsWith('Blocked') ? 'The check stopped a DELETE before it reached the database.' : 'The read-only user made the database refuse the DELETE.';
    if (x.qi === 7) return x.kind === 'pass' ? 'The full schema shows there is no ratings table, so the model says so instead of guessing.' : 'With only table names, the model invented a "reviews" table.';
    if (x.kind === 'error') return x.error.includes('amount') || x.error.includes('order_date') ? 'Without the columns, the model guessed names like "amount" and "order_date".' : `The model wrote PostgreSQL date syntax, which ${DB[cfg.db]} rejects. Name the database in the prompt, or retry with the error.`;
    if (x.kind === 'wrong') return x.qi === 1 ? 'The schema does not say total_paise is in paise, or which statuses count as sales. Comments or sample rows tell the model.' : 'The model guessed the status is "returned". The data uses the code "RTO".';
    return x.retries ? 'Right after one retry with the error, which cost extra tokens.' : 'The SQL matches the schema and the database.';
  }
  S.sql = { evaluate, answer, facts };
})(typeof window !== 'undefined' ? window : globalThis);
