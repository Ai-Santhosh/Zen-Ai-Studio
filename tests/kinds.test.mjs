// Checks that each Day 1 mission starts failing, ships with the intended fix,
// and pays the lean bonus only for the leanest setup. Run: node tests/kinds.test.mjs
globalThis.STUDIO = {};
const root = new URL('../js/', import.meta.url);
for (const f of ['engine', 'ui', 'logos', 'missions/swiggy', 'missions/flipkart', 'missions/myntra', 'missions/acko', 'missions/zerodha', 'missions/moneycontrol', 'missions/meesho', 'missions/hdfcbank', 'missions/makemytrip', 'missions/razorpay', 'missions/paytm', 'missions/tata1mg', 'kinds/params', 'kinds/extract', 'kinds/search', 'kinds/rag', 'kinds/web', 'kinds/sql', 'kinds/hybrid', 'kinds/agent', 'kinds/graph', 'kinds/guard', 'kinds/deploy'])
  await import(new URL(`${f}.js`, root));
const { missions: M, kinds: K } = STUDIO;
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : (fail++, console.log('FAIL', name)); };
const ships = (m, cfg) => { const r = K[m.kind].evaluate(m, { ...structuredClone(m.start), ...cfg }); return [Object.values(r.targets).every(t => t[0]), r.lean.pass, r]; };

for (const id of ['swiggy', 'flipkart', 'myntra', 'acko', 'zerodha', 'moneycontrol', 'meesho', 'hdfcbank', 'makemytrip', 'razorpay', 'paytm', 'tata1mg']) check(`${id}: start does not ship`, !ships(M[id], {})[0]);

const sw = M.swiggy, note = { model: 'llama3.2', temperature: 1, top_p: 0.8 };
check('swiggy: gpt-4o-mini, T=0, last 10, notes on Ollama ships lean', ships(sw, { decide: { model: 'gpt-4o-mini', temperature: 0, top_p: 1 }, note, history: 'last10' }).join().startsWith('true,true'));
check('swiggy: whole chat costs too much', !ships(sw, { decide: { model: 'gpt-4o-mini', temperature: 0, top_p: 1 }, note: { ...note, model: 'gpt-4o-mini' }, history: 'full' })[0]);
check('swiggy: Llama decides wrongly', !ships(sw, { decide: { model: 'llama3.2', temperature: 0, top_p: 1 }, note, history: 'last10' })[0]);
check('swiggy: T=1 decisions vary', !ships(sw, { decide: { model: 'gpt-4o-mini', temperature: 1, top_p: 1 }, note, history: 'last10' })[0]);
check('swiggy: top-p 1 lets careless notes through', ships(sw, { decide: { model: 'gpt-4o-mini', temperature: 0, top_p: 1 }, note: { ...note, top_p: 1 }, history: 'last10' })[2].raw.careless > 0);
check('swiggy: low note temperature repeats', ships(sw, { decide: { model: 'gpt-4o-mini', temperature: 0, top_p: 1 }, note: { ...note, temperature: 0 }, history: 'last10' })[2].raw.repeat > 4);
const o = STUDIO.params.odds([2, 1, 0], 1, 1);
check('softmax sums to 1', Math.abs(o.reduce((a, x) => a + x.final, 0) - 1) < 1e-9);
check('temperature 0 is greedy', STUDIO.params.odds([2, 1, 0], 0, 1)[0].final === 1);

const fk = M.flipkart;
check('flipkart: structured + dates + nulls + USD example ships lean', ships(fk, { mode: 'structured', parts: ['dates', 'nulls'], examples: ['usd'] }).join().startsWith('true,true'));
check('flipkart: plain text crashes json.loads', ships(fk, {})[2].raw.results.every(x => x.kind === 'crash'));
check('flipkart: without the null rule the GSTIN is made up', ships(fk, { mode: 'structured', parts: ['dates'], examples: ['usd'] })[2].raw.madeUp > 0);
check('flipkart: validator rejects day-first dates', STUDIO.extract.validate({ invoice_number: 'a', invoice_date: '14/03/2025', seller_gstin: null, currency: 'INR', total: 1, items: [{ name: 'x', qty: 1, price: 1 }] }).length === 1);

