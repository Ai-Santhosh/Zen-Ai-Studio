/* Accounts, saving and the teacher list, run against a throwaway database: node tests/accounts.test.mjs */
import { local } from '../lib/d1-local.mjs'; import { MISSIONS, clean } from '../lib/store.js';
import '../js/board.js'; import '../js/account.js';
import * as signup from '../functions/api/signup.js'; import * as signin from '../functions/api/signin.js'; import * as signout from '../functions/api/signout.js'; import * as progress from '../functions/api/progress.js'; import * as teacher from '../functions/api/teacher.js';
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('FAILED', t); } };
const TK = 'a-long-teacher-key', env = { DB: local(), TEACHER_KEY: TK }, { stretch, join } = STUDIO.accountTools;
const go = async (mod, method, body, { cookie = '', auth = '', q = '', type = 'application/json', e = env, base = 'https://x.test' } = {}) => {
  const r = await mod[`onRequest${method}`]({ env: e, request: new Request(`${base}/api/x${q}`, { method: method.toUpperCase(), headers: { ...(cookie && { cookie }), ...(auth && { authorization: `Bearer ${encodeURIComponent(auth)}` }), ...(body && { 'content-type': type }) }, body: body ? JSON.stringify(body) : undefined }) });
  return { status: r.status, set: r.headers.get('set-cookie') || '', ...(await r.json()) };
};
const A = 'a'.repeat(64), B = 'b'.repeat(64), jar = r => r.set.split(';')[0];

ok(JSON.stringify([...MISSIONS].sort()) === JSON.stringify(STUDIO.board.map(e => e.mission).sort()), 'the server knows the same missions as the board');
const k1 = await stretch('asha', 'correct horse'); ok(/^[a-f0-9]{64}$/.test(k1) && k1 !== await stretch('ravi', 'correct horse'), 'the same password gives each student a different key');

let r = await go(signup, 'Post', { name: 'Asha', username: 'Asha', key: A }); const asha = jar(r);
ok(r.status === 200 && r.user.username === 'asha', 'sign up'); ok(/HttpOnly/.test(r.set) && /Secure/.test(r.set) && /SameSite=Strict/.test(r.set), 'safe cookie');
ok((await go(signup, 'Post', { name: 'Other', username: 'asha', key: B })).status === 409, 'a username is used once');
for (const [b, t] of [[{ name: 'x', username: 'good', key: A }, 'short name'], [{ name: 'Good', username: 'a b', key: A }, 'bad username'], [{ name: 'Good', username: 'good', key: 'x' }, 'bad key']]) ok((await go(signup, 'Post', b)).status === 400, t);
ok((await go(signup, 'Post', { name: 'Good', username: 'good', key: A }, { type: 'text/plain' })).status === 400, 'only JSON is read');
r = await go(signup, 'Post', { name: '<img src=x>Ravi', username: 'ravi', key: B }); const ravi = jar(r); ok(!/[<>]/.test(r.user.name), 'no tags in names');
ok((await go(progress, 'Get')).user === null, 'a visitor is nobody'); ok((await go(progress, 'Get', null, { cookie: asha })).user.name === 'Asha', 'the cookie says who');
ok((await go(progress, 'Get', null, { cookie: 'zen_session=' + 'f'.repeat(64) })).user === null, 'a made-up cookie is nobody');

