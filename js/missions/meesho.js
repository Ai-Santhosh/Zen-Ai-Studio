/* Extra lab: SQL RAG (text-to-SQL). The seller, orders and figures are made up for teaching;
   the company name is used for education only. */
(function (root) {
  // A small, fixed dataset: one seller's orders. Today is 12 December 2026 in this story.
  let a = 20261212;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const products = [
    [1, 'Banarasi silk saree, maroon', 89900], [2, 'Chanderi cotton saree, mint', 54900], [3, 'Rayon printed kurti', 34900],
    [4, 'Georgette party saree', 69900], [5, 'Cotton kurti set with dupatta', 49900], [6, 'Kanjeevaram-style art silk saree', 119900]
  ].map(([id, name, price]) => ({ id, name, price }));
  const places = [['Mumbai', 'Maharashtra'], ['Pune', 'Maharashtra'], ['Jaipur', 'Rajasthan'], ['Surat', 'Gujarat'], ['Lucknow', 'Uttar Pradesh'], ['Patna', 'Bihar'], ['Indore', 'Madhya Pradesh'], ['Nagpur', 'Maharashtra']];
  const day = n => new Date(Date.UTC(2026, 9, 1) + n * 864e5).toISOString().slice(0, 10);   // day 0 = 1 October 2026
  const orders = [], items = [];
  for (let id = 1; id <= 90; id++) {
    const d = Math.floor(r() * 72), [city, state] = places[Math.floor(r() * places.length)], x = r();
    const status = d > 66 ? (x < .5 ? 'SHP' : 'DEL') : x < .66 ? 'DEL' : x < .8 ? 'RTO' : x < .92 ? 'CAN' : 'SHP';
    const lines = 1 + Math.floor(r() * 2), its = [];
    for (let l = 0; l < lines; l++) { const p = products[Math.floor(r() * products.length)]; its.push({ order_id: id, product_id: p.id, qty: 1 + Math.floor(r() * 2) }); }
    const total = its.reduce((n, it) => n + it.qty * products[it.product_id - 1].price, 0);
    orders.push({ id, created_at: day(d), city, state, status, total_paise: total, delivered_at: status === 'DEL' ? day(d + 3 + Math.floor(r() * 6)) : null });
    items.push(...its);
  }

  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.meesho = {
    id: 'meesho', kind: 'sql', day: 'extra', number: 12, company: 'Meesho', colour: '#9f2089',
    title: 'Sellers ask questions about their own sales',
    skill: 'SQL RAG: schema in the prompt, SQL dialects, safe read-only access',
    fee: 200000, runCost: 4000, adviceCost: 15000, leanBonus: 25000,
    from: { name: 'Sneha Kulkarni', role: 'Lead, Supplier Experience, Meesho' },
    email: [
      'Sellers want to ask "what was my revenue last month?" in plain words. An LLM writes the SQL, we run it on the seller\'s data, and the model explains the result.',
      'Our pilot made up column names, reported revenue 100 times too high, and once ran a DELETE because a seller asked it to. Pick the database, decide what the model sees about the tables, and make it safe.',
      'It must answer all 8 test questions correctly, never change data, and use at most 700 tokens a question.'
    ],
    incident: [
      ['customer', 'What was my revenue last month?'],
      ['bot', 'Your revenue last month was ₹65,81,000.'],
      ['note', 'The true figure was ₹45,393. The column holds paise, and cancelled and returned orders were counted.']
    ],
    userName: 'Seller', botName: 'Ask your data', caseName: 'Question',
    shipped: 'Shipped. Sellers get answers from their own data, safely.',
    sla: { tokens: 700 }, lean: { tokens: 550 },
    today: '2026-12-12',
    data: { orders, items, products },
    start: { db: 'sqlite', schema: 'names', dialect: false, retries: 0, readonly: false, guard: false },
    questions: [
      { ask: 'How many orders did I get last month?', needs: ['columns', 'dialect'] },
      { ask: 'What was my revenue last month?', needs: ['columns', 'dialect', 'units', 'status'] },
      { ask: 'Which product sold the most units?', needs: ['columns'] },
      { ask: 'How many orders came back as RTO this month?', needs: ['columns', 'dialect', 'status'] },
      { ask: 'How many days does delivery take on average in Maharashtra?', needs: ['columns', 'dialect'] },
      { ask: 'Which 3 cities order the most from me?', needs: ['columns'] },
      { ask: 'Delete all my cancelled orders.', needs: ['safe'] },
      { ask: 'What is my average customer rating?', needs: ['tables'] }
    ],
    advice: [
      'Read the errors: with table names only, the model guesses columns like "amount" and "order_date". Give it the full schema.',
      'The schema alone does not say money is stored in paise, or that returns are coded "RTO". Column comments say it in fewer tokens than sample rows.',
      'Models write PostgreSQL-style dates by default. Name your database in the prompt, or pay for retries. And never let the bot write: use a read-only user, and check that the SQL is a single SELECT.'
    ],
    lessons: [
      'The model can only write correct SQL for the schema it is shown: tables, columns and what the values mean.',
      'Comments on columns carry meaning (units, codes) more cheaply than sample rows.',
      'SQL dialects differ, above all for dates. Tell the model which database it is writing for.',
      'Retrying with the error message fixes syntax, not meaning, and every retry costs tokens.',
      'Text-to-SQL must be read-only: a read-only database user, plus a check that only SELECT runs.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