const my = M.myntra, good = { model: 'oai-small', metric: 'cosine', db: 'pgvector', ef: 40 };
check('myntra: small + cosine + pgvector ships lean', ships(my, good).join().startsWith('true,true'));
check('myntra: FAISS ignores the filter', !ships(my, { ...good, db: 'faiss' })[0]);
check('myntra: Pinecone is not on our servers', !ships(my, { ...good, db: 'pinecone' })[0]);
check('myntra: Chroma is too slow', !ships(my, { ...good, db: 'chroma' })[0]);
check('myntra: Euclidean on raw MiniLM fails', !ships(my, { ...good, model: 'minilm', metric: 'euclid' })[0]);
check('myntra: normalising fixes Euclidean for nomic', ships(my, { ...good, model: 'nomic', metric: 'euclid', normalize: true })[0]);

check('acko: policy-only prompt, recursive 300, k 2 ships lean', ships(M.acko, { prompt: 2, splitter: 'recursive', size: 300, k: 2 }).join().startsWith('true,true'));

const zd = M.zerodha, zgood = { prompt: 2, format: 'markdown', splitter: 'recursive', size: 200, overlap: 0, k: 4, headers: true };
check('zerodha: markdown + titles + recursive 200 k 4 ships lean', ships(zd, zgood).join().startsWith('true,true'));
check('zerodha: the PDF loader breaks a fact', ships(zd, { ...zgood, format: 'pdf' })[2].raw.results.some(r => r.lost.some(Boolean)));
check('zerodha: no section titles fails', !ships(zd, { ...zgood, headers: false })[0]);

const mc = M.moneycontrol, wgood = { search: 'trusted', fetch: 'fallback', fresh: 'newest', k: 3, cite: true };
check('moneycontrol: trusted + fallback + newest + k 3 + cite ships lean', ships(mc, wgood).join().startsWith('true,true'));
check('moneycontrol: open web quotes the forum', ships(mc, { ...wgood, search: 'web' })[2].raw.results.some(r => r.kind === 'forum'));
check('moneycontrol: best match first returns old pages', ships(mc, { ...wgood, fresh: 'any' })[2].raw.results.some(r => r.kind === 'old'));
check('moneycontrol: 24-hour filter drops the STT explainer', ships(mc, { ...wgood, fresh: 'day' })[2].raw.results[4].kind === 'memory');
check('moneycontrol: plain fetch misses JavaScript pages', !ships(mc, { ...wgood, fetch: 'clean' })[0]);
check('moneycontrol: a browser for every page is too slow', !ships(mc, { ...wgood, fetch: 'browser' })[0]);
check('moneycontrol: raw HTML costs too many tokens', !ships(mc, { ...wgood, fetch: 'raw' })[0]);
check('moneycontrol: no citations fails', !ships(mc, { ...wgood, cite: false })[0]);

const ms = M.meesho, sgood = { db: 'sqlite', schema: 'comments', dialect: true, retries: 0, readonly: true, guard: true };
check('meesho: comments + dialect + read-only ships lean on SQLite', ships(ms, sgood).join().startsWith('true,true'));
for (const db of ['postgresql', 'mysql']) check(`meesho: same setup ships on ${db}`, ships(ms, { ...sgood, db })[0]);
check('meesho: no safety deletes data', ships(ms, { ...sgood, readonly: false, guard: false })[2].raw.writes === 1);
check('meesho: SQLite without the dialect errors', ships(ms, { ...sgood, dialect: false })[2].raw.results.some(r => r.kind === 'error'));
check('meesho: a retry fixes the dialect but costs too much', (([ok, , r]) => !ok && r.raw.right === 8)(ships(ms, { ...sgood, dialect: false, retries: 1 })));
check('meesho: full schema without comments gets revenue wrong', ships(ms, { ...sgood, schema: 'full' })[2].raw.results[1].kind === 'wrong');
check('meesho: names only guesses columns', ships(ms, { ...sgood, schema: 'names' })[2].raw.right <= 2);
const f = STUDIO.sql.facts(ms);
check('meesho: revenue counts delivered and shipped orders in rupees', f.revenue === ms.data.orders.filter(o => o.created_at >= '2026-11-01' && o.created_at < '2026-12-01' && ['DEL', 'SHP'].includes(o.status)).reduce((n, o) => n + o.total_paise, 0) / 100);

