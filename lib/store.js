/* Shared by the server functions in functions/api: the tables, sessions and checks.
   Runs on Cloudflare Pages with a D1 database bound as DB. */
export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
});
export const MISSIONS = ['swiggy', 'flipkart', 'myntra', 'acko', 'zerodha', 'hdfcbank', 'makemytrip', 'razorpay', 'paytm', 'tata1mg', 'moneycontrol', 'meesho'];
export const USERNAME = /^[a-z0-9][a-z0-9._-]{2,23}$/;
export const KEY = /^[a-f0-9]{64}$/;
const DAYS = 30, COOKIE = 'zen_session';

// Makes the tables the first time, so there is nothing to set up by hand.
const made = new WeakSet();
export async function ready(db) {
  if (made.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,
    progress TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
    fails INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0)`).run();
  await db.prepare('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL)').run();
  made.add(db);
}

/* ---------- passwords and sessions ---------- */
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
export const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
// The browser stretches the password (js/account.js) and sends a key. Only a salted hash of that key is stored.
export const lock = (salt, key) => sha(`${salt}:${key}`);
// Always looks at every character, so the time taken says nothing about how much was right.
export function same(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

const cookie = (request, value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
const token = request => ((request.headers.get('cookie') || '').match(/(?:^|;\s*)zen_session=([a-f0-9]{64})/) || [])[1];

// Starts a session. The database keeps only a hash of the token.
export async function begin(request, db, username) {
  const t = random(32);
  await db.prepare('DELETE FROM sessions WHERE expires < ?1').bind(Date.now()).run();
  await db.prepare('INSERT INTO sessions (token, username, expires) VALUES (?1, ?2, ?3)').bind(await sha(t), username, Date.now() + DAYS * 864e5).run();
  return { 'set-cookie': cookie(request, t, DAYS * 86400) };
}
export async function end(request, db) {
  const t = token(request);
  if (t) await db.prepare('DELETE FROM sessions WHERE token = ?1').bind(await sha(t)).run();
  return { 'set-cookie': cookie(request, '', 0) };
}
export async function who(request, db) {
  const t = token(request);
  if (!t) return null;
  return db.prepare('SELECT u.username, u.name, u.progress, u.updated FROM sessions s JOIN users u ON u.username = s.username WHERE s.token = ?1 AND s.expires > ?2')
    .bind(await sha(t), Date.now()).first();
}

/* ---------- requests ---------- */
// Reads a JSON body. Insisting on the JSON type also stops plain forms on other sites from posting here.
export async function read(request, limit = 4000) {
  if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return null;
  const text = await request.text();
  if (text.length > limit) return null;
  try { const b = JSON.parse(text); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}

/* ---------- progress ---------- */
const whole = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), max) : 0);
export const empty = () => ({ balance: 0, done: {}, work: {} });

// Keeps only known missions and sensible numbers, and works the balance out again.
export function clean(p) {
  const out = empty();
  if (!p || typeof p !== 'object') return out;
  for (const id of MISSIONS) {
    const d = p.done && p.done[id], w = p.work && p.work[id];
    if (d && typeof d === 'object') {
      out.done[id] = { stars: Math.max(1, whole(d.stars, 3)), pay: whole(d.pay, 600000), runs: whole(d.runs, 9999), advice: whole(d.advice, 99), at: whole(d.at, 4e12) };
      out.balance += out.done[id].pay;
    }
    if (w && typeof w === 'object' && w.cfg && typeof w.cfg === 'object' && JSON.stringify(w.cfg).length < 4000) {
      out.work[id] = { cfg: w.cfg, runs: whole(w.runs, 9999), advice: whole(w.advice, 99), spent: whole(w.spent, 1e8) };
    }
  }
  return out;
}
// A shipped engagement is never lost: the first payment stays, and the best stars win.
export function merge(saved, sent) {
  const a = clean(saved), b = clean(sent), done = { ...b.done };
  for (const [id, d] of Object.entries(a.done)) done[id] = { ...d, stars: Math.max(d.stars, done[id] ? done[id].stars : 0) };
  return clean({ done, work: b.work });
}
