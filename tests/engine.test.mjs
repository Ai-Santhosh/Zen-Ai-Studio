// Checks the RAG mission: chunking, search and the learning curve. Run: node tests/engine.test.mjs
import '../js/engine.js'; import '../js/missions/acko.js';
const { engine, missions } = globalThis.STUDIO, m = missions.acko;
let n = 0, bad = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const ev = c => engine.evaluate(m, { ...m.start, ...c });

// Chunks cover the whole document, in order, and respect the size.
for (const splitter of ['fixed', 'recursive']) for (const size of [100, 250, 500, 1000]) for (const overlap of [0, 50, 200]) {
  const cs = engine.chunk(m.doc, splitter, size, overlap);
  check(`${splitter} ${size}/${overlap}: within size`, cs.every(c => c.text.length <= size), cs.map(c => c.text.length));
  check(`${splitter} ${size}/${overlap}: covers start and end`, cs[0].start <= 0 + 0 && cs.at(-1).end >= m.doc.trimEnd().length);
  check(`${splitter} ${size}/${overlap}: no gaps`, cs.every((c, i) => !i || c.start <= cs[i - 1].end + 2), JSON.stringify(cs.map(c => [c.start, c.end])));
}
// Recursive never cuts a sentence that fits in a chunk.
const sentences = m.doc.match(/[^.\n]+\./g).map(s => s.trim());
for (const size of [200, 300, 500]) {
  const cs = engine.chunk(m.doc, 'recursive', size, 0);
  check(`recursive ${size}: sentences whole`, sentences.filter(s => s.length <= size).every(s => cs.some(c => c.text.includes(s))));
}
// Every fact the tests need is really in the policy.
for (const q of m.questions) for (const f of q.facts) check(`fact in policy: ${f.slice(0, 30)}`, m.doc.includes(f));

// The learning curve: each fix helps, and only the full fix ships.
const ships = r => r.correct === 8 && r.madeUp === 0 && r.tokens <= m.sla.tokens;
const start = ev({});
check('start: every answer made up', start.correct === 0 && start.madeUp === 8, JSON.stringify(start.correct));
const ctx = ev({ prompt: 1 });
check('using the policy helps but still makes things up', ctx.correct > 0 && ctx.madeUp > 0 && !ships(ctx));
check('fixed 250 cuts facts', ctx.cutFacts > 0);
const big = ev({ prompt: 2, splitter: 'recursive', size: 500, k: 3 });
check('big chunks: right but over budget', big.correct === 8 && big.madeUp === 0 && big.tokens > m.sla.tokens, big.tokens);
const k1 = ev({ prompt: 2, splitter: 'recursive', size: 300, k: 1 });
check('k = 1 misses the two-section questions, safely', k1.correct < 8 && k1.madeUp === 0);
const good = ev({ prompt: 2, splitter: 'recursive', size: 300, k: 2 });
check('recursive 300, k 2, grounded prompt ships', ships(good), JSON.stringify([good.correct, good.madeUp, good.tokens]));
check('no ungrounded prompt ever ships', [0, 1].every(p => ['fixed', 'recursive'].every(s => [200, 400, 600, 1000].every(size => [1, 3, 6].every(k => !ships(ev({ prompt: p, splitter: s, size, k })))))));
check('the dog question passes only with the "I don\'t know" prompt', ev({ prompt: 2 }).results[7].kind === 'pass' && ev({ prompt: 1 }).results[7].kind === 'made-up');
check('generated Python matches the settings', engine.python(m, { ...m.start, prompt: 2, splitter: 'recursive', size: 300, overlap: 50, k: 2 }).includes('RecursiveCharacterTextSplitter(chunk_size=300, chunk_overlap=50)'));

console.log(`${n - bad} of ${n} checks passed`);
process.exit(bad ? 1 : 0);