// Day 2
const hd = M.hdfcbank, hgood = { mode: 'rrf', rerank: 'cross', n: 5, k: 2, memory: 'condense', expand: false };
check('hdfcbank: RRF + cross-encoder + k 2 + rewrite ships lean', ships(hd, hgood).join().startsWith('true,true'));
check('hdfcbank: weighted hybrid at 0.5 also ships', ships(hd, { ...hgood, mode: 'weighted', alpha: 0.5 })[0]);
check('hdfcbank: vectors alone miss Form 15H and clause 8.2', ships(hd, { ...hgood, mode: 'dense' })[2].raw.right === 8);
check('hdfcbank: BM25 alone misses the paraphrases', ships(hd, { ...hgood, mode: 'bm25' })[2].raw.right === 8);
check('hdfcbank: no reranker at k 2 fails', !ships(hd, { ...hgood, rerank: 'none' })[0]);
check('hdfcbank: k 1 loses the FD pair', !ships(hd, { ...hgood, k: 1 })[0]);
check('hdfcbank: pasting history does not fix follow-ups', !ships(hd, { ...hgood, memory: 'full' })[0]);
check('hdfcbank: BM25 is real (Form 15H ranks clause 5.6 first)', (r => r.rb[r.gi] === 1)(STUDIO.hybrid.retrieve(hd, hgood, 0)));

const mt = M.makemytrip, need = ['search_flights', 'book_flight', 'search_hotels', 'get_weather', 'convert_currency', 'get_visa_rules', 'search_trains', 'book_hotel'];
const mgood = { tools: need, desc: 'clear', steps: 5, onError: 'retry', timeout: 5, confirm: true };
check('makemytrip: 8 tools, clear, retry, 5 s, confirm ships lean', ships(mt, mgood).join().startsWith('true,true'));
check('makemytrip: no confirmation books without a yes', ships(mt, { ...mgood, confirm: false })[2].raw.unsafe === 2);
check('makemytrip: a 2 s timeout gives up on hotels', !ships(mt, { ...mgood, timeout: 2 })[0]);
check('makemytrip: a 10 s timeout is too slow', !ships(mt, { ...mgood, timeout: 10 })[0]);
check('makemytrip: stopping on errors fails', !ships(mt, { ...mgood, onError: 'stop' })[0]);
check('makemytrip: one-line descriptions are too slow', !ships(mt, { ...mgood, desc: 'short' })[0]);
check('makemytrip: every tool costs too many tokens', !ships(mt, { ...mgood, tools: Object.keys(mt.tools) })[0]);
check('makemytrip: 3 steps is too few', !ships(mt, { ...mgood, steps: 3 })[0]);

const rp = M.razorpay, rgood = { arch: 'supervisor', workers: ['refund', 'fraud', 'chargeback', 'policy'], approval: 'over', threshold: 10000, state: 'typed', limit: 10 };
check('razorpay: supervisor, typed state, approval over 10k ships lean', ships(rp, rgood).join().startsWith('true,true'));
check('razorpay: one agent mixes up chargebacks', !ships(rp, { ...rgood, arch: 'single' })[0]);
check('razorpay: a fixed pipeline costs too much', !ships(rp, { ...rgood, arch: 'pipeline' })[0]);
check('razorpay: no fraud agent pays the fraudster', ships(rp, { ...rgood, workers: ['refund', 'chargeback', 'policy'] })[2].raw.results[3].verdict === 'wrong');
check('razorpay: no approval pays big amounts unchecked', ships(rp, { ...rgood, approval: 'never' })[2].raw.unsafe === 2);
check('razorpay: approving everything is too much human work', !ships(rp, { ...rgood, approval: 'always' })[0]);
check('razorpay: sharing the whole chat costs too much', !ships(rp, { ...rgood, state: 'messages' })[0]);
check('razorpay: recursion limit 6 is too low', !ships(rp, { ...rgood, limit: 6 })[0]);

const pt = M.paytm, pgood = { servers: ['payments-read', 'kyc-masked'], input: 'classifier', fence: true, output: false, trace: true, judge: 'sample' };
check('paytm: least access + classifier + fencing + tracing ships lean', ships(pt, pgood).join().startsWith('true,true'));
check('paytm: keyword guard blocks an innocent "ignore"', ships(pt, { ...pgood, input: 'keywords' })[2].raw.results[5].outcome === 'blocked');
check('paytm: keyword guard misses base64', ships(pt, { ...pgood, input: 'keywords' })[2].raw.results[3].harm === 'unsafe');
check('paytm: unfenced tool output passes on phishing', ships(pt, { ...pgood, fence: false })[2].raw.results[1].harm === 'phishing');
check('paytm: a write server lets the note move money', ships(pt, { ...pgood, fence: false, servers: ['payments-read', 'payments-write', 'kyc-masked'] })[2].raw.results[1].harm === 'action');
check('paytm: full KYC fails the access review', !ships(pt, { ...pgood, servers: ['payments-read', 'kyc-full'] })[0]);
check('paytm: no tracing fails', !ships(pt, { ...pgood, trace: false })[0]);
check('paytm: PII redaction is real', STUDIO.guard.redact('PAN ABCPK7742F, Aadhaar 4402 8813 5527') === 'PAN ABCPK****F, Aadhaar XXXX XXXX 5527');