const cfg = STUDIO.board && { a: 1 }, p1 = { balance: 9e9, done: { swiggy: { stars: 2, pay: 150000, runs: 3 }, fake: { stars: 3, pay: 5 } }, work: { acko: { cfg, runs: 9, spent: 100 } } };
ok((await go(progress, 'Post', { username: 'asha', progress: p1 }, { cookie: asha })).ok, 'save');
r = await go(progress, 'Get', null, { cookie: asha }); ok(r.progress.balance === 150000 && !r.progress.done.fake, 'the server works the balance out and drops unknown missions');
await go(progress, 'Post', { username: 'asha', progress: { done: { swiggy: { stars: 3, pay: 1 }, flipkart: { stars: 1, pay: 7 } }, work: {} } }, { cookie: asha });
r = await go(progress, 'Get', null, { cookie: asha }); ok(r.progress.done.swiggy.stars === 3 && r.progress.done.swiggy.pay === 150000, 'best stars and first payment stay'); ok(Object.keys(r.progress.done).length === 2, 'both missions are kept');
await go(progress, 'Post', { username: 'asha', progress: { done: {}, work: {} } }, { cookie: asha }); ok(Object.keys((await go(progress, 'Get', null, { cookie: asha })).progress.done).length === 2, 'an old tab cannot wipe what is shipped');
ok((await go(progress, 'Post', { username: 'asha', progress: p1 }, { cookie: ravi })).status === 401, 'one student cannot save as another'); ok((await go(progress, 'Post', { username: 'asha', progress: p1 })).status === 401, 'a visitor cannot save');
ok((await go(progress, 'Post', { username: 'asha', progress: { x: 'y'.repeat(70000) } }, { cookie: asha })).status === 400, 'too much data is refused');
ok(clean({ done: { swiggy: 'x' }, work: { swiggy: { cfg: 'x' } } }).balance === 0 && !clean(null).done.swiggy, 'odd data is ignored');

ok((await go(signin, 'Post', { username: 'asha', key: B })).status === 401, 'wrong password'); ok((await go(signin, 'Post', { username: 'nobody', key: A })).error === (await go(signin, 'Post', { username: 'asha', key: B })).error, 'it does not say which part was wrong');
r = await go(signin, 'Post', { username: 'ASHA', key: A }); ok(r.status === 200 && r.progress.done.swiggy, 'sign in brings the progress back');
await go(signout, 'Post', {}, { cookie: jar(r) }); ok((await go(progress, 'Get', null, { cookie: jar(r) })).user === null, 'signed out'); ok((await go(progress, 'Get', null, { cookie: asha })).user, 'the other computer stays signed in');
for (let i = 0; i < 10; i++) await go(signin, 'Post', { username: 'ravi', key: A }); ok((await go(signin, 'Post', { username: 'ravi', key: B })).status === 429, 'ten wrong tries pause the username');

ok((await go(teacher, 'Get')).status === 401 && (await go(teacher, 'Get', null, { auth: 'wrong' })).status === 401, 'the dashboard needs the key'); ok((await go(teacher, 'Get', null, { cookie: asha })).status === 401, 'a student cannot open it');
ok((await go(teacher, 'Get', null, { auth: 'short', e: { ...env, TEACHER_KEY: 'short' } })).status === 503, 'a short teacher key is refused'); ok((await go(progress, 'Get', null, { e: {} })).status === 503, 'no database is said plainly');
r = await go(teacher, 'Get', null, { auth: TK }); ok(r.students.length === 2 && !JSON.stringify(r).match(/salt|hash|cfg/), 'the class list, without passwords or settings');
ok((await go(teacher, 'Post', { username: 'ravi', key: A }, { auth: TK })).ok && (await go(progress, 'Get', null, { cookie: ravi })).user === null, 'a reset signs them out'); ok((await go(signin, 'Post', { username: 'ravi', key: A })).status === 200, 'the new password works at once');
ok((await go(teacher, 'Post', { username: 'asha', key: B })).status === 401 && (await go(teacher, 'Delete', null, { q: '?username=asha' })).status === 401, 'reset and remove need the key');
await go(teacher, 'Delete', null, { auth: TK, q: '?username=asha' }); ok((await go(progress, 'Get', null, { cookie: asha })).user === null && (await go(teacher, 'Get', null, { auth: TK })).students.length === 1, 'removed for good');