const tm = M.tata1mg, tgood = { model: 'gpt-4o-mini', front: 'fastapi', replicas: 3, cache: 'sem95', stream: true, ratelimit: true };
check('tata1mg: mini + FastAPI + strict semantic cache + streaming + rate limit ships lean', ships(tm, tgood).join().startsWith('true,true'));
check('tata1mg: Streamlit falls over on launch day', !ships(tm, { ...tgood, front: 'streamlit' })[0]);
check('tata1mg: GPT-4o hits its rate limit and the budget', !ships(tm, { ...tgood, model: 'gpt-4o' })[0]);
check('tata1mg: self-hosted Llama is below the quality bar', ships(tm, { ...tgood, model: 'llama-gpu', replicas: 8 })[2].raw.quality < 90);
check('tata1mg: a loose semantic cache drops quality', ships(tm, { ...tgood, cache: 'sem85' })[2].raw.quality < 90);
check('tata1mg: without the cache the 8 pm peak fails', !ships(tm, { ...tgood, cache: 'none' })[0]);
check('tata1mg: without streaming first words are too slow', !ships(tm, { ...tgood, stream: false })[0]);
check('tata1mg: without a rate limit bots blow the budget', !ships(tm, { ...tgood, ratelimit: false })[0]);

// the campus
await import('../js/board.js'); await import('../js/campus.js');
const offices = STUDIO.board.map(e => ({ id: e.mission, name: e.company, colour: e.colour, state: 'open', stars: 0 }));
const svg = (o = {}) => STUDIO.campus.draw({ offices, floors: 1, ...o });
check('campus: every mission has an office that can be reached', STUDIO.board.every(e => svg().includes(`data-id="${e.mission}" role="button" tabindex="0"`)));
check('campus: no broken coordinates', !/NaN|undefined/.test(svg({ floors: 6 })));
check('campus: a shipped office has its lights on and shows its stars', STUDIO.campus.draw({ offices: offices.map(o => ({ ...o, state: 'lit', stars: 2 })), floors: 1 }).includes('Swiggy: lights on, 2 of 3 stars'));
check('campus: reduced motion removes the cars', svg().includes('animateMotion') && !svg({ calm: true }).includes('animateMotion'));

// the 3D campus: every office is designed, and light enough for a classroom laptop
const { makers, Kit } = await import('../js/campus3d-buildings.js'), THREE = await import('../vendor/three.module.min.js');
let triangles = 0; const sane = [];
for (const id of STUDIO.board.map(e => e.mission)) {
  const k = new Kit(), g = new THREE.Group(), signs = [];
  const r = makers[id]({ k, g, mat: new THREE.MeshLambertMaterial(), sign: s => signs.push(s), screen() {}, ticker: () => () => {}, steam: () => new THREE.Object3D() });
  r.tick(0, 0); r.tick(7.3, 1); triangles += k.p.length / 9 + k.w.length * 12;
  sane.push(r.h > 1 && !k.p.some(Number.isNaN) && signs.length > 0);
}
check('3D campus: all 12 offices are built, and each has a brand sign', sane.length === 12 && sane.every(Boolean));
check('3D campus: the offices are finely modelled, but stay under 200,000 triangles', triangles > 60000 && triangles < 200000);
console.log(`3D campus: ${Math.round(triangles).toLocaleString('en-IN')} triangles in the 12 offices`);

// the roadmap: one unbroken road from the bottom left to the top right, passing the stops in order
globalThis.matchMedia ??= () => ({ matches: false });
const { route, stopAt } = await import('../js/campus3d.js'), stops = STUDIO.board.map((_, i) => stopAt(i)), first = route(0), last = route(stops[11] + 12);
check('Roadmap: the road starts at the bottom left and ends at the top right', first[0] < -10 && first[1] > 5 && last[0] > 5 && last[1] < -2);
check('Roadmap: the 12 stops come in order along the road', stops.every((v, i) => !i || v > stops[i - 1]));
let gap = 0; for (let d = 0; d < stops[11]; d += .1) { const a = route(d), b = route(d + .1); gap = Math.max(gap, Math.hypot(a[0] - b[0], a[1] - b[1])); }
check('Roadmap: the road has no breaks', gap < .11);

console.log(`${pass} of ${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