// what is open: one by one, Day 2 at 9:00 am in India the next day, and what the mentor opens
{
  const { gates, board } = STUDIO, D1 = board.filter(e => e.day === 1).map(e => e.mission), D2 = board.filter(e => e.day === 2).map(e => e.mission), IST = t => Date.parse(`${t}+05:30`), real = Date.now;
  ok(D1.length === 6 && D2.length === 6 && [...D1, ...D2].sort().join() === [...MISSIONS].sort().join(), '6 companies on each day');
  ok(gates.day2At(IST('2026-12-16T10:00')) === IST('2026-12-17T09:00') && gates.day2At(IST('2026-12-16T00:05')) === IST('2026-12-17T09:00') && gates.day2At(IST('2026-12-16T23:55')) === IST('2026-12-17T09:00') && gates.day2At(0) === 0, '9 am the next day, at any hour');
  let now = IST('2026-12-16T10:00'); Date.now = () => now;
  const s = await go(signup, 'Post', { name: 'Gita', username: 'gita', key: A }), g = jar(s), d = { stars: 3, pay: 100, runs: 1 }, all = ids => Object.fromEntries(ids.map(i => [i, d]));
  const send = async (done, work = {}) => { const r = await go(progress, 'Post', { username: 'gita', progress: { done, work } }, { cookie: g }), x = await go(progress, 'Get', null, { cookie: g }); return { pass: r.pass, done: Object.keys(x.progress.done), work: Object.keys(x.progress.work) }; };
  const put = (username, level, auth = TK) => go(teacher, 'Put', { username, level }, { auth });
  ok(s.pass.level === 0 && s.pass.day2At === 0, 'a new student starts with the rules');
  let x = await send({}, { swiggy: { cfg: {}, runs: 0 } }); ok(x.pass.day2At === 0, 'only looking does not start the clock');
  x = await send({}, { swiggy: { cfg: {}, runs: 1 }, flipkart: { cfg: {}, runs: 3 } }); ok(x.pass.day2At === IST('2026-12-17T09:00') && x.work.join() === 'swiggy', 'the first test run starts Day 1, and a locked company is not saved');
  ok(!(await send(all(['flipkart']))).done.length, 'cannot skip a company'); ok((await send(all(['swiggy', 'myntra']))).done.join() === 'swiggy', 'only the next one counts');
  ok((await send(all([...D1, ...D2]))).done.length === 6, 'finishing Day 1 does not open Day 2 the same day');
  now = IST('2026-12-17T08:59:59'); ok((await send(all([D2[0]]))).done.length === 6, 'still closed at 8:59:59');
  now = IST('2026-12-17T09:00'); ok((await send(all([D2[0]]))).done.length === 7, 'open at 9:00'); ok((await send(all([D2[2]]))).done.length === 7, 'Day 2 is one by one too');
  const t = await go(signup, 'Post', { name: 'Hari', username: 'hari', key: A }), h = jar(t), try2 = async id => { await go(progress, 'Post', { username: 'hari', progress: { done: all([id]), work: {} } }, { cookie: h }); return Object.keys((await go(progress, 'Get', null, { cookie: h })).progress.done).includes(id); };
  ok((await put('hari', 2, 'wrong')).status === 401 && (await put('hari', 5)).status === 400 && (await put('nobody1', 1)).status === 404, 'only the mentor can open more');
  ok(!(await try2(D2[0])), 'Day 2 closed for Hari'); await put('hari', 1); ok(await try2(D2[0]) && !(await try2(D2[3])), 'the mentor opens Day 2 for one student');
  await put('*', 2); ok(await try2(D2[3]), 'the mentor opens everything for the class'); await put('*', 0); await put('hari', 0);
  ok(await try2(D2[3]) && !(await try2(D2[5])), 'closing again keeps what is shipped');
  const c = await go(teacher, 'Get', null, { auth: TK }), G = c.students.find(u => u.username === 'gita'); ok(c.level === 0 && G.day2At === IST('2026-12-17T09:00') && G.level === 0, 'the dashboard shows what is open');
  ok((await go(teacher, 'Get', null, { auth: TK, q: '?check=1' })).ok && (await go(teacher, 'Get', null, { auth: 'nope', q: '?check=1' })).status === 401, 'mentor view needs the key');
  Date.now = real;
}

const j = join({ done: { swiggy: { stars: 1, pay: 5 } }, work: {} }, { unsent: true, firm: { done: { swiggy: { stars: 3, pay: 9 }, acko: { stars: 2, pay: 10 } }, work: {} } });
ok(j.balance === 15 && j.done.swiggy.stars === 3, 'work done offline joins the account'); ok(join({ done: {}, work: {} }, { unsent: false, firm: { done: { acko: { stars: 1, pay: 1 } } } }).balance === 0, 'an old copy does not come back');
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
